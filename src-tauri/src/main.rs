// WorkSpace - backend Tauri 2.
// Toàn bộ nghiệp vụ quét project, chạy/dừng process, đo tài nguyên, đọc Git,
// terminal PTY và cài toolchain gói gọn ở đây. Không dùng tokio; thread std + Mutex.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::collections::HashMap;
use std::fs;
use std::io::{BufRead, BufReader, Read, Write};
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use portable_pty::{native_pty_system, ChildKiller, CommandBuilder, PtySize};
use serde::{Deserialize, Serialize};
use sysinfo::{Pid, ProcessesToUpdate, System};
use tauri::{AppHandle, Emitter, Manager, State};

// ============================== Kiểu dữ liệu ==============================

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    id: String,
    name: String,
    path: String,
    /// dotnet | go | rust | react | next | node
    stack: String,
    stack_label: String,
    run_command: String,
    port: Option<u16>,
    git_branch: Option<String>,
    git_dirty: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RunInfo {
    id: String,
    pid: u32,
    started_at: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Metrics {
    id: String,
    pid: Option<u32>,
    cpu: Option<f32>,
    mem_mb: Option<f32>,
    uptime_sec: Option<u64>,
    alive: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct GitInfo {
    is_repo: bool,
    branch: Option<String>,
    dirty: Option<u32>,
    ahead: Option<u32>,
    behind: Option<u32>,
    last_commit: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ToolInfo {
    id: String,
    label: String,
    version: Option<String>,
    winget_id: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AppInfo {
    version: String,
    os: String,
}

// Trạng thái sống của một project đang chạy.
struct RunningProc {
    pid: u32,
    started_at: i64,
    /// Killer tách riêng để thread wait không giữ khoá khi kill.
    killer: Box<dyn ChildKiller + Send + Sync>,
}

// Trạng thái một tab PTY.
struct PtySession {
    writer: Box<dyn Write + Send>,
    killer: Box<dyn ChildKiller + Send + Sync>,
    master: Box<dyn portable_pty::MasterPty + Send>,
}

struct AppState {
    sys: System,
    running: HashMap<String, RunningProc>,
    ptys: HashMap<String, PtySession>,
}

impl AppState {
    fn new() -> Self {
        Self {
            sys: System::new(),
            running: HashMap::new(),
            ptys: HashMap::new(),
        }
    }
}

type SState<'a> = State<'a, Mutex<AppState>>;

// ============================== Tiện ích chung ==============================

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Hash ổn định từ path (FNV-1a 64-bit, hex 16 ký tự).
fn stable_id(path: &str) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in path.as_bytes() {
        hash ^= u64::from(*b);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{hash:016x}")
}

fn first_file(dir: &Path, name: &str) -> bool {
    dir.join(name).is_file()
}

/// Có file khớp mẫu đơn giản (chỉ hỗ trợ hậu tố *.ext) trong dir.

fn read_json_file(path: &Path) -> Option<serde_json::Value> {
    let text = fs::read_to_string(path).ok()?;
    serde_json::from_str(&text).ok()
}

fn text_contains(haystack: &str, needle: &str) -> bool {
    haystack.to_ascii_lowercase().contains(&needle.to_ascii_lowercase())
}

// ============================== Quét project ==============================

const SKIP_DIRS: &[&str] = &[
    "node_modules",
    "bin",
    "obj",
    "target",
    ".git",
    "dist",
    ".next",
    "vendor",
    ".vs",
];

fn detect_stack(dir: &Path) -> Option<(String, String, String)> {
    // (stack, stackLabel, manifest ghi chú)
    let mut has_csproj = false;
    let mut has_sln = false;
    let mut has_pkg = false;
    if let Ok(rd) = fs::read_dir(dir) {
        for e in rd.filter_map(Result::ok) {
            let name = e.file_name().to_string_lossy().to_lowercase();
            if name.ends_with(".csproj") {
                has_csproj = true;
            } else if name.ends_with(".sln") {
                has_sln = true;
            } else if name == "package.json" {
                has_pkg = true;
            }
        }
    }

    if has_csproj || has_sln {
        return Some(("dotnet".into(), ".NET".into(), "csproj/sln".into()));
    }
    if first_file(dir, "go.mod") {
        return Some(("go".into(), "Go".into(), "go.mod".into()));
    }
    if first_file(dir, "Cargo.toml") {
        return Some(("rust".into(), "Rust".into(), "Cargo.toml".into()));
    }
    if has_pkg {
        let pkg = read_json_file(&dir.join("package.json")).unwrap_or(serde_json::Value::Null);
        let deps_txt = format!(
            "{} {}",
            pkg.get("dependencies").map(|d| d.to_string()).unwrap_or_default(),
            pkg.get("devDependencies").map(|d| d.to_string()).unwrap_or_default()
        );
        let scripts_txt = pkg
            .get("scripts")
            .map(|s| s.to_string())
            .unwrap_or_default();

        if text_contains(&deps_txt, "\"next\"") {
            return Some(("next".into(), "Next.js".into(), "package.json".into()));
        }
        if text_contains(&deps_txt, "\"react\"") && text_contains(&deps_txt, "\"vite\"") {
            return Some(("react".into(), "React + Vite".into(), "package.json".into()));
        }
        // Hệ sinh thái React/Vite nhưng không đủ điều kiện trên vẫn xếp react
        // khi script dev gọi vite; còn lại là node thuần.
        if text_contains(&scripts_txt, "vite") {
            return Some(("react".into(), "React + Vite".into(), "package.json".into()));
        }
        return Some(("node".into(), "Node.js".into(), "package.json".into()));
    }
    None
}

fn run_command_for(dir: &Path, stack: &str) -> String {
    match stack {
        "dotnet" => {
            // Chọn file .csproj đầu tiên (ưu tiên file trùng tên thư mục).
            let mut fallback = None;
            if let Ok(rd) = fs::read_dir(dir) {
                for e in rd.filter_map(Result::ok) {
                    let p = e.path();
                    if p.extension().map(|x| x == "csproj").unwrap_or(false) {
                        let n = p
                            .file_stem()
                            .map(|s| s.to_string_lossy().to_lowercase())
                            .unwrap_or_default();
                        let dir_name = dir
                            .file_name()
                            .map(|s| s.to_string_lossy().to_lowercase())
                            .unwrap_or_default();
                        if n == dir_name {
                            return format!("dotnet run --project \"{}\"", p.file_name().map(|s| s.to_string_lossy()).unwrap_or_default());
                        }
                        fallback = Some(p);
                    }
                }
            }
            let proj = fallback
                .and_then(|p| p.file_name().map(|s| s.to_string_lossy().to_string()))
                .unwrap_or_else(|| "app.csproj".into());
            format!("dotnet run --project \"{proj}\"")
        }
        "go" => "go run .".into(),
        "rust" => "cargo run".into(),
        // node / react / next: ưu tiên `npm run dev` nếu khai báo script dev.
        _ => {
            let has_dev = read_json_file(&dir.join("package.json"))
                .and_then(|p| p.get("scripts").cloned())
                .map(|s| s.get("dev").is_some())
                .unwrap_or(false);
            if has_dev {
                "npm run dev".into()
            } else {
                "npm start".into()
            }
        }
    }
}

/// Suy ra port từ launchSettings / vite.config / package.json scripts / .env.
fn detect_port(dir: &Path, stack: &str) -> Option<u16> {
    // 1) launchSettings.json (dotnet).
    let ls = dir.join("Properties/launchSettings.json");
    if let Some(v) = read_json_file(&ls) {
        for key in ["iisSettings", "profiles"] {
            if let Some(profiles) = v.get(key).and_then(|p| p.as_object()) {
                for (_name, prof) in profiles {
                    if let Some(url) = prof.get("applicationUrl").and_then(|u| u.as_str()) {
                        // Lấy cổng cuối cùng xuất hiện trong danh sách URL.
                        let found: Vec<Option<u16>> = url
                            .split(';')
                            .filter_map(|u| u.rsplit(':').next())
                            .filter_map(|p| p.parse::<u16>().ok())
                            .map(Some)
                            .collect();
                        if let Some(Some(p)) = found.last() {
                            return Some(*p);
                        }
                    }
                }
            }
        }
    }

    // 2) vite.config.*.
    for name in ["vite.config.ts", "vite.config.js", "vite.config.mts"] {
        if let Ok(text) = fs::read_to_string(dir.join(name)) {
            for line in text.lines() {
                let line = line.trim();
                if let Some(rest) = line.strip_prefix("port") {
                    let rest = rest.trim_start();
                    if let Some(rest) = rest.strip_prefix(':') {
                        let num: String = rest.chars().take_while(char::is_ascii_digit).collect();
                        if let Ok(p) = num.parse::<u16>() {
                            return Some(p);
                        }
                    }
                }
            }
        }
    }

    // 3) package.json script có `--port N`.
    let pkg_txt = fs::read_to_string(dir.join("package.json")).unwrap_or_default();
    if let Some(idx) = pkg_txt.find("--port") {
        let after = &pkg_txt[idx + "--port".len()..];
        let num: String = after
            .trim_start()
            .chars()
            .take_while(char::is_ascii_digit)
            .collect();
        if let Ok(p) = num.parse::<u16>() {
            return Some(p);
        }
    }

    // 4) .env PORT=...
    if let Ok(env) = fs::read_to_string(dir.join(".env")) {
        for line in env.lines() {
            let line = line.trim();
            if let Some(rest) = line.strip_prefix("PORT=").or_else(|| line.strip_prefix("port=")) {
                let num: String = rest.trim().chars().take_while(char::is_ascii_digit).collect();
                if let Ok(p) = num.parse::<u16>() {
                    return Some(p);
                }
            }
        }
    }

    // 5) Mặc định theo stack.
    match stack {
        "dotnet" => Some(5000),
        "react" => Some(5173),
        "next" => Some(3000),
        "node" => Some(3000),
        "go" => Some(8080),
        "rust" => None,
        _ => None,
    }
}

/// Git nhanh bằng CLI, không treo: timeout ngắn bên ngoài đảm nhiệm (spawn ngắn).
fn quick_git(path: &Path) -> (Option<String>, Option<u32>) {
    let out = Command::new("git")
        .arg("-C")
        .arg(path)
        .args(["rev-parse", "--abbrev-ref", "HEAD"])
        .output()
        .ok()
        .filter(|o| o.status.success());

    let branch = out.map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string());

    let dirty = Command::new("git")
        .arg("-C")
        .arg(path)
        .args(["status", "--porcelain"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .map(|o| {
            let stdout = String::from_utf8_lossy(&o.stdout);
            stdout
                .lines()
                .filter(|line| !line.trim().is_empty())
                .count() as u32
        });

    (branch, dirty)
}

fn scan_dir(dir: &Path, depth: u32, out: &mut Vec<ProjectInfo>) {
    if depth > 3 {
        return;
    }
    // Nhận diện project tại chính dir này.
    if let Some((stack, label, manifest)) = detect_stack(dir) {
        let path_str = dir.to_string_lossy().to_string();
        let (branch, dirty) = quick_git(dir);
        out.push(ProjectInfo {
            id: stable_id(&path_str),
            name: dir
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default(),
            path: path_str,
            run_command: run_command_for(dir, &stack),
            port: detect_port(dir, &stack),
            git_branch: branch,
            git_dirty: dirty,
            stack: stack.clone(),
            stack_label: label,
        });
        // Với dotnet là sln, vẫn tiếp tục quét con để bắt các project con.
        let _ = manifest;
    }

    // Duyệt tiếp con.
    if let Ok(rd) = fs::read_dir(dir) {
        for e in rd.filter_map(Result::ok) {
            let p = e.path();
            if p.is_dir() {
                let name = p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
                if SKIP_DIRS.contains(&name.as_str()) {
                    continue;
                }
                scan_dir(&p, depth + 1, out);
            }
        }
    }
}

// ============================== Command: quét & thư mục ==============================

#[tauri::command]
fn pick_folder() -> Option<String> {
    rfd::FileDialog::new()
        .set_title("Chọn thư mục gốc chứa project")
        .pick_folder()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command]
fn scan_root(root: String) -> Result<Vec<ProjectInfo>, String> {
    let dir = PathBuf::from(&root);
    if !dir.is_dir() {
        return Err(format!("Thư mục không tồn tại: {root}"));
    }
    let mut found = Vec::new();
    scan_dir(&dir, 0, &mut found);
    // Sắp theo tên để giao diện ổn định giữa các lần quét.
    found.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(found)
}

// ============================== Chạy / dừng project ==============================

fn emit_process_lines<R>(
    app: AppHandle,
    id: String,
    reader: R,
    stream: &'static str,
) where
    R: Read + Send + 'static,
{
    thread::spawn(move || {
        let buffered = BufReader::new(reader);

        for line in buffered.lines().map_while(Result::ok) {
            let payload = serde_json::json!({
                "id": &id,
                "line": line,
                "stream": stream,
                "ts": now_ms()
            });

            let _ = app.emit("project-log", payload);
        }
    });
}

#[tauri::command]
fn start_project(
    app: AppHandle,
    state: SState<'_>,
    id: String,
    path: String,
    run_command: String,
) -> Result<RunInfo, String> {
    let mut st = state
        .lock()
        .map_err(|_| "Không lấy được trạng thái nội bộ".to_string())?;

    if st.running.contains_key(&id) {
        return Err("Project này đang chạy rồi".into());
    }

    let dir = PathBuf::from(&path);
    if !dir.is_dir() {
        return Err(format!("Thư mục project không tồn tại: {path}"));
    }

    #[cfg(windows)]
    let mut cmd = {
        let mut command = Command::new("cmd");
        command.arg("/C").arg(&run_command);
        command
    };

    #[cfg(not(windows))]
    let mut cmd = {
        let mut command = Command::new("sh");
        command.arg("-c").arg(&run_command);
        command
    };

    cmd.current_dir(&dir)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::null());

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;

        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Không khởi động được lệnh: {e}"))?;

    let pid = child.id();
    let started_at = now_ms();

    // Generic emit_process_lines nhận được cả ChildStdout và ChildStderr.
    if let Some(stdout) = child.stdout.take() {
        emit_process_lines(app.clone(), id.clone(), stdout, "out");
    }

    if let Some(stderr) = child.stderr.take() {
        emit_process_lines(app.clone(), id.clone(), stderr, "err");
    }

    // Đăng ký state trước khi wait để process thoát ngay không để lại PID cũ.
    st.running.insert(
        id.clone(),
        RunningProc {
            pid,
            started_at,
            killer: Box::new(NullKiller { pid }),
        },
    );

    // Không giữ Mutex trong lúc chờ child.wait().
    drop(st);

    let app_wait = app.clone();
    let id_wait = id.clone();

    thread::spawn(move || {
        let code = match child.wait() {
            Ok(status) => status.code().unwrap_or(-1),
            Err(_) => -1,
        };

        let payload = serde_json::json!({
            "id": &id_wait,
            "code": code
        });
        let _ = app_wait.emit("project-exit", payload);

        if let Ok(mut state) = app_wait.state::<Mutex<AppState>>().lock() {
            state.running.remove(&id_wait);
        }
    });

    Ok(RunInfo {
        id,
        pid,
        started_at,
    })
}

/// Killer dùng PID của process đã spawn; taskkill trên Windows dừng cả cây.
#[derive(Debug)]
struct NullKiller {
    pid: u32,
}
impl ChildKiller for NullKiller {
    fn kill(&mut self) -> std::io::Result<()> {
        // Kill gọn cho trường hợp khẩn: gọi taskkill cây process.
        #[cfg(windows)]
        {
            let _ = Command::new("taskkill")
                .args(["/PID", &self.pid.to_string(), "/T", "/F"])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
        #[cfg(not(windows))]
        {
            let _ = Command::new("kill").arg(self.pid.to_string()).status();
        }
        Ok(())
    }
    fn clone_killer(&self) -> Box<dyn ChildKiller + Send + Sync> {
        Box::new(NullKiller { pid: self.pid })
    }
}

#[tauri::command]
fn stop_project(state: SState<'_>, id: String) -> Result<(), String> {
    let mut st = state.lock().map_err(|_| "Không lấy được trạng thái nội bộ")?;
    match st.running.remove(&id) {
        Some(mut proc) => proc.killer.kill().map_err(|e| format!("Không dừng được process: {e}")),
        None => Err("Project này không có process đang chạy".into()),
    }
}

// ============================== Metrics ==============================

#[tauri::command]
fn project_metrics(state: SState<'_>, ids: Vec<String>) -> Vec<Metrics> {
    let mut st = match state.lock() {
        Ok(state) => state,
        Err(_) => return Vec::new(),
    };

    // Giữ System trong state để các lần lấy mẫu CPU có dữ liệu so sánh.
    st.sys.refresh_processes(ProcessesToUpdate::All, true);
    st.sys.refresh_cpu_usage();
    st.sys.refresh_memory();

    ids.iter()
        .map(|id| {
            let Some(running) = st.running.get(id) else {
                return Metrics {
                    id: id.clone(),
                    pid: None,
                    cpu: None,
                    mem_mb: None,
                    uptime_sec: None,
                    alive: false,
                };
            };

            let root_pid = Pid::from_u32(running.pid);
            let started_at = running.started_at;

            let mut cpu = 0.0f32;
            let mut mem_bytes = 0u64;
            let mut stack = vec![root_pid];
            let mut seen = std::collections::HashSet::new();
            seen.insert(root_pid);

            while let Some(current_pid) = stack.pop() {
                if let Some(process) = st.sys.process(current_pid) {
                    cpu += process.cpu_usage();
                    mem_bytes = mem_bytes.saturating_add(process.memory());
                }

                // Tìm mọi process có parent là PID hiện tại.
                for (child_pid, child_process) in st.sys.processes() {
                    if child_process.parent() == Some(current_pid)
                        && seen.insert(*child_pid)
                    {
                        stack.push(*child_pid);
                    }
                }
            }

            let uptime_sec = ((now_ms() - started_at) / 1000).max(0) as u64;
            let alive = st.sys.process(root_pid).is_some();

            Metrics {
                id: id.clone(),
                pid: Some(running.pid),
                cpu: Some(cpu),
                // Process::memory() trả byte; hợp đồng frontend là MiB.
                mem_mb: Some(mem_bytes as f32 / (1024.0 * 1024.0)),
                uptime_sec: Some(uptime_sec),
                alive,
            }
        })
        .collect()
}

// ============================== Git ==============================

fn run_git(path: &str, args: &[&str]) -> Result<String, String> {
    let out = Command::new("git")
        .arg("-C")
        .arg(path)
        .args(args)
        .output()
        .map_err(|e| format!("Không chạy được git: {e}"))?;
    let text = format!(
        "{}{}",
        String::from_utf8_lossy(&out.stdout),
        String::from_utf8_lossy(&out.stderr)
    );
    if out.status.success() {
        Ok(text)
    } else {
        Err(text)
    }
}

#[tauri::command]
fn git_status(path: String) -> GitInfo {
    let repo = Command::new("git")
        .arg("-C")
        .arg(&path)
        .args(["rev-parse", "--is-inside-work-tree"])
        .output()
        .ok()
        .map(|output| {
            output.status.success()
                && String::from_utf8_lossy(&output.stdout).trim() == "true"
        })
        .unwrap_or(false);

    if !repo {
        return GitInfo {
            is_repo: false,
            branch: None,
            dirty: None,
            ahead: None,
            behind: None,
            last_commit: None,
        };
    }

    let branch = run_git(&path, &["rev-parse", "--abbrev-ref", "HEAD"])
        .ok()
        .map(|value| value.trim().to_string());

    let dirty = run_git(&path, &["status", "--porcelain"])
        .ok()
        .map(|value| {
            value
                .lines()
                .filter(|line| !line.trim().is_empty())
                .count() as u32
        });

    let ahead_behind = run_git(
        &path,
        &["rev-list", "--left-right", "--count", "HEAD...@{upstream}"],
    )
    .ok()
    .and_then(|value| {
        let mut parts = value.trim().split_whitespace();
        let ahead = parts.next()?.parse::<u32>().ok()?;
        let behind = parts.next()?.parse::<u32>().ok()?;
        Some((ahead, behind))
    });

    let last_commit = run_git(&path, &["log", "-1", "--pretty=format:%h %s (%ar)"])
        .ok()
        .map(|value| value.trim().to_string());

    GitInfo {
        is_repo: true,
        branch,
        dirty,
        ahead: ahead_behind.map(|(ahead, _)| ahead),
        behind: ahead_behind.map(|(_, behind)| behind),
        last_commit,
    }
}

#[tauri::command]
fn git_pull(path: String) -> Result<String, String> {
    run_git(&path, &["pull", "--ff-only"])
}

// ============================== Doctor / cài toolchain ==============================

const TOOLS: &[(&str, &str, &str)] = &[
    ("dotnet", ".NET SDK", "Microsoft.DotNet.SDK.8"),
    ("node", "Node.js LTS", "OpenJS.NodeJS.LTS"),
    ("go", "Go", "GoLang.Go"),
    ("cargo", "Rust (rustup)", "Rustlang.Rustup"),
    ("git", "Git", "Git.Git"),
];

fn check_tool_version(cmd: &str, args: &[&str]) -> Option<String> {
    let out = Command::new(cmd).args(args).output().ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout).trim().to_string();
    let first = text.lines().next().unwrap_or("").to_string();
    if first.is_empty() {
        None
    } else {
        Some(first)
    }
}

#[tauri::command]
fn doctor() -> Vec<ToolInfo> {
    TOOLS
        .iter()
        .map(|(id, label, winget)| {
            let version = match *id {
                "dotnet" => check_tool_version("dotnet", &["--version"]),
                "node" => check_tool_version("node", &["--version"]),
                "go" => check_tool_version("go", &["version"]),
                "cargo" => check_tool_version("cargo", &["--version"]),
                "git" => check_tool_version("git", &["--version"]),
                _ => None,
            };
            ToolInfo {
                id: id.to_string(),
                label: label.to_string(),
                version,
                winget_id: Some(winget.to_string()),
            }
        })
        .collect()
}

#[tauri::command]
fn install_tool(id: String) -> Result<String, String> {
    let winget_id = TOOLS
        .iter()
        .find(|(tid, _, _)| *tid == id)
        .map(|(_, _, w)| w.to_string())
        .ok_or_else(|| format!("Không biết toolchain: {id}"))?;

    let out = Command::new("winget")
        .args([
            "install",
            "--id",
            &winget_id,
            "-e",
            "--accept-source-agreements",
            "--accept-package-agreements",
        ])
        .output()
        .map_err(|e| format!("Không chạy được winget: {e}"))?;

    let text = format!(
        "{}{}",
        String::from_utf8_lossy(&out.stdout),
        String::from_utf8_lossy(&out.stderr)
    );
    if out.status.success() {
        Ok(text)
    } else {
        Err(text)
    }
}

// ============================== Terminal PTY ==============================

fn shell_command(shell: &str) -> Result<CommandBuilder, String> {
    match shell {
        "PowerShell" => Ok(CommandBuilder::new("powershell.exe")),
        "CMD" => Ok(CommandBuilder::new("cmd.exe")),
        "Git Bash" => {
            // bash.exe của Git; dùng đường dẫn phổ biến qua env PATH, nếu không
            // thấy sẽ để CommandBuilder tự báo lỗi khi spawn.
            Ok(CommandBuilder::new("bash.exe"))
        }
        other => Err(format!("Shell không hỗ trợ: {other}")),
    }
}

/// Giải mã UTF-8 theo luồng, giữ lại ký tự nhiều byte bị cắt ở ranh giới read.
fn decode_utf8_chunk(pending: &mut Vec<u8>, bytes: &[u8]) -> String {
    pending.extend_from_slice(bytes);

    let mut output = String::new();
    let mut consumed = 0usize;

    while consumed < pending.len() {
        match std::str::from_utf8(&pending[consumed..]) {
            Ok(valid) => {
                output.push_str(valid);
                consumed = pending.len();
            }
            Err(error) => {
                let valid_length = error.valid_up_to();

                if valid_length > 0 {
                    let end = consumed + valid_length;
                    let valid = std::str::from_utf8(&pending[consumed..end])
                        .expect("valid_up_to phải chỉ ranh giới UTF-8 hợp lệ");
                    output.push_str(valid);
                    consumed = end;
                }

                match error.error_len() {
                    Some(invalid_length) => {
                        // Sequence đã xác định là không hợp lệ: thay và đi tiếp.
                        output.push('\u{FFFD}');
                        consumed += invalid_length;
                    }
                    None => {
                        // Chưa kết luận lỗi: có thể chunk sau sẽ bổ sung byte.
                        break;
                    }
                }
            }
        }
    }

    if consumed > 0 {
        pending.drain(..consumed);
    }

    output
}

#[tauri::command]
fn term_open(
    app: AppHandle,
    state: SState<'_>,
    id: String,
    cwd: String,
    shell: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let mut st = state.lock().map_err(|_| "Không lấy được trạng thái nội bộ")?;
    if st.ptys.contains_key(&id) {
        return Err("Đã có terminal với id này".into());
    }

    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows,
            cols,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("Không mở được PTY: {e}"))?;

    let mut cmd = shell_command(&shell)?;
    cmd.cwd(&cwd);

    let mut child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("Không khởi động shell trong PTY: {e}"))?;

    let reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("Không đọc được PTY: {e}"))?;
    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("Không ghi được PTY: {e}"))?;
    let killer = child.clone_killer();

    // Thread đọc PTY -> emit term-data, không cắt ký tự UTF-8 giữa hai chunk.
    let app_reader = app.clone();
    let id_reader = id.clone();

    thread::spawn(move || {
        let mut reader = reader;
        let mut buffer = [0u8; 4096];
        let mut pending_utf8: Vec<u8> = Vec::new();

        loop {
            match reader.read(&mut buffer) {
                Ok(0) => break,
                Ok(length) => {
                    let data = decode_utf8_chunk(&mut pending_utf8, &buffer[..length]);

                    // Khi chỉ nhận được một phần ký tự, chưa có text để emit.
                    if !data.is_empty() {
                        let payload = serde_json::json!({
                            "id": &id_reader,
                            "data": data
                        });
                        let _ = app_reader.emit("term-data", payload);
                    }
                }
                Err(error) if error.kind() == std::io::ErrorKind::Interrupted => {
                    continue;
                }
                Err(_) => break,
            }
        }

        // Chỉ khi đã EOF/đóng reader mới xử lý phần ký tự còn thiếu byte.
        if !pending_utf8.is_empty() {
            let data = String::from_utf8_lossy(&pending_utf8).into_owned();

            if !data.is_empty() {
                let payload = serde_json::json!({
                    "id": &id_reader,
                    "data": data
                });
                let _ = app_reader.emit("term-data", payload);
            }
        }

        let _ = app_reader.emit(
            "term-exit",
            serde_json::json!({ "id": &id_reader }),
        );
    });

    // Thread wait để dọn session khi shell thoát.
    let app_w = app.clone();
    let id_w = id.clone();
    thread::spawn(move || {
        let _ = child.wait();
        if let Ok(mut st) = app_w.state::<Mutex<AppState>>().lock() {
            st.ptys.remove(&id_w);
        }
    });

    st.ptys.insert(
        id,
        PtySession {
            writer,
            killer,
            master: pair.master,
        },
    );
    Ok(())
}

#[tauri::command]
fn term_write(state: SState<'_>, id: String, data: String) -> Result<(), String> {
    let mut st = state.lock().map_err(|_| "Không lấy được trạng thái nội bộ")?;
    match st.ptys.get_mut(&id) {
        Some(s) => s
            .writer
            .write_all(data.as_bytes())
            .and_then(|_| s.writer.flush())
            .map_err(|e| format!("Không ghi được vào terminal: {e}")),
        None => Err("Terminal đã đóng hoặc không tồn tại".into()),
    }
}

#[tauri::command]
fn term_resize(state: SState<'_>, id: String, cols: u16, rows: u16) -> Result<(), String> {
    let st = state.lock().map_err(|_| "Không lấy được trạng thái nội bộ")?;
    match st.ptys.get(&id) {
        Some(s) => s
            .master
            .resize(PtySize {
                rows,
                cols,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| format!("Không đổi được kích thước PTY: {e}")),
        None => Err("Terminal đã đóng hoặc không tồn tại".into()),
    }
}

#[tauri::command]
fn term_close(state: SState<'_>, id: String) -> Result<(), String> {
    let mut st = state.lock().map_err(|_| "Không lấy được trạng thái nội bộ")?;
    match st.ptys.remove(&id) {
        Some(mut s) => s
            .killer
            .kill()
            .map_err(|e| format!("Không đóng được terminal: {e}")),
        None => Err("Terminal đã đóng hoặc không tồn tại".into()),
    }
}

// ============================== Mở ngoài & thông tin app ==============================

#[tauri::command]
fn open_external(target: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // Dùng explorer / start qua cmd để mở URL hoặc thư mục với app mặc định.
        if target.starts_with("http://") || target.starts_with("https://") {
            let _ = Command::new("cmd")
                .args(["/C", "start", "", &target])
                .creation_flags(0x0800_0000)
                .spawn()
                .map_err(|e| format!("Không mở được liên kết: {e}"))?;
        } else {
            let p = PathBuf::from(&target);
            if !p.is_dir() {
                return Err(format!("Thư mục không tồn tại: {target}"));
            }
            Command::new("explorer")
                .arg(&target)
                .spawn()
                .map_err(|e| format!("Không mở được thư mục: {e}"))?;
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let prog = if target.starts_with("http") {
            "xdg-open"
        } else {
            "xdg-open"
        };
        Command::new(prog)
            .arg(&target)
            .spawn()
            .map_err(|e| format!("Không mở được: {e}"))?;
        Ok(())
    }
}

#[tauri::command]
fn app_info(app: AppHandle) -> AppInfo {
    AppInfo {
        version: app.package_info().version.to_string(),
        os: std::env::consts::OS.to_string(),
    }
}

// ============================== Main ==============================

fn main() {
    tauri::Builder::default()
        .manage(Mutex::new(AppState::new()))
        .invoke_handler(tauri::generate_handler![
            pick_folder,
            scan_root,
            start_project,
            stop_project,
            project_metrics,
            git_status,
            git_pull,
            doctor,
            install_tool,
            term_open,
            term_write,
            term_resize,
            term_close,
            open_external,
            app_info
        ])
        .run(tauri::generate_context!())
        .expect("lỗi khi chạy WorkSpace");
}
