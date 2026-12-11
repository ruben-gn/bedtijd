import type Database from 'better-sqlite3';
import { parseStory } from '#lib/storyText.ts';
import { streamChat } from './openrouter';
import { buildPrompt, failStory, finishStory, getStory, recentStories, saveRaw, storyChildren } from './stories';

/** Sent to readers (docs/adr/0003-generation-outlives-request.md). */
export type StreamEvent = { type: 'delta'; text: string } | { type: 'end'; status: 'done' | 'failed'; error: string };

type Live = { raw: string; listeners: Set<(e: StreamEvent) => void> };
const live = new Map<number, Live>();

/** Current text and a subscription, if the Story is generating in this process. */
export function subscribe(id: number, listener: (e: StreamEvent) => void): { raw: string; stop: () => void } | null {
	const l = live.get(id);
	if (!l) return null;
	l.listeners.add(listener);
	return { raw: l.raw, stop: () => l.listeners.delete(listener) };
}

const SAVE_EVERY_MS = 1000;

/**
 * Generates the Story's text in the background; the row must already have status 'generating'.
 * Returns when done; callers that serve a request don't await it.
 */
export async function generate(
	db: Database.Database,
	id: number,
	opts: { apiKey: string; model: string },
	fetchFn: typeof fetch = fetch
): Promise<void> {
	const story = getStory(db, id);
	if (!story || live.has(id)) return;
	const l: Live = { raw: '', listeners: new Set() };
	live.set(id, l);
	const emit = (e: StreamEvent) => l.listeners.forEach((f) => f(e));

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
		const stream = streamChat({ ...opts, messages }, fetchFn);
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
	} finally {
		live.delete(id);
	}
}
