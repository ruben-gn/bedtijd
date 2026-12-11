import type Database from 'better-sqlite3';

/** Applies migrations in filename order, tracking progress in PRAGMA user_version. */
export function migrate(db: Database.Database, migrations: Record<string, string>) {
	const files = Object.keys(migrations).sort();
	const current = db.pragma('user_version', { simple: true }) as number;
	for (let i = current; i < files.length; i++) {
		db.transaction(() => {
			db.exec(migrations[files[i]]);
			db.pragma(`user_version = ${i + 1}`);
		})();
	}
}
