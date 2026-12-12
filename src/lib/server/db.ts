import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR } from '$app/env/private';
import { migrate } from './migrate';
import { failInterruptedIllustrations } from './illustrations';
import { failInterrupted } from './stories';

mkdirSync(DATA_DIR, { recursive: true });

export const db = new Database(join(DATA_DIR, 'bedtijd.db'));
export const illustrationsDir = join(DATA_DIR, 'illustrations');
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

migrate(
	db,
	import.meta.glob<string>('./migrations/*.sql', { query: '?raw', import: 'default', eager: true })
);

failInterrupted(db);
failInterruptedIllustrations(db);
