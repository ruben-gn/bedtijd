import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { readFileSync } from 'node:fs';
import { migrate } from './migrate';
import {
	ageOn,
	createChild,
	deleteChild,
	getChild,
	listChildren,
	parseChildForm,
	updateChild
} from './children';

function freshDb() {
	const db = new Database(':memory:');
	migrate(db, {
		'./001_children.sql': readFileSync(new URL('./migrations/001_children.sql', import.meta.url), 'utf8')
	});
	return db;
}

const form = (o: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(o)) f.set(k, v);
	return f;
};

describe('children', () => {
	it('creates, lists (youngest first), updates and deletes', () => {
		const db = freshDb();
		const a = createChild(db, { name: 'Sam', birthDate: '2019-05-01', likes: 'draken', avoid: '' });
		const b = createChild(db, { name: 'Noor', birthDate: '2022-03-10', likes: '', avoid: 'spinnen' });
		expect(listChildren(db).map((c) => c.name)).toEqual(['Noor', 'Sam']);

		const sam = { name: 'Sam', birthDate: '2019-06-01', likes: 'ruimte', avoid: '' };
		expect(updateChild(db, a, sam)).toBe(true);
		expect(getChild(db, a)).toEqual({ id: a, ...sam });

		deleteChild(db, b);
		expect(getChild(db, b)).toBeUndefined();
		expect(updateChild(db, b, { name: 'x', birthDate: '2020-01-01', likes: '', avoid: '' })).toBe(false);
	});

	it('rejects a malformed birth date at the database level', () => {
		expect(() =>
			createChild(freshDb(), { name: 'X', birthDate: '2020-02-30', likes: '', avoid: '' })
		).toThrow();
	});
});

describe('ageOn', () => {
	it('counts whole years, turning over on the birthday', () => {
		expect(ageOn('2019-05-01', new Date(2026, 3, 30))).toBe(6);
		expect(ageOn('2019-05-01', new Date(2026, 4, 1))).toBe(7);
		expect(ageOn('2026-12-11', new Date(2026, 11, 11))).toBe(0);
	});
});

describe('parseChildForm', () => {
	it('trims and parses a valid form', () => {
		expect(
			parseChildForm(form({ name: ' Sam ', birthDate: '2019-05-01', likes: 'draken ', avoid: '' }))
		).toEqual({
			ok: true,
			child: { name: 'Sam', birthDate: '2019-05-01', likes: 'draken', avoid: '' }
		});
	});

	it('reports missing name and bad date, keeping the entered values', () => {
		const r = parseChildForm(form({ name: '  ', birthDate: '2019-13-01', likes: 'x' }));
		expect(r.ok).toBe(false);
		if (r.ok) return;
		expect(Object.keys(r.errors).sort()).toEqual(['birthDate', 'name']);
		expect(r.values).toMatchObject({ birthDate: '2019-13-01', likes: 'x' });
	});

	it('rejects future dates, ages above 17 and an empty date', () => {
		const today = new Date(2026, 11, 11);
		const ok = (birthDate: string) => parseChildForm(form({ name: 'A', birthDate }), today).ok;
		expect(ok('2026-12-11')).toBe(true);
		expect(ok('2026-12-12')).toBe(false);
		expect(ok('2008-12-12')).toBe(true);
		expect(ok('2008-12-11')).toBe(false);
		expect(ok('')).toBe(false);
	});
});
