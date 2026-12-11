import { describe, expect, it } from 'vitest';
import { paragraphs, parseStory } from './storyText';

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
		expect(paragraphs(s.body)).toEqual(['Er was eens een dino.', 'Hij sliep in.']);
	});

	it('never shows marker fragments, whatever the split point', () => {
		for (let i = 0; i <= FULL.length; i++) {
			const s = parseStory(FULL.slice(0, i));
			const text = paragraphs(s.body).join('\n');
			expect(text, `cut at ${i}`).not.toMatch(/\[|SCENE|==|SAMENVATTING|CAST|TITEL/);
			if (s.title) expect('Doezel en de maan').toContain(s.title);
		}
	});

	it('shows no title until the first line is complete', () => {
		expect(parseStory('TITEL: Doez').title).toBe('');
	});
});
