CREATE TABLE desk(
 project TEXT NOT NULL, room TEXT NOT NULL, revision TEXT NOT NULL,
 body BLOB NOT NULL, PRIMARY KEY(project,room),
 FOREIGN KEY(project,room) REFERENCES room(project,id) ON DELETE CASCADE
) STRICT;
PRAGMA user_version=5;
