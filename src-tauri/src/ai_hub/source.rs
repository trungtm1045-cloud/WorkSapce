use super::*;
use std::sync::atomic::{AtomicU64, Ordering};
static GENERATION: AtomicU64 = AtomicU64::new(0);
static GRAPH_LOCK: std::sync::Mutex<()> = std::sync::Mutex::new(());
use std::{
    collections::{BTreeMap, HashMap},
    io::Read,
    os::windows::{fs::MetadataExt, process::CommandExt},
    process::{Command, Stdio},
    time::Instant,
};
fn allowed(name: &str) -> bool {
    let s = name.to_lowercase();
    !s.starts_with('.')
        && ![
            "node_modules",
            "vendor",
            "dist",
            "bin",
            "obj",
            "build",
            "target",
            "out",
            "coverage",
            "packages",
            "graphify-out",
            "logs",
            "data",
            "backup",
            "venv",
            "generated",
        ]
        .contains(&s.as_str())
        && ![
            "credential",
            "password",
            "secret",
            "private",
            "token",
            "connectionstring",
            "appsettings",
            "id_rsa",
            "apikey",
            "config.",
            "keyring",
            ".min.",
        ]
        .iter()
        .any(|k| s.contains(k))
}
fn walk(
    base: &Path,
    path: &Path,
    files: &mut Vec<String>,
    budget: &mut usize,
    depth: usize,
) -> Result<()> {
    if depth > 18 {
        return Ok(());
    }
    for entry in fs::read_dir(path)? {
        if *budget == 0 || files.len() >= 2500 {
            return Err("Vượt giới hạn 2500 tệp hoặc 20000 mục. Hãy chọn dự án con.".into());
        }
        *budget -= 1;
        let entry = entry?;
        let p = entry.path();
        let Ok(name) = entry.file_name().into_string() else {
            continue;
        };
        if !allowed(&name) {
            continue;
        }
        let m = entry.metadata()?;
        if m.file_attributes() & 1024 != 0 {
            continue;
        }
        if m.is_dir() {
            walk(base, &p, files, budget, depth + 1)?
        } else if m.is_file()
            && m.len() <= 512 * 1024
            && matches!(
                p.extension().and_then(|e| e.to_str()),
                Some(
                    "rs" | "cs"
                        | "js"
                        | "ts"
                        | "java"
                        | "kt"
                        | "tsx"
                        | "jsx"
                        | "vue"
                        | "go"
                        | "py"
                        | "cpp"
                        | "c"
                        | "h"
                        | "php"
                        | "rb"
                        | "sql"
                        | "ps1"
                        | "md"
                        | "swift"
                        | "dart"
                        | "html"
                        | "css"
                )
            )
        {
            files.push(p.strip_prefix(base)?.to_string_lossy().replace('\\', "/"))
        }
    }
    Ok(())
}
fn cli() -> Result<PathBuf> {
    let dir = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Thiếu LocalAppData")?)
        .join("WorkSpace-Graphify/venv/Scripts");
    Ok(dir.join("graphify.exe"))
}
// Keep a single bounded, encrypted AST cache in memory. Never restore CLI
// configuration, scripts, or output files supplied by the project.
static AST: std::sync::Mutex<Option<(String, Vec<u8>)>> = std::sync::Mutex::new(None);
pub(super) fn forget() {
    if let Ok(mut cache) = AST.lock() {
        *cache = None
    }
}
fn valid_part(s: &str) -> bool {
    !s.is_empty()
        && s.len() < 130
        && !s.starts_with('.')
        && s.bytes()
            .all(|c| c.is_ascii_alphanumeric() || b".-_".contains(&c))
}
fn restore_ast(dir: &Path, key: &str) -> Result<usize> {
    let cache = AST.lock().map_err(|_| "Cache bận")?;
    let Some((k, bytes)) = cache.as_ref() else {
        return Ok(0);
    };
    if k != key {
        return Ok(0);
    }
    let entries: Vec<(String, String, String)> = serde_json::from_str(&read(bytes.clone())?)?;
    for (ns, name, body) in &entries {
        if !valid_part(ns) || !valid_part(name) || !name.ends_with(".json") {
            return Err("Sai tên cache.".into());
        }
        fs::create_dir_all(dir.join(ns))?;
        fs::write(dir.join(ns).join(name), body)?;
    }
    Ok(entries.len())
}
fn save_ast(dir: &Path, key: &str) -> Result<()> {
    let mut entries = vec![];
    let mut size = 0;
    for ns in fs::read_dir(dir)? {
        let ns = ns?;
        if !ns.file_type()?.is_dir() {
            continue;
        }
        for f in fs::read_dir(ns.path())? {
            let f = f?;
            if !f.file_type()?.is_file() || f.path().extension().is_none_or(|x| x != "json") {
                continue;
            }
            size += f.metadata()?.len();
            if size > 12_000_000 || entries.len() >= 1000 {
                break;
            }
            entries.push((
                ns.file_name().to_string_lossy().to_string(),
                f.file_name().to_string_lossy().to_string(),
                fs::read_to_string(f.path())?,
            ))
        }
    }
    *AST.lock().map_err(|_| "Cache bận")? =
        Some((key.into(), seal(&serde_json::to_string(&entries)?)?));
    Ok(())
}
fn graph(files: &BTreeMap<String, String>, generation: u64, key: &str) -> Result<Value> {
    let tmp = tempfile::tempdir()?;
    let ast = tmp.path().join("graphify-out/cache/ast");
    let reused = restore_ast(&ast, key).unwrap_or(0);
    for (name, text) in files {
        let dst = tmp.path().join(name);
        fs::create_dir_all(dst.parent().ok_or("Thiếu thư mục")?)?;
        fs::write(dst, text)?;
    }
    let exe = cli()?;
    let sys = std::env::var_os("SystemRoot").ok_or("Thiếu Windows")?;
    let mut child = Command::new(&exe)
        .args(["extract", ".", "--code-only"])
        .current_dir(tmp.path())
        .env_clear()
        .env("SystemRoot", &sys)
        .env("PATH", PathBuf::from(&sys).join("System32"))
        .env("TEMP", tmp.path())
        .env("TMP", tmp.path())
        .env("USERPROFILE", tmp.path())
        .env("HOME", tmp.path())
        .env("PYTHONUTF8", "1")
        .env("PYTHONSAFEPATH", "1")
        .env("GRAPHIFY_BACKEND", "none")
        .env("GRAPHIFY_QUERY_LOG_DISABLE", "1")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .creation_flags(0x08000000)
        .spawn()?;
    let start = Instant::now();
    loop {
        if let Some(status) = child.try_wait()? {
            if !status.success() {
                return Err("Graphify không tạo được đồ thị. Thử nhóm tệp nhỏ hơn.".into());
            }
            break;
        }
        if GENERATION.load(Ordering::SeqCst) != generation {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Đã hủy quét, giữ đồ thị cũ.".into());
        }
        if start.elapsed() > Duration::from_secs(90) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Graphify quá 90 giây.".into());
        }
        std::thread::sleep(Duration::from_millis(100));
    }
    let raw: Value = serde_json::from_reader(
        fs::File::open(tmp.path().join("graphify-out/graph.json"))?.take(24_000_000),
    )?;
    let mut map = HashMap::new();
    let mut nodes = vec![];
    for n in raw["nodes"].as_array().ok_or("Sai định dạng Graphify.")? {
        let path = n["source_file"].as_str().unwrap_or("").replace('\\', "/");
        if !files.contains_key(&path) {
            continue;
        }
        let label = field(n, "label", 2048)?
            .chars()
            .take(150)
            .collect::<String>();
        map.insert(field(n, "id", 4096)?, nodes.len());
        nodes.push(json!([path, n["source_location"], label]));
    }
    if nodes.is_empty() {
        return Err("Không có symbol hợp lệ. Dùng tìm văn bản.".into());
    }
    let mut edges = vec![];
    for e in raw["links"].as_array().ok_or("Thiếu liên kết")? {
        if let (Some(a), Some(b)) = (
            map.get(e["source"].as_str().unwrap_or("")),
            map.get(e["target"].as_str().unwrap_or("")),
        ) {
            edges.push(json!([a, b, e["relation"], e["confidence"]]));
        }
    }
    let _ = save_ast(&ast, key);
    Ok(
        json!({"nodes":nodes,"edges":edges,"version":raw["graph"]["graphify_version"],"cacheEntries":reused}),
    )
}
pub(super) fn run(base: &Path, v: &Value) -> Result<Value> {
    if v["op"] == "desk_cancel" {
        GENERATION.fetch_add(1, Ordering::SeqCst);
        return Ok(Value::Null);
    }
    let generation = GENERATION.load(Ordering::SeqCst);
    let _guard = if v["op"] == "desk_graph" {
        Some(
            GRAPH_LOCK
                .try_lock()
                .map_err(|_| "Đang lập một đồ thị khác.")?,
        )
    } else {
        None
    };
    let mut names = vec![];
    walk(base, base, &mut names, &mut 20000, 0)?;
    names.sort();
    let op = &v["op"];
    if op == "desk_files" {
        return Ok(json!({"files":names,"installed":cli()?.is_file()}));
    }
    let mut files = BTreeMap::new();
    let mut size = 0;
    let picks = v["files"]
        .as_array()
        .filter(|a| !a.is_empty() && a.len() <= 500)
        .ok_or("Chọn 1–500 file.")?;
    for k in picks {
        let s = k.as_str().ok_or("Sai tên tệp.")?;
        if names.binary_search_by(|n| n.as_str().cmp(s)).is_err() {
            return Err("Tệp ngoài phạm vi hoặc đã thay đổi.".into());
        }
        let path = base.join(s);
        if !path.canonicalize()?.starts_with(base) {
            return Err("Đường dẫn ngoài dự án.".into());
        }
        let mut text = String::new();
        fs::File::open(path)?
            .take(524289)
            .read_to_string(&mut text)?;
        size += text.len();
        if size > 12_000_000 || text.len() > 524288 || text.contains('\0') {
            return Err("Chỉ chọn văn bản UTF-8, tối đa 12 MB.".into());
        }
        files.insert(s.to_string(), text);
    }
    if op == "desk_find" {
        let term = field(v, "term", 120)?.to_lowercase();
        let mut hits = vec![];
        for (path, text) in files {
            for (i, line) in text.lines().enumerate() {
                if line.to_lowercase().contains(&term) {
                    hits.push(json!([
                        path,
                        i + 1,
                        line.trim().chars().take(180).collect::<String>()
                    ]));
                    if hits.len() == 100 {
                        return Ok(json!(hits));
                    }
                }
            }
        }
        return Ok(json!(hits));
    }
    if op != "desk_graph" {
        return Err("Thao tác không hợp lệ.".into());
    }
    let key = digest(
        json!([
            base,
            v["project"],
            v["room"],
            files.keys().collect::<Vec<_>>()
        ])
        .to_string(),
    );
    let hash = digest(serde_json::to_vec(&files)?);
    let head = crate::run_git(&base.to_string_lossy(), &["rev-parse", "HEAD"])
        .ok()
        .map(|s| s.trim().to_string());
    if v["previous"] == hash && v["head"] == json!(head) {
        return Ok(json!({"same":true}));
    }
    let mut g = graph(&files, generation, &key)?;
    if GENERATION.load(Ordering::SeqCst) != generation {
        return Err("Đã hủy lập đồ thị.".into());
    }
    g["hash"] = json!(hash);
    g["head"] = json!(head);
    g["files"] = json!(picks);
    g["time"] = json!(crate::now_ms());
    Ok(g)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn scope() -> Result<()> {
        let d = tempfile::tempdir()?;
        for f in [
            "a.rs",
            "secret.rs",
            ".env",
            "notes.md",
            "credentials.js",
            "a.min.js",
            "x.zip",
        ] {
            fs::write(d.path().join(f), "needle")?
        }
        let b = d.path().canonicalize()?;
        assert_eq!(
            run(&b, &json!({"op":"desk_files"}))?["files"],
            json!(["a.rs", "notes.md"])
        );
        assert!(run(
            &b,
            &json!({"op":"desk_find","files":["../a.rs"],"term":"needle"})
        )
        .is_err());
        assert_eq!(
            run(
                &b,
                &json!({"op":"desk_find","files":["notes.md"],"term":"needle"})
            )?[0][1],
            1
        );
        Ok(())
    }
    #[test]
    #[ignore = "Requires local Graphify"]
    fn workspace_graph() -> Result<()> {
        let base = Path::new(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .unwrap()
            .canonicalize()?;
        let d = tempfile::tempdir()?;
        let db = open(d.path())?;
        let path = base.to_string_lossy();
        let project = crate::stable_id(&path);
        db.execute(
            "INSERT INTO room VALUES(?,'room',?)",
            params![project, seal("Offline")?],
        )?;
        let mut v = json!({"op":"desk_graph","revision":"","project":project,"path":path,"room":"room",
            "files":["ui/ai-desk.js","src-tauri/src/ai_hub/desk.rs","src-tauri/src/ai_hub/desk.sql","build-release.ps1"]});
        let start = Instant::now();
        let g = desk::run(d.path(), &v)?;
        println!(
            "Graphify {} nodes {} edges {} ms {} bytes {}",
            g["version"],
            g["nodes"].as_array().unwrap().len(),
            g["edges"].as_array().unwrap().len(),
            start.elapsed().as_millis(),
            g.to_string().len()
        );
        assert!(g["head"].as_str().is_some_and(|s| s.len() == 40));
        v["previous"] = g["hash"].clone();
        v["head"] = g["head"].clone();
        assert_eq!(desk::run(d.path(), &v)?["same"], true);
        v["op"] = json!("desk_save");
        v["body"] = json!({"graph":g,"tasks":[]});
        desk::run(d.path(), &v)?;
        v["op"] = json!("desk_load");
        assert_eq!(desk::run(d.path(), &v)?["body"]["graph"]["hash"], g["hash"]);
        Ok(())
    }
    #[test]
    #[ignore = "Requires local Graphify"]
    fn real_graph() -> Result<()> {
        let mut f = BTreeMap::new();
        for (name, s) in [
            (
                "sample.js",
                "function ping(){return pong()} function pong(){return 42}",
            ),
            (
                "Test.cs",
                "class Sample { public int Value() {return 42;} }",
            ),
            ("lib.rs", "pub fn value()->u32 {42}"),
            ("demo.ps1", "function Get-Example { return 42 }"),
            ("demo.sql", "select 42"),
        ] {
            f.insert(name.into(), s.into());
        }
        let g = graph(&f, GENERATION.load(Ordering::SeqCst), "sample")?;
        f.insert("lib.rs".into(), "pub fn changed()->u32 {9}".into());
        let changed = graph(&f, GENERATION.load(Ordering::SeqCst), "sample")?;
        println!("AST entries restored {}", changed["cacheEntries"]);
        assert!(changed["nodes"].to_string().contains("changed"));
        println!("{}", g["nodes"]);
        assert!(g["edges"]
            .as_array()
            .unwrap()
            .iter()
            .any(|e| e[2] == "calls"));
        Ok(())
    }
}
