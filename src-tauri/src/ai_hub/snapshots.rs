use super::*;
use rusqlite::backup::Backup;
fn check(db: &Connection) -> Result<()> {
    validate(db)?;
    if db.query_row("PRAGMA integrity_check", [], |r| r.get::<_, String>(0))? != "ok"
        || db.prepare("PRAGMA foreign_key_check")?.exists([])?
    {
        return Err("Bản sao không toàn vẹn.".into());
    }
    let mut columns = vec![
        ("account", "alias"),
        ("account", "identity_ref"),
        ("account", "health"),
        ("bot", "name"),
        ("room", "name"),
        ("memo_version", "body"),
    ];
    let version = db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?;
    if version >= 6 {
        columns.push(("flow_run", "link"));
    }
    if version >= 5 {
        columns.push(("desk", "body"));
    }
    if version >= 3 {
        columns.extend([("handoff", "payload"), ("inbox", "body")]);
    }
    if version >= 2 {
        columns.extend([
            ("chat", "title"),
            ("chat", "thread"),
            ("chat_turn", "prompt"),
            ("chat_turn", "answer"),
            ("chat_turn", "attachments"),
            ("chat_turn", "provider_turn"),
        ]);
    }
    for (table, col) in columns {
        let mut stmt = db.prepare(&format!(
            "SELECT {col} FROM {table} WHERE {col} IS NOT NULL"
        ))?;
        let mut rows = stmt.query([])?;
        while let Some(r) = rows.next()? {
            read(r.get(0)?)?;
        }
    }
    Ok(())
}
fn copy(src: &Connection, dst: &mut Connection) -> Result<()> {
    Backup::new(src, dst)?.run_to_completion(128, Duration::from_millis(5), None)?;
    check(dst)
}
pub(super) fn names(dir: &Path) -> Result<Vec<String>> {
    let mut out = vec![];
    for entry in fs::read_dir(dir)? {
        let e = entry?;
        let name = e.file_name().to_string_lossy().into_owned();
        if e.file_type()?.is_file() && name.starts_with("snapshot-") && name.ends_with(".sqlite") {
            out.push(name)
        }
    }
    out.sort_unstable();
    out.reverse();
    Ok(out)
}
pub(super) fn save(dir: &Path, db: &Connection, kind: &str) -> Result<()> {
    let file = tempfile::NamedTempFile::new_in(dir)?;
    let mut tmp = Connection::open(file.path())?;
    copy(db, &mut tmp)?;
    drop(tmp);
    file.persist_noclobber(dir.join(format!("snapshot-{}-{kind}.sqlite", now_ms())))?;
    Ok(())
}
pub(super) fn daily(dir: &Path, db: &Connection) -> Result<()> {
    let day = now_ms() / 86400000;
    let mut existing = false;
    for name in names(dir)? {
        if !name.ends_with("-daily.sqlite") {
            continue;
        }
        if let Some(t) = name.split('-').nth(1).and_then(|s| s.parse::<i64>().ok()) {
            existing |= t / 86400000 == day;
            if t / 86400000 <= day - 7 {
                fs::remove_file(dir.join(name))?;
            }
        }
    }
    if !existing {
        save(dir, db, "daily")?
    }
    Ok(())
}
pub(super) fn restore(dir: &Path, db: &mut Connection, file: &str) -> Result<()> {
    if !names(dir)?.iter().any(|n| n == file) {
        return Err("Không có bản sao đã chọn.".into());
    }
    let source =
        Connection::open_with_flags(dir.join(file), rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)?;
    source.execute_batch("PRAGMA trusted_schema=OFF;")?;
    check(&source)?;
    let mut tmp = Connection::open_in_memory()?;
    tmp.execute_batch("PRAGMA trusted_schema=OFF;")?;
    copy(&source, &mut tmp)?;
    migrate(&tmp)?;
    tmp.execute_batch("UPDATE chat SET closed=1,thread=NULL; UPDATE chat_turn SET status='unknown' WHERE status IN ('starting','running');")?;
    tmp.execute_batch(
        "DELETE FROM scope; UPDATE account SET enabled=0,preferred=0,checked=NULL,health=NULL;",
    )?;
    // Never roll back a newer identity pin to an unbound or different identity.
    let slots = tmp
        .prepare("SELECT id FROM account WHERE auth='keyring'")?
        .query_map([], |r| r.get::<_, String>(0))?
        .collect::<rusqlite::Result<Vec<_>>>()?;
    for a in slots.iter().map(String::as_str) {
        let q = "SELECT identity_ref FROM account WHERE id=?";
        let current: Option<Vec<u8>> = db.query_row(q, [a], |r| r.get(0)).optional()?.flatten();
        let saved: Option<Vec<u8>> = tmp.query_row(q, [a], |r| r.get(0))?;
        if let Some(pin) = current {
            if let Some(s) = saved {
                if read(s)? != read(pin.clone())? {
                    return Err("Danh tính không khớp bản sao.".into());
                }
            }
            tmp.execute(
                "UPDATE account SET identity_ref=? WHERE id=?",
                params![pin, a],
            )?;
        }
    }
    check(&tmp)?;
    save(dir, db, "before-restore")?;
    copy(&tmp, db)
}
