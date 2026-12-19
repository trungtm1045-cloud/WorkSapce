#[cfg(test)]
mod b_tests;
pub(crate) mod bridge;
mod chat;
mod claude;
mod codex;
mod desk;
mod flow;
mod snapshots;
mod source;
#[cfg(test)]
mod tests;
use crate::{database::protect, now_ms};
use rusqlite::{params, Connection, OptionalExtension};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::{Path, PathBuf},
    time::Duration,
};
use tauri::Manager;

type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;
const SCHEMA: &str = include_str!("schema.sql");
const CHAT: &str = include_str!("chat.sql");
const SIDE: &str = include_str!("side.sql");
const CONNECT: &str = include_str!("connect.sql");
const DESK: &str = include_str!("desk.sql");
const FLOW: &str = include_str!("flow.sql");
fn digest(b: impl AsRef<[u8]>) -> String {
    Sha256::digest(b)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}
fn field<'a>(v: &'a Value, k: &str, n: usize) -> Result<&'a str> {
    v[k].as_str()
        .filter(|s| !s.trim().is_empty() && s.len() <= n && !s.contains('\0'))
        .ok_or_else(|| format!("Thiếu hoặc sai trường {k} (tối đa {n} byte).").into())
}
fn seal(s: &str) -> Result<Vec<u8>> {
    Ok(protect(&mut s.as_bytes().to_vec(), true)?)
}
fn read(mut b: Vec<u8>) -> Result<String> {
    Ok(String::from_utf8(protect(&mut b, false)?)?)
}
fn id() -> String {
    format!("{:032x}", rand::random::<u128>())
}
fn validate(db: &Connection) -> Result<()> {
    let v: i64 = db.query_row("PRAGMA user_version", [], |r| r.get(0))?;
    if !(1..=6).contains(&v)
        || (v == 6
            && db.query_row("SELECT checksum FROM migration WHERE version=6", [], |r| {
                r.get::<_, String>(0)
            })? != digest(FLOW))
        || (v >= 5
            && db.query_row("SELECT checksum FROM migration WHERE version=5", [], |r| {
                r.get::<_, String>(0)
            })? != digest(DESK))
        || (v >= 4
            && db.query_row("SELECT checksum FROM migration WHERE version=4", [], |r| {
                r.get::<_, String>(0)
            })? != digest(CONNECT))
        || (v >= 3
            && db.query_row("SELECT checksum FROM migration WHERE version=3", [], |r| {
                r.get::<_, String>(0)
            })? != digest(SIDE))
        || (v >= 2
            && db.query_row("SELECT checksum FROM migration WHERE version=2", [], |r| {
                r.get::<_, String>(0)
            })? != digest(CHAT))
        || db.query_row("SELECT checksum FROM migration WHERE version=1", [], |r| {
            r.get::<_, String>(0)
        })? != digest(SCHEMA)
    {
        return Err("Kho AI Hub khác phiên bản hoặc migration đã thay đổi.".into());
    }
    Ok(())
}
fn open(dir: &Path) -> Result<Connection> {
    fs::create_dir_all(dir)?;
    let mut db = Connection::open(dir.join("hub.sqlite"))?;
    db.busy_timeout(Duration::from_secs(4))?;
    db.execute_batch("PRAGMA foreign_keys=ON; PRAGMA trusted_schema=OFF; PRAGMA temp_store=MEMORY; PRAGMA secure_delete=ON;")?;
    db.execute_batch("PRAGMA recursive_triggers=ON;")?;
    if matches!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
        1 | 2 | 3 | 4 | 5
    ) {
        validate(&db)?;
        snapshots::save(dir, &db, "migration")?;
    }
    let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
    if tx.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? == 0 {
        tx.execute_batch(SCHEMA)?;
        tx.execute("INSERT INTO migration VALUES(1,?)", [digest(SCHEMA)])?;
        for slot in ["A", "B"] {
            let name = seal(&format!("Codex {slot}"))?;
            tx.execute(
                "INSERT INTO account(id,auth,alias) VALUES(?,'keyring',?)",
                params![slot, name],
            )?;
            tx.execute(
                "INSERT INTO bot(id,account,name) VALUES(?1,?1,?2)",
                params![slot, name],
            )?;
        }
    }
    validate(&tx)?;
    migrate(&tx)?;
    tx.commit()?;
    Ok(db)
}
fn migrate(db: &Connection) -> Result<()> {
    if db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? == 1 {
        db.execute_batch(CHAT)?;
        db.execute("INSERT INTO migration VALUES(2,?)", [digest(CHAT)])?;
    }
    if db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? == 2 {
        db.execute_batch(SIDE)?;
        db.execute("INSERT INTO migration VALUES(3,?)", [digest(SIDE)])?;
    }
    if db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? == 3 {
        db.execute_batch(CONNECT)?;
        db.execute("INSERT INTO migration VALUES(4,?)", [digest(CONNECT)])?;
    }
    if db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? == 4 {
        db.execute_batch(DESK)?;
        db.execute("INSERT INTO migration VALUES(5,?)", [digest(DESK)])?;
    }
    if db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? == 5 {
        db.execute_batch(FLOW)?;
        db.execute("INSERT INTO migration VALUES(6,?)", [digest(FLOW)])?;
    }
    Ok(())
}
fn list(
    db: &Connection,
    q: &str,
    f: impl Fn(&rusqlite::Row) -> Result<Value>,
) -> Result<Vec<Value>> {
    let mut stmt = db.prepare(q)?;
    let mut rows = stmt.query([])?;
    let mut out = vec![];
    while let Some(r) = rows.next()? {
        out.push(f(r)?)
    }
    Ok(out)
}
fn state(db: &Connection, dir: &Path) -> Result<Value> {
    let accounts = list(
        db,
        "SELECT id,auth,alias,enabled,preferred,model,checked,health,provider FROM account ORDER BY rowid",
        |r| {
            let health = r
                .get::<_, Option<Vec<u8>>>(7)?
                .map(|b| -> Result<Value> { Ok(serde_json::from_str(&read(b)?)?) })
                .transpose()?;
            let id:String=r.get(0)?;
            let provider:String=r.get(8)?;
            let active=provider!="claude"||claude::ready(&id);
            Ok(json!({"id":id,"auth":r.get::<_,String>(1)?,"provider":provider,"alias":read(r.get(2)?)?,"enabled":active&&r.get::<_,bool>(3)?,"preferred":active&&r.get::<_,bool>(4)?,"model":r.get::<_,String>(5)?,"checked":r.get::<_,Option<i64>>(6)?.filter(|_|active),"health":health.filter(|_|active)}))
        },
    )?;
    let bots = list(
        db,
        "SELECT id,account,name,pinned FROM bot ORDER BY pinned DESC,rowid",
        |r| {
            Ok(
                json!({"id":r.get::<_,String>(0)?,"account":r.get::<_,String>(1)?,"name":read(r.get(2)?)?,"pinned":r.get::<_,bool>(3)?}),
            )
        },
    )?;
    let rooms = list(db, "SELECT project,id,name FROM room ORDER BY rowid", |r| {
        Ok(
            json!({"project":r.get::<_,String>(0)?,"id":r.get::<_,String>(1)?,"name":read(r.get(2)?)?}),
        )
    })?;
    let scopes = list(db, "SELECT project,room,account,bot FROM scope", |r| {
        Ok(
            json!({"project":r.get::<_,String>(0)?,"room":r.get::<_,String>(1)?,"account":r.get::<_,String>(2)?,"bot":r.get::<_,String>(3)?}),
        )
    })?;
    Ok(
        json!({"accounts":accounts,"bots":bots,"rooms":rooms,"scopes":scopes,"backups":snapshots::names(dir)?}),
    )
}
fn memo(db: &Connection, p: &str, r: &str, rev: i64) -> Result<Value> {
    let row=db.query_row("SELECT revision,body,created FROM memo_version WHERE project=?1 AND room=?2 AND (?3=0 OR revision=?3) ORDER BY revision DESC LIMIT 1",params![p,r,rev],|r|Ok((r.get::<_,i64>(0)?,r.get::<_,Vec<u8>>(1)?,r.get::<_,i64>(2)?))).optional()?;
    match row {
        Some((version, body, created)) => {
            Ok(json!({"revision":version,"body":read(body)?,"created":created}))
        }
        None if rev == 0 => Ok(json!({"revision":0,"body":""})),
        _ => Err("Không tìm thấy phiên bản memo.".into()),
    }
}
fn verify(db: &Connection, a: &str, subject: &str, h: &Value) -> Result<()> {
    let mut stmt =
        db.prepare("SELECT id,identity_ref FROM account WHERE identity_ref IS NOT NULL")?;
    let mut rows = stmt.query([])?;
    while let Some(row) = rows.next()? {
        if (row.get::<_, String>(0)? == a) != (read(row.get(1)?)? == subject) {
            return Err("Danh tính đã đổi hoặc trùng hồ sơ khác. Hub dừng liên kết.".into());
        }
    }
    db.execute("UPDATE account SET identity_ref=?,health=?,checked=?,enabled=1 WHERE id=? AND auth='keyring'",params![seal(subject)?,seal(&h.to_string())?,now_ms(),a])?;
    Ok(())
}
fn detach(db: &Connection, a: &str) -> Result<()> {
    db.execute("DELETE FROM scope WHERE account=?", [a])?;
    db.execute(
        "UPDATE account SET enabled=0,preferred=0,health=NULL,checked=NULL WHERE id=?",
        [a],
    )?;
    Ok(())
}
fn change(db: &Connection, v: &Value) -> Result<()> {
    let key = |k| field(v, k, 128);
    let name = || seal(key("name")?.trim());
    let account = || key("account");
    let enabled = || -> Result<&str> {
        let a = account()?;
        if !db.query_row(
            "SELECT enabled AND (auth='manual' OR checked IS NOT NULL) FROM account WHERE id=?",
            [a],
            |r| r.get::<_, bool>(0),
        )? {
            return Err("Cần xác minh hoặc bật lại hồ sơ.".into());
        }
        Ok(a)
    };
    let room = || -> Result<(&str, &str)> { Ok((key("project")?, key("room")?)) };
    let req = key("request")?;
    let sum = digest(v.to_string());
    if let Some(old) = db
        .query_row(
            "SELECT digest FROM request_receipt WHERE actor_id='owner' AND request_id=?",
            [req],
            |r| r.get::<_, String>(0),
        )
        .optional()?
    {
        if old == sum {
            return Ok(());
        }
        return Err("Mã yêu cầu đã dùng cho nội dung khác.".into());
    }
    match key("op")? {
        "manual" | "codex" => {
            let a = id();
            let manual = v["op"] == "manual";
            db.execute(
                "INSERT INTO account(id,alias,auth,enabled,provider) VALUES(?,?,?,?,?)",
                params![
                    a,
                    name()?,
                    if manual { "manual" } else { "keyring" },
                    manual,
                    if manual { "external" } else { "codex" }
                ],
            )?;
            db.execute(
                "INSERT INTO bot(id,account,name) VALUES(?,?,?)",
                params![id(), a, name()?],
            )?;
        }
        "rename" => {
            db.execute(
                "UPDATE account SET alias=? WHERE id=?",
                params![name()?, account()?],
            )?;
        }
        "disable" => detach(db, account()?)?,
        "enable" => {
            db.execute(
                "UPDATE account SET enabled=1 WHERE id=? AND auth='manual'",
                [account()?],
            )?;
        }
        "default" => {
            let a = enabled()?;
            db.execute("UPDATE account SET preferred=0", [])?;
            db.execute("UPDATE account SET preferred=1 WHERE id=?", [a])?;
        }
        "model" => {
            let a = enabled()?;
            let model = key("model")?;
            let h: Value = serde_json::from_str(&read(db.query_row(
                "SELECT health FROM account WHERE id=?",
                [a],
                |r| r.get(0),
            )?)?)?;
            if !h["models"]
                .as_array()
                .is_some_and(|m| m.iter().any(|x| x == model))
            {
                return Err("Model không thuộc hồ sơ.".into());
            }
            db.execute("UPDATE account SET model=? WHERE id=?", params![model, a])?;
        }
        "bot" => {
            db.execute(
                "INSERT INTO bot(id,account,name) VALUES(?,?,?)",
                params![id(), enabled()?, name()?],
            )?;
        }
        "pin" => {
            db.execute(
                "UPDATE bot SET pinned=1-pinned WHERE id=? AND account=?",
                params![key("bot")?, enabled()?],
            )?;
        }
        "remove" => {
            db.execute(
                "DELETE FROM bot WHERE id=? AND account=?",
                params![key("bot")?, account()?],
            )?;
        }
        "room" => {
            db.execute(
                "INSERT INTO room(project,id,name) VALUES(?,?,?)",
                params![key("project")?, id(), name()?],
            )?;
        }
        "grant" | "deny" => {
            let (p, r) = room()?;
            let q = if v["op"] == "grant" {
                enabled()?;
                "INSERT OR IGNORE INTO scope VALUES(?,?,?,?,'read_memo')"
            } else {
                "DELETE FROM scope WHERE project=? AND room=? AND account=? AND bot=?"
            };
            db.execute(q, params![p, r, account()?, key("bot")?])?;
        }
        "memo" => {
            let (p, r) = room()?;
            let old = memo(db, p, r, 0)?;
            if old["revision"] != v["revision"] {
                return Err("Memo đã có bản mới. Hãy giữ bản nháp và tải lại.".into());
            }
            db.execute(
                "INSERT INTO memo_version VALUES(?,?,?,?,?)",
                params![
                    p,
                    r,
                    old["revision"].as_i64().unwrap_or(0) + 1,
                    seal(field(v, "body", 65536)?)?,
                    now_ms()
                ],
            )?;
        }
        _ => return Err("Lệnh AI Hub không hợp lệ.".into()),
    }
    db.execute(
        "INSERT INTO request_receipt VALUES('owner',?,?)",
        params![req, sum],
    )?;
    Ok(())
}

// Only one metadata probe at a time. Never hold a SQLite transaction across RPC.
static PROBE: std::sync::RwLock<()> = std::sync::RwLock::new(());
static STORAGE: std::sync::Mutex<()> = std::sync::Mutex::new(());
fn run(dir: &Path, v: Value) -> Result<Value> {
    let op = field(&v, "op", 32)?;
    if op.starts_with("chat_") {
        return chat::run(dir, &v);
    }
    if op.starts_with("desk_") {
        return desk::run(dir, &v);
    }
    let _probe =
        if matches!(
            op,
            "probe" | "login" | "restore" | "disable" | "remove" | "deny" | "claude_connect"
        ) {
            Some(PROBE.try_write().map_err(|_| {
                "Đang có lượt chat hoặc kiểm tra Codex. Hãy dừng hoặc chờ hoàn tất."
            })?)
        } else {
            None
        };
    let api = if op == "claude_connect" {
        Some(claude::check(&v)?)
    } else {
        None
    };
    let info = if matches!(op, "probe" | "login") {
        let a = field(&v, "account", 32)?;
        {
            let _guard = STORAGE.lock().map_err(|_| "Kho AI Hub đang bận.")?;
            if !open(dir)?.query_row(
                "SELECT EXISTS(SELECT 1 FROM account WHERE id=? AND auth='keyring' AND provider='codex')",
                [a],
                |r| r.get::<_, bool>(0),
            )? {
                return Err("Hồ sơ không hợp lệ.".into());
            }
        }
        Some(codex::probe(dir, a, op == "login"))
    } else {
        None
    };
    let _guard = STORAGE.lock().map_err(|_| "Kho AI Hub đang bận.")?;
    let mut db = open(dir)?;
    if op.starts_with("mcp_") {
        return bridge::command(dir, &mut db, &v);
    }
    if let Some(api) = api {
        claude::activate(&mut db, &v, api)?;
        return state(&db, dir);
    }
    if matches!(op, "restore" | "disable" | "remove" | "deny") {
        bridge::revoke(&db)?;
    }
    match op {
        "state" => {}
        "read" => {
            return memo(
                &db,
                field(&v, "project", 128)?,
                field(&v, "room", 128)?,
                v["revision"].as_i64().unwrap_or(0),
            )
        }
        "backup" => snapshots::save(dir, &db, "manual")?,
        "restore" => {
            claude::forget(None);
            snapshots::restore(dir, &mut db, field(&v, "file", 80)?)?
        }
        _ => {
            let tx = db.transaction_with_behavior(rusqlite::TransactionBehavior::Immediate)?;
            if let Some(result) = info {
                let a = field(&v, "account", 32)?;
                let (s, h) = match result {
                    Ok(info) => info,
                    Err(e) => {
                        // A transient outage must not silently revoke the user's choices.
                        tx.execute(
                            "UPDATE account SET checked=NULL,health=NULL WHERE id=?",
                            [a],
                        )?;
                        tx.commit()?;
                        return Err(e);
                    }
                };
                if let Err(e) = verify(&tx, a, &s, &h) {
                    detach(&tx, a)?;
                    tx.commit()?;
                    return Err(e);
                }
            } else {
                change(&tx, &v)?
            }
            tx.commit()?;
            if op == "disable" {
                claude::forget(v["account"].as_str());
            }
            if snapshots::daily(dir, &db).is_err() {
                let mut view = state(&db, dir)?;
                view["warning"] = json!("Đã lưu thay đổi nhưng chưa tạo được bản sao hằng ngày.");
                return Ok(view);
            }
        }
    }
    state(&db, dir)
}
#[tauri::command]
pub(crate) async fn ai_hub(
    app: tauri::AppHandle,
    input: Value,
) -> std::result::Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = app
            .path()
            .app_local_data_dir()
            .map_err(|_| "Thiếu thư mục ứng dụng.")?
            .join("ai-hub");
        run(&dir, input).map_err(|e| e.to_string())
    })
    .await
    .map_err(|_| "Không xử lý được AI Hub.")?
}
