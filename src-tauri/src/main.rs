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
use std::time::{SystemTime, UNIX_EPOCH};

use portable_pty::{native_pty_system, ChildKiller, CommandBuilder, PtySize};
use serde::{Deserialize, Serialize};
use sysinfo::{Pid, ProcessesToUpdate, System};
use tauri::{AppHandle, Emitter, Manager, State};

mod updates;
mod menu;
mod stacks;
mod git_tools;
mod project_build;
mod project_tools;
mod tray;
mod project_cleaner;
mod local_data;
mod powertoy;
mod desktop_lab;
mod locale;
mod studio_probe;
mod studio_provider_icon;
mod studio_web;
mod quick_share;
mod phonelink;
mod api;

// ============================== Kiểu dữ liệu ==============================

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProjectInfo {
    #[serde(default)]
    missing_packages: Vec<String>,
    #[serde(default)]
    install: String,
    id: String,
    name: String,
    path: String,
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
    iis_port: Option<u16>,
    wait_for_port: bool,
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
    external: bool,
    started_at: Option<i64>,
    ports: Vec<u16>,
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
    upstream: Option<String>,
    remote_url: Option<String>,
    repo_root: Option<String>,
    fetched_at: Option<u64>,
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
    license: &'static str,
    version: String,
    os: String,
}

// Trạng thái sống của một project đang chạy.
struct RunningProc {
    iis: Option<iis_launch::Endpoint>,
    pid: u32,
    started_at: i64,
    /// Killer tách riêng để thread wait không giữ khoá khi kill.
    killer: Box<dyn ChildKiller + Send + Sync>,
}

// Trạng thái một tab PTY.
struct PtySession {
    writer: Box<dyn Write + Send>,
    #[cfg(windows)]
    shell: std::os::windows::io::OwnedHandle,
    #[cfg(not(windows))]
    killer: Box<dyn ChildKiller + Send + Sync>,
    master: Box<dyn portable_pty::MasterPty + Send>,
}

struct AppState {
    databases: HashMap<String, database::Profile>,
    sys: System,
    discovered: Option<std::time::Instant>,
    iis_ports: HashMap<Pid,Vec<u16>>,
    running: HashMap<String, RunningProc>,
    external: HashMap<String, (u32, i64, String)>,
    ptys: HashMap<String, PtySession>,
}

impl AppState {
    fn new() -> Self {
        Self {
            sys: System::new(),
            discovered: None,
            iis_ports: HashMap::new(),
            databases: HashMap::new(),
            running: HashMap::new(),
            external: HashMap::new(),
            ptys: HashMap::new(),
        }
    }
}

type SState<'a> = State<'a, Mutex<AppState>>;

// ============================== Tiện ích chung ==============================


fn hidden_command(program: &str) -> Command {
    let mut command = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000);
    }
    command
}

fn iis_profile(dir:&Path)->(bool,bool) {
    let Some(config)=read_json_file(&dir.join("Properties/launchSettings.json")) else{return (false,false)};
    let mut iis=false;
    let mut project=false;
    if let Some(profiles)=config["profiles"].as_object(){
        for p in profiles.values(){
            let cmd=p["commandName"].as_str().unwrap_or_default();
            iis |= cmd.eq_ignore_ascii_case("IISExpress");
            project |= cmd.eq_ignore_ascii_case("Project");
        }
    }
    (iis,project)
}

fn legacy_web(dir: &Path) -> bool {
    let (iis,project)=iis_profile(dir);
    if iis && !project {return true;}
    if project {return false;}
    let files=project_files(dir);
    let web=dir.join("Web.config").is_file();
    (web && files.is_empty() && ["Global.asax","Default.aspx","App_Code"].iter().any(|n|dir.join(n).exists())) ||
    files.iter().any(|path|[path.clone(),path.with_extension("csproj.user")].iter().any(|file|fs::read_to_string(file).is_ok_and(|xml|{
        xml.contains("WebApplication.targets") || (web && xml.contains("TargetFrameworkVersion")) ||
        xml.split_whitespace().collect::<String>().to_ascii_lowercase().contains("<useiisexpress>true</useiisexpress>")
    })))
}

fn iis_port(dir: &Path) -> Option<u16> {
    iis_launch::configured(dir).map(|e| e.port)
}

fn project_files(dir: &Path) -> Vec<PathBuf> {
    let mut files: Vec<_> = fs::read_dir(dir).into_iter().flatten().flatten()
        .map(|entry| entry.path())
        .filter(|path| path.extension().is_some_and(|ext| ext.eq_ignore_ascii_case("csproj")) && path.is_file())
        .collect();
    files.sort_by_key(|path| (path.file_stem() != dir.file_name(), path.clone()));
    files
}

fn has_solution(dir: &Path) -> bool {
    fs::read_dir(dir).into_iter().flatten().flatten().any(|entry| {
        entry.path().extension().is_some_and(|ext| ext.eq_ignore_ascii_case("sln") || ext.eq_ignore_ascii_case("slnx"))
    })
}

// Older versions stored a solution as "app.csproj". Only infer an entry
// point for generated names when there is one unambiguous web project.
fn startup_file(dir: &Path, name: &str) -> Option<PathBuf> {
    let requested = Path::new(name);
    let generated = name.eq_ignore_ascii_case("app.csproj")
        || requested.file_stem() == dir.file_name();
    let mut files = project_files(dir);
    if files.is_empty() {
        let solution = has_solution(dir);
        for entry in fs::read_dir(dir).ok()?.flatten() {
            let path = entry.path();
            if !entry.file_type().is_ok_and(|kind| kind.is_dir())
                || SKIP_DIRS.contains(&entry.file_name().to_string_lossy().as_ref()) {
                continue;
            }
            let candidate = path.join(name);
            if candidate.is_file() {
                files.push(candidate);
            } else if generated && solution {
                files.extend(project_files(&path));
            }
        }
    }
    let mut exact = files.iter().filter(|p| p.file_name() == requested.file_name());
    if let Some(found) = exact.next() {
        return exact.next().is_none().then(|| found.clone());
    }
    if !generated { return None; }
    let mut web = files.into_iter().filter(|p| {
        fs::read_to_string(p).is_ok_and(|xml| xml.contains("Microsoft.NET.Sdk.Web"))
            || p.parent().is_some_and(|d| d.join("Properties/launchSettings.json").is_file())
    });
    let found = web.next()?;
    web.next().is_none().then_some(found)
}

#[tauri::command(async)]
fn repair_dotnet(saved: Vec<ProjectInfo>) -> HashMap<String, ProjectInfo> {
    let mut updates = HashMap::new();
    for mut item in saved {
        let dir = Path::new(&item.path);
        if item.stack != "dotnet" || !dir.is_dir() { continue; }
        let Ok(Some(file)) = dotnet_project(dir, &item.run_command) else { continue };
        let Some(parent) = file.parent() else { continue };
        let path = parent.to_string_lossy().into_owned();
        let name = file.file_stem().unwrap_or_default().to_string_lossy().into_owned();
        if item.path == path && item.name == name { continue; }
        let previous = item.id.clone();
        item.id = stable_id(&path);
        item.name = name;
        item.run_command = format!("dotnet run --project \"{}\"", file.file_name().unwrap().to_string_lossy());
        item.port = detect_port(parent, "dotnet");
        item.path = path;
        updates.insert(previous, item);
    }
    updates
}

// Recognize generated commands, including commands saved by earlier releases.
// Keep shell scripts and custom options on the shell path.
fn dotnet_project(dir: &Path, command: &str) -> Result<Option<PathBuf>, String> {
    let Some(arg) = command.trim().strip_prefix("dotnet run --project ") else {
        return Ok(None);
    };
    let arg = arg.trim();
    let name = match arg.strip_prefix('"').and_then(|s| s.strip_suffix('"')) {
        Some(name) if !name.contains('"') => name,
        _ if !arg.contains(char::is_whitespace) && !arg.contains(['"', '&', '|', ';']) => arg,
        _ => return Ok(None),
    };
    if !name.to_ascii_lowercase().ends_with(".csproj") {
        return Ok(None);
    }
    let path = dir.join(name);
    if path.is_file() {
        return Ok(Some(path));
    }
    // Some saved entries point at the solution instead of the startup project.
    if Path::new(name).components().count() == 1 {
        if let Some(candidate) = startup_file(dir, name) {
            return Ok(Some(candidate));
        }
    }
    Err(format!("Không xác định được file project: {}. Quét lại và chọn thư mục chứa .csproj.", path.display()))
}

fn project_urls(dir: &Path) -> Vec<(String, String)> {
    let Some(config) = read_json_file(&dir.join("Properties/launchSettings.json")) else {
        return Vec::new();
    };
    let mut result = Vec::new();
    if let Some(profiles) = config["profiles"].as_object() {
        for (name, profile) in profiles {
            if profile["commandName"] != "Project" { continue; }
            if let Some(urls) = profile["applicationUrl"].as_str() {
                for url in urls.split(';') {
                    result.push((name.clone(), url.trim().trim_end_matches('/').to_owned()));
                }
            }
        }
    }
    result
}

fn dotnet_scheme(dir: &Path, port: u16) -> &'static str {
    if project_urls(dir).iter().any(|(_, url)| url.starts_with("https://")
        && url.rsplit(':').next().and_then(|p| p.parse::<u16>().ok()) == Some(port)) {
        "https"
    } else {
        "http"
    }
}

fn launch_command(dir: &Path, command: &str, requested: Option<u16>) -> Result<(Command, Option<iis_launch::Endpoint>), String> {
    if requested == Some(0) {
        return Err("Port phải từ 1 đến 65535".into());
    }
    let iis = command == "iisexpress"
        || (command.starts_with("dotnet run --project ") && legacy_web(dir));
    let port = requested;
    if let Some(port) = port {
        if !port_available(port) {
            return Err(format!(
                "Port {port} đang được sử dụng. Chọn port khác trong Process."
            ));
        }
    }
    if iis {
        let exe = ["ProgramFiles", "ProgramFiles(x86)"]
            .iter()
            .filter_map(std::env::var_os)
            .map(|base| PathBuf::from(base).join("IIS Express/iisexpress.exe"))
            .find(|path| path.is_file())
            .ok_or("Chưa cài IIS Express")?;
        let mut cmd = hidden_command(&exe.to_string_lossy());
        let endpoint = iis_launch::configure(&mut cmd, dir, requested)?;
        if requested.is_none() && !port_available(endpoint.port) {
            let port = endpoint.port;
            return Err(format!(
                "Port {port} đang được sử dụng. Chọn port khác trong Process."
            ));
        }
        return Ok((cmd, Some(endpoint)));
    }
    if let Some(project) = dotnet_project(dir, command)? {
        let mut cmd = hidden_command("dotnet");
        let project_dir = project.parent().unwrap_or(dir);
        cmd.current_dir(project_dir);
        cmd.arg("run").arg("--project").arg(&project);
        if let Some(port) = port {
            let scheme = dotnet_scheme(project_dir, port);
            cmd.arg("--urls").arg(format!("{scheme}://localhost:{port}"));
            cmd.env("PORT", port.to_string());
        } else if let Some((name, _)) = project_urls(project_dir).iter()
            .find(|(name, url)| name.eq_ignore_ascii_case("https") && url.starts_with("https://")) {
            cmd.arg("--launch-profile").arg(name);
        }
        return Ok((cmd, None));
    }
    let mut line = command.to_owned();
    if let Some(port) = port {
        if command.starts_with("dotnet run") {
            let scheme = dotnet_scheme(dir, port);
            line.push_str(&format!(" --urls {scheme}://localhost:{port}"));
        } else {
            stacks::with_port(dir,&mut line,port);
        }
    }
    let mut cmd = project_shell(&line);
    if let Some(port) = port {
        cmd.env("PORT", port.to_string());
        if line.ends_with("bootRun") || line.contains("spring-boot:run") || line.contains(" bootRun ") {cmd.env("SERVER_PORT",port.to_string());}
    }
    Ok((cmd, None))
}

fn project_shell(line: &str) -> Command {
    let mut cmd = if cfg!(windows) {
        hidden_command("cmd")
    } else {
        hidden_command("sh")
    };
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.args(["/D", "/S", "/C"]).raw_arg(format!("\"{line}\""));
    }
    #[cfg(not(windows))]
    cmd.arg("-c").arg(line);
    cmd
}

#[cfg(windows)]
fn listeners() -> HashMap<u32, Vec<u16>> {
    use windows_sys::Win32::NetworkManagement::IpHelper::*;
    use windows_sys::Win32::Networking::WinSock::{AF_INET, AF_INET6};
    let mut result = HashMap::<u32, Vec<u16>>::new();
    for family in [AF_INET, AF_INET6] {
        let mut buffer = vec![0u32; 4096];
        for _ in 0..3 {
            let mut bytes = (buffer.len() * 4) as u32;
            // DWORD-aligned count followed by IPv4 or IPv6 OWNER_PID rows.
            let status = unsafe {
                GetExtendedTcpTable(
                    buffer.as_mut_ptr().cast(),
                    &mut bytes,
                    0,
                    family as u32,
                    TCP_TABLE_OWNER_PID_LISTENER,
                    0,
                )
            };
            if status == 122 {
                buffer.resize((bytes as usize).div_ceil(4) + 256, 0);
                continue;
            }
            if status != 0 {
                break;
            }
            let (stride, local, owner) = if family == AF_INET {
                (6, 2, 5)
            } else {
                (14, 5, 13)
            };
            for row in buffer[1..].chunks_exact(stride).take(buffer[0] as usize) {
                result
                    .entry(row[owner])
                    .or_default()
                    .push(u16::from_be(row[local] as u16));
            }
            break;
        }
    }
    result
}

#[cfg(not(windows))]
fn listeners() -> HashMap<u32, Vec<u16>> {
    HashMap::new()
}

// Visual Studio supplies a site name and a local applicationhost.config.
fn configured_site(process: &sysinfo::Process) -> Option<(PathBuf, Vec<u16>)> {
    if !process.name().eq_ignore_ascii_case("iisexpress.exe") {
        return None;
    }
    let option = |key: &str| {
        process.cmd().iter().find_map(|arg| {
            let arg = arg.to_string_lossy();
            let (name, value) = arg.split_once(':')?;
            name.eq_ignore_ascii_case(key)
                .then(|| value.trim_matches('"').to_owned())
        })
    };
    let config = PathBuf::from(option("/config")?);
    if !config.is_absolute()
        || config.to_string_lossy().starts_with(r"\\")
        || !config.file_name()?.eq_ignore_ascii_case("applicationhost.config")
        || config.metadata().ok()?.len() > 8_388_608
    {
        return None;
    }
    let site = option("/site").or_else(||option("/siteid").map(|id|format!("#{id}")))?;
    parse_site(&fs::read_to_string(config).ok()?, &site)
}

mod iis_launch;
use iis_launch::parse_site;

fn process_ports(process: &sysinfo::Process, tcp: &HashMap<u32, Vec<u16>>) -> Vec<u16> {
    let mut ports = tcp
        .get(&process.pid().as_u32())
        .cloned()
        .unwrap_or_default();
    // HTTP.sys owns the listening socket for IIS Express.
    if process.name().eq_ignore_ascii_case("iisexpress.exe") {
        for arg in process.cmd() {
            if let Some(port) = arg
                .to_string_lossy()
                .to_lowercase()
                .strip_prefix("/port:")
                .and_then(|s| s.parse::<u16>().ok())
            {
                if tcp.get(&4).is_some_and(|list| list.contains(&port)) {
                    ports.push(port);
                }
            }
        }
    }
    ports
}

fn external_project(process: &sysinfo::Process, paths: &HashMap<String, String>) -> Option<String> {
    let normalized = |path: &Path| PathBuf::from(path.to_string_lossy().to_lowercase());
    let cwd = process.cwd().map(normalized);
    let exe = process.exe().map(normalized);
    let iis_path = process.cmd().iter().find_map(|arg| {
        let arg = arg.to_string_lossy();
        arg.get(..6)
            .is_some_and(|prefix| prefix.eq_ignore_ascii_case("/path:"))
            .then(|| PathBuf::from(arg[6..].to_lowercase()))
    });
    paths
        .iter()
        .filter(|(_, path)| {
            let dir = PathBuf::from(path.to_lowercase());
            iis_path.as_ref() == Some(&dir)
                || cwd.as_ref() == Some(&dir)
                || exe.as_ref().is_some_and(|exe| exe.starts_with(&dir))
                || process
                    .cmd()
                    .iter()
                    .any(|arg| normalized(Path::new(arg)).starts_with(&dir))
        })
        .max_by_key(|(_, path)| path.len())
        .map(|(id, _)| id.clone())
}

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
    serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()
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
    ".vs", ".venv", "venv", "__pycache__", ".gradle", ".dart_tool", ".nuxt", ".output", ".angular", ".turbo", ".yarn", "build", "coverage", ".idea",
];

fn detect_stack(dir: &Path) -> Option<(String, String, String)> {
    // (stack, stackLabel, manifest ghi chú)
    // A solution is a container. Scan its child projects instead of inventing app.csproj.
    let mut has_csproj = false;
    let mut has_pkg = false;
    let mut other = false;
    if let Ok(rd) = fs::read_dir(dir) {
        for e in rd.filter_map(Result::ok) {
            let name = e.file_name().to_string_lossy().to_lowercase();
            if name.ends_with(".csproj") {
                has_csproj = true;
            } else if name == "package.json" {
                has_pkg = true;
            } else if matches!(name.as_str(),"artisan"|"pubspec.yaml"|"manage.py"|"pom.xml"|"build.gradle"|"build.gradle.kts"|"pyproject.toml"|"requirements.txt"|"pipfile"|"setup.py"|"main.py"|"app.py"|"run.py"|"server.py"|"__main__.py"|".venv"|"venv"){
                other=true;
            }
        }
    }

    if has_csproj || (dir.join("Web.config").is_file() && legacy_web(dir)) {
        let label=if legacy_web(dir)||iis_profile(dir).0 {".NET · IIS Express"}else{".NET"};
        return Some(("dotnet".into(), label.into(), "csproj/sln".into()));
    }
    if first_file(dir, "go.mod") {
        return Some(("go".into(), "Go".into(), "go.mod".into()));
    }
    if first_file(dir, "Cargo.toml") {
        return Some(("rust".into(), "Rust".into(), "Cargo.toml".into()));
    }
    if has_pkg||other||first_file(dir,"project.json"){stacks::detect(dir,has_pkg)}else{None}
}

fn has_go_main(dir: &Path) -> bool {
    fs::read_dir(dir).into_iter().flatten().flatten().any(|entry| {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        name.ends_with(".go") && !name.ends_with("_test.go")
            && !name.starts_with(['_', '.'])
            && entry.file_type().is_ok_and(|t| t.is_file())
            && fs::read_to_string(entry.path()).is_ok_and(|src| {
                src.lines().any(|line| {
                    let mut words = line.trim_start_matches('\u{feff}').split_whitespace();
                    words.next() == Some("package") && words.next() == Some("main")
                })
            })
    })
}

fn go_command(dir: &Path) -> String {
    if has_go_main(dir) {
        return "go run .".into();
    }
    let cmd = dir.join("cmd");
    if has_go_main(&cmd) {
        return "go run ./cmd".into();
    }
    let mut targets = fs::read_dir(cmd).into_iter().flatten().flatten()
        .filter(|e| e.file_type().is_ok_and(|t| t.is_dir()) && !e.path().join("go.mod").exists())
        .filter(|e| has_go_main(&e.path()))
        .filter_map(|e| e.file_name().into_string().ok())
        .filter(|name| name.bytes().all(|c| c.is_ascii_alphanumeric() || b"_-.".contains(&c)));
    match (targets.next(), targets.next()) {
        (Some(name), None) => format!("go run ./cmd/{name}"),
        _ => "go run .".into(),
    }
}

fn run_command_for(dir: &Path, stack: &str) -> String {
    match stack {
        "dotnet" => {
            let file = project_files(dir).into_iter().next()
                .or_else(|| startup_file(dir, "app.csproj"));
            let Some(file) = file else { return "dotnet run".into() };
            let relative = file.strip_prefix(dir).unwrap_or(&file);
            format!("dotnet run --project \"{}\"", relative.display())
        }
        "go" => go_command(dir),
        "rust" => "cargo run".into(),
        _ => stacks::command(dir,stack),
    }
}

/// Suy ra port từ launchSettings / vite.config / package.json scripts / .env.
fn detect_port(dir: &Path, stack: &str) -> Option<u16> {
    if stack == "dotnet" && legacy_web(dir) {
        return iis_port(dir).or(Some(5000));
    }
    if !matches!(stack,"dotnet"|"go"|"rust"){return stacks::port(dir,stack);}
    // 1) launchSettings.json (dotnet).
    let ls = dir.join("Properties/launchSettings.json");
    if let Some(v) = read_json_file(&ls) {
        for key in ["profiles"] {
            if let Some(profiles) = v.get(key).and_then(|p| p.as_object()) {
                for (_name, prof) in profiles {
                    if prof["commandName"] != "Project" {
                        continue;
                    }
                    if let Some(url) = prof.get("applicationUrl").and_then(|u| u.as_str()) {
                        // Lấy cổng cuối cùng xuất hiện trong danh sách URL.
                        let found: Vec<Option<u16>> = url
                            .split(';')
                            .map(|u| u.trim().trim_end_matches('/'))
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

    // 4) .env PORT=...
    if let Ok(env) = fs::read_to_string(dir.join(".env")) {
        for line in env.lines() {
            let line = line.trim();
            if let Some(rest) = line
                .strip_prefix("PORT=")
                .or_else(|| line.strip_prefix("port="))
            {
                let num: String = rest
                    .trim()
                    .chars()
                    .take_while(char::is_ascii_digit)
                    .collect();
                if let Ok(p) = num.parse::<u16>() {
                    return Some(p);
                }
            }
        }
    }

    // 5) Mặc định theo stack.
    match stack {
        "dotnet" => Some(5000),
        "go" => Some(8080),
        "rust" => None,
        _ => None,
    }
}

fn nearest_repo(path: &Path) -> Option<&Path> {
    path.ancestors().find(|dir| dir.join(".git").exists())
}

// Discover shared worktrees without spawning git for every project.
#[tauri::command(async)]
fn git_roots(paths: Vec<String>) -> Vec<Option<String>> {
    paths.iter().map(|path| nearest_repo(Path::new(path))
        .map(|dir| dir.to_string_lossy().into_owned())).collect()
}

fn quick_git(path: &Path) -> (Option<String>, Option<u32>) {
    let out = hidden_command("git")
        .arg("-C")
        .arg(path)
        .args(["rev-parse", "--abbrev-ref", "HEAD"])
        .output()
        .ok()
        .filter(|o| o.status.success());

    let branch = out.map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string());

    let dirty = hidden_command("git")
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
    scan_depth(dir,depth,3,out,&mut HashMap::new());
}
fn scan_depth(dir:&Path,depth:u32,limit:u32,out:&mut Vec<ProjectInfo>,repos:&mut HashMap<PathBuf,(Option<String>,Option<u32>)>){
    if depth>6{return}
    let limit=if depth<4 && stacks::workspace_root(dir){limit.max(depth+3)}else{limit};
    // Nhận diện project tại chính dir này.
    let mut python_child=None;
    if let Some((stack, label, manifest)) = detect_stack(dir) {
        if matches!(stack.as_str(),"fastapi"|"flask"|"python"){
            python_child=manifest.split_once('/').map(|(child,_)|child.to_owned());
        }
        let path_str = dir.to_string_lossy().to_string();
        let (branch, dirty) = nearest_repo(dir).map(|root| {
            repos.entry(root.to_owned()).or_insert_with(|| quick_git(root)).clone()
        }).unwrap_or_default();
        out.push(ProjectInfo {
            missing_packages: if matches!(stack.as_str(),"angular"|"vue"|"nuxt"|"vite"|"react"|"next"|"node") {
                project_tools::missing_packages(dir)
            } else { vec![] },
            install: project_tools::install(dir,&stack),
            id: stable_id(&path_str),
            name: if stack == "dotnet" {
                project_files(dir).first().and_then(|p| p.file_stem()).or_else(||dir.file_name())
                    .unwrap_or_default().to_string_lossy().into_owned()
            } else { dir
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default() },
            path: path_str,
            run_command: if stack == "dotnet" && legacy_web(dir) { "iisexpress".into() } else { run_command_for(dir, &stack) },
            port: detect_port(dir, &stack),
            git_branch: branch,
            git_dirty: dirty,
            stack: stack.clone(),
            stack_label: label,
        });
        // Tiếp tục quét các project con.
    }

    // At the depth limit still include the immediate children of a solution.
    if depth >= 6 || depth>limit || (depth==limit && !has_solution(dir)){return;}
    if let Ok(rd) = fs::read_dir(dir) {
        for e in rd.filter_map(Result::ok) {
            let p = e.path();
            if p.is_dir() {
                let name = p.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
                if SKIP_DIRS.contains(&name.as_str()) || python_child.as_deref()==Some(name.as_str()) {
                    continue;
                }
                scan_depth(&p,depth+1,limit,out,repos);
            }
        }
    }
}

// ============================== Command: quét & thư mục ==============================

#[tauri::command]
fn pick_folder() -> Option<String> {
    rfd::FileDialog::new()
        .set_title(crate::locale::text("Chọn thư mục gốc chứa project", "Select project root folder"))
        .pick_folder()
        .map(|p| p.to_string_lossy().to_string())
}

#[tauri::command(async)]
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

fn expects_listener(dir: &Path, command: &str) -> bool {
    if command.contains("nx.cmd serve "){return true}
    if command == "iisexpress" || command.contains("--port ") || command.contains("--urls ") {
        return true;
    }
    if [" manage.py runserver"," -m uvicorn "," -m flask ","artisan serve","spring-boot:run"," bootRun"].iter().any(|k|command.contains(k)){return true;}
    if command.starts_with("dotnet ") {
        return fs::read_to_string(dir.join("Properties/launchSettings.json"))
            .is_ok_and(|text| text.contains("applicationUrl"))
            || project_files(dir).iter().any(|file| {
                fs::read_to_string(file).is_ok_and(|text| text.contains("Microsoft.NET.Sdk.Web"))
            });
    }
    if let Some(package) = read_json_file(&dir.join("package.json")) {
        let frameworks = ["vite", "next", "react-scripts", "express", "fastify", "koa", "@nestjs/core", "nuxt", "@angular/core", "@vue/cli-service"];
        if frameworks.iter().any(|&name| {
            package["dependencies"].get(name).is_some() || package["devDependencies"].get(name).is_some()
        }) {
            return true;
        }
    }
    ["main.go", "server.js", "index.js", "src/main.ts", "src/main.rs"].iter().any(|file| {
        let path = dir.join(file);
        path.metadata().is_ok_and(|m| m.len() < 512_000)
            && fs::read_to_string(path).is_ok_and(|text| {
                [".listen(", "ListenAndServe", "TcpListener::bind", "net.Listen("]
                    .iter().any(|marker| text.contains(*marker))
            })
    })
}

#[tauri::command]
fn start_project(
    app: AppHandle,
    state: SState<'_>,
    id: String,
    path: String,
    run_command: String,
    port: Option<u16>,
    environment: Option<String>,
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

    let port=port.or_else(||{
        if [" manage.py runserver"," -m uvicorn "," -m flask ","artisan serve","spring-boot:run"," bootRun"].iter().any(|s|run_command.contains(s)){
            let stack=detect_stack(&dir)?.0;
            if run_command==run_command_for(&dir,&stack){return detect_port(&dir,&stack)}
        }
        None
    });
    let (mut cmd, iis) = launch_command(&dir, &run_command, port)?;
    if let Some(env)=environment {
        if !matches!(env.as_str(),"Local"|"Development"|"Test"|"UAT"){return Err("Môi trường không hợp lệ".into())}
        cmd.env("ASPNETCORE_ENVIRONMENT",&env).env("DOTNET_ENVIRONMENT",&env).env("APP_ENV",&env);
        if dir.join("package.json").exists(){cmd.env("NODE_ENV",env.to_ascii_lowercase());}
    }
    let iis_port = iis.map(|e| e.port);
    if let Some(profile) = st.databases.get(&path) {
        profile.configure(&mut cmd)?;
    }
    let wait_for_port = port.is_some() || expects_listener(cmd.get_current_dir().unwrap_or(&dir), &run_command);
    if cmd.get_current_dir().is_none() {
        cmd.current_dir(&dir);
    }
    cmd.stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .stdin(Stdio::null());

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
            iis,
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

        if let Ok(mut state) = app_wait.state::<Mutex<AppState>>().lock() {
            state.running.remove(&id_wait);
        }
        let _ = app_wait.emit("project-exit", payload);
    });

    Ok(RunInfo {
        iis_port,
        wait_for_port,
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
            let status = hidden_command("taskkill")
                .args(["/PID", &self.pid.to_string(), "/T", "/F"])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()?;
            if !status.success() {
                return Err(std::io::Error::other(format!("taskkill: {status}")));
            }
        }
        #[cfg(not(windows))]
        {
            let _ = hidden_command("kill").arg(self.pid.to_string()).status();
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
    match st.running.get_mut(&id) {
        Some(proc) => proc.killer.kill().map_err(|e| format!("Không dừng được process: {e}")),
        None => Err("Project này không có process đang chạy".into()),
    }
}

// ============================== Metrics ==============================

// Only return allowlisted diagnostics, never the raw ASP.NET page or config lines.
fn iis_reason(html:&str)->String{
    let text=html.replace("&#39;","'").replace("&apos;","'").replace("&quot;","'");
    for marker in ["Could not load file or assembly '","Could not load assembly '"] {
        if let Some((_,tail))=text.split_once(marker){
            let name=tail.split([',','\'']).next().unwrap_or("");
            if !name.is_empty() && name.len()<=150 && name.bytes().all(|b|b.is_ascii_alphanumeric()||b"._-".contains(&b)){
                return format!("Assembly · {name}");
            }
        }
    }
    ["Configuration Error","Compilation Error","Parser Error","SqlException","UnauthorizedAccessException","FileNotFoundException","HttpException"]
        .into_iter().find(|s|text.contains(*s)).unwrap_or("").to_owned()
}
#[test]
fn iis_safe_diagnostics(){
    assert_eq!(iis_reason("Could not load file or assembly &#39;DevExpress.Data.v14.2, Version=14.2.3.0&#39;"),"Assembly · DevExpress.Data.v14.2");
    assert_eq!(iis_reason("Configuration Error <pre>private</pre>"),"Configuration Error");
    assert_eq!(iis_reason("Could not load file or assembly 'D:\\private'"),"");
}
fn iis_response(port:u16, https:bool)->Result<(u16,String),String>{
    let scheme = if https { "https" } else { "http" };
    let client=reqwest::blocking::Client::builder().no_proxy()
        .resolve("localhost", ([127,0,0,1],port).into())
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(40))
        .build().map_err(|e|e.to_string())?;
    let mut response=client.get(format!("{scheme}://localhost:{port}/"))
        .header("Host",format!("localhost:{port}")).send().map_err(|_| if https {
            "Chưa nhận được phản hồi HTTPS từ IIS. Kiểm tra cổng và chứng chỉ localhost."
        } else { "Chưa nhận được HTTP từ IIS" })?;
    let code=response.status().as_u16();
    if (200..300).contains(&code){
        std::io::copy(&mut response,&mut std::io::sink()).map_err(|_|"Trang IIS chưa tải xong")?;
    }
    let mut detail=String::new();
    if code>=500 {
        let mut buf=Vec::new();
        let _=response.take(64*1024).read_to_end(&mut buf);
        detail=iis_reason(&String::from_utf8_lossy(&buf));
    }
    Ok((code,detail))
}

#[tauri::command]
async fn iis_ready(state:SState<'_>,id:String,pid:u32)->Result<(u16,String),String>{
    let endpoint=state.lock().map_err(|_|"Không đọc được phiên IIS")?.running.get(&id)
        .filter(|p|p.pid==pid).and_then(|p|p.iis).ok_or("Phiên IIS đã đóng")?;
    tauri::async_runtime::spawn_blocking(move||iis_response(endpoint.port, endpoint.https)).await.map_err(|_|"Không kiểm tra được IIS")?
}

#[tauri::command]
fn port_available(port: u16) -> bool {
    port > 0 && !listeners().values().any(|ports| ports.contains(&port))
}

#[tauri::command(async)]
fn port_snapshot() -> Vec<serde_json::Value> {
    use sysinfo::ProcessRefreshKind;
    let mut sys = System::new();
    let before = listeners();
    let ids: Vec<_> = before.keys().copied().map(Pid::from_u32).collect();
    let kind = ProcessRefreshKind::nothing().with_cpu().with_memory();
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&ids), true, kind);
    thread::sleep(sysinfo::MINIMUM_CPU_UPDATE_INTERVAL + std::time::Duration::from_millis(50));
    sys.refresh_processes_specifics(ProcessesToUpdate::Some(&ids), true, kind);
    let cores = std::thread::available_parallelism().map_or(1, |n| n.get()) as f32;
    let mut rows = Vec::new();
    for (pid, mut ports) in listeners() {
        let process = sys.process(Pid::from_u32(pid));
        ports.sort_unstable();
        ports.dedup();
        for port in ports {
            rows.push(serde_json::json!({
                "port":port, "pid":pid,
                "name":process.map(|p|p.name().to_string_lossy()),
                "cpu":process.map(|p|(p.cpu_usage()/cores).clamp(0.0,100.0)),
                "ram":process.map(|p|p.memory()/1048576)
            }));
        }
    }
    rows.sort_by_key(|r|r["port"].as_u64());
    rows
}

#[cfg(all(test, windows))]
mod tests {
    #[test]
    fn shared_git_roots_and_nested_worktrees() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("repo");
        let nested = root.join("nested");
        std::fs::create_dir_all(root.join(".git")).unwrap();
        std::fs::create_dir_all(&nested).unwrap();
        std::fs::write(nested.join(".git"), "gitdir: elsewhere").unwrap();
        let paths = [root.join("api"),root.join("web"),nested.join("src"),temp.path().to_owned()];
        let roots = super::git_roots(paths.iter().map(|p|p.display().to_string()).collect());
        assert_eq!(roots, vec![Some(root.display().to_string()),Some(root.display().to_string()),Some(nested.display().to_string()),None]);
    }
    use super::*;
    use std::net::TcpListener;

    #[test]
    fn go_entry_points() {
        let root = std::env::temp_dir().join(format!("ws-go-{}", std::process::id()));
        fs::create_dir_all(root.join("cmd/api")).unwrap();
        fs::write(root.join("main_test.go"), "package main").unwrap();
        fs::write(root.join("cmd/api/main.go"), "// API\npackage main\n").unwrap();
        assert_eq!(run_command_for(&root, "go"), "go run ./cmd/api");
        fs::write(root.join("server.go"), "package main").unwrap();
        assert_eq!(go_command(&root), "go run .");
        fs::remove_file(root.join("server.go")).unwrap();
        fs::create_dir(root.join("cmd/worker")).unwrap();
        fs::write(root.join("cmd/worker/main.go"), "package main").unwrap();
        assert_eq!(go_command(&root), "go run .");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn resolve_saved_solution_entry() {
        let root = std::env::temp_dir().join(format!("ws-bff-{}", std::process::id()));
        let api = root.join("demo.app.bff.app");
        let lib = root.join("demo.events.contracts");
        fs::create_dir_all(&api).unwrap();
        fs::create_dir(&lib).unwrap();
        fs::write(root.join("demo.app.bff.sln"), "").unwrap();
        fs::write(lib.join("demo.events.contracts.csproj"), "<Project/>").unwrap();
        fs::write(api.join("demo.app.bff.csproj"), r#"<Project Sdk="Microsoft.NET.Sdk.Web"/>"#).unwrap();
        let mut found = Vec::new();
        scan_dir(&root, 3, &mut found);
        let mut saved = found.into_iter().find(|item| item.name == "demo.app.bff").unwrap();
        saved.path = root.display().to_string();
        saved.id = "old".into();
        saved.run_command = "dotnet run --project \"app.csproj\"".into();
        let fixed = repair_dotnet(vec![saved]);
        assert_eq!(fixed["old"].path, api.display().to_string());
        assert_eq!(fixed["old"].run_command, "dotnet run --project \"demo.app.bff.csproj\"");
        fs::write(lib.join("other.csproj"), r#"<Project Sdk="Microsoft.NET.Sdk.Web"/>"#).unwrap();
        assert!(startup_file(&root, "app.csproj").is_none());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn quoted_dotnet_project_from_solution() {
        let root = std::env::temp_dir().join(format!("ws paths {}",std::process::id()));
        let dir = root.join("Api Project");
        fs::create_dir_all(&dir).unwrap();
        let project = dir.join("Api Project.csproj");
        fs::write(&project, "<Project/>").unwrap();
        for cwd in [&root,&dir] {
            let (cmd, _) = launch_command(cwd, &run_command_for(&dir,"dotnet"), None).unwrap();
            assert_eq!(cmd.get_program(), "dotnet");
            assert_eq!(cmd.get_current_dir(), Some(dir.as_path()));
            assert_eq!(cmd.get_args().nth(2), Some(project.as_os_str()));
        }
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn close_windows_terminal_twice() {
        let pair = native_pty_system().openpty(PtySize::default()).unwrap();
        let mut child = pair.slave.spawn_command(CommandBuilder::new("cmd.exe")).unwrap();
        let handle = shell_handle(child.as_ref()).unwrap();
        terminate_process_handle(&handle).unwrap();
        child.wait().unwrap();
        terminate_process_handle(&handle).unwrap();
    }

    #[test]
    fn launch_routes_and_defaults() {
        let dir = std::env::temp_dir().join(format!("ws-routes-{}",std::process::id()));
        fs::create_dir(&dir).unwrap();
        fs::create_dir(dir.join("Properties")).unwrap();
        fs::write(dir.join("Api.csproj"), "<Project/>").unwrap();
        fs::write(dir.join("Properties/launchSettings.json"),
            r#"{"profiles":{"Api":{"commandName":"Project","launchUrl":"swagger","applicationUrl":"https://localhost:7102"},"Docker":{"commandName":"Docker","launchUrl":"container"}}}"#).unwrap();
        let (cmd, _) = launch_command(&dir, "dotnet run --project \"Api.csproj\"", Some(7102)).unwrap();
        assert!(cmd.get_args().any(|arg| arg == "https://localhost:7102"));
        assert_eq!(dotnet_scheme(&dir, 5290), "http");
        fs::write(dir.join("Program.cs"), r#"app.MapHealthChecks("/ready");"#).unwrap();
        let result = project_defaults(dir.display().to_string(),"dotnet".into());
        fs::remove_dir_all(dir).unwrap();
        assert_eq!(result["routes"], serde_json::json!(["/swagger","/ready"]));
        assert_eq!(result["tls"],serde_json::json!([7102]));
        assert_eq!(result["command"],"dotnet run --project \"Api.csproj\"");
    }

    #[test]
    fn local_branch_and_history() {
        let dir = std::env::temp_dir().join(format!("ws-git-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let path = dir.display().to_string();
        run_git(&path, &["init", "-b", "main"]).unwrap();
        run_git(&path, &["-c", "user.name=WorkSpace", "-c", "user.email=test@example.invalid",
            "commit", "--no-gpg-sign", "--allow-empty", "-m", "initial"]).unwrap();
        let git = |action: &str, value: &str| git_action(path.clone(), action.into(), value.into());
        assert!(git("create", "-bad").is_err());
        git("create", "feature/test").unwrap();
        assert!(git("branches", "").unwrap().contains("refs/heads/feature/test"));
        git("switch", "main").unwrap();
        let history = git("history", "").unwrap();
        let hash = history.split('\x1f').nth(1).unwrap();
        assert!(git("commit", hash).unwrap().contains("initial"));
        run_git(&path, &["clone", ".", "peer"]).unwrap();
        let peer = dir.join("peer").display().to_string();
        run_git(&path, &["-c", "user.name=WorkSpace", "-c", "user.email=test@example.invalid",
            "commit", "--no-gpg-sign", "--allow-empty", "-m", "second"]).unwrap();
        assert_eq!(git_status(peer.clone()).behind, Some(0));
        assert!(git_sync(peer.clone()));
        assert_eq!(git_summary(peer.clone()).unwrap()["behind"], 1);
        let status = git_status(peer.clone());
        assert_eq!(status.behind, Some(1));
        assert_eq!(status.upstream.as_deref(), Some("origin/main"));
        assert!(status.fetched_at.is_some() && status.remote_url.is_some());
        assert!(status.last_commit.unwrap().contains("WorkSpace"));
        assert_eq!(display_remote("https://user:secret@example.org/api.git?key=private"), "https://example.org/api.git");
        git_pull(peer.clone()).unwrap();
        assert_eq!(git_status(peer.clone()).behind, Some(0));
        let action=|a:&str,v:&str|git_action(peer.clone(),a.into(),v.into());
        let file=dir.join("peer").join("file [1].txt");
        fs::write(&file,"data").unwrap();
        assert!(action("files","").unwrap().contains("?? file [1].txt"));
        action("stage","file [1].txt").unwrap();
        assert!(action("file-diff","file [1].txt").unwrap().contains("+data"));
        action("unstage","file [1].txt").unwrap();
        assert!(action("discard","file [1].txt").is_err());
        action("branch-at",&format!("{hash}\nbranch-menu")).unwrap();
        action("delete-branch","branch-menu").unwrap();
        git_action(peer.clone(), "track".into(), "origin/feature/test".into()).unwrap();
        assert_eq!(git_status(peer).branch.as_deref(), Some("feature/test"));
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn visual_studio_site_bindings() {
        let xml = r#"<sites><site name="other"/><site name="Api">
            <application path="/"><virtualDirectory path="/" physicalPath="D:\My Api"/></application>
            <bindings><binding bindingInformation="*:5100:localhost"/>
            <binding bindingInformation="*:44312:localhost"/></bindings></site></sites>"#;
        assert_eq!(
            parse_site(xml, "api"),
            Some((PathBuf::from(r"D:\My Api"), vec![5100, 44312]))
        );
    }

    #[test]
    fn tcp_owners_and_conflicts() {
        for address in ["127.0.0.1:0", "[::1]:0"] {
            let socket = TcpListener::bind(address).unwrap();
            let port = socket.local_addr().unwrap().port();
            assert!(listeners()[&std::process::id()].contains(&port));
            assert!(launch_command(Path::new("."), "npm start", Some(port)).is_err());
        }
    }

    #[test]
    #[ignore = "Read-only check of a local IIS Express HTTPS site via WORKSPACE_IIS_DIR"]
    fn iis_local_https_config() {
        let dir = PathBuf::from(std::env::var_os("WORKSPACE_IIS_DIR").unwrap());
        let mut cmd = Command::new("iisexpress");
        let endpoint = iis_launch::configure(&mut cmd, &dir, None).unwrap();
        assert!(endpoint.https);
        assert_eq!(detect_port(&dir,"dotnet"), Some(endpoint.port));
        assert!(cmd.get_args().any(|arg| arg.to_string_lossy().starts_with("/site:")));
        eprintln!("https://localhost:{} {:?}", endpoint.port, cmd);
    }

    #[test]
    fn iis_https_solution_bindings() {
        let root = tempfile::tempdir().unwrap();
        let dir = root.path().join("My Site");
        let vs = root.path().join(".vs").join("Other.ci").join("config");
        fs::create_dir(&dir).unwrap();
        fs::create_dir_all(&vs).unwrap();
        fs::write(dir.join("Site.csproj"), "<Project><UseIISExpress>true</UseIISExpress><IISExpressSSLPort>44341</IISExpressSSLPort><IISUrl>https://localhost:44341/</IISUrl></Project>").unwrap();
        assert_eq!(detect_port(&dir, "dotnet"), Some(44341));
        assert_eq!(project_defaults(dir.display().to_string(), "dotnet".into())["tls"], serde_json::json!([44341]));
        let config = vs.join("applicationhost.config");
        let xml = format!(r#"<sites><site name="My Site" id="2">
          <application path="/"><virtualDirectory path="/" physicalPath="{}"/></application>
          <bindings><binding protocol="http" bindingInformation="*:1234:localhost"/>
          <binding protocol="https" bindingInformation="*:44341:localhost"/></bindings></site></sites>"#, dir.display());
        for invalid in [xml.replace("https","http"), xml.replace("44341","44342"),
                        xml.replace("localhost","other.host"), xml.replace("My Site","Other")] {
            fs::write(&config, invalid).unwrap();
            assert!(iis_launch::configure(&mut Command::new("iisexpress"), &dir, None).is_err());
        }
        fs::write(&config, &xml).unwrap();
        for (requested, port, https) in [(None,44341,true),(Some(44341),44341,true),(Some(1234),1234,false)] {
            let mut cmd = Command::new("iisexpress");
            let endpoint = iis_launch::configure(&mut cmd, &dir, requested).unwrap();
            assert_eq!((endpoint.port,endpoint.https),(port,https));
            assert_eq!(cmd.get_args().map(|a|a.to_string_lossy().to_string()).collect::<Vec<_>>(),
                [format!("/config:{}",config.display()), "/site:My Site".to_owned()]);
        }
        let mut cmd = Command::new("iisexpress");
        assert!(!iis_launch::configure(&mut cmd, &dir, Some(5011)).unwrap().https);
        assert!(cmd.get_args().any(|a|a=="/port:5011"));
    }

    #[test]
    fn iis_profiles_and_websites(){
        let root=tempfile::tempdir().unwrap();
        let dir=root.path();
        fs::create_dir(dir.join("Properties")).unwrap();
        fs::write(dir.join("Site.csproj"),"<Project/>").unwrap();
        fs::write(dir.join("Site.csproj.user"),"<UseIISExpress> true </UseIISExpress><IISUrl>http://localhost:51001/test/</IISUrl>").unwrap();
        assert!(legacy_web(dir));
        assert_eq!(iis_port(dir),Some(51001));
        let file=dir.join("Properties/launchSettings.json");
        fs::write(&file,r#"{"iisSettings":{"iisExpress":{"applicationUrl":"http://localhost:51321/site"}},"profiles":{"Local":{"commandName":"IISExpress","launchUrl":"swagger"}}}"#).unwrap();
        assert_eq!(detect_port(dir,"dotnet"),Some(51321));
        assert_eq!(project_defaults(dir.display().to_string(),"dotnet".into())["command"],"iisexpress");
        assert_eq!(project_defaults(dir.display().to_string(),"dotnet".into())["missingBin"],true);
        fs::create_dir(dir.join("bin")).unwrap();
        fs::write(dir.join("bin/Site.dll"),"fixture").unwrap();
        assert_eq!(project_defaults(dir.display().to_string(),"dotnet".into())["missingBin"],false);
        fs::write(file,r#"{"profiles":{"Kestrel":{"commandName":"Project","applicationUrl":"http://localhost:5555"},"VS":{"commandName":"IISExpress"}}}"#).unwrap();
        assert!(!legacy_web(dir));
        assert_eq!(detect_port(dir,"dotnet"),Some(5555));
        assert!(detect_stack(dir).unwrap().1.contains("IIS Express"));
        let site=dir.join("Website");
        fs::create_dir(&site).unwrap();
        fs::write(site.join("Web.config"),"<configuration/>").unwrap();
        assert!(detect_stack(&site).is_none());
        fs::write(site.join("Default.aspx"),"Test").unwrap();
        assert!(legacy_web(&site));
        let mut list=Vec::new();scan_dir(&site,0,&mut list);
        assert_eq!(list[0].name,"Website");
    }
    #[test]
    fn iis_waits_for_response_body() {
        let listener=TcpListener::bind("127.0.0.1:0").unwrap();
        let port=listener.local_addr().unwrap().port();
        let server=thread::spawn(move||{
            let (mut stream,_)=listener.accept().unwrap();
            let mut request=[0u8;1024];
            let len=stream.read(&mut request).unwrap();
            assert!(String::from_utf8_lossy(&request[..len]).to_lowercase().contains(&format!("host: localhost:{port}")));
            stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n").unwrap();
            thread::sleep(std::time::Duration::from_millis(350));
            stream.write_all(b"OK").unwrap();
        });
        let start=std::time::Instant::now();
        assert_eq!(iis_response(port,false).unwrap().0,200);
        assert!(start.elapsed().as_millis()>=350);
        server.join().unwrap();
    }
    #[test]
    #[ignore = "Requires IIS Express and a trusted localhost certificate"]
    fn iis_express_https_probe() {
        let root = tempfile::tempdir().unwrap();
        let site = root.path().join("Test Site");
        let config = root.path().join(".vs/config");
        fs::create_dir(&site).unwrap();
        fs::create_dir_all(&config).unwrap();
        let template = PathBuf::from(std::env::var_os("ProgramFiles").unwrap())
            .join("IIS Express/config/templates/PersonalWebServer/applicationhost.config");
        let port = (44300..=44399).find(|p| port_available(*p)).unwrap();
        let xml = fs::read_to_string(template).unwrap()
            .replace(r"%IIS_SITES_HOME%\WebSite1", &quick_xml::escape::escape(site.to_string_lossy()))
            .replace(r#"protocol="http" bindingInformation=":8080:localhost""#,
                     &format!(r#"protocol="https" bindingInformation="*:{port}:localhost""#));
        fs::write(config.join("applicationhost.config"), xml).unwrap();
        fs::write(site.join("Web.csproj"), format!("<Project><IISExpressSSLPort>{port}</IISExpressSSLPort></Project>")).unwrap();
        fs::write(site.join("index.html"), "workspace-ready").unwrap();
        let (mut command, endpoint) = launch_command(&site, "iisexpress", None).unwrap();
        assert_eq!(endpoint, Some(iis_launch::Endpoint {port, https:true}));
        let mut child = command.current_dir(&site).stdin(Stdio::null()).spawn().unwrap();
        let mut result = None;
        for _ in 0..40 {
            thread::sleep(std::time::Duration::from_millis(125));
            if child.try_wait().unwrap().is_some() { break; }
            if !port_available(port) {
                result = Some(iis_response(port, true));
                if result.as_ref().is_some_and(Result::is_ok) { break; }
            }
        }
        let _ = child.kill();
        child.wait().unwrap();
        assert_eq!(result, Some(Ok((200,String::new()))));
    }

    #[test]
    #[ignore = "requires IIS Express"]
    fn iis_express_site() {
        let dir = std::env::temp_dir().join(format!("WorkSpace IIS {}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        fs::write(dir.join("Web.config"), "<configuration/>").unwrap();
        fs::write(
            dir.join("Site.csproj"),
            "<TargetFrameworkVersion>v4.8</TargetFrameworkVersion>",
        )
        .unwrap();
        fs::write(dir.join("probe.txt"), "workspace-ok").unwrap();
        fs::write(dir.join("index.html"), "workspace-ready").unwrap();
        let port = TcpListener::bind("127.0.0.1:0")
            .unwrap()
            .local_addr()
            .unwrap()
            .port();
        let mut child = launch_command(&dir, "dotnet run --project \"Site.csproj\"", Some(port))
            .unwrap().0
            .current_dir(&dir)
            .stdin(Stdio::null())
            .spawn()
            .unwrap();
        let mut sys = System::new();
        let pid = Pid::from_u32(child.id());
        let mut found = false;
        for _ in 0..50 {
            thread::sleep(std::time::Duration::from_millis(100));
            sys.refresh_processes_specifics(
                ProcessesToUpdate::Some(&[pid]),
                true,
                sysinfo::ProcessRefreshKind::nothing().with_cmd(sysinfo::UpdateKind::Always),
            );
            if let Some(process) = sys.process(pid) {
                let paths = HashMap::from([("site".to_owned(), dir.display().to_string())]);
                if process_ports(process, &listeners()).contains(&port)
                    && external_project(process, &paths).as_deref() == Some("site")
                {
                    let response = hidden_command("curl.exe")
                        .args([
                            "--noproxy",
                            "*",
                            "--max-time",
                            "3",
                            &format!("http://localhost:{port}/probe.txt"),
                        ])
                        .output()
                        .unwrap();
                    found = response.stdout == b"workspace-ok" && iis_response(port,false).is_ok_and(|r|r.0==200);
                    if found {
                        break;
                    }
                }
            }
            if child.try_wait().unwrap().is_some() {
                break;
            }
        }
        let _ = child.kill();
        child.wait().unwrap();
        drop(sys);
        drop(child);
        for attempt in 0..100 {
            match fs::remove_dir_all(&dir) {
                Ok(()) => break,
                Err(err) if attempt < 99 && err.raw_os_error() == Some(32) => {
                    thread::sleep(std::time::Duration::from_millis(100));
                }
                Err(err) => panic!("{}: {err}", dir.display()),
            }
        }
        assert!(found);
    }
}

#[tauri::command(async)]
fn stop_external(state: SState<'_>, id: String, pid: u32, started_at: i64) -> Result<(), String> {
    let changed = "Phiên ngoài đã thay đổi. Vui lòng kiểm tra lại PID.";
    let path = {
        let st = state.lock().map_err(|_| "Không lấy được trạng thái nội bộ")?;
        let (known_pid, start, path) = st.external.get(&id).ok_or(changed)?;
        if *known_pid != pid || *start != started_at || st.running.contains_key(&id)
            || pid <= 4 || pid == std::process::id() {
            return Err(changed.into());
        }
        path.clone()
    };
    #[cfg(windows)]
    {
        use std::os::windows::io::{FromRawHandle, OwnedHandle};
        use windows_sys::Win32::System::Threading::{
            OpenProcess, PROCESS_TERMINATE, PROCESS_SYNCHRONIZE, PROCESS_QUERY_LIMITED_INFORMATION,
        };
        // Hold the same process object through validation and termination.
        let raw = unsafe { OpenProcess(PROCESS_TERMINATE | PROCESS_SYNCHRONIZE |
            PROCESS_QUERY_LIMITED_INFORMATION, 0, pid) };
        if raw.is_null() {
            return Err(format!("Không mở được PID {pid}: {}", std::io::Error::last_os_error()));
        }
        let handle = unsafe { OwnedHandle::from_raw_handle(raw) };
        let target = Pid::from_u32(pid);
        let mut sys = System::new();
        sys.refresh_processes_specifics(ProcessesToUpdate::Some(&[target]), true,
            sysinfo::ProcessRefreshKind::nothing().with_cmd(sysinfo::UpdateKind::Always)
                .with_cwd(sysinfo::UpdateKind::Always).with_exe(sysinfo::UpdateKind::Always));
        let process = sys.process(target).ok_or(changed)?;
        if process.start_time() as i64 * 1000 != started_at {
            return Err(changed.into());
        }
        let tcp = listeners();
        let matches = if let Some((site, ports)) = configured_site(process) {
            site.to_string_lossy().eq_ignore_ascii_case(&path)
                && tcp.get(&4).is_some_and(|bound| ports.iter().any(|p| bound.contains(p)))
        } else {
            !process_ports(process, &tcp).is_empty()
                && external_project(process, &HashMap::from([(id, path)])).is_some()
        };
        if !matches { return Err(changed.into()); }
        terminate_process_handle(&handle)
    }
    #[cfg(not(windows))]
    Err("Dừng phiên ngoài chỉ hỗ trợ Windows".into())
}

#[tauri::command(async)]
fn project_metrics(
    state: SState<'_>,
    ids: Vec<String>,
    paths: Option<HashMap<String, String>>,
    discover: Option<bool>,
) -> Vec<Metrics> {
    let mut st = match state.lock() {
        Ok(state) => state,
        Err(_) => return Vec::new(),
    };

    // Giữ System trong state để các lần lấy mẫu CPU có dữ liệu so sánh.
    use sysinfo::{ProcessRefreshKind, UpdateKind};
    let tcp = listeners();
    let paths=paths.unwrap_or_default();
    let full=discover.unwrap_or(false) || st.discovered.map_or(true, |last|last.elapsed().as_secs()>=12);
    let mut children=HashMap::<Pid,Vec<Pid>>::new();
    let mut external=HashMap::new();
    let configured_ports;
    if full {
    st.sys.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing().with_cpu().with_memory(),
    );
    // Only inspect command lines for TCP servers and HTTP.sys hosts.
    let servers: Vec<_> = st
        .sys
        .processes()
        .iter()
        .filter(|(pid, p)| {
            tcp.contains_key(&pid.as_u32()) || p.name().eq_ignore_ascii_case("iisexpress.exe")
        })
        .map(|(pid, _)| *pid)
        .collect();
    st.sys.refresh_processes_specifics(
        ProcessesToUpdate::Some(&servers),
        false,
        ProcessRefreshKind::nothing()
            .with_exe(UpdateKind::OnlyIfNotSet)
            .with_cmd(UpdateKind::OnlyIfNotSet)
            .with_cwd(UpdateKind::OnlyIfNotSet),
    );
    let mut detected = HashMap::new();
    for (pid, process) in st.sys.processes() {
        if let Some(parent) = process.parent() {
            children.entry(parent).or_default().push(*pid);
        }
        if let Some((dir, mut ports)) = configured_site(process) {
            ports.retain(|port| {
                tcp.get(&4)
                    .is_some_and(|listeners| listeners.contains(port))
            });
            if !ports.is_empty() {
                if let Some((id, _)) = paths
                    .iter()
                    .find(|(_, path)| dir.to_string_lossy().eq_ignore_ascii_case(path))
                {
                    external.insert(id.clone(), (*pid, process.start_time() as i64 * 1000));
                    detected.insert(*pid, ports);
                }
            }
        } else if !process_ports(process, &tcp).is_empty() {
            if let Some(id) = external_project(process, &paths) {
                external.insert(id, (*pid, process.start_time() as i64 * 1000));
            }
        }
    }
    st.external = external.iter().filter_map(|(id, (pid, start))| {
        Some((id.clone(), (pid.as_u32(), *start, paths.get(id)?.clone())))
    }).collect();
    st.discovered=Some(std::time::Instant::now());
    st.iis_ports=detected;
    } else {
        for (pid,process) in st.sys.processes() {
            if let Some(parent)=process.parent(){children.entry(parent).or_default().push(*pid);}
        }
        let mut pending:Vec<_>=st.running.values().map(|r|Pid::from_u32(r.pid))
            .chain(st.external.values().map(|e|Pid::from_u32(e.0))).collect();
        let mut known=std::collections::HashSet::new();
        while let Some(pid)=pending.pop(){
            if known.insert(pid){if let Some(kids)=children.get(&pid){pending.extend(kids);}}
        }
        let targets:Vec<_>=known.into_iter().collect();
        if !targets.is_empty(){
            st.sys.refresh_processes_specifics(ProcessesToUpdate::Some(&targets),true,
                ProcessRefreshKind::nothing().with_cpu().with_memory());
        }
        for (id,(pid,start,path)) in &st.external {
            let pid=Pid::from_u32(*pid);
            if paths.get(id)==Some(path) && st.sys.process(pid).is_some_and(|p|p.start_time() as i64*1000==*start){
                external.insert(id.clone(),(pid,*start));
            }
        }
    }
    configured_ports=&st.iis_ports;
    // sysinfo reports 100% per logical processor. Use the same CPU list
    // sysinfo initialized when refreshing processes above.
    let logical = st.sys.cpus().len();
    // Attribute nested project trees to their closest root regardless of row order.
    let roots: std::collections::HashSet<_> = ids.iter().filter_map(|id|
        st.running.get(id).map(|r| Pid::from_u32(r.pid))
            .or_else(|| external.get(id).map(|r| r.0))).collect();
    ids.iter()
        .map(|id| {
            let managed = st.running.get(id);
            let Some((root_pid, started_at)) = managed
                .map(|r| (Pid::from_u32(r.pid), r.started_at))
                .or_else(|| external.get(id).copied())
            else {
                return Metrics {
                    id: id.clone(),
                    pid: None,
                    cpu: None,
                    mem_mb: None,
                    uptime_sec: None,
                    alive: false,
                    external: false,
                    started_at: None,
                    ports: vec![],
                };
            };

            let mut ports = Vec::new();
            let mut cpu = 0.0f32;
            let mut mem_bytes = 0u64;
            let mut stack = vec![root_pid];
            let mut seen = std::collections::HashSet::new();
            seen.insert(root_pid);

            while let Some(current_pid) = stack.pop() {
                if let Some(process) = st.sys.process(current_pid) {
                    ports.extend(process_ports(process, &tcp));
                    if let Some(site) = configured_ports.get(&current_pid) {
                        ports.extend(site.iter().copied().filter(|p|tcp.get(&4).is_some_and(|v|v.contains(p))));
                    }
                    cpu += process.cpu_usage();
                    mem_bytes = mem_bytes.saturating_add(process.memory());
                }

                for child in children.get(&current_pid).into_iter().flatten() {
                    if !roots.contains(child) && seen.insert(*child) {
                        stack.push(*child);
                    }
                }
            }
            ports.sort_unstable();
            ports.dedup();
            let uptime_sec = ((now_ms() - started_at) / 1000).max(0) as u64;
            let alive = st.sys.process(root_pid).is_some();

            Metrics {
                id: id.clone(),
                pid: Some(root_pid.as_u32()),
                external: managed.is_none(),
                started_at: Some(started_at),
                ports,
                cpu: Some(machine_cpu(cpu, logical)),
                // Process::memory() trả byte; hợp đồng frontend là MiB.
                mem_mb: Some(mem_bytes as f32 / (1024.0 * 1024.0)),
                uptime_sec: Some(uptime_sec),
                alive,
            }
        })
        .collect()
}

fn machine_cpu(raw: f32, logical: usize) -> f32 {
    (raw / logical.max(1) as f32).clamp(0.0, 100.0)
}

#[test]
fn cpu_is_a_share_of_machine_capacity() {
    assert_eq!(machine_cpu(100., 8), 12.5);
    assert_eq!(machine_cpu(320., 16), 20.);
    assert_eq!(machine_cpu(801., 8), 100.);
    assert_eq!(machine_cpu(0., 0), 0.);
}

// ============================== Git ==============================

fn run_git(path: &str, args: &[&str]) -> Result<String, String> {
    let out = hidden_command("git")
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

#[tauri::command(async)]
fn git_summary(path: String) -> Option<serde_json::Value> {
    let output = run_git(&path, &["--no-optional-locks", "status", "--porcelain=v2", "--branch"]).ok()?;
    let mut branch = None;
    let mut behind = None;
    let mut dirty = 0;
    for line in output.lines() {
        if let Some(name) = line.strip_prefix("# branch.head ") {
            branch = Some(name);
        } else if let Some(counts) = line.strip_prefix("# branch.ab ") {
            behind = counts.split_once(" -").and_then(|(_, n)| n.parse::<u32>().ok());
        } else if ["1 ", "2 ", "u ", "? "].iter().any(|prefix| line.starts_with(*prefix)) {
            dirty += 1;
        }
    }
    let root = run_git(&path, &["rev-parse", "--show-toplevel"]).ok()?;
    let tip = if behind.is_some() {
        run_git(&path, &["rev-parse", "--verify", "@{upstream}"]).ok()
    } else { None };
    Some(serde_json::json!({"branch":branch,"dirty":dirty,"behind":behind,
        "root":root.trim(),"tip":tip.as_deref().map(str::trim)}))
}

// Fetch only the tracked branch. Never merge or change the working tree.
#[tauri::command(async)]
fn git_sync(path: String) -> bool {
    let Ok(info) = run_git(&path, &["for-each-ref", "--points-at=HEAD",
        "--format=%(HEAD)%09%(upstream:remotename)%09%(upstream:remoteref)", "refs/heads/"])
        else { return false };
    let Some((remote, source)) = info.lines().find_map(|s| s.strip_prefix("*\t")?.split_once('\t'))
        else { return false };
    if remote == "." { return true; }
    if remote.is_empty() || !source.starts_with("refs/heads/") { return false; }
    hidden_command("git").arg("-C").arg(&path)
        .env("GIT_TERMINAL_PROMPT","0").env("GCM_INTERACTIVE","never")
        .env("GIT_SSH_COMMAND","ssh -o BatchMode=yes -o ConnectTimeout=10")
        .args(["-c","http.lowSpeedLimit=1","-c","http.lowSpeedTime=20",
            "fetch","--quiet","--no-tags","--no-prune","--no-recurse-submodules",
            "--no-auto-maintenance","--",remote,source])
        .stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null())
        .status().is_ok_and(|s| s.success())
}

#[tauri::command(async)]
fn project_defaults(path: String, stack: String) -> serde_json::Value {
    let dir = Path::new(&path);
    let command = if stack == "dotnet" && legacy_web(dir) {
        "iisexpress".to_owned()
    } else {
        run_command_for(dir, &stack)
    };
    let mut routes = Vec::<String>::new();
    let mut spec_paths = Vec::<String>::new();
    let mut tls = Vec::<u16>::new();
    if command == "iisexpress" {
        if let Some(endpoint) = iis_launch::configured(dir).filter(|e| e.https) {
            tls.push(endpoint.port);
        }
    }
    let mut sources = Vec::new();
    let mut add = |route: &str, source: &str| {
        let route = format!("/{}", route.trim().trim_start_matches('/'));
        if !routes.contains(&route) && !route.contains("://") {
            routes.push(route);
            sources.push(source.to_owned());
        }
    };
    if stack=="fastapi"{add("/docs","FastAPI");}
    let launch = "Properties/launchSettings.json";
    if let Some(config) = read_json_file(&dir.join(launch)) {
        if let Some(profiles) = config["profiles"].as_object() {
            for profile in profiles.values() {
                if profile["commandName"].as_str().is_some_and(|kind| kind != "Project" && kind!="IISExpress") { continue; }
                if let Some(route) = profile["launchUrl"].as_str() {
                    add(route, launch);
                }
                if let Some(urls) = profile["applicationUrl"].as_str() {
                    for url in urls.split(';').filter(|url| url.starts_with("https://")) {
                        if let Some(port) = url.trim_end_matches('/').rsplit(':').next().and_then(|n| n.parse().ok()) {
                            tls.push(port);
                        }
                    }
                }
            }
        }
    }
    for file in ["Program.cs", "Startup.cs", "App_Start/SwaggerConfig.cs", "src/main.ts",
                 "server.js", "index.js", "main.go", "main.py", "app.py", "package.json"] {
        let path = dir.join(file);
        if !path.metadata().is_ok_and(|m| m.is_file() && m.len() < 512_000) { continue; }
        let Ok(code) = fs::read_to_string(path) else { continue };
        for marker in ["SwaggerModule.setup(", "RoutePrefix =", "swaggerUi.serve", "MapHealthChecks(", "MapOpenApi("] {
            if let Some((before, after)) = code.split_once(marker) {
                let value = if marker == "swaggerUi.serve" {
                    before.rsplit_once(".use(").map(|(_,v)| v).unwrap_or("")
                } else { after };
                if let Some(quote @ ('"' | '\'')) = value.trim_start().chars().next() {
                    if let Some((route,_)) = value.trim_start()[1..].split_once(quote) {
                        add(&route.replace("{documentName}", "v1"), file);
                    }
                }
            }
        }
        for marker in ["SwaggerEndpoint(", "RouteTemplate =", "openapi_url=", "openapi_url ="] {
            for section in code.split(marker).skip(1) {
                let literal=section.trim_start();
                let Some(quote @ ('"' | '\''))=literal.chars().next() else {continue};
                let Some((value,_))=literal[1..].split_once(quote) else {continue};
                if value.contains("://") || value.contains('?') || value.contains("..") || value.starts_with("//") {continue}
                let path=format!("/{}",value.trim_start_matches("./").trim_start_matches('/').replace("{documentName}", "v1"));
                if [".json",".yaml",".yml"].iter().any(|suffix|path.ends_with(suffix)) && !spec_paths.contains(&path) {
                    spec_paths.push(path);
                }
            }
        }
        if code.contains("UseSwaggerUI(") || code.contains("EnableSwaggerUi(") { add("/swagger",file); }
        if code.contains("MapOpenApi()") { add("/openapi/v1.json",file); }
        if code.contains("MapScalarApiReference(") { add("/scalar/v1",file); }
        if code.contains("FastAPI(") { add("/docs",file); }
        if code.contains("ginSwagger.") { add("/swagger/index.html",file); }
        if code.contains("swagger-ui-express") { add("/api-docs",file); }
    }
    let missing_bin=command=="iisexpress" && !fs::read_dir(dir.join("bin")).into_iter().flatten().flatten()
        .any(|e|e.path().extension().is_some_and(|x|x.eq_ignore_ascii_case("dll")));
    serde_json::json!({"command":command,"missingBin":missing_bin,"routes":routes,"sources":sources,"tls":tls,"specPaths":spec_paths,
        "install":project_tools::install(dir,&stack),"build":project_build::defaults(dir,&stack)})
}

fn display_remote(raw: &str) -> String {
    let url = raw.trim().split(['?', '#']).next().unwrap_or_default();
    if let Some((scheme, rest)) = url.split_once("://") {
        let host = rest.split_once('/').map_or(rest, |(host, _)| host);
        if let Some((credentials, _)) = host.rsplit_once('@') {
            return format!("{scheme}://{}", &rest[credentials.len() + 1..]);
        }
    }
    url.to_owned()
}

#[tauri::command(async)]
fn git_status(path: String) -> GitInfo {
    let repo = hidden_command("git")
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
            upstream: None,
            remote_url: None,
            repo_root: None,
            fetched_at: None,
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

    let read = |args: &[&str]| run_git(&path, args).ok()
        .and_then(|output| output.lines().next().map(str::trim).map(str::to_owned))
        .filter(|value| !value.is_empty());
    let repo_root = read(&["rev-parse", "--show-toplevel"]);
    let upstream = read(&["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"]);
    let remote = branch.as_ref().and_then(|name| read(&["config", "--get", &format!("branch.{name}.remote")]))
        .unwrap_or_else(|| "origin".into());
    let remote_url = read(&["remote", "get-url", "--", &remote]).map(|url| display_remote(&url));
    let fetched_at = read(&["rev-parse", "--git-path", "FETCH_HEAD"])
        .and_then(|file| fs::metadata(Path::new(&path).join(file)).ok())
        .filter(|meta| meta.len() > 0)
        .and_then(|meta| meta.modified().ok())
        .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
        .map(|time| time.as_secs());
    let last_commit = run_git(&path, &["log", "-1", "--pretty=format:%h %s — %an, %ar"])
        .ok()
        .map(|value| value.trim().to_string());

    GitInfo {
        is_repo: true,
        branch,
        dirty,
        ahead: ahead_behind.map(|(ahead, _)| ahead),
        behind: ahead_behind.map(|(_, behind)| behind),
        last_commit,
        upstream,
        remote_url,
        repo_root,
        fetched_at,
    }
}

#[tauri::command(async)]
fn git_action(path: String, action: String, value: String) -> Result<String, String> {
    match action.as_str() {
        "files"=>menu::files(&path),
        "stage"|"unstage"|"discard"|"open-file"|"file-diff"=>menu::file_action(&path,&action,&value),
        "compare"|"message"|"detach"|"branch-at"|"merge"|"cherry-pick"|"revert"=>menu::revision(&path,&action,&value),
        "delete-branch" if !value.starts_with('-')&&!value.contains("@{")=>{
            run_git(&path,&["check-ref-format","--branch",&value])?;
            run_git(&path,&["branch","-d","--",&value])
        }
        "push"=>{
            let branch=run_git(&path,&["symbolic-ref","--short","HEAD"])?;
            if branch.trim()!=value || value.starts_with('-'){return Err("Nhánh đã thay đổi".into())}
            let remote=run_git(&path,&["config","--get",&format!("branch.{value}.remote")]).unwrap_or_else(|_|"origin".into());
            run_git(&path,&["push","--",remote.trim(),&format!("refs/heads/{value}:refs/heads/{value}")])
        }
        "fetch" => run_git(&path, &["fetch", "--all"]),
        "branches" => run_git(&path, &[
            "for-each-ref", "--sort=refname",
            "--format=%(refname)%09%(HEAD)%09%(symref)",
            "refs/heads", "refs/remotes", "refs/tags",
        ]),
        "history" => run_git(&path, &[
            "log", "--all", "--topo-order", "--no-color", "-150", "--date=short",
            "--format=%P%x1f%H%x1f%ad%x1f%an%x1f%D%x1f%s",
        ]),
        "changes" => run_git(&path, &["status", "--short"]),
        "working" => run_git(&path, &["diff", "--no-ext-diff", "--no-color", "--stat", "-p"]),
        "staged" => run_git(&path, &["diff", "--cached", "--no-ext-diff", "--no-color", "--stat", "-p"]),
        "commit" if matches!(value.len(), 40 | 64) && value.bytes().all(|b| b.is_ascii_hexdigit()) => {
            run_git(&path, &["show", "--no-ext-diff", "--no-color", "--stat", "-p", &value, "--"])
        }
        "switch" | "create" | "track" => {
            if value.starts_with('-') || value.contains("@{") || value == "HEAD" {
                return Err("Tên nhánh không hợp lệ".into());
            }
            run_git(&path, &["check-ref-format", "--branch", &value])?;
            match action.as_str() {
                "create" => run_git(&path, &["switch", "-c", &value]),
                "track" => run_git(&path, &["switch", "--track", &format!("refs/remotes/{value}")]),
                _ => run_git(&path, &["switch", "--no-guess", &value]),
            }
        }
        _ => Err("Thao tác Git không hợp lệ".into()),
    }
}

#[tauri::command(async)]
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
    ("java", "Java", "EclipseAdoptium.Temurin.21.JDK"),
    ("python", "Python", "Python.Python.3.12"),
    ("uv", "uv", "astral-sh.uv"),
    ("bun", "Bun", "Oven-sh.Bun"),
];
const MANUAL_TOOLS: &[(&str, &str)] = &[
    ("mvn","Maven"), ("gradle","Gradle"), ("php","PHP"), ("flutter","Flutter"),
    ("poetry","Poetry"), ("pnpm","pnpm"), ("yarn","Yarn"), ("npm","npm"),
];

fn check_tool_version(cmd: &str, args: &[&str]) -> Option<String> {
    let out = hidden_command(cmd).args(args).output().ok()?;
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

fn studio_service(app:&tauri::AppHandle)->Result<std::sync::Arc<studio_probe::sessions::Studio>, String>{
    use std::sync::Arc;
    use studio_probe::sessions::Studio;
    static STUDIO: Mutex<Option<Arc<Studio>>> = Mutex::new(None);
    let mut state=STUDIO.lock().map_err(|_|"storage")?;
    if state.is_none(){
        let dir=app.path().app_local_data_dir().map_err(|_|"storage")?.join("studio-v2");
        *state=Some(Studio::open(dir)?);
    }
    state.clone().ok_or_else(||"storage".to_string())
}
#[tauri::command]
async fn studio_task(payload: serde_json::Value, app: tauri::AppHandle,window:tauri::WebviewWindow) -> Result<serde_json::Value,String>{
    if window.label()!="main"{return Err("denied".into())}
    tauri::async_runtime::spawn_blocking(move||{
        if payload["op"]=="providerIcon" {
            let root=app.path().app_local_data_dir().map_err(|_|"storage")?;
            return studio_provider_icon::info(payload["vendor"].as_str().unwrap_or(""),&root);
        }
        if payload["op"]=="profileInfo" {
            return studio_probe::profile_info(payload["profile"].as_str().unwrap_or("")).map_err(String::from);
        }
        if payload["op"]=="pickText" {
            use std::io::Read;
            let Some(path)=rfd::FileDialog::new().pick_file() else {return Ok(serde_json::Value::Null)};
            if !path.is_file(){return Err("invalid".into())}
            let mut text=String::new();
            std::fs::File::open(&path).map_err(|_|"open")?.take(2_000_001).read_to_string(&mut text).map_err(|_|"UTF-8")?;
            if text.len()>2_000_000 || text.contains(char::from(0)){return Err("size/format".into())}
            return Ok(serde_json::json!({"name":path.file_name().and_then(|n|n.to_str()),"folder":path.parent(),"text":text}))
        }
        studio_service(&app)?.handle(payload)
    }).await.map_err(|_|"studio".to_string())?
}

#[tauri::command(async)]
fn studio_check(agent: String, app: tauri::AppHandle) -> Result<serde_json::Value, String> {
    static CHECK: Mutex<()> = Mutex::new(());
    let _guard = CHECK.try_lock().map_err(|_| "AI Studio busy".to_string())?;
    let dir = app.path().app_local_data_dir().map_err(|_| "AI Studio directory")?.join("studio-check");
    fs::create_dir_all(&dir).map_err(|_| "AI Studio directory")?;
    Ok(studio_probe::probe(&agent, &dir))
}

#[tauri::command(async)]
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
                _ => stacks::runtime_path(id),
            };
            ToolInfo {
                id: id.to_string(),
                label: label.to_string(),
                version,
                winget_id: Some(winget.to_string()),
            }
        })
        .chain(MANUAL_TOOLS.iter().copied().map(|(id,label)|ToolInfo{
            id:id.into(),label:label.into(),version:stacks::runtime_path(id),winget_id:None
        }))
        .collect()
}

#[tauri::command(async)]
fn install_tool(id: String, upgrade: Option<bool>) -> Result<String, String> {
    let winget_id = TOOLS
        .iter()
        .find(|(tid, _, _)| *tid == id)
        .map(|(_, _, w)| w.to_string())
        .ok_or_else(|| format!("Không biết toolchain: {id}"))?;

    let out = hidden_command("winget")
        .args([
            if upgrade.unwrap_or(false) {"upgrade"} else {"install"},
            "--id",
            &winget_id,
            "-e",
            "--source", "winget",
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
    #[cfg(windows)]
    let shell = shell_handle(child.as_ref())?;
    #[cfg(not(windows))]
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
            #[cfg(windows)]
            shell,
            #[cfg(not(windows))]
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

#[cfg(windows)]
fn shell_handle(child: &dyn portable_pty::Child) -> Result<std::os::windows::io::OwnedHandle, String> {
    use std::os::windows::io::BorrowedHandle;
    let raw = child.as_raw_handle().ok_or("Không có handle của shell")?;
    // The child owns this handle until the wait thread takes it.
    unsafe { BorrowedHandle::borrow_raw(raw) }.try_clone_to_owned().map_err(|e| e.to_string())
}

#[cfg(windows)]
fn terminate_process_handle(handle: &std::os::windows::io::OwnedHandle) -> Result<(), String> {
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::System::Threading::{TerminateProcess, WaitForSingleObject};
    // portable-pty 0.8.1 inverts the Win32 return value. Confirm exit on
    // our duplicated handle, including a concurrent natural shell exit.
    let raw = handle.as_raw_handle();
    unsafe {
        if WaitForSingleObject(raw, 0) == 0 {
            return Ok(());
        }
        let stopped = TerminateProcess(raw, 1);
        let error = std::io::Error::last_os_error();
        if WaitForSingleObject(raw, 1500) == 0 {
            Ok(())
        } else if stopped == 0 {
            Err(error.to_string())
        } else {
            Err("Tiến trình chưa thoát sau 1,5 giây".into())
        }
    }
}

#[tauri::command(async)]
fn term_close(state: SState<'_>, id: String) -> Result<(), String> {
    let killer = {
        let st = state.lock().map_err(|_| "Không lấy được trạng thái nội bộ")?;
        let Some(session) = st.ptys.get(&id) else { return Ok(()); };
        #[cfg(windows)]
        let handle = session.shell.try_clone().map_err(|e| e.to_string())?;
        #[cfg(not(windows))]
        let handle = session.killer.clone_killer();
        handle
    };
    #[cfg(windows)]
    terminate_process_handle(&killer)?;
    #[cfg(not(windows))]
    {
        let mut killer = killer;
        killer.kill().map_err(|e| e.to_string())?;
    }
    // The wait thread owns session removal and releases the PTY.
    Ok(())
}

// ============================== Mở ngoài & thông tin app ==============================

#[tauri::command]
fn open_external(target: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // Truyền URL trực tiếp cho Explorer để giữ nguyên query string.
        if target.starts_with("http://") || target.starts_with("https://") {
            let _ = hidden_command("explorer")
                .arg(&target)
                .creation_flags(0x0800_0000)
                .spawn()
                .map_err(|e| format!("Không mở được liên kết: {e}"))?;
        } else {
            let p = PathBuf::from(&target);
            if !p.is_dir() {
                return Err(format!("Thư mục không tồn tại: {target}"));
            }
            hidden_command("explorer")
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
        hidden_command(prog)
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
        license: include_str!("../../LICENSE"),
        os: std::env::consts::OS.to_string(),
    }
}

// ============================== Main ==============================

#[tauri::command(async)]
fn note_window(window: tauri::WebviewWindow, app: AppHandle, id: String, open: bool) -> Result<(), String> {
    if id.len() != 36 || !id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-') {
        return Err("Mã ghi chú không hợp lệ".into());
    }
    let label = format!("note-{id}");
    if window.label() != "main" && (window.label() != label || open) {
        return Err("Chỉ có thể đóng ghi chú hiện tại.".into());
    }
    if let Some(window) = app.get_webview_window(&label) {
        if !open {
            return window.close().map_err(|e| e.to_string());
        }
        window.unminimize().map_err(|e| e.to_string())?;
        return window.set_focus().map_err(|e| e.to_string());
    }
    if !open {
        return Ok(());
    }
    let window = tauri::WebviewWindowBuilder::new(
        &app, &label, tauri::WebviewUrl::App("index.html".into()),
    )
    .initialization_script(format!("window.workspaceNoteId = '{id}';"))
    .title(crate::locale::text("Ghi chú · WorkSpace", "Notes · WorkSpace"))
    .inner_size(370.0, 430.0)
    .min_inner_size(280.0, 240.0)
    .always_on_top(true)
    .build()
    .map_err(|e| e.to_string())?;
    window.on_window_event(move |event| {
        if matches!(event, tauri::WindowEvent::Destroyed) {
            let _ = app.emit_to("main", "note-closed", &id);
        }
    });
    Ok(())
}

#[tauri::command]
fn note_opacity(window: tauri::WebviewWindow, percent: u8) -> Result<(), String> {
    if !window.label().starts_with("note-") || !(30..=100).contains(&percent) {
        return Err("Độ hiển thị ghi chú không hợp lệ.".into());
    }
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{
            GetWindowLongW, SetLayeredWindowAttributes, SetWindowLongW,
            GWL_EXSTYLE, LWA_ALPHA, WS_EX_LAYERED,
        };
        let hwnd = window.hwnd().map_err(|e| e.to_string())?.0;
        let alpha = ((percent as u16 * 255 + 50) / 100) as u8;
        // Only change the calling note's top-level HWND, preserving other styles.
        unsafe {
            let style = GetWindowLongW(hwnd, GWL_EXSTYLE);
            let layered = WS_EX_LAYERED as i32;
            if style & layered == 0 {
                if percent == 100 { return Ok(()); }
                SetWindowLongW(hwnd, GWL_EXSTYLE, style | layered);
            }
            if SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA) == 0 {
                let err = std::io::Error::last_os_error();
                if style & layered == 0 { SetWindowLongW(hwnd, GWL_EXSTYLE, style); }
                return Err(err.to_string());
            }
        }
        Ok(())
    }
    #[cfg(not(windows))]
    Err("Độ hiển thị cửa sổ chỉ hỗ trợ Windows.".into())
}

mod database;

fn restrict_commands(
    dispatch: impl Fn(tauri::ipc::Invoke<tauri::Wry>) -> bool + Send + Sync + 'static,
) -> impl Fn(tauri::ipc::Invoke<tauri::Wry>) -> bool + Send + Sync + 'static {
    move |invoke| {
        if !window_command_allowed(invoke.message.webview_ref().label(), invoke.message.command()) {
            invoke.resolver.reject("Cửa sổ không có quyền thực hiện lệnh này.");
            return true;
        }
        dispatch(invoke)
    }
}

fn window_command_allowed(label: &str, command: &str) -> bool {
    match command {
        "screen_frame" => label.starts_with("screen-"),
        "note_window" | "local_data" => label == "main" || label.starts_with("note-"),
        "note_opacity" => label.starts_with("note-"),
        _ => label == "main",
    }
}

#[test]
fn secondary_windows_are_scoped() {
    for action in ["desktop_lab","term_write","db_action","install_update","phone","open_external","studio_check"] {
        assert!(window_command_allowed("main",action));
        for label in ["note-1","screen-1","unknown"] {
            assert!(!window_command_allowed(label, action));
        }
    }
    assert!(window_command_allowed("screen-1","screen_frame"));
    assert!(window_command_allowed("note-1","note_window"));
    assert!(!window_command_allowed("note-1","screen_frame"));
}

fn main() {
    tray::wait_for_update();
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _| quick_share::startup(app,args)))
        .setup(|app| {
            if let (Some(window),Some(icon))=(app.get_webview_window("main"),app.default_window_icon()){
                window.set_icon(icon.clone())?;
            }
            let handle=app.handle().clone();
            tauri::async_runtime::spawn(async move {
                use tauri::Manager;
                for delay in [0,3,10,30,60] {
                    if delay>0 {tauri::async_runtime::spawn_blocking(move||std::thread::sleep(std::time::Duration::from_secs(delay))).await.ok();}
                    if phonelink::phone_action(handle.clone(),handle.state::<phonelink::Link>(), "restore".into(),None).await.is_ok(){break;}
                }
            });
            let args:Vec<_>=std::env::args_os().map(|a|a.to_string_lossy().into_owned()).collect();
            if args.len()>1 {quick_share::startup(app.handle(),args);}
            if let Err(e) = tray::setup(app) { eprintln!("Tray: {e}"); }
            Ok(())
        })
        .manage(Mutex::new(AppState::new()))
        .manage(database::Pool::default())
        .manage(powertoy::PowerToy::default())
        .manage(desktop_lab::Desktop::default())
        .manage(quick_share::Pending::default())
        .manage(phonelink::Link::default())
        .invoke_handler(restrict_commands(tauri::generate_handler![
            phonelink::phone,
            project_cleaner::project_cleaner,
            local_data::local_data,
            powertoy::powertoy_config,
            desktop_lab::desktop_lab,
            phonelink::screen_frame,
            quick_share::quick_share,
            tray::background_mode,
            tray::startup_mode,
            locale::set_language,
            tray::hide_to_tray,
            tray::quit_workspace,
            tray::restore_workspace,
            api::api_client,
            updates::check_update,
            menu::save_text,
            menu::tool_folder,
            updates::install_update,
            database::db_action,
            database::db_binding,
            note_window,
            note_opacity,
            pick_folder,
            scan_root,
            repair_dotnet,
            project_defaults,
            git_summary,
            git_roots,
            git_sync,
            start_project,
            project_tools::project_links,
            project_tools::package_info,
            project_tools::project_health,
            project_tools::project_changes,
            project_build::build_project,
            project_build::cancel_build,
            stop_project,
            stop_external,
            project_metrics,
            port_available,
            iis_ready,
            port_snapshot,
            git_status,
            git_pull,
            git_tools::git_tools,
            git_action,
            doctor,
            studio_check,
            studio_task,
            studio_web::studio_web,
            install_tool,
            term_open,
            term_write,
            term_resize,
            term_close,
            open_external,
            app_info
        ]))
        .build(tauri::generate_context!())
        .expect("lỗi khi chạy WorkSpace");
    let code = app.run_return(|handle, event| {
        if matches!(event,tauri::RunEvent::Exit) {
            handle.state::<powertoy::PowerToy>().shutdown();
            handle.state::<desktop_lab::Desktop>().shutdown();
        }
    });
    if let Err(error) = updates::finish_update() {
        eprintln!("Không khôi phục được bản cập nhật: {error}");
    }
    std::process::exit(code);
}
