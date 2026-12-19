CREATE UNIQUE INDEX chat_scope ON chat(project,room,id);
CREATE TABLE handoff(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, room TEXT NOT NULL,
 source TEXT NOT NULL, source_seq INTEGER NOT NULL, target TEXT UNIQUE,
 account TEXT NOT NULL REFERENCES account(id), bot TEXT NOT NULL, model TEXT NOT NULL,
 payload BLOB NOT NULL, digest TEXT NOT NULL, created INTEGER NOT NULL,
 FOREIGN KEY(project,room,source) REFERENCES chat(project,room,id),
 FOREIGN KEY(project,room,target) REFERENCES chat(project,room,id),
 CHECK(source<>target)
) STRICT;
CREATE INDEX handoff_room ON handoff(project,room,created);
CREATE TABLE inbox(
 package TEXT NOT NULL REFERENCES handoff(id), result TEXT NOT NULL, body BLOB NOT NULL,
 digest TEXT NOT NULL, created INTEGER NOT NULL,
 PRIMARY KEY(package,result), UNIQUE(package,digest)
) STRICT;
CREATE TABLE hub_limit(singleton INTEGER PRIMARY KEY CHECK(singleton=1), slots INTEGER NOT NULL CHECK(slots BETWEEN 1 AND 2)) STRICT;
INSERT INTO hub_limit VALUES(1,2);
CREATE TRIGGER close_branch AFTER UPDATE OF closed ON chat WHEN NEW.closed=1 AND OLD.closed=0 BEGIN
 UPDATE chat SET closed=1 WHERE id IN (SELECT target FROM handoff WHERE source=NEW.id);
END;
PRAGMA user_version=3;
