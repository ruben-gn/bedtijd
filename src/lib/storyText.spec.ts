import { describe, expect, it } from 'vitest';
import { blocks, parseStory, scenes } from './storyText';

const FULL = `TITEL: Doezel en de maan
Er was eens een dino.

[[SCENE: a small green dinosaur on a hill under a full moon]]

Hij sliep in.
===
SAMENVATTING: Een dino zegt de maan welterusten.
CAST:
Doezel — small green dinosaur, round belly
Maan — full silver moon with a kind face`;

describe('parseStory', () => {
	it('parses complete output', () => {
		const s = parseStory(FULL);
		expect(s.title).toBe('Doezel en de maan');
		expect(s.body).toContain('[[SCENE:');
		expect(s.summary).toBe('Een dino zegt de maan welterusten.');
		expect(s.cast.split('\n')).toEqual([
			'Doezel — small green dinosaur, round belly',
			'Maan — full silver moon with a kind face'
		]);
		expect(blocks(s.body)).toEqual(['Er was eens een dino.', 1, 'Hij sliep in.']);
		expect(scenes(s.body)).toEqual(['a small green dinosaur on a hill under a full moon']);
	});

	it('never shows marker fragments, whatever the split point', () => {
		for (let i = 0; i <= FULL.length; i++) {
			const s = parseStory(FULL.slice(0, i));
			const text = blocks(s.body).join('\n');
			expect(text, `cut at ${i}`).not.toMatch(/\[|SCENE|==|SAMENVATTING|CAST|TITEL/);
			if (s.title) expect('Doezel en de maan').toContain(s.title);
		}
	});

	it('shows no title until the first line is complete', () => {
		expect(parseStory('TITEL: Doez').title).toBe('');
	});
});

describe('scenes and blocks', () => {
	it('count at most three markers and drop the rest', () => {
		const body = 'a\n[[SCENE: one]]\nb\n\n[[SCENE: two]]\n\nc\n[[SCENE: three]]\n\n[[SCENE: four]]\nd';
		expect(scenes(body)).toEqual(['one', 'two', 'three']);
		expect(blocks(body)).toEqual(['a', 1, 'b', 2, 'c', 3, 'd']);
	});
});
