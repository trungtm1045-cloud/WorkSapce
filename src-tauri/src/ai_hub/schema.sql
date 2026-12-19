CREATE TABLE migration(version INTEGER PRIMARY KEY, checksum TEXT NOT NULL) STRICT;
CREATE TABLE account(
 id TEXT PRIMARY KEY, auth TEXT NOT NULL CHECK(auth IN ('keyring','manual')),
 alias BLOB NOT NULL, identity_ref BLOB, health BLOB, checked INTEGER,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 preferred INTEGER NOT NULL DEFAULT 0 CHECK(preferred IN (0,1) AND preferred<=enabled),
 model TEXT NOT NULL DEFAULT '',
 CHECK(auth='keyring' OR identity_ref IS NULL)
) STRICT;
CREATE UNIQUE INDEX one_default ON account(preferred) WHERE preferred=1;
CREATE TABLE bot(
 id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES account(id),
 name BLOB NOT NULL, pinned INTEGER NOT NULL DEFAULT 0 CHECK(pinned IN (0,1)),
 UNIQUE(account,id)
) STRICT;
CREATE TABLE room(
 project TEXT NOT NULL, id TEXT NOT NULL, name BLOB NOT NULL,
 PRIMARY KEY(project,id)
) STRICT;
CREATE TABLE scope(
 project TEXT NOT NULL, room TEXT NOT NULL, account TEXT NOT NULL, bot TEXT NOT NULL,
 operation TEXT NOT NULL CHECK(operation='read_memo'),
 PRIMARY KEY(project,room,account,bot,operation),
 FOREIGN KEY(project,room) REFERENCES room(project,id),
 FOREIGN KEY(account,bot) REFERENCES bot(account,id) ON DELETE CASCADE
) STRICT;
CREATE TABLE memo_version(
 project TEXT NOT NULL, room TEXT NOT NULL, revision INTEGER NOT NULL CHECK(revision>0),
 body BLOB NOT NULL, created INTEGER NOT NULL,
 PRIMARY KEY(project,room,revision), FOREIGN KEY(project,room) REFERENCES room(project,id)
) STRICT;
CREATE TABLE request_receipt(
 actor_id TEXT NOT NULL CHECK(actor_id='owner'), request_id TEXT NOT NULL,
 digest TEXT NOT NULL, PRIMARY KEY(actor_id,request_id)
) STRICT;
PRAGMA user_version=1;
