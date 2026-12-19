use super::*;
use std::io::Read;
fn evidence(v: &Value) -> Result<Value> {
    let name = field(v, "repo", 141)?;
    if name.split('/').count() != 2
        || name.split('/').any(|s| {
            s.trim_matches('.').is_empty()
                || !s
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || b"._-".contains(&c))
        })
    {
        return Err("Sai repo GitHub".into());
    }
    let client = reqwest::blocking::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(15))
        .user_agent("WorkSpace-Hub/1.1")
        .build()?;
    let get = |suffix: &str| -> Result<Value> {
        let r = client
            .get(format!("https://api.github.com/repos/{name}{suffix}"))
            .send()?
            .error_for_status()?;
        Ok(serde_json::from_reader(r.take(2_000_000))?)
    };
    let meta = get("")?;
    let head = get("/commits/HEAD")?;
    let sha = field(&head, "sha", 64)?;
    if !sha.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("Sai commit".into());
    }
    let tree = get(&format!("/git/trees/{sha}"))?;
    let names = tree["tree"]
        .as_array()
        .ok_or("Thiếu cây Git")?
        .iter()
        .filter_map(|n| n["path"].as_str())
        .map(str::to_lowercase)
        .collect::<Vec<_>>();
    Ok(
        json!({"checked":crate::now_ms(),"date":meta["pushed_at"],"stars":meta["stargazers_count"],"lang":meta["language"],"archived":meta["archived"],"fork":meta["fork"],"license":meta["license"]["spdx_id"],"commit":sha,"docs":names.iter().any(|x|x.starts_with("readme")||x=="docs"),"tests":names.iter().any(|x|x=="tests"||x=="test"||x=="__tests__")}),
    )
}
fn search(v: &Value) -> Result<Value> {
    let term = field(v, "query", 90)?;
    if !term
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || b" +.#-_/".contains(&b))
    {
        return Err("Chỉ nhập từ khóa công khai.".into());
    }
    let mut q = format!("{} fork:false", term);
    for key in ["language", "license", "pushed"] {
        if let Some(s) = v[key].as_str().filter(|s| !s.is_empty()) {
            if s.len() > 30
                || !s
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"+.#->".contains(&b))
            {
                return Err("Bộ lọc không hợp lệ.".into());
            }
            q.push_str(&format!(" {key}:{s}"));
        }
    }
    let page = v["page"].as_u64().unwrap_or(1).clamp(1, 30);
    let count = v["count"].as_u64().unwrap_or(10).clamp(1, 30);
    let client = reqwest::blocking::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(18))
        .user_agent("WorkSpace-Hub/1.1")
        .build()?;
    let url = reqwest::Url::parse_with_params(
        "https://api.github.com/search/repositories",
        [
            ("q", q),
            ("page", page.to_string()),
            ("per_page", count.to_string()),
        ],
    )?;
    let response = client.get(url).send()?;
    if !response.status().is_success() {
        return Err(format!(
            "GitHub {}. Giữ nguyên danh mục, thử lại trang {page} sau.",
            response.status()
        )
        .into());
    }
    let data: Value = serde_json::from_reader(response.take(2_000_000))?;
    let items=data["items"].as_array().ok_or("Thiếu danh sách GitHub")?.iter().map(|r|json!({
 "name":r["full_name"],"stars":r["stargazers_count"],"lang":r["language"],"license":r["license"]["spdx_id"],"date":r["pushed_at"],"archived":r["archived"],"fork":r["fork"],"description":r["description"].as_str().unwrap_or("").chars().take(300).collect::<String>(),"checked":crate::now_ms()
 })).collect::<Vec<_>>();
    Ok(json!(items))
}
pub(super) fn load(db: &Connection, p: &str, r: &str) -> Result<Value> {
    let row = db
        .query_row(
            "SELECT revision,body FROM desk WHERE project=? AND room=?",
            params![p, r],
            |r| Ok((r.get::<_, String>(0)?, r.get::<_, Vec<u8>>(1)?)),
        )
        .optional()?;
    if let Some((rev, b)) = row {
        return Ok(json!({"revision":rev,"body":serde_json::from_str::<Value>(&read(b)?)?}));
    }
    Ok(json!({"revision":"","body":{}}))
}
fn active(t: &Value) -> bool {
    !matches!(
        t["status"].as_str(),
        Some("draft" | "ready" | "done" | "cancelled")
    )
}
fn paths(t: &Value) -> Result<Vec<String>> {
    let mut result = vec![];
    for path in t["paths"].as_str().unwrap_or("").lines() {
        let path = path.trim().replace('\\', "/").to_lowercase();
        if path.is_empty() {
            continue;
        }
        if path.contains([':', '*', '?'])
            || path
                .split('/')
                .any(|s| s.is_empty() || s == "." || s == ".." || s.ends_with(['.', ' ']))
        {
            return Err("Cần đường dẫn tương đối từ gốc Git, mỗi dòng một file.".into());
        }
        result.push(path)
    }
    Ok(result)
}
fn conflicts(first: &Value, second: &Value) -> Result<bool> {
    let a = paths(first)?;
    let b = paths(second)?;
    if a.is_empty() || b.is_empty() {
        return Ok(true);
    }
    if a.iter().chain(&b).any(|s| {
        [
            "lock",
            "migration",
            "openapi",
            "swagger",
            "contract",
            ".proto",
            "/api/",
            "api/",
        ]
        .iter()
        .any(|k| s.contains(k))
    }) {
        return Ok(true);
    }
    Ok(a.iter().any(|x| {
        b.iter()
            .any(|y| x == y || x.starts_with(&format!("{y}/")) || y.starts_with(&format!("{x}/")))
    }))
}
fn validate_board(
    db: &Connection,
    p: &str,
    r: &str,
    old: &Value,
    b: &Value,
    root: &str,
) -> Result<()> {
    let tasks = b["tasks"].as_array().ok_or("Thiếu danh sách việc.")?;
    if tasks.len() > 500 {
        return Err("Tối đa 500 công việc mỗi phòng.".into());
    }
    let mut ids = std::collections::HashSet::new();
    let mut writer = false;
    for t in tasks {
        let key = field(t, "id", 64)?;
        if !ids.insert(key) {
            return Err("Trùng mã việc.".into());
        }
        field(t, "title", 500)?;
        if t["write"] == true {
            paths(t)?;
        }
        if !matches!(
            t["status"].as_str(),
            Some(
                "draft"
                    | "ready"
                    | "sent"
                    | "ack"
                    | "work"
                    | "review"
                    | "verify"
                    | "done"
                    | "blocked"
                    | "waiting"
                    | "cancelled"
            )
        ) {
            return Err("Sai trạng thái.".into());
        }
        if t["reviewers"]
            .as_array()
            .is_some_and(|a| a.contains(&t["bot"]))
        {
            return Err("Cần reviewer độc lập.".into());
        }
        for dep in t["deps"].as_array().ok_or("Thiếu phụ thuộc.")? {
            let d = dep.as_str().ok_or("Sai mã phụ thuộc")?;
            if d == key || !ids.contains(d) {
                return Err("Phụ thuộc phải là việc đã tạo trước.".into());
            }
            if active(t) && !tasks.iter().any(|x| x["id"] == d && x["status"] == "done") {
                return Err("Chưa hoàn tất việc phụ thuộc.".into());
            }
        }
        if !active(t) {
            continue;
        }
        if t["write"] == true {
            if writer {
                return Err("Đã có một việc ghi trong worktree.".into());
            }
            writer = true;
        }
        if !old["tasks"].as_array().is_some_and(|a| a.contains(t)) {
            for bot in
                std::iter::once(&t["bot"]).chain(t["reviewers"].as_array().into_iter().flatten())
            {
                let bot = bot.as_str().ok_or("Chưa chọn bot.")?;
                let account:String=db.query_row("SELECT a.id FROM scope s JOIN account a ON a.id=s.account WHERE s.project=? AND s.room=? AND s.bot=? AND a.enabled=1 AND (a.auth='manual' OR a.checked IS NOT NULL)",params![p,r,bot],|row|row.get(0)).map_err(|_|"Bot chưa được cấp quyền phòng hoặc đã ngắt.")?;
                let provider: String = db.query_row(
                    "SELECT provider FROM account WHERE id=?",
                    [&account],
                    |row| row.get(0),
                )?;
                if provider == "claude" && !claude::ready(&account) {
                    return Err("API đã ngắt.".into());
                }
            }
        }
    }
    if writer {
        let mut stmt = db.prepare("SELECT body FROM desk WHERE NOT(project=? AND room=?)")?;
        let mut rows = stmt.query(params![p, r])?;
        while let Some(row) = rows.next()? {
            let other: Value = serde_json::from_str(&read(row.get(0)?)?)?;
            for other_task in other["tasks"]
                .as_array()
                .into_iter()
                .flatten()
                .filter(|x| active(x) && x["write"] == true)
            {
                if other["root"] == root {
                    return Err("Worktree đang có việc ghi ở phòng khác.".into());
                }
                if other["common"] == b["common"] {
                    for task in tasks.iter().filter(|x| active(x) && x["write"] == true) {
                        if conflicts(task, other_task)? {
                            return Err("Trùng phạm vi hoặc có file dùng chung giữa các worktree. Hãy kiểm tra việc ghi đang mở.".into());
                        }
                    }
                }
            }
        }
    }
    Ok(())
}
pub(super) fn run(dir: &Path, v: &Value) -> Result<Value> {
    let p = field(v, "project", 128)?;
    let r = field(v, "room", 64)?;
    let op = field(v, "op", 32)?;
    let path = field(v, "path", 4096)?;
    if crate::stable_id(path) != p {
        return Err("Sai đường dẫn dự án.".into());
    }
    let base = fs::canonicalize(path)?;
    let worktree = crate::nearest_repo(&base);
    let root = worktree.unwrap_or(&base).to_string_lossy().to_lowercase();
    let common = if op == "desk_save"
        && worktree.is_some()
        && v["body"]["tasks"]
            .as_array()
            .is_some_and(|a| a.iter().any(|t| active(t) && t["write"] == true))
    {
        let git = crate::run_git(
            path,
            &["rev-parse", "--path-format=absolute", "--git-common-dir"],
        )?;
        fs::canonicalize(git.trim())?
            .to_string_lossy()
            .to_lowercase()
    } else {
        root.clone()
    };
    let _guard = STORAGE.lock().map_err(|_| "Kho đang bận.")?;
    let mut db = open(dir)?;
    db.query_row(
        "SELECT 1 FROM room WHERE project=? AND id=?",
        params![p, r],
        |_| Ok(()),
    )?;
    if op == "desk_load" {
        chat::recover(&db)?;
        let mut state = load(&db, p, r)?;
        state["runs"] = flow::runs(&db, p, r)?;
        return Ok(state);
    }
    if op == "desk_runs" {
        return flow::runs(&db, p, r);
    }
    let prev = load(&db, p, r)?;
    if prev["revision"] != v["revision"] {
        return Err("Phòng đã thay đổi. Mở lại để tải bản mới.".into());
    }
    if op == "desk_save" {
        let mut b = v["body"].clone();
        if !b.is_object() || b.to_string().len() > 4_000_000 {
            return Err("Bảng vượt giới hạn 4 MB.".into());
        }
        if prev["body"]["root"].as_str().is_some_and(|x| x != root)
            && prev["body"]["tasks"]
                .as_array()
                .is_some_and(|a| a.iter().any(active))
        {
            return Err("Worktree đã đổi khi còn việc đang giao.".into());
        }
        b["root"] = json!(root);
        b["common"] = json!(common);
        let tx = db.transaction()?;
        flow::guard(&tx, p, r, &prev["body"], &b)?;
        validate_board(&tx, p, r, &prev["body"], &b, &root)?;
        let rev = id();
        tx.execute(
            "INSERT OR REPLACE INTO desk VALUES(?,?,?,?)",
            params![p, r, rev, seal(&b.to_string())?],
        )?;
        tx.commit()?;
        if b["graph"].is_null() && !prev["body"]["graph"].is_null() {
            source::forget()
        }
        let _ = snapshots::daily(dir, &db);
        return Ok(json!({"revision":rev}));
    }
    drop(db);
    drop(_guard);
    if matches!(op, "desk_diff" | "desk_tree") {
        return flow::git(path, v);
    }
    if op == "desk_search" {
        return search(v);
    }
    if op == "desk_evidence" {
        return evidence(v);
    }
    source::run(&base, v)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn worktree_file_guard() -> Result<()> {
        let a = json!({"paths":"src/One.cs"});
        assert!(conflicts(&a, &json!({"paths":"src\\one.cs"}))?);
        assert!(conflicts(&a, &json!({"paths":"package-lock.json"}))?);
        assert!(conflicts(&a, &json!({"paths":""}))?);
        assert!(!conflicts(&a, &json!({"paths":"src/two.cs"}))?);
        assert!(paths(&json!({"paths":"../other"})).is_err());
        Ok(())
    }
    #[test]
    fn linked_worktrees() -> Result<()> {
        let d = tempfile::tempdir()?;
        let repo = d.path().join("repo");
        fs::create_dir(&repo)?;
        let repo = repo.to_string_lossy();
        crate::run_git(&repo, &["init", "-q"])?;
        crate::run_git(
            &repo,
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
        let second = d.path().join("side");
        let second = second.to_string_lossy();
        crate::run_git(&repo, &["worktree", "add", "--detach", &second])?;
        let db = open(d.path())?;
        db.execute("UPDATE account SET checked=1 WHERE id='A'", [])?;
        let input = |path: &str| -> Result<Value> {
            let p = crate::stable_id(path);
            db.execute(
                "INSERT INTO room VALUES(?,'r',?)",
                params![p, seal("sample")?],
            )?;
            db.execute("INSERT INTO scope VALUES(?,'r','A','A','read_memo')", [&p])?;
            Ok(
                json!({"op":"desk_save","project":p,"path":path,"room":"r","revision":"","body":{"tasks":[{"id":"1","bot":"A","title":"sample","status":"sent","deps":[],"write":true,"paths":"src/a.rs"}]}}),
            )
        };
        run(d.path(), &input(&repo)?)?;
        let mut v = input(&second)?;
        assert!(run(d.path(), &v).is_err());
        v["body"]["tasks"][0]["paths"] = json!("src/b.rs");
        v["revision"] = run(d.path(), &v)?["revision"].clone();
        db.execute("DELETE FROM scope", [])?;
        v["body"]["tasks"][0]["status"] = json!("work");
        assert!(run(d.path(), &v).is_err());
        v["body"]["tasks"][0]["status"] = json!("cancelled");
        run(d.path(), &v)?;
        Ok(())
    }
    #[test]
    fn board_isolation() -> Result<()> {
        let d = tempfile::tempdir()?;
        let path = d.path().to_string_lossy();
        let p = crate::stable_id(&path);
        let db = open(d.path())?;
        db.execute("UPDATE account SET checked=1 WHERE id='A'", [])?;
        for r in ["r", "s"] {
            db.execute("INSERT INTO room VALUES(?,?,?)", params![p, r, seal(r)?])?;
            db.execute(
                "INSERT INTO scope VALUES(?,?,'A','A','read_memo')",
                params![p, r],
            )?;
        }
        let task =
            json!({"id":"1","bot":"A","title":"demo","status":"sent","deps":[],"write":true});
        let mut v = json!({"op":"desk_save","project":p,"path":path,"room":"r","revision":"","body":{"tasks":[task]}});
        let rev = run(d.path(), &v)?;
        assert!(run(d.path(), &v).is_err());
        v["room"] = json!("s");
        assert!(run(d.path(), &v).is_err());
        v["room"] = json!("r");
        v["revision"] = rev["revision"].clone();
        v["body"]["tasks"][0]["deps"] = json!(["1"]);
        assert!(run(d.path(), &v).is_err());
        v["body"]["tasks"][0]["deps"] = json!([]);
        let mut task2 = task.clone();
        task2["id"] = json!("2");
        v["body"]["tasks"] = json!([task, task2]);
        assert!(run(d.path(), &v).is_err());
        v["body"]["tasks"][1]["write"] = json!(false);
        v["body"]["tasks"][1]["deps"] = json!(["1"]);
        assert!(run(d.path(), &v).is_err());
        v["body"]["tasks"][0]["status"] = json!("done");
        run(d.path(), &v)?;
        v["op"] = json!("desk_load");
        assert_eq!(run(d.path(), &v)?["body"]["tasks"][1]["id"], "2");
        Ok(())
    }
    #[test]
    #[ignore = "Public GitHub metadata only"]
    fn public_catalog() -> Result<()> {
        let rows = search(&json!({"query":"graphify","count":3}))?;
        assert!(!rows.as_array().unwrap().is_empty());
        let sample = evidence(&json!({"repo":"Graphify-Labs/graphify"}))?;
        assert!(sample["commit"].is_string());
        Ok(())
    }
}
