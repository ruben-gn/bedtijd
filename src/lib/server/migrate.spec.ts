import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from './migrate';

const m = {
	'./002_b.sql': 'ALTER TABLE a ADD COLUMN y TEXT;',
	'./001_a.sql': 'CREATE TABLE a (x INTEGER);'
};

describe('migrate', () => {
	it('applies migrations in filename order and records the version', () => {
		const db = new Database(':memory:');
		migrate(db, m);
		expect(db.pragma('user_version', { simple: true })).toBe(2);
		expect(db.prepare('SELECT x, y FROM a').all()).toEqual([]);
	});

	it('is idempotent and only runs new migrations', () => {
		const db = new Database(':memory:');
		migrate(db, { './001_a.sql': m['./001_a.sql'] });
		migrate(db, m);
		migrate(db, m);
		expect(db.pragma('user_version', { simple: true })).toBe(2);
	});

	it('rolls back a failing migration', () => {
		const db = new Database(':memory:');
		expect(() => migrate(db, { ...m, './003_bad.sql': 'CREATE TABLE c (z); NOPE;' })).toThrow();
		expect(db.pragma('user_version', { simple: true })).toBe(2);
		expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'c'").get()).toBeUndefined();
	});
});
