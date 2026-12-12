import type Database from 'better-sqlite3';
import { parseStory } from '#lib/storyText.ts';
import { illustrate, type IllustrationEvent } from './illustrations';
import { streamChat } from './openrouter';
import { buildPrompt, failStory, finishStory, getStory, recentStories, saveRaw, storyChildren } from './stories';

/**
 * Sent to readers (docs/adr/0003-generation-outlives-request.md): text deltas, 'end' when the text is done,
 * Illustration updates, then 'close'.
 */
export type StreamEvent =
	| { type: 'delta'; text: string }
	| { type: 'end'; status: 'done' | 'failed'; error: string }
	| IllustrationEvent
	| { type: 'close' };
type EndEvent = Extract<StreamEvent, { type: 'end' }>;

type Live = { raw: string; end?: EndEvent; listeners: Set<(e: StreamEvent) => void> };
const live = new Map<number, Live>();

/** Current text, the 'end' event if the text is done, and a subscription, if the Story is being worked on here. */
export function subscribe(
	id: number,
	listener: (e: StreamEvent) => void
): { raw: string; end?: EndEvent; stop: () => void } | null {
	const l = live.get(id);
	if (!l) return null;
	l.listeners.add(listener);
	return { raw: l.raw, end: l.end, stop: () => l.listeners.delete(listener) };
}

export type Opts = { apiKey: string; model: string; imageModel: string; dir: string };

/** Runs `work` with the Story registered as live, unless it already is. Never rejects: callers don't await it. */
async function track(id: number, work: (l: Live, emit: (e: StreamEvent) => void) => Promise<void>): Promise<void> {
	if (live.has(id)) return;
	const l: Live = { raw: '', listeners: new Set() };
	live.set(id, l);
	const emit = (e: StreamEvent) => {
		if (e.type === 'end') l.end = e;
		l.listeners.forEach((f) => f(e));
	};
	try {
		await work(l, emit);
	} catch (e) {
		console.error(`story ${id}:`, e);
	} finally {
		emit({ type: 'close' });
		live.delete(id);
	}
}

/** Generates a done Story's missing Illustrations in the background (see `illustrate`). */
export async function illustrateStory(db: Database.Database, id: number, opts: Opts, fetchFn: typeof fetch = fetch) {
	const story = getStory(db, id);
	if (story?.status !== 'done') return;
	await track(id, async (l, emit) => {
		l.raw = story.raw;
		emit({ type: 'end', status: 'done', error: '' });
		await illustrate(db, id, opts, emit, fetchFn);
	});
}

const SAVE_EVERY_MS = 1000;

/**
 * Generates the Story's text, then its Illustrations, in the background; the row must already have status
 * 'generating'. Returns when done; callers that serve a request don't await it.
 */
export async function generate(
	db: Database.Database,
	id: number,
	opts: Opts,
	fetchFn: typeof fetch = fetch
): Promise<void> {
	const story = getStory(db, id);
	if (!story) return;
	await track(id, async (l, emit) => {
		try {
			const children = storyChildren(db, id);
			const messages = buildPrompt(
				story,
				children,
				recentStories(
					db,
					children.map((c) => c.id),
					id
				)
			);
			const stream = streamChat({ apiKey: opts.apiKey, model: opts.model, messages }, fetchFn);
			let savedAt = Date.now();
			let next;
			while (!(next = await stream.next()).done) {
				l.raw += next.value;
				emit({ type: 'delta', text: next.value });
				if (Date.now() - savedAt > SAVE_EVERY_MS) {
					saveRaw(db, id, l.raw);
					savedAt = Date.now();
				}
			}
			const parsed = parseStory(l.raw);
			if (!parsed.title || !parsed.body || !parsed.summary)
				throw new Error('Het model gaf geen volledig verhaal terug.');
			finishStory(db, id, l.raw, parsed, next.value);
			emit({ type: 'end', status: 'done', error: '' });
		} catch (e) {
			const error = e instanceof Error ? e.message : String(e);
			console.error(`story ${id}:`, e);
			failStory(db, id, l.raw, parseStory(l.raw), error);
			emit({ type: 'end', status: 'failed', error });
			return;
		}
		await illustrate(db, id, opts, emit, fetchFn);
	});
}
