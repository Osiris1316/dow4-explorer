-- What you write about the game: a display name and free notes per entity, keyed by the game's own id
-- (for example bdg_spm_hq_s1). Game data itself is never stored here; it ships as a file with the page.
CREATE TABLE notes (
  id         TEXT PRIMARY KEY,
  kind       TEXT NOT NULL DEFAULT '',
  name       TEXT,
  notes      TEXT,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX notes_kind ON notes (kind);

-- Every change, so a mistaken rename can be found and put back.
CREATE TABLE note_history (
  seq        INTEGER PRIMARY KEY AUTOINCREMENT,
  id         TEXT NOT NULL,
  name       TEXT,
  notes      TEXT,
  changed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX note_history_id ON note_history (id, seq);
