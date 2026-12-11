CREATE TABLE story (
	id INTEGER PRIMARY KEY,
	status TEXT NOT NULL CHECK (status IN ('generating', 'done', 'failed')),
	length TEXT NOT NULL CHECK (length IN ('short', 'medium', 'long')),
	reading_age INTEGER NOT NULL,
	wish TEXT NOT NULL DEFAULT '',
	raw TEXT NOT NULL DEFAULT '',
	title TEXT NOT NULL DEFAULT '',
	body TEXT NOT NULL DEFAULT '',
	summary TEXT NOT NULL DEFAULT '',
	cast_list TEXT NOT NULL DEFAULT '',
	model TEXT NOT NULL DEFAULT '',
	cost REAL,
	error TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE story_child (
	story_id INTEGER NOT NULL REFERENCES story (id) ON DELETE CASCADE,
	child_id INTEGER NOT NULL REFERENCES child (id) ON DELETE CASCADE,
	PRIMARY KEY (story_id, child_id)
);
CREATE INDEX story_child_child ON story_child (child_id);
