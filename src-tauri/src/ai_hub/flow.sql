CREATE TABLE flow_run(
 request TEXT PRIMARY KEY REFERENCES chat_turn(request) ON DELETE CASCADE,
 link BLOB NOT NULL, finished INTEGER
) STRICT;
PRAGMA user_version=6;
