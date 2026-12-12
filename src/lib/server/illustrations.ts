import type Database from 'better-sqlite3';
import { mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { scenes } from '#lib/storyText.ts';
import { generateImage } from './openrouter';
import { getStory, type Status } from './stories';

/** Fixed style line, chosen from a side-by-side comparison. MAI drifts toward bright sunsets, hence the blue hour. */
export const STYLE =
	"Soft watercolour children's picture-book illustration, gentle muted colours, dim blue-hour light, calm and cosy, no text or lettering.";

export type Illustration = { id: number; position: number; status: Status; cost: number | null };
export type IllustrationEvent = { type: 'illustration'; illustration: Illustration };

/** The style line, the Cast members the scene names, and the scene. */
export function imagePrompt(scene: string, cast: string): string {
	const who = cast
		.split('\n')
		.map((l) => l.trim())
		.filter((l) => {
			const name = l.split(/\s+[—–-]\s+/)[0];
			return name && name !== l && scene.includes(name);
		});
	const characters = who.length ? `Characters (draw them exactly like this):\n${who.join('\n')}\n\n` : '';
	return `${STYLE}\n\n${characters}Scene: ${scene}`;
}

export function listIllustrations(db: Database.Database, storyId: number): Illustration[] {
	return db
		.prepare('SELECT id, position, status, cost FROM illustration WHERE story_id = ? ORDER BY position')
		.all(storyId) as Illustration[];
}

/** Rows and files go; call before deleting or regenerating the Story. */
export function removeIllustrations(db: Database.Database, dir: string, storyId: number): void {
	db.prepare('DELETE FROM illustration WHERE story_id = ?').run(storyId);
	rmSync(join(dir, String(storyId)), { recursive: true, force: true });
}

export function illustrationFile(dir: string, storyId: number, id: number): string {
	return join(dir, String(storyId), `${id}.png`);
}

/** On boot: Illustrations that were generating when the server stopped will never finish. */
export function failInterruptedIllustrations(db: Database.Database): void {
	db.prepare(`UPDATE illustration SET status = 'failed', error = 'onderbroken' WHERE status = 'generating'`).run();
}

/**
 * Generates every Illustration of a done Story that is missing or failed: number 1 first, then the rest in
 * parallel with number 1 as reference image (without one if it failed). A result whose row was deleted or reset
 * meanwhile (Story deleted or regenerated) is thrown away.
 */
export async function illustrate(
	db: Database.Database,
	storyId: number,
	opts: { apiKey: string; imageModel: string; dir: string },
	emit: (e: IllustrationEvent) => void = () => {},
	fetchFn: typeof fetch = fetch
): Promise<void> {
	const story = getStory(db, storyId);
	if (!story || story.status !== 'done') return;
	const existing = new Map(listIllustrations(db, storyId).map((i) => [i.position, i.status]));
	const insert = db.prepare(
		`INSERT INTO illustration (story_id, position, status, prompt) VALUES (?, ?, 'generating', ?)`
	);
	const todo = db.transaction(() =>
		scenes(story.body).flatMap((scene, i) => {
			const position = i + 1;
			const status = existing.get(position);
			if (status === 'done' || status === 'generating') return [];
			db.prepare('DELETE FROM illustration WHERE story_id = ? AND position = ?').run(storyId, position);
			const prompt = imagePrompt(scene, story.cast);
			const id = Number(insert.run(storyId, position, prompt).lastInsertRowid);
			return [{ id, position, prompt }];
		})
	)();
	for (const t of todo) emit({ type: 'illustration', illustration: { ...t, status: 'generating', cost: null } });

	const one = async (t: (typeof todo)[number], reference?: string) => {
		const file = illustrationFile(opts.dir, storyId, t.id);
		try {
			const { png, cost } = await generateImage(
				{ apiKey: opts.apiKey, model: opts.imageModel, prompt: t.prompt, reference },
				fetchFn
			);
			mkdirSync(join(opts.dir, String(storyId)), { recursive: true });
			writeFileSync(file, png);
			const done = db
				.prepare(`UPDATE illustration SET status = 'done', cost = ? WHERE id = ? AND status = 'generating'`)
				.run(cost, t.id);
			if (done.changes === 0) return unlinkSync(file);
			emit({ type: 'illustration', illustration: { id: t.id, position: t.position, status: 'done', cost } });
		} catch (e) {
			console.error(`illustration ${t.id} of story ${storyId}:`, e);
			const error = e instanceof Error ? e.message : String(e);
			db.prepare(`UPDATE illustration SET status = 'failed', error = ? WHERE id = ? AND status = 'generating'`).run(
				error,
				t.id
			);
			emit({ type: 'illustration', illustration: { id: t.id, position: t.position, status: 'failed', cost: null } });
		}
	};

	const first = todo.find((t) => t.position === 1);
	if (first) await one(first);
	const ref = listIllustrations(db, storyId).find((i) => i.position === 1 && i.status === 'done');
	const reference = ref && readFileSync(illustrationFile(opts.dir, storyId, ref.id)).toString('base64');
	await Promise.all(todo.filter((t) => t !== first).map((t) => one(t, reference)));
}
