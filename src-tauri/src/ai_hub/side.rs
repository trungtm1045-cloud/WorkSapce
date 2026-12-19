use super::*;
fn clean(v: &Value, k: &str) -> Result<String> {
    let s = field(v, k, 32768)?.trim();
    safe_text(s)?;
    Ok(s.to_string())
}
fn token(v: &Value, k: &str) -> Result<String> {
    let s = field(v, k, 80)?;
    if !s
        .bytes()
        .all(|x| x.is_ascii_alphanumeric() || matches!(x, b'_' | b'-'))
    {
        return Err("Mã không hợp lệ.".into());
    }
    Ok(s.into())
}
fn lines(v: &Value, k: &str) -> Result<Vec<String>> {
    let s = v[k].as_str().unwrap_or_default();
    safe_text(s)?;
    let items: Vec<_> = s
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .map(str::to_owned)
        .collect();
    if items.len() > 20 || s.len() > 32768 {
        return Err("Tối đa 20 dòng và 32 KiB mỗi mục.".into());
    }
    Ok(items)
}
fn ensure_source(db: &Connection, p: &str, r: &str, src: &str) -> Result<i64> {
    let _ = binding(db, p, r, src)?;
    let (count,live):(i64,i64)=db.query_row("SELECT count(*),coalesce(sum(status IN ('starting','running','unknown')),0) FROM chat_turn WHERE chat=?",[src],|x|Ok((x.get(0)?,x.get(1)?)))?;
    if live > 0 {
        return Err("Chờ xác nhận kết thúc lượt gốc trước khi bàn giao.".into());
    }
    Ok(count)
}
fn payload(data: Vec<u8>) -> Result<Value> {
    Ok(serde_json::from_str(&read(data)?)?)
}
pub(super) fn context(db: &Connection, c: &str, first: bool) -> Result<Option<Value>> {
    let record = db
        .query_row(
            "SELECT project,room,source,payload FROM handoff WHERE target=?",
            [c],
            |x| {
                Ok((
                    x.get::<_, String>(0)?,
                    x.get::<_, String>(1)?,
                    x.get::<_, String>(2)?,
                    x.get(3)?,
                ))
            },
        )
        .optional()?;
    if let Some((p, r, source, body)) = record {
        binding(db, &p, &r, &source)?;
        if first {
            return Ok(Some(payload(body)?));
        }
    }
    Ok(None)
}
fn packages(db: &Connection, p: &str, r: &str) -> Result<Value> {
    let mut stmt=db.prepare("SELECT h.id,h.source,h.target,h.account,h.bot,h.payload,h.created,h.model,h.copied_at,h.received_at,h.received_via FROM handoff h WHERE h.project=? AND h.room=? ORDER BY h.created DESC")?;
    let mut rows = stmt.query(params![p, r])?;
    let mut out = vec![];
    while let Some(x) = rows.next()? {
        let id: String = x.get(0)?;
        let mut saved =
            db.prepare("SELECT body FROM inbox WHERE package=? ORDER BY created DESC")?;
        let mut results = vec![];
        let mut entries = saved.query([&id])?;
        while let Some(e) = entries.next()? {
            results.push(payload(e.get(0)?)?)
        }
        out.push(json!({"id":id,"source":x.get::<_,String>(1)?,"target":x.get::<_,Option<String>>(2)?,"account":x.get::<_,String>(3)?,"bot":x.get::<_,String>(4)?,"package":payload(x.get(5)?)?,"created":x.get::<_,i64>(6)?,"model":x.get::<_,String>(7)?,"results":results,"copied":x.get::<_,Option<i64>>(8)?,"received":x.get::<_,Option<i64>>(9)?,"via":x.get::<_,Option<String>>(10)?}))
    }
    Ok(json!(out))
}
pub(in crate::ai_hub) fn external(db: &Connection, p: &str, r: &str, pkg: &str) -> Result<Value> {
    let (src,body):(String,Vec<u8>)=db.query_row("SELECT h.source,h.payload FROM handoff h JOIN account a ON a.id=h.account JOIN bot b ON b.id=h.bot AND b.account=a.id WHERE h.id=? AND h.project=? AND h.room=? AND h.target IS NULL AND a.auth='manual' AND a.enabled=1",params![pkg,p,r],|x|Ok((x.get(0)?,x.get(1)?)))?;
    binding(db, p, r, &src)?;
    payload(body)
}
pub(in crate::ai_hub) fn handle(
    db: &mut Connection,
    p: &str,
    r: &str,
    v: &Value,
    op: &str,
) -> Result<Value> {
    if op == "chat_side_slots" {
        if let Some(n) = v["slots"].as_i64() {
            if !(1..=2).contains(&n) {
                return Err("Chỉ chọn 1 hoặc 2 lượt.".into());
            }
            db.execute("UPDATE hub_limit SET slots=?", [n])?;
        }
        return Ok(json!(db.query_row(
            "SELECT slots FROM hub_limit",
            [],
            |x| x.get::<_, i64>(0)
        )?));
    }
    if op == "chat_side_list" {
        return packages(db, p, r);
    }
    if matches!(
        op,
        "chat_side_received" | "chat_side_copied" | "chat_side_result" | "chat_side_copy"
    ) {
        let pkg = token(v, "package")?;
        let mut result = external(db, p, r, &pkg)?;
        if op == "chat_side_copied" {
            db.execute(
                "UPDATE handoff SET copied_at=? WHERE id=?",
                params![now_ms(), pkg],
            )?;
            return Ok(Value::Null);
        }
        if op == "chat_side_received" {
            db.execute("UPDATE handoff SET received_at=?,received_via='manual' WHERE id=? AND received_at IS NULL",params![now_ms(),pkg])?;
            return Ok(Value::Null);
        }
        if op == "chat_side_copy" {
            return Ok(result);
        }
        let body = clean(v, "body")?;
        let outcome = field(v, "outcome", 32)?;
        if !matches!(
            outcome,
            "submitted" | "blocked" | "needs_input" | "failed" | "cancelled"
        ) {
            return Err("Sai trạng thái.".into());
        }
        let result_id = token(v, "result")?;
        for k in ["constraints", "goal", "decisions"] {
            result.as_object_mut().ok_or("Sai gói.")?.remove(k);
        }
        result["kind"] = json!("result");
        result["resultId"] = json!(result_id);
        result["outcome"] = json!(outcome);
        result["summary"] = json!(body);
        result["checkpoint"] = json!("Kết quả nhập tay, chưa kiểm chứng");
        for k in ["checks", "open", "attempts", "omitted"] {
            result[k] = json!([])
        }
        let hash = digest(json!([outcome, body]).to_string());
        db.execute(
            "INSERT INTO inbox VALUES(?,?,?,?,?)",
            params![pkg, result_id, seal(&result.to_string())?, hash, now_ms()],
        )
        .map_err(|_| "Trùng kết quả hoặc không thể ghi hộp thư.")?;
        return Ok(result);
    }
    if !matches!(op, "chat_side_preview" | "chat_side_accept") {
        return Err("Thao tác không hợp lệ.".into());
    }
    let src = token(v, "chat")?;
    let seq = ensure_source(db, p, r, &src)?;
    let package = token(v, "package")?;
    let a = token(v, "account")?;
    let b = token(v, "bot")?;
    let title = field(v, "title", 256)?;
    let (auth,health,alias,name):(String,Option<Vec<u8>>,Vec<u8>,Vec<u8>)=db.query_row("SELECT a.auth,a.health,a.alias,b.name FROM account a JOIN bot b ON b.account=a.id WHERE a.id=? AND b.id=? AND a.enabled=1 AND (a.auth='manual' OR a.checked IS NOT NULL)",params![a,b],|x|Ok((x.get(0)?,x.get(1)?,x.get(2)?,x.get(3)?))).map_err(|_|"Đích không khả dụng.")?;
    let model = if auth == "manual" {
        ""
    } else {
        if db.query_row(
            "SELECT provider='claude' FROM account WHERE id=?",
            [&a],
            |r| r.get::<_, bool>(0),
        )? && !claude::ready(&a)
        {
            return Err("Phiên Claude API đích chưa bật.".into());
        }
        let m = field(v, "model", 128)?;
        let h = payload(health.ok_or("Hãy kiểm tra hồ sơ đích.")?)?;
        if !h["models"]
            .as_array()
            .is_some_and(|ms| ms.iter().any(|s| s == m))
        {
            return Err("Model không khả dụng.".into());
        }
        m
    };
    let decisions = lines(v, "decisions")?
        .into_iter()
        .enumerate()
        .map(|(i, s)| json!({"memoId":format!("D{}",i+1),"revision":1,"text":s}))
        .collect::<Vec<_>>();
    let pack = json!({"v":2,"kind":"handoff","packageId":package,"projectId":p,"roomId":r,"threadId":src,"taskId":package,"taskRev":1,"runId":package,
 "goal":clean(v,"goal")?,"summary":clean(v,"summary")?,"checkpoint":clean(v,"checkpoint")?,"open":[clean(v,"next")?],"attempts":lines(v,"attempts")?,"checks":lines(v,"checks")?,"constraints":lines(v,"constraints")?,"decisions":decisions,
 "repos":[],"changes":[],"evidence":[],"omitted":["Không gửi lịch sử, phiên, tệp, memo phòng hoặc diff tự động."]});
    let bytes = pack.to_string().len();
    if bytes > MAX || (auth != "manual" && bytes > 3000) {
        return Err("Rút gọn gói. Chat nhận tối đa 3.000 byte, gói ngoài 256 KiB.".into());
    }
    let dest = json!([a, b, model, read(alias)?, read(name)?, title]);
    let hash = digest(json!([dest, seq, pack]).to_string());
    if op == "chat_side_preview" {
        return Ok(
            json!({"package":pack,"bytes":bytes,"digest":hash,"destination":dest,"seq":seq}),
        );
    }
    if v["digest"] != hash {
        return Err("Nguồn hoặc đích đã thay đổi, cần duyệt lại.".into());
    }
    bridge::revoke(db)?;
    let tx = db.transaction()?;
    let target = if auth == "keyring" {
        let c = id();
        tx.execute("INSERT INTO chat(id,project,room,account,bot,mode,model,title,created) VALUES(?,?,?,?,?,'private',?,?,?)",params![c,p,r,a,b,model,seal(title)?,now_ms()])?;
        Some(c)
    } else {
        None
    };
    tx.execute(
        "INSERT INTO handoff(id,project,room,source,source_seq,target,account,bot,model,payload,digest,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        params![
            package,
            p,
            r,
            src,
            seq,
            target,
            a,
            b,
            model,
            seal(&pack.to_string())?,
            hash,
            now_ms()
        ],
    )?;
    tx.commit()?;
    Ok(json!({"target":target,"id":package}))
}
