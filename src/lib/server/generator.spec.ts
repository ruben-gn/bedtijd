import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate } from './migrate';
import { createChild } from './children';
import { createStory, getStory } from './stories';
import { listIllustrations } from './illustrations';
import { generate, subscribe, type StreamEvent } from './generator';

const sql = (f: string) => readFileSync(new URL(`./migrations/${f}`, import.meta.url), 'utf8');
function setup() {
	const db = new Database(':memory:');
	db.pragma('foreign_keys = ON');
	const files = ['001_children.sql', '002_stories.sql', '003_favourite.sql', '004_illustrations.sql'];
	migrate(db, Object.fromEntries(files.map((f) => [`./${f}`, sql(f)])));
	const c = createChild(db, { name: 'Noor', birthDate: '2021-01-01', likes: 'maan', avoid: '' });
	const id = createStory(db, { childIds: [c], length: 'short', readingAge: 6, wish: '' }, 'test/model');
	return { db, id };
}

const OPTS = { apiKey: 'k', model: 'm', imageModel: 'i', dir: mkdtempSync(join(tmpdir(), 'bedtijd-gen-')) };

/** A fake OpenRouter: chat completions as SSE cut into awkward byte chunks; images always succeed. */
function fakeFetch(texts: string[], opts: { cost?: number; error?: string } = {}): typeof fetch {
	const events = texts.map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`);
	events.unshift(': OPENROUTER PROCESSING\n\n');
	if (opts.error) events.push(`data: ${JSON.stringify({ error: { message: opts.error } })}\n\n`);
	events.push(`data: ${JSON.stringify({ choices: [{ delta: {} }], usage: { cost: opts.cost ?? 0.02 } })}\n\n`, 'data: [DONE]\n\n');
	const bytes = new TextEncoder().encode(events.join(''));
	return (async (url: string) =>
		url.endsWith('/images')
			? Response.json({ data: [{ b64_json: 'cG5n' }], usage: { cost: 0.01 } })
			: new Response(
					new ReadableStream({
						start(c) {
							for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
							c.close();
						}
					})
				)) as unknown as typeof fetch;
}

const STORY = ['TITEL: De maan\n', 'Er was eens [[SC', 'ENE: moon]] een maan.\n\nZe sliep.\n=', '==\nSAMENVATTING: Maan slaapt.\nCAST:\nMaan — silver'];

describe('generate', () => {
	it('streams to subscribers and stores the parsed Story', async () => {
		const { db, id } = setup();
		const events: StreamEvent[] = [];
		const run = generate(db, id, OPTS, fakeFetch(STORY, { cost: 0.03 }));
		const sub = subscribe(id, (e) => events.push(e));
		expect(sub).not.toBeNull();
		await run;
		expect(events.filter((e) => e.type === 'delta').map((e) => (e as any).text).join('')).toBe(STORY.join(''));
		expect(events.map((e) => e.type)).toEqual([
			...STORY.map(() => 'delta'),
			'end',
			'illustration',
			'illustration',
			'close'
		]);
		expect(events.find((e) => e.type === 'end')).toEqual({ type: 'end', status: 'done', error: '' });
		expect(listIllustrations(db, id)).toMatchObject([{ position: 1, status: 'done', cost: 0.01 }]);
		expect(getStory(db, id)).toMatchObject({
			status: 'done',
			title: 'De maan',
			summary: 'Maan slaapt.',
			cast: 'Maan — silver',
			cost: 0.03
		});
		expect(subscribe(id, () => {})).toBeNull();
	});

	it('keeps partial text and the error when the stream fails', async () => {
		const { db, id } = setup();
		await generate(db, id, OPTS, fakeFetch(STORY.slice(0, 2), { error: 'provider down' }));
		expect(getStory(db, id)).toMatchObject({ status: 'failed', title: 'De maan', error: 'OpenRouter: provider down' });
		expect(getStory(db, id)?.raw).toContain('Er was eens');
	});

	it('fails on an HTTP error', async () => {
		const { db, id } = setup();
		const f = (async () => new Response('{"error":{"message":"no credits"}}', { status: 402 })) as unknown as typeof fetch;
		await generate(db, id, OPTS, f);
		expect(getStory(db, id)).toMatchObject({ status: 'failed', error: 'OpenRouter 402: no credits' });
	});
});
