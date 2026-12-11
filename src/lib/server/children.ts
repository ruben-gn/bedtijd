import type Database from 'better-sqlite3';

/** birthDate is YYYY-MM-DD. */
export type Child = { id: number; name: string; birthDate: string; likes: string; avoid: string };
export type ChildInput = Omit<Child, 'id'>;
export type ChildErrors = Partial<Record<'name' | 'birthDate', string>>;

const COLUMNS = 'id, name, birth_date AS birthDate, likes, avoid';

/** Age in whole years on the given day (local time). */
export function ageOn(birthDate: string, today = new Date()): number {
	const [y, m, d] = birthDate.split('-').map(Number);
	const age = today.getFullYear() - y;
	const hadBirthday = today.getMonth() + 1 > m || (today.getMonth() + 1 === m && today.getDate() >= d);
	return hadBirthday ? age : age - 1;
}

export function listChildren(db: Database.Database): Child[] {
	return db.prepare(`SELECT ${COLUMNS} FROM child ORDER BY birth_date DESC, name`).all() as Child[];
}

export function getChild(db: Database.Database, id: number): Child | undefined {
	return db.prepare(`SELECT ${COLUMNS} FROM child WHERE id = ?`).get(id) as Child | undefined;
}

export function createChild(db: Database.Database, c: ChildInput): number {
	const r = db
		.prepare('INSERT INTO child (name, birth_date, likes, avoid) VALUES (@name, @birthDate, @likes, @avoid)')
		.run(c);
	return Number(r.lastInsertRowid);
}

export function updateChild(db: Database.Database, id: number, c: ChildInput): boolean {
	const r = db
		.prepare('UPDATE child SET name = @name, birth_date = @birthDate, likes = @likes, avoid = @avoid WHERE id = @id')
		.run({ ...c, id });
	return r.changes > 0;
}

export function deleteChild(db: Database.Database, id: number): void {
	db.prepare('DELETE FROM child WHERE id = ?').run(id);
}

/** Parses a Child form. Returns the clean input, or field errors (in Dutch, shown to the Parent). */
export function parseChildForm(
	form: FormData,
	today = new Date()
): { ok: true; child: ChildInput } | { ok: false; errors: ChildErrors; values: Record<string, string> } {
	const values = Object.fromEntries(
		['name', 'birthDate', 'likes', 'avoid'].map((k) => [k, String(form.get(k) ?? '').trim()])
	);
	const errors: ChildErrors = {};
	if (!values.name) errors.name = 'Vul een naam in.';
	if (!isRealDate(values.birthDate)) errors.birthDate = 'Vul een geboortedatum in.';
	else if (values.birthDate > localIsoDate(today)) errors.birthDate = 'Die datum ligt in de toekomst.';
	else if (ageOn(values.birthDate, today) > 17) errors.birthDate = 'Bedtijd is voor kinderen tot 18 jaar.';
	if (Object.keys(errors).length) return { ok: false, errors, values };
	const { name, birthDate, likes, avoid } = values;
	return { ok: true, child: { name, birthDate, likes, avoid } };
}

function isRealDate(s: string): boolean {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
	const d = new Date(`${s}T00:00:00Z`);
	return !isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

function localIsoDate(d: Date): string {
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
