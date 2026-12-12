import type Database from 'better-sqlite3';
import { ageOn, type Child } from './children';
import type { ParsedStory } from '#lib/storyText.ts';

export const LENGTHS = { short: 400, medium: 900, long: 1500 } as const;
export type Length = keyof typeof LENGTHS;
export type Status = 'generating' | 'done' | 'failed';

export type Story = ParsedStory & {
	id: number;
	status: Status;
	length: Length;
	readingAge: number;
	wish: string;
	raw: string;
	model: string;
	cost: number | null;
	error: string;
	favourite: boolean;
	createdAt: string;
};
export type StoryRequest = { childIds: number[]; length: Length; readingAge: number; wish: string };

const COLUMNS = `id, status, length, reading_age AS readingAge, wish, raw, title, body, summary, cast_list AS "cast",
	model, cost, error, favourite, created_at AS createdAt`;

/** Reading Age: floor((youngest + mean) / 2) + 1, in whole years. */
export function readingAge(ages: number[]): number {
	const youngest = Math.min(...ages);
	const mean = ages.reduce((a, b) => a + b, 0) / ages.length;
	return Math.floor((youngest + mean) / 2) + 1;
}

export function createStory(db: Database.Database, r: StoryRequest, model: string): number {
	return db.transaction(() => {
		const id = Number(
			db
				.prepare(
					`INSERT INTO story (status, length, reading_age, wish, model)
					 VALUES ('generating', @length, @readingAge, @wish, @model)`
				)
				.run({ ...r, model }).lastInsertRowid
		);
		const link = db.prepare('INSERT INTO story_child (story_id, child_id) VALUES (?, ?)');
		for (const c of r.childIds) link.run(id, c);
		return id;
	})();
}

export function getStory(db: Database.Database, id: number): Story | undefined {
	const row = db.prepare(`SELECT ${COLUMNS} FROM story WHERE id = ?`).get(id) as any;
	return row && { ...row, favourite: row.favourite === 1 };
}

export type LibraryEntry = Pick<Story, 'id' | 'title' | 'status' | 'favourite' | 'createdAt'> & { children: string[] };

/** The Library: every Story newest first, with its Children's names (youngest first). */
export function listStories(db: Database.Database, { favouritesOnly = false } = {}): LibraryEntry[] {
	const rows = db
		.prepare(
			`SELECT s.id, s.title, s.status, s.favourite, s.created_at AS createdAt,
			 (SELECT json_group_array(name) FROM (SELECT c.name FROM child c JOIN story_child sc ON sc.child_id = c.id
			  WHERE sc.story_id = s.id ORDER BY c.birth_date DESC)) AS children
			 FROM story s WHERE s.favourite = 1 OR NOT ? ORDER BY s.created_at DESC, s.id DESC`
		)
		.all(favouritesOnly ? 1 : 0) as any[];
	return rows.map((r) => ({ ...r, favourite: r.favourite === 1, children: JSON.parse(r.children) }));
}

export function setFavourite(db: Database.Database, id: number, favourite: boolean): void {
	db.prepare('UPDATE story SET favourite = ? WHERE id = ?').run(favourite ? 1 : 0, id);
}

/** Its Child links go with it (ON DELETE CASCADE); the Children stay. */
export function deleteStory(db: Database.Database, id: number): void {
	db.prepare('DELETE FROM story WHERE id = ?').run(id);
}

export function storyChildren(db: Database.Database, id: number): Child[] {
	return db
		.prepare(
			`SELECT c.id, c.name, c.birth_date AS birthDate, c.likes, c.avoid
			 FROM child c JOIN story_child sc ON sc.child_id = c.id WHERE sc.story_id = ? ORDER BY c.birth_date DESC`
		)
		.all(id) as Child[];
}

/** The last `perChild` done Stories of each Child, merged, newest first. */
export function recentStories(
	db: Database.Database,
	childIds: number[],
	exceptId: number,
	perChild = 10
): Pick<Story, 'id' | 'title' | 'summary'>[] {
	const q = db.prepare(
		`SELECT s.id, s.title, s.summary, s.created_at AS createdAt FROM story s
		 JOIN story_child sc ON sc.story_id = s.id
		 WHERE sc.child_id = ? AND s.status = 'done' AND s.id != ?
		 ORDER BY s.created_at DESC, s.id DESC LIMIT ?`
	);
	const byId = new Map<number, { id: number; title: string; summary: string; createdAt: string }>();
	for (const c of childIds) for (const s of q.all(c, exceptId, perChild) as any[]) byId.set(s.id, s);
	return [...byId.values()]
		.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
		.map(({ id, title, summary }) => ({ id, title, summary }));
}

export function saveRaw(db: Database.Database, id: number, raw: string): void {
	db.prepare('UPDATE story SET raw = ? WHERE id = ?').run(raw, id);
}

export function finishStory(db: Database.Database, id: number, raw: string, p: ParsedStory, cost: number | null) {
	db.prepare(
		`UPDATE story SET status = 'done', raw = @raw, title = @title, body = @body, summary = @summary,
		 cast_list = @cast, cost = @cost, error = '' WHERE id = @id`
	).run({ id, raw, ...p, cost });
}

export function failStory(db: Database.Database, id: number, raw: string, p: ParsedStory, error: string) {
	db.prepare(
		`UPDATE story SET status = 'failed', raw = @raw, title = @title, body = @body, error = @error WHERE id = @id`
	).run({ id, raw, title: p.title, body: p.body, error });
}

/** Regenerate: same row, same request, fresh text. The old text was the Favourite, so the mark goes too. */
export function resetStory(db: Database.Database, id: number, model: string): void {
	db.prepare(
		`UPDATE story SET status = 'generating', raw = '', title = '', body = '', summary = '', cast_list = '',
		 cost = NULL, error = '', favourite = 0, model = ? WHERE id = ?`
	).run(model, id);
}

/** On boot: generations that were running when the server stopped will never finish. */
export function failInterrupted(db: Database.Database): void {
	db.prepare(`UPDATE story SET status = 'failed', error = 'onderbroken' WHERE status = 'generating'`).run();
}

/** Parses a Story Request form. Errors are in Dutch, shown to the Parent. */
export function parseRequestForm(
	form: FormData,
	children: Child[],
	today = new Date()
): { ok: true; request: StoryRequest } | { ok: false; error: string } {
	const known = new Set(children.map((c) => c.id));
	const childIds = form
		.getAll('child')
		.map(Number)
		.filter((id) => known.has(id));
	if (!childIds.length) return { ok: false, error: 'Kies minstens één kind.' };
	const length = String(form.get('length') ?? 'medium') as Length;
	if (!(length in LENGTHS)) return { ok: false, error: 'Kies een lengte.' };
	const ages = children.filter((c) => childIds.includes(c.id)).map((c) => ageOn(c.birthDate, today));
	const given = String(form.get('readingAge') ?? '').trim();
	let age = readingAge(ages);
	if (given) {
		const n = Number(given);
		if (!Number.isInteger(n) || n < 2 || n > 12) return { ok: false, error: 'Leesleeftijd moet tussen 2 en 12 liggen.' };
		age = n;
	}
	return { ok: true, request: { childIds, length, readingAge: age, wish: String(form.get('wish') ?? '').trim() } };
}

export type Message = { role: 'system' | 'user'; content: string };

const SYSTEM = `You write bedtime stories that a parent reads aloud to their children.

Language: write in Dutch as spoken in the Netherlands. Never Flemish words or phrasing, no anglicisms.

House style: calm, warm and gentle. Short sentences that read aloud well. A small adventure or wonder, never scary. The pace slows toward the end, and the story ends sleepily, with the characters going to sleep.

The children are the audience, not the characters: do not make them the protagonists or mention them by name, unless the parent's wish asks for it.

Output format, exactly:
TITEL: <title>
<the story, in paragraphs separated by blank lines>
===
SAMENVATTING: <one or two sentences summarising the plot>
CAST:
<name> — <fixed visual description in English: species, size, colours, clothing, distinctive features>
(one line per recurring character)

Inside the story, at up to 3 natural scene breaks, put a line on its own:
[[SCENE: <English image prompt describing the scene, naming the cast characters present by their exact CAST names>]]
Do not put a scene marker before the first paragraph.`;

export function buildPrompt(
	req: Pick<Story, 'length' | 'readingAge' | 'wish'>,
	children: Child[],
	recent: Pick<Story, 'title' | 'summary'>[]
): Message[] {
	const likes = children.filter((c) => c.likes.trim()).map((c) => `- ${c.name}: ${c.likes.trim()}`);
	const avoid = children.map((c) => c.avoid.trim()).filter(Boolean);
	const parts = [
		`Write a story of about ${LENGTHS[req.length]} words for a reading age of ${req.readingAge}.`,
		`Listening tonight: ${children.map((c) => c.name).join(', ')}.`
	];
	if (likes.length) parts.push(`What they like (use some of it, not all):\n${likes.join('\n')}`);
	if (avoid.length)
		parts.push(`Never include any of these, even if the wish below asks for it:\n${avoid.map((a) => `- ${a}`).join('\n')}`);
	if (req.wish) parts.push(`The parent's wish for tonight: ${req.wish}`);
	if (recent.length)
		parts.push(
			`Recent stories they heard. Do not repeat these plots or reuse their characters:\n${recent
				.map((s) => `- ${s.title}: ${s.summary}`)
				.join('\n')}`
		);
	return [
		{ role: 'system', content: SYSTEM },
		{ role: 'user', content: parts.join('\n\n') }
	];
}
