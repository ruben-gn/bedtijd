import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { migrate } from './migrate';
import { createChild, deleteChild, getChild } from './children';
import {
	buildPrompt,
	createStory,
	deleteStory,
	failInterrupted,
	finishStory,
	getStory,
	listStories,
	parseRequestForm,
	readingAge,
	recentStories,
	resetStory,
	setFavourite
} from './stories';

const sql = (f: string) => readFileSync(new URL(`./migrations/${f}`, import.meta.url), 'utf8');
function freshDb() {
	const db = new Database(':memory:');
	db.pragma('foreign_keys = ON');
	const files = ['001_children.sql', '002_stories.sql', '003_favourite.sql'];
	migrate(db, Object.fromEntries(files.map((f) => [`./${f}`, sql(f)])));
	return db;
}
const form = (o: [string, string][]) => {
	const f = new FormData();
	for (const [k, v] of o) f.append(k, v);
	return f;
};
const done = (db: Database.Database, id: number, title: string) =>
	finishStory(db, id, '', { title, body: 'b', summary: `${title} samenvatting`, cast: '' }, 0.01);

describe('readingAge', () => {
	it('skews toward the youngest, plus one', () => {
		expect(readingAge([5])).toBe(6);
		expect(readingAge([4, 8])).toBe(6);
		expect(readingAge([3, 4, 11])).toBe(5);
	});
});

describe('parseRequestForm', () => {
	const today = new Date(2026, 11, 11);
	const kids = [
		{ id: 1, name: 'Noor', birthDate: '2022-01-01', likes: '', avoid: '' }, // 4
		{ id: 2, name: 'Sem', birthDate: '2018-01-01', likes: '', avoid: '' } // 8
	];
	it('needs at least one known Child', () => {
		expect(parseRequestForm(form([['child', '99']]), kids, today)).toEqual({ ok: false, error: 'Kies minstens één kind.' });
	});
	it('computes Reading Age when left empty, honours an override within 2–12', () => {
		const base: [string, string][] = [['child', '1'], ['child', '2'], ['length', 'long']];
		const r = parseRequestForm(form([...base, ['readingAge', '']]), kids, today);
		expect(r).toEqual({ ok: true, request: { childIds: [1, 2], length: 'long', readingAge: 6, wish: '' } });
		const o = parseRequestForm(form([...base, ['readingAge', '9']]), kids, today);
		expect(o.ok && o.request.readingAge).toBe(9);
		expect(parseRequestForm(form([...base, ['readingAge', '13']]), kids, today).ok).toBe(false);
	});
});

describe('stories', () => {
	it('keeps a Story when its Child is deleted', () => {
		const db = freshDb();
		const c = createChild(db, { name: 'Noor', birthDate: '2022-01-01', likes: '', avoid: '' });
		const s = createStory(db, { childIds: [c], length: 'short', readingAge: 5, wish: '' }, 'm');
		deleteChild(db, c);
		expect(getChild(db, c)).toBeUndefined();
		expect(getStory(db, s)?.status).toBe('generating');
	});

	it('recent Stories: last N done per Child, merged and deduplicated', () => {
		const db = freshDb();
		const a = createChild(db, { name: 'A', birthDate: '2020-01-01', likes: '', avoid: '' });
		const b = createChild(db, { name: 'B', birthDate: '2020-01-01', likes: '', avoid: '' });
		const req = (ids: number[]) => createStory(db, { childIds: ids, length: 'short', readingAge: 5, wish: '' }, 'm');
		const s1 = req([a]);
		const s2 = req([a, b]);
		const s3 = req([b]);
		req([a]); // still generating: excluded
		for (const [id, t] of [[s1, 'een'], [s2, 'twee'], [s3, 'drie']] as const) done(db, id, t);
		expect(recentStories(db, [a, b], 0).map((s) => s.title).sort()).toEqual(['drie', 'een', 'twee']);
		expect(recentStories(db, [a], 0, 1)).toHaveLength(1);
		expect(recentStories(db, [a], s1).map((s) => s.title)).toEqual(['twee']);
	});

	it('marks interrupted generations failed on boot', () => {
		const db = freshDb();
		const c = createChild(db, { name: 'A', birthDate: '2020-01-01', likes: '', avoid: '' });
		const s = createStory(db, { childIds: [c], length: 'short', readingAge: 5, wish: '' }, 'm');
		failInterrupted(db);
		expect(getStory(db, s)).toMatchObject({ status: 'failed', error: 'onderbroken' });
	});
});

describe('Library', () => {
	function setup() {
		const db = freshDb();
		const noor = createChild(db, { name: 'Noor', birthDate: '2022-01-01', likes: '', avoid: '' });
		const sem = createChild(db, { name: 'Sem', birthDate: '2018-01-01', likes: '', avoid: '' });
		const req = (ids: number[]) => createStory(db, { childIds: ids, length: 'short', readingAge: 5, wish: '' }, 'm');
		return { db, noor, sem, req };
	}

	it('lists every Story newest first, with Children names and status', () => {
		const { db, noor, sem, req } = setup();
		const s1 = req([noor]);
		const s2 = req([noor, sem]);
		done(db, s1, 'een');
		db.prepare(`UPDATE story SET created_at = '2026-01-01 19:00:00' WHERE id = ?`).run(s1);
		expect(listStories(db)).toEqual([
			{ id: s2, title: '', status: 'generating', favourite: false, createdAt: expect.any(String), children: ['Noor', 'Sem'] },
			{ id: s1, title: 'een', status: 'done', favourite: false, createdAt: '2026-01-01 19:00:00', children: ['Noor'] }
		]);
	});

	it('shows no names once the only Child is deleted', () => {
		const { db, noor, req } = setup();
		const s = req([noor]);
		deleteChild(db, noor);
		expect(listStories(db)).toMatchObject([{ id: s, children: [] }]);
	});

	it('filters Favourites, toggles them, and regenerating clears the mark', () => {
		const { db, noor, req } = setup();
		const s1 = req([noor]);
		const s2 = req([noor]);
		setFavourite(db, s1, true);
		expect(listStories(db, { favouritesOnly: true }).map((s) => s.id)).toEqual([s1]);
		expect(getStory(db, s1)?.favourite).toBe(true);
		setFavourite(db, s1, false);
		expect(listStories(db, { favouritesOnly: true })).toEqual([]);
		setFavourite(db, s2, true);
		resetStory(db, s2, 'm');
		expect(getStory(db, s2)?.favourite).toBe(false);
	});

	it('deletes a Story and its Child links, keeping the Child', () => {
		const { db, noor, req } = setup();
		const s = req([noor]);
		deleteStory(db, s);
		expect(getStory(db, s)).toBeUndefined();
		expect(db.prepare('SELECT count(*) AS n FROM story_child').get()).toEqual({ n: 0 });
		expect(getChild(db, noor)?.name).toBe('Noor');
	});
});

describe('buildPrompt', () => {
	it('includes likes per Child, merged avoid-list over the wish, and recent plots', () => {
		const kids = [
			{ id: 1, name: 'Noor', birthDate: '2022-01-01', likes: 'paarden', avoid: 'spinnen' },
			{ id: 2, name: 'Sem', birthDate: '2018-01-01', likes: '', avoid: 'onweer' }
		];
		const [sys, user] = buildPrompt({ length: 'medium', readingAge: 6, wish: 'een spin als held' }, kids, [
			{ title: 'De vuurtoren', summary: 'Een meeuw vindt licht.' }
		]);
		expect(sys.content).toContain('Netherlands');
		expect(user.content).toContain('about 900 words');
		expect(user.content).toContain('- Noor: paarden');
		expect(user.content).not.toContain('- Sem:');
		expect(user.content).toMatch(/Never include[^\n]*wish[\s\S]*- spinnen\n- onweer/);
		expect(user.content).toContain('een spin als held');
		expect(user.content).toContain('- De vuurtoren: Een meeuw vindt licht.');
	});
});
