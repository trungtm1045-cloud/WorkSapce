use super::*;
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn approved_tree_and_diff() -> Result<()> {
        let temp = tempfile::tempdir()?;
        let repo = temp.path().join("demo");
        fs::create_dir(&repo)?;
        let path = repo.to_str().unwrap();
        crate::run_git(path, &["init", "-q"])?;
        crate::run_git(
            path,
            &[
                "-c",
                "user.email=test@example.invalid",
                "-c",
                "user.name=Test",
                "-c",
                "commit.gpgsign=false",
                "commit",
                "--allow-empty",
                "-m",
                "test",
            ],
        )?;
        let mut v = json!({"op":"desk_tree","suffix":"trial"});
        let plan = git(path, &v)?;
        assert!(!Path::new(plan["path"].as_str().unwrap()).exists());
        v["approved"] = json!({});
        assert!(git(path, &v).is_err());
        v["approved"] = plan.clone();
        git(path, &v)?;
        assert!(git(path, &v).is_err());
        let work = plan["path"].as_str().unwrap();
        fs::write(Path::new(work).join("example.rs"), "fn demo() {}")?;
        assert_eq!(
            git(work, &json!({"op":"desk_diff"}))?["files"][0],
            "example.rs"
        );
        assert!(git(work, &json!({"op":"desk_diff","base":"--help"})).is_err());
        Ok(())
    }
    #[test]
    fn graph_context_and_links() -> Result<()> {
        let tmp = tempfile::tempdir()?;
        let dir = tmp.path();
        let db = open(dir)?;
        verify(&db, "A", "fixture", &json!({"models":["m"]}))?;
        db.execute("INSERT INTO room VALUES('p','r',?)", [seal("demo")?])?;
        db.execute("INSERT INTO scope VALUES('p','r','A','A','read_memo')", [])?;
        let body = json!({"tasks":[{"id":"one","bot":"A","status":"work","until":now_ms()+90000}],"graph":{"nodes":[["lib.rs","L2","startHub"],["lib.rs","L8","render"]],"edges":[[0,1,"calls","EXTRACTED"]]},"repos":[{"name":"a/b","commit":"v1"}]});
        db.execute(
            "INSERT INTO desk VALUES('p','r','v',?)",
            [seal(&body.to_string())?],
        )?;
        let mut v = json!({"project":"p","room":"r","op":"chat_create","request":"1","account":"A","bot":"A","model":"m","mode":"private","title":"test","prompt":"startHub","files":[],"graph":true});
        assert!(references(&db, &v, "startHub")?
            .unwrap()
            .to_string()
            .contains("render"));
        assert!(references(&db, &v, "missing")?.is_none());
        db.execute(
            "INSERT INTO memo_version VALUES('p','r',1,?,1)",
            [seal("memo")?],
        )?;
        let mut follow = v.clone();
        follow["mode"] = json!("follow");
        follow["chat"] = super::super::run(dir, follow.clone())?;
        follow["op"] = json!("chat_preview");
        let preview = super::super::run(dir, follow.clone())?;
        assert!(preview["input"].as_str().unwrap().contains("render"));
        db.execute("DELETE FROM scope", [])?;
        assert!(super::super::run(dir, follow).is_err());
        db.execute("INSERT INTO scope VALUES('p','r','A','A','read_memo')", [])?;
        let c = super::super::run(dir, v.clone())?;
        v["chat"] = c.clone();
        v["op"] = json!("chat_preview");
        assert!(super::super::run(dir, v.clone()).is_err());
        v["graph"] = json!(false);
        v["link"] = json!({"kind":"task","bot":"A","task":"one","revision":"v"});
        let preview = super::super::run(dir, v.clone())?;
        assert!(!preview["input"].as_str().unwrap().contains("render"));
        assert!(validate(&db, &v, "B").is_err());
        db.execute("INSERT INTO chat_turn(request,chat,prompt,created,status,revision,digest,attachments) VALUES('req',?,?,1,'starting',0,'h',?)",params![c.as_str(),seal("test")?,seal("[]")?])?;
        db.execute(
            "INSERT INTO flow_run VALUES('req',?,NULL)",
            [seal(&v["link"].to_string())?],
        )?;
        assert!(guard(&db, "p", "r", &body, &json!({})).is_err());
        assert!(validate(&db, &v, "A").is_err());
        db.execute(
            "UPDATE chat_turn SET status='completed',answer=?",
            [seal("verified")?],
        )?;
        assert_eq!(runs(&db, "p", "r")?[0]["answer"], "verified");
        assert_eq!(runs(&db, "p", "other")?, json!([]));
        v["link"] = json!({"kind":"repos","repos":[{"name":"a/b","commit":"v1"}]});
        validate(&db, &v, "A")?;
        v["link"]["repos"][0]["commit"] = json!("stale");
        assert!(validate(&db, &v, "A").is_err());
        Ok(())
    }
}

pub(super) fn references(db: &Connection, v: &Value, prompt: &str) -> Result<Option<Value>> {
    let state = desk::load(db, field(v, "project", 128)?, field(v, "room", 128)?)?;
    let g = &state["body"]["graph"];
    let Some(nodes) = g["nodes"].as_array() else {
        return Ok(None);
    };
    let words = prompt
        .to_lowercase()
        .split(|c: char| !c.is_alphanumeric() && c != '_')
        .filter(|s| s.len() >= 3)
        .map(String::from)
        .take(80)
        .collect::<Vec<_>>();
    let mut ranked = vec![];
    for (i, n) in nodes.iter().enumerate() {
        let label = n[2]
            .as_str()
            .unwrap_or("")
            .trim_end_matches("()")
            .to_lowercase();
        let file = n[0].as_str().unwrap_or("").to_lowercase();
        let score: usize = words
            .iter()
            .map(|w| {
                if label == *w {
                    10
                } else if label.contains(w) {
                    3
                } else if file.contains(w) {
                    1
                } else {
                    0
                }
            })
            .sum();
        if score > 0 {
            ranked.push((std::cmp::Reverse(score), i))
        }
    }
    ranked.sort_unstable();
    let mut refs = vec![];
    for (_, i) in ranked.into_iter().take(5) {
        let mut links = vec![];
        for edge in g["edges"].as_array().into_iter().flatten() {
            let (Some(a), Some(z)) = (edge[0].as_u64(), edge[1].as_u64()) else {
                continue;
            };
            if a != i as u64 && z != i as u64 {
                continue;
            }
            let Some(peer) = nodes.get(if a == i as u64 {
                z as usize
            } else {
                a as usize
            }) else {
                continue;
            };
            links.push(json!([
                if a == i as u64 { "out" } else { "in" },
                edge[2],
                peer,
                edge[3]
            ]));
            if links.len() == 3 {
                break;
            }
        }
        let item = json!({"symbol":nodes[i],"links":links});
        if chat::safe_text(&item.to_string()).is_ok() && item.to_string().len() <= 1500 {
            refs.push(item)
        }
    }
    if refs.is_empty() {
        return Ok(None);
    }
    Ok(Some(
        json!({"graphSnapshot":g["hash"],"head":g["head"],"references":refs}),
    ))
}

pub(super) fn runs(db: &Connection, p: &str, r: &str) -> Result<Value> {
    let mut stmt=db.prepare("SELECT f.link,t.status,c.bot,c.model,t.created,f.finished,t.answer,t.request,t.reason FROM flow_run f JOIN chat_turn t ON f.request=t.request JOIN chat c ON t.chat=c.id WHERE c.project=? AND c.room=? ORDER BY (f.finished IS NULL) DESC,t.rowid DESC LIMIT 150")?;
    let mut rows = stmt.query(params![p, r])?;
    let mut out = vec![];
    while let Some(x) = rows.next()? {
        let link: Value = serde_json::from_str(&read(x.get(0)?)?)?;
        let answer = x
            .get::<_, Option<Vec<u8>>>(6)?
            .map(read)
            .transpose()?
            .unwrap_or_default();
        out.push(json!({"link":link,"status":x.get::<_,String>(1)?,"bot":x.get::<_,String>(2)?,"model":x.get::<_,String>(3)?,"start":x.get::<_,i64>(4)?,"end":x.get::<_,Option<i64>>(5)?,"answer":answer.chars().take(4000).collect::<String>(),"id":x.get::<_,String>(7)?,"reason":x.get::<_,Option<String>>(8)?}))
    }
    Ok(json!(out))
}
fn busy(db: &Connection, p: &str, r: &str) -> Result<Vec<Value>> {
    let mut stmt=db.prepare("SELECT f.link FROM flow_run f JOIN chat_turn t ON f.request=t.request JOIN chat c ON t.chat=c.id WHERE c.project=? AND c.room=? AND t.status IN ('starting','running')")?;
    let mut rows = stmt.query(params![p, r])?;
    let mut out = vec![];
    while let Some(row) = rows.next()? {
        out.push(serde_json::from_str(&read(row.get(0)?)?)?)
    }
    Ok(out)
}
pub(super) fn guard(db: &Connection, p: &str, r: &str, old: &Value, new: &Value) -> Result<()> {
    for link in busy(db, p, r)? {
        if let Some(id) = link["task"].as_str() {
            let get = |v: &Value| {
                v["tasks"]
                    .as_array()
                    .and_then(|a| a.iter().find(|t| t["id"] == id))
                    .cloned()
            };
            if get(old) != get(new) {
                return Err("Việc đang có lượt AI chạy. Chờ hoàn tất hoặc dừng trong chat.".into());
            }
        }
    }
    Ok(())
}
pub(super) fn validate(db: &Connection, v: &Value, bot: &str) -> Result<()> {
    let link = &v["link"];
    if link.is_null() {
        return Ok(());
    }
    if link.to_string().len() > 4096 {
        return Err("Liên kết quá lớn.".into());
    }
    let p = field(v, "project", 128)?;
    let r = field(v, "room", 128)?;
    let current = desk::load(db, p, r)?;
    let b = &current["body"];
    match field(link, "kind", 12)? {
        "task" | "review" => {
            let task = field(link, "task", 64)?;
            let t = b["tasks"]
                .as_array()
                .and_then(|a| a.iter().find(|t| t["id"] == task))
                .ok_or("Không tìm thấy việc.")?;
            if t["until"].as_i64().unwrap_or(0) <= now_ms()
                || link["revision"] != current["revision"]
            {
                return Err("Bảng đã đổi hoặc quá hạn. Mở lại bản giao.".into());
            }
            let valid = if link["kind"] == "review" {
                t["status"] == "review"
                    && t["reviewers"]
                        .as_array()
                        .is_some_and(|a| a.iter().any(|x| x == bot))
            } else {
                t["bot"] == bot && matches!(t["status"].as_str(), Some("sent" | "ack" | "work"))
            };
            if !valid
                || !db.query_row(
                    "SELECT EXISTS(SELECT 1 FROM scope WHERE project=? AND room=? AND bot=?)",
                    params![p, r, bot],
                    |row| row.get::<_, bool>(0),
                )?
            {
                return Err("Sai người nhận, trạng thái hoặc quyền phòng.".into());
            }
            if busy(db, p, r)?.iter().any(|l| {
                l["task"] == task
                    && l["kind"] == link["kind"]
                    && (l["kind"] == "task" || l["bot"] == bot)
            }) {
                return Err("Đã giao lượt này.".into());
            }
            if link["bot"] != bot {
                return Err("Sai bot.".into());
            }
        }
        "repos" => {
            for row in link["repos"]
                .as_array()
                .filter(|a| !a.is_empty() && a.len() <= 5)
                .ok_or("Chọn 1–5 repo.")?
            {
                let name = field(row, "name", 141)?;
                if !b["repos"].as_array().is_some_and(|a| {
                    a.iter().any(|x| {
                        x["name"] == name
                            && x["commit"] == row["commit"]
                            && x["date"] == row["date"]
                    })
                }) {
                    return Err("Repo đã đổi. Hãy tạo lại nháp.".into());
                }
            }
        }
        _ => return Err("Không hỗ trợ liên kết.".into()),
    }
    Ok(())
}

pub(super) fn git(path: &str, v: &Value) -> Result<Value> {
    let repo = crate::nearest_repo(Path::new(path)).ok_or("Cần repo Git.")?;
    let root = repo.to_str().ok_or("Đường dẫn không hợp lệ.")?;
    let exec = |args: &[&str]| {
        let mut options = vec![
            "--no-optional-locks",
            "-c",
            "core.fsmonitor=false",
            "-c",
            "core.hooksPath=NUL",
        ];
        options.extend(args);
        crate::run_git(root, &options)
    };
    let sha = exec(&["rev-parse", "--verify", "HEAD"])?;
    let sha = sha.trim();
    if !matches!(sha.len(), 40 | 64) || !sha.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("Không xác định được HEAD.".into());
    }
    if v["op"] == "desk_tree" {
        let suffix = field(v, "suffix", 48)?;
        if !suffix
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-_".contains(&c))
        {
            return Err("Tên chỉ gồm chữ Latin, số, - và _.".into());
        }
        let branch = format!("codex/{suffix}");
        let target = repo.parent().ok_or("Thiếu thư mục cha.")?.join(format!(
            "{}-{suffix}",
            repo.file_name().ok_or("Thiếu tên")?.to_string_lossy()
        ));
        if target.try_exists()? {
            return Err("Đường dẫn đã tồn tại.".into());
        }
        let dest = target.to_str().ok_or("Đường dẫn không hợp lệ")?;
        let plan = json!({"branch":branch,"path":dest,"head":sha});
        if v["approved"].is_null() {
            return Ok(plan);
        }
        if v["approved"] != plan {
            return Err("HEAD hoặc đích đã thay đổi.".into());
        }
        exec(&["worktree", "add", "-b", &branch, "--", dest, sha])?;
        return Ok(plan);
    }
    let base = v["base"].as_str().unwrap_or(sha);
    if base.len() != sha.len() || !base.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("Sai commit gốc.".into());
    }
    let changes = exec(&[
        "-c",
        "core.quotePath=false",
        "diff",
        "--no-ext-diff",
        "--no-textconv",
        "--no-renames",
        "--numstat",
        base,
        "--",
    ])?;
    let extra = exec(&[
        "-c",
        "core.quotePath=false",
        "ls-files",
        "--others",
        "--exclude-standard",
        "--directory",
        "--",
    ])?;
    let lines = changes
        .lines()
        .chain(extra.lines())
        .take(501)
        .collect::<Vec<_>>();
    Ok(
        json!({"head":sha,"base":base,"files":lines.iter().take(500).collect::<Vec<_>>(),"truncated":lines.len()>500}),
    )
}
