import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from './migrate';
import { createChild } from './children';
import { createStory, deleteStory, finishStory } from './stories';
import { parseStory } from '#lib/storyText.ts';
import {
	STYLE,
	failInterruptedIllustrations,
	illustrate,
	imagePrompt,
	listIllustrations,
	removeIllustrations
} from './illustrations';

const sql = (f: string) => readFileSync(new URL(`./migrations/${f}`, import.meta.url), 'utf8');
const RAW = `TITEL: Toos
Toos vloog.

[[SCENE: Toos and Pip in the dunes]]

Ze landden.

[[SCENE: Pip by the lighthouse]]

[[SCENE: Toos asleep]]

Einde.
===
SAMENVATTING: Uilen.
CAST:
Toos — barn owl
Pip — grey owlet
Vuurtoren — white lighthouse`;

function setupDone() {
	const db = new Database(':memory:');
	db.pragma('foreign_keys = ON');
	const files = ['001_children.sql', '002_stories.sql', '003_favourite.sql', '004_illustrations.sql'];
	migrate(db, Object.fromEntries(files.map((f) => [`./${f}`, sql(f)])));
	const c = createChild(db, { name: 'Noor', birthDate: '2021-01-01', likes: '', avoid: '' });
	const id = createStory(db, { childIds: [c], length: 'short', readingAge: 6, wish: '' }, 'test/model');
	finishStory(db, id, RAW, parseStory(RAW), 0.05);
	const dir = mkdtempSync(join(tmpdir(), 'bedtijd-ill-'));
	return { db, id, dir, opts: { apiKey: 'k', imageModel: 'img/model', dir } };
}

type Call = { prompt: string; reference?: string };
/** Fake images endpoint: returns the prompt's scene as PNG bytes; `fail` decides which calls error. */
function fakeImages(fail: (prompt: string) => boolean = () => false) {
	const calls: Call[] = [];
	let gate: Promise<void> = Promise.resolve();
	const f = (async (_url: string, init: RequestInit) => {
		const body = JSON.parse(String(init.body));
		const reference = body.input_references?.[0]?.image_url.url.replace('data:image/png;base64,', '');
		calls.push({ prompt: body.prompt, reference });
		await gate;
		if (fail(body.prompt)) return new Response('{"error":{"message":"boom"}}', { status: 500 });
		const scene = body.prompt.split('Scene: ')[1];
		return Response.json({ data: [{ b64_json: Buffer.from(scene).toString('base64') }], usage: { cost: 0.01 } });
	}) as unknown as typeof fetch;
	return { f, calls, hold: (p: Promise<void>) => (gate = p) };
}

describe('imagePrompt', () => {
	it('puts the style first and only the Cast members the scene names', () => {
		const p = imagePrompt('Pip by the lighthouse', 'Toos — barn owl\nPip — grey owlet\nVuurtoren — white lighthouse');
		expect(p).toBe(
			`${STYLE}\n\nCharacters (draw them exactly like this):\nPip — grey owlet\n\nScene: Pip by the lighthouse`
		);
	});

	it('leaves the Characters block out when nobody is named', () => {
		expect(imagePrompt('an empty beach', 'Toos — barn owl')).toBe(`${STYLE}\n\nScene: an empty beach`);
	});
});

describe('illustrate', () => {
	it('makes number 1 first, then 2 and 3 with number 1 as reference', async () => {
		const { db, id, dir, opts } = setupDone();
		const { f, calls } = fakeImages();
		const events: any[] = [];
		await illustrate(db, id, opts, (e) => events.push(e), f);

		expect(calls[0]).toEqual({
			prompt: expect.stringContaining('Scene: Toos and Pip in the dunes'),
			reference: undefined
		});
		const ref = Buffer.from('Toos and Pip in the dunes').toString('base64');
		expect(calls.slice(1).map((c) => c.reference)).toEqual([ref, ref]);
		expect(calls[0].prompt).toContain('Toos — barn owl\nPip — grey owlet');

		const ills = listIllustrations(db, id);
		expect(ills.map((i) => [i.position, i.status, i.cost])).toEqual([
			[1, 'done', 0.01],
			[2, 'done', 0.01],
			[3, 'done', 0.01]
		]);
		expect(readFileSync(join(dir, String(id), `${ills[2].id}.png`), 'utf8')).toBe('Toos asleep');
		expect(events.filter((e) => e.illustration.status === 'generating')).toHaveLength(3);
		expect(events.filter((e) => e.illustration.status === 'done')).toHaveLength(3);
	});

	it('goes on without a reference when number 1 fails, and retries only what is missing', async () => {
		const { db, id, opts } = setupDone();
		const first = fakeImages((p) => p.includes('dunes'));
		await illustrate(db, id, opts, () => {}, first.f);
		expect(first.calls.slice(1).map((c) => c.reference)).toEqual([undefined, undefined]);
		expect(listIllustrations(db, id).map((i) => i.status)).toEqual(['failed', 'done', 'done']);

		const retry = fakeImages();
		await illustrate(db, id, opts, () => {}, retry.f);
		expect(retry.calls.map((c) => c.prompt.split('Scene: ')[1])).toEqual(['Toos and Pip in the dunes']);
		expect(listIllustrations(db, id).map((i) => i.status)).toEqual(['done', 'done', 'done']);
	});

	it('throws a result away when the Story was regenerated or deleted meanwhile', async () => {
		const { db, id, dir, opts } = setupDone();
		const { f, hold } = fakeImages();
		let release!: () => void;
		hold(new Promise((r) => (release = r)));
		const run = illustrate(db, id, opts, () => {}, f);
		removeIllustrations(db, dir, id);
		release();
		await run;
		expect(listIllustrations(db, id)).toEqual([]);
		expect(existsSync(join(dir, String(id))) ? readdirSync(join(dir, String(id))) : []).toEqual([]);
	});

	it('does nothing for a Story that is not done', async () => {
		const { db, opts } = setupDone();
		const c = createChild(db, { name: 'Sam', birthDate: '2020-01-01', likes: '', avoid: '' });
		const other = createStory(db, { childIds: [c], length: 'short', readingAge: 6, wish: '' }, 'm');
		const { f, calls } = fakeImages();
		await illustrate(db, other, opts, () => {}, f);
		expect(calls).toEqual([]);
	});
});

describe('removal and boot', () => {
	it('removes rows and files; deleting the Story cascades its rows', async () => {
		const { db, id, dir, opts } = setupDone();
		await illustrate(db, id, opts, () => {}, fakeImages().f);
		removeIllustrations(db, dir, id);
		expect(listIllustrations(db, id)).toEqual([]);
		expect(existsSync(join(dir, String(id)))).toBe(false);

		await illustrate(db, id, opts, () => {}, fakeImages().f);
		deleteStory(db, id);
		expect(db.prepare('SELECT count(*) AS n FROM illustration').get()).toEqual({ n: 0 });
	});

	it('marks generating Illustrations failed on boot', () => {
		const { db, id } = setupDone();
		db.prepare(`INSERT INTO illustration (story_id, position, status, prompt) VALUES (?, 1, 'generating', 'p')`).run(
			id
		);
		failInterruptedIllustrations(db);
		expect(listIllustrations(db, id)[0].status).toBe('failed');
	});
});
