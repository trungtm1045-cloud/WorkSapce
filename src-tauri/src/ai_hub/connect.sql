ALTER TABLE account ADD COLUMN provider TEXT NOT NULL DEFAULT 'codex' CHECK(provider IN ('codex','claude','external'));
ALTER TABLE handoff ADD COLUMN copied_at INTEGER;
ALTER TABLE handoff ADD COLUMN received_at INTEGER;
ALTER TABLE handoff ADD COLUMN received_via TEXT;
UPDATE account SET provider='external' WHERE auth='manual';
CREATE TABLE api_usage(
 request TEXT PRIMARY KEY REFERENCES chat_turn(request) ON DELETE CASCADE,
 session TEXT NOT NULL, reserved INTEGER NOT NULL, actual INTEGER,
 input_tokens INTEGER, output_tokens INTEGER, price TEXT NOT NULL
) STRICT;
CREATE TABLE bridge_log(
 session TEXT NOT NULL, package TEXT NOT NULL, action TEXT NOT NULL, outcome TEXT NOT NULL, at INTEGER NOT NULL
) STRICT;
CREATE INDEX bridge_date ON bridge_log(at);
PRAGMA user_version=4;
