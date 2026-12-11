CREATE TABLE child (
	id INTEGER PRIMARY KEY,
	name TEXT NOT NULL,
	birth_date TEXT NOT NULL CHECK (date(birth_date) IS birth_date),
	likes TEXT NOT NULL DEFAULT '',
	avoid TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
