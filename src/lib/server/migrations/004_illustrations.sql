-- AUTOINCREMENT: ids are never reused, so an Illustration's id names its file and its URL for good.
CREATE TABLE illustration (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	story_id INTEGER NOT NULL REFERENCES story (id) ON DELETE CASCADE,
	position INTEGER NOT NULL,
	status TEXT NOT NULL CHECK (status IN ('generating', 'done', 'failed')),
	prompt TEXT NOT NULL,
	cost REAL,
	error TEXT NOT NULL DEFAULT '',
	UNIQUE (story_id, position)
);
