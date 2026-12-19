CREATE TABLE chat(
 id TEXT PRIMARY KEY, project TEXT NOT NULL, room TEXT NOT NULL,
 account TEXT NOT NULL REFERENCES account(id), bot TEXT NOT NULL,
 model TEXT NOT NULL, title BLOB NOT NULL, created INTEGER NOT NULL,
 thread BLOB, closed INTEGER NOT NULL DEFAULT 0 CHECK(closed IN (0,1)),
 mode TEXT NOT NULL CHECK(mode IN ('private','snapshot','follow')),
 revision INTEGER NOT NULL DEFAULT 0 CHECK(revision>=0),
 FOREIGN KEY(project,room) REFERENCES room(project,id)
) STRICT;
CREATE INDEX room_chats ON chat(project,room,created DESC);
CREATE TABLE chat_turn(
 request TEXT PRIMARY KEY, chat TEXT NOT NULL REFERENCES chat(id) ON DELETE CASCADE,
 prompt BLOB NOT NULL, answer BLOB, created INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('starting','running','completed','interrupted','unknown','failed')),
 reason TEXT, provider_turn BLOB, revision INTEGER NOT NULL, digest TEXT NOT NULL,
 attachments BLOB NOT NULL, seq INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE INDEX chat_history ON chat_turn(chat,created);
CREATE UNIQUE INDEX one_turn ON chat_turn(chat) WHERE status IN ('starting','running');
CREATE TRIGGER revoke_chat AFTER DELETE ON scope BEGIN
 UPDATE chat SET closed=1 WHERE project=OLD.project AND room=OLD.room AND account=OLD.account AND bot=OLD.bot AND mode!='private';
END;
CREATE TRIGGER remove_bot AFTER DELETE ON bot BEGIN
 UPDATE chat SET closed=1 WHERE bot=OLD.id AND account=OLD.account;
END;
CREATE TRIGGER disable_account AFTER UPDATE OF enabled ON account WHEN NEW.enabled=0 BEGIN
 UPDATE chat SET closed=1 WHERE account=NEW.id;
END;
PRAGMA user_version=2;
