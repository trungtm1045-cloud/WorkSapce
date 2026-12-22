//! AI Studio discovery. No prompt, tool, login, logout or caller-supplied executable.
use serde_json::{json, Value};
#[path = "studio_sessions.rs"]
pub mod sessions;
use std::{
    env,
    io::{BufRead, BufReader, Read, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, Command, Stdio},
    sync::mpsc,
    thread,
    time::Duration,
};

type Probe<T> = Result<T, &'static str>;
fn base(key: &str) -> Probe<PathBuf> {
    env::var_os(key)
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or("missing")
}
fn program(agent: &str) -> Probe<PathBuf> {
    let path=match agent {
        "codex"=>base("APPDATA")?.join(r"npm\node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe"),
        "claude"=>base("APPDATA")?.join(r"npm\node_modules\@anthropic-ai\claude-code\bin\claude.exe"),
        "agy"=>base("LOCALAPPDATA")?.join(r"agy\bin\agy.exe"),
        _=>return Err("missing"),
    };
    if path.is_file() {
        Ok(path)
    } else {
        Err("missing")
    }
}
struct Process(Child);
impl Drop for Process {
    fn drop(&mut self) {
        drop(self.0.stdin.take());
        for _ in 0..10 {
            if let Ok(Some(_)) = self.0.try_wait() {
                return;
            }
            thread::sleep(Duration::from_millis(20))
        }
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}
fn spawn(path: &Path, args: &[&str], cwd: &Path, home: Option<&Path>) -> Probe<Process> {
    spawn_scoped(path,args,cwd,home,None)
}
fn spawn_scoped(path:&Path,args:&[&str],cwd:&Path,home:Option<&Path>,scope:Option<&Path>)->Probe<Process>{
    let mut cmd = Command::new(path);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    cmd.env_clear();
    for key in [
        "SystemRoot",
        "WINDIR",
        "USERPROFILE",
        "HOMEDRIVE",
        "HOMEPATH",
        "APPDATA",
        "LOCALAPPDATA",
        "TEMP",
        "TMP",
        "COMSPEC",
        "PROGRAMFILES",
        "PROGRAMFILES(X86)",
        "PROGRAMDATA",
        "PATH",
        "PATHEXT",
        "SYSTEMDRIVE",
        "USERNAME",
        "USERDOMAIN",
    ] {
        if let Some(v) = env::var_os(key) {
            cmd.env(key, v);
        }
    }
    if let Some(h) = home {
        cmd.env("CODEX_HOME", h);
    }
    if let Some(dir)=scope {
        for k in ["HOME","USERPROFILE","LOCALAPPDATA","APPDATA","CLAUDE_CONFIG_DIR"] {cmd.env(k,dir);}
    }
    cmd.env("OTEL_SDK_DISABLED", "true")
        .env("DISABLE_AUTOUPDATER", "1")
        .env("CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "1");
    cmd.args(args)
        .current_dir(cwd)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(if args.first() == Some(&"usage") {
            Stdio::piped()
        } else {
            Stdio::null()
        })
        .spawn()
        .map(Process)
        .map_err(|_| "launch")
}
fn output(path: &Path, args: &[&str], dir: &Path) -> Probe<String> {
    scoped_output(path,args,dir,None)
}
fn scoped_output(path:&Path,args:&[&str],dir:&Path,scope:Option<&Path>)->Probe<String>{
    let mut proc = spawn_scoped(path,args,dir,None,scope)?;
    drop(proc.0.stdin.take());
    let stdout = proc.0.stdout.take().ok_or("launch")?;
    let diagnostic = proc.0.stderr.take().map(|err| {
        thread::spawn(move || {
            let mut msg = String::new();
            let _ = err.take(16384).read_to_string(&mut msg);
            let msg = msg.to_lowercase();
            [
                "agy login",
                "not logged in",
                "not authenticated",
                "sign in to",
            ]
            .iter()
            .any(|s| msg.contains(s))
        })
    });
    let (tx, rx) = mpsc::channel();
    thread::spawn(move || {
        let mut text = String::new();
        if stdout.take(65536).read_to_string(&mut text).is_ok() {
            let _ = tx.send(text);
        }
    });
    let text = rx
        .recv_timeout(Duration::from_secs(8))
        .map_err(|_| "timeout")?;
    if let Some(diagnostic) = diagnostic {
        for _ in 0..50 {
            if let Ok(Some(status)) = proc.0.try_wait() {
                if status.success() {
                    return Ok(text);
                }
                if diagnostic.is_finished() && diagnostic.join().unwrap_or(false) {
                    return Err("signedOut");
                }
                return Err("protocol");
            }
            thread::sleep(Duration::from_millis(10));
        }
        return Err("timeout");
    }
    Ok(text)
}
struct Server {
    proc: Process,
    lines: mpsc::Receiver<Value>,
}
impl Server {
    fn start(mut proc: Process) -> Probe<Self> {
        let out = proc.0.stdout.take().ok_or("launch")?;
        let (tx, lines) = mpsc::sync_channel(8);
        thread::spawn(move || {
            for line in BufReader::new(out.take(2_000_000))
                .lines()
                .map_while(Result::ok)
            {
                if let Ok(v) = serde_json::from_str(&line) {
                    if tx.send(v).is_err() {
                        break;
                    }
                }
            }
        });
        Ok(Self { proc, lines })
    }
    fn send(&mut self, v: Value) -> Probe<()> {
        let stdin: &mut ChildStdin = self.proc.0.stdin.as_mut().ok_or("launch")?;
        writeln!(stdin, "{v}").map_err(|_| "protocol")
    }
    fn rpc(&mut self, id: u8, method: &str, params: Value) -> Probe<Value> {
        self.send(json!({"jsonrpc":"2.0","id":id,"method":method,"params":params}))?;
        let start = std::time::Instant::now();
        loop {
            let wait = Duration::from_secs(14)
                .checked_sub(start.elapsed())
                .ok_or("timeout")?;
            let line = self.lines.recv_timeout(wait).map_err(|e| match e {
                mpsc::RecvTimeoutError::Timeout => "timeout",
                _ => "protocol",
            })?;
            if line.get("method").is_some() {
                if !line["id"].is_null() {
                    return Err("permission");
                }
                continue;
            }
            if line["id"] == id {
                return line.get("result").cloned().ok_or("protocol");
            }
        }
    }
}
fn windows(data: &Value) -> Vec<Value> {
    ["primary","secondary"].into_iter().filter_map(|key|{
        let w=&data[key];
        let used=w["usedPercent"].as_f64().filter(|p|(0.0..=100.0).contains(p))?;
        Some(json!({"used":used,"minutes":w["windowDurationMins"].as_u64(),"reset":w["resetsAt"].as_u64()}))
    }).collect()
}
// Only allow the window, fraction and reset timestamp through the IPC boundary.
// agy reports *remaining* as a fraction, Codex reports *used* as a percentage.
fn agy_windows(data: &Value) -> Vec<Value> {
    let mut out = Vec::new();
    for group in data
        .pointer("/command/data/groups")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        for bucket in group["buckets"].as_array().into_iter().flatten() {
            let Some(left) = bucket["remaining_fraction"]
                .as_f64()
                .filter(|v| (0.0..=1.0).contains(v))
            else {
                continue;
            };
            let minutes = match bucket["window"].as_str() {
                Some("weekly") => Some(10080),
                Some("5h" | "five_hour" | "five_hours") => Some(300),
                Some("daily") => Some(1440),
                _ => None,
            };
            let reset = bucket["reset_time"].as_str().filter(|s| {
                s.len() <= 40
                    && s.contains('T')
                    && s.bytes()
                        .all(|b| b.is_ascii_digit() || b"-:TZ.+".contains(&b))
            });
            out.push(json!({"minutes":minutes,"used":100.0*(1.0-left),"resetIso":reset}));
        }
    }
    out
}

pub fn codex_label(label: &str) -> bool {
    label == "CXG" || (label.len()==1 && label!="G" && label.as_bytes()[0].is_ascii_uppercase())
}
fn isolated(label:&str) -> Probe<Option<PathBuf>> {
    if label=="G" {return Ok(None)}
    let bytes=label.as_bytes();
    if bytes.len()!=2 || !matches!(bytes[0],b'G'|b'H') || !bytes[1].is_ascii_uppercase() || label=="GA" {return Err("profile")}
    let home=base("LOCALAPPDATA")?.join("WorkSpace").join("studio-profiles").join(label);
    std::fs::create_dir_all(&home).map_err(|_|"storage")?;
    Ok(Some(home))
}
fn login_status(label:&str,path:&Path,dir:&Path)->Probe<bool>{
    if codex_label(label) {return Ok(codex(path,label)?.0["status"]=="local")}
    let isolated=isolated(label)?;
    if label.starts_with('H') {
        let raw=scoped_output(path,&["auth","status","--json"],dir,isolated.as_deref())?;
        return serde_json::from_str::<Value>(&raw).map_err(|_|"protocol")?["loggedIn"].as_bool().ok_or("protocol")
    }
    let raw=scoped_output(path,&["login","--status"],dir,isolated.as_deref())?;
    Ok(raw.trim().starts_with("Signed in as "))
}
pub fn profile_info(label:&str)->Probe<Value>{
    if codex_label(label){return Ok(codex(&program("codex")?,label)?.0)}
    let home=isolated(label)?;
    let dir=base("LOCALAPPDATA")?.join("WorkSpace").join("studio-check");
    std::fs::create_dir_all(&dir).map_err(|_|"storage")?;
    let claude=label.starts_with('H');
    let path=program(if claude{"claude"}else{"agy"})?;
    let ok=login_status(label,&path,&dir)?;
    let windows=if !claude && ok {
        scoped_output(&path,&["usage","--json"],&dir,home.as_deref()).ok()
         .and_then(|s|serde_json::from_str::<Value>(&s).ok()).map(|v|agy_windows(&v)).unwrap_or_default()
    } else {vec![]};
    Ok(json!({"label":label,"status":if ok{"local"}else{"signedOut"},"windows":windows}))
}
pub fn login_empty(label:&str)->Probe<Value>{
    static LOGIN:std::sync::Mutex<()>=std::sync::Mutex::new(());
    let _guard=LOGIN.try_lock().map_err(|_|"busy")?;
    let codex=codex_label(label);
    let claude=label.starts_with('H');
    let scoped=if codex{None}else{isolated(label)?};
    let path=program(if codex{"codex"}else if claude{"claude"}else{"agy"})?;
    let root=base("LOCALAPPDATA")?.join("WorkSpace-Spike0").join("trial-01");
    let home=root.join(format!("home-{label}"));
    let dir=root.join(format!("fake-{label}"));
    std::fs::create_dir_all(&dir).map_err(|_|"profile")?;
    if codex{std::fs::create_dir_all(&home).map_err(|_|"profile")?;}
    if login_status(label,&path,&dir)? {return Ok(json!(true))}
    let args:&[&str]=if codex{&["-c","cli_auth_credentials_store=\"keyring\"","login"]}else if claude{&["auth","login","--claudeai"]}else{&["login"]};
    let mut proc=spawn_scoped(&path,args,&dir,if codex{Some(&home)}else{None},scoped.as_deref())?;
    for _ in 0..720 {
        if let Some(exit)=proc.0.try_wait().map_err(|_|"launch")? {
            if !exit.success() || !login_status(label,&path,&dir)? {return Err("signedOut")}
            return Ok(json!(true));
        }
        thread::sleep(Duration::from_millis(250))
    }
    Err("timeout")
}
fn connect_codex(path: &Path, label: &str, cwd: Option<&Path>) -> Probe<Server> {
    if !codex_label(label) {
        return Err("profile");
    }
    let root = base("LOCALAPPDATA")?
        .join("WorkSpace-Spike0")
        .join("trial-01");
    let home = root.join(format!("home-{label}"));
    let dir = root.join(format!("fake-{label}"));
    if !home.is_dir() || !cwd.unwrap_or(&dir).is_dir() {
        return Err("profile");
    }
    if home.join("auth.json").exists() {
        return Err("profile");
    }
    let mut s = Server::start(spawn(
        path,
        &[
            "app-server",
            "--listen",
            "stdio://",
            "-c",
            "cli_auth_credentials_store=\"keyring\"",
            "-c",
            "features.apps=false",
            "-c",
            "features.plugins=false",
            "-c",
            "features.shell_tool=false",
            "-c",
            "web_search=disabled",
            "-c",
            "sandbox_mode=\"read-only\"",
            "-c",
            "model_provider=\"openai\"",
            "-c",
            "windows.sandbox=\"mxc\"",
            "-c",
            "features.multi_agent=false",
            "-c",
            "features.js_repl=false",
            "-c",
            "features.apply_patch_freeform=false",
            "-c",
            "mcp_servers={}",
        ],
        cwd.unwrap_or(&dir),
        Some(&home),
    )?)?;
    s.rpc(1,"initialize",json!({"clientInfo":{"name":"workspace_studio","version":"0.1.0"},"capabilities":{"experimentalApi":false}}))?;
    s.send(json!({"jsonrpc":"2.0","method":"initialized"}))?;
    Ok(s)
}
fn codex(path: &Path, label: &str) -> Probe<(Value, Option<String>)> {
    let mut s = connect_codex(path, label, None)?;
    let info = s.rpc(2, "account/read", json!({"refreshToken":false}))?;
    let acc = &info["account"];
    if acc.is_null() {
        return Ok((json!({"label":label,"status":"signedOut"}), None));
    }
    if acc["type"] != "chatgpt" {
        return Err("profile");
    }
    let identity = acc["email"]
        .as_str()
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty());
    let quota = s.rpc(3, "account/rateLimits/read", json!({}));
    let limits = quota
        .as_ref()
        .map(|v| windows(&v["rateLimits"]))
        .unwrap_or_default();
    Ok((
        json!({"label":label,"status":"local","windows":limits,"quotaError":quota.err()}),
        identity,
    ))
}
fn details(agent: &str, path: &Path, dir: &Path) -> Probe<Value> {
    match agent {
        "codex" => {
            let (a, b) = thread::scope(|scope| {
                let a = scope.spawn(|| codex(path, "A"));
                let b = codex(path, "B");
                (a.join().unwrap_or(Err("launch")), b)
            });
            let (a, ia) = a.unwrap_or_else(|e| (json!({"label":"A","status":e}), None));
            let (b, ib) = b.unwrap_or_else(|e| (json!({"label":"B","status":e}), None));
            let distinct = ia.zip(ib).map(|(l, r)| l != r);
            Ok(json!({"profiles":[a,b],"differentLogins":distinct}))
        }
        "claude" => {
            let raw = output(path, &["auth", "status", "--json"], dir)?;
            let info: Value = serde_json::from_str(&raw).map_err(|_| "protocol")?;
            let ok = info["loggedIn"].as_bool().ok_or("protocol")?;
            Ok(json!({"status":if ok{"local"}else{"signedOut"}}))
        }
        "agy" => {
            let mut s = Server::start(spawn(
                path,
                &["acp", "--stdio", "--disable-telemetry"],
                dir,
                None,
            )?)?;
            let v=s.rpc(1,"initialize",json!({"protocolVersion":1,"clientCapabilities":{},"clientInfo":{"name":"workspace_studio","version":"0.1.0"}}))?;
            if v["protocolVersion"] != 1 {
                return Err("protocol");
            }
            drop(s);
            let (usage, limits) = match output(path, &["usage", "--json"], dir) {
                Ok(raw) => {
                    let limits = serde_json::from_str::<Value>(&raw)
                        .map(|v| agy_windows(&v))
                        .unwrap_or_default();
                    (
                        if limits.is_empty() {
                            "unknown"
                        } else {
                            "usageRead"
                        },
                        limits,
                    )
                }
                Err("signedOut") => ("signedOut", vec![]),
                _ => ("unknown", vec![]),
            };
            Ok(
                json!({"status":"acp","usage":usage,"windows":limits,"resume":v["agentCapabilities"]["loadSession"]==true}),
            )
        }
        _ => Err("missing"),
    }
}
pub fn probe(agent: &str, dir: &Path) -> Value {
    let mut row = json!({"agent":agent});
    let result = (|| {
        let path = program(agent)?;
        let version = output(&path, &["--version"], dir)?;
        let version = version
            .split_whitespace()
            .find(|v| {
                v.len() < 32
                    && v.contains('.')
                    && v.bytes().all(|c| c.is_ascii_digit() || c == b'.')
            })
            .ok_or("protocol")?;
        row["version"] = json!(version);
        details(agent, &path, dir)
    })();
    match result {
        Ok(v) => row["details"] = v,
        Err(e) => row["error"] = json!(e),
    }
    row
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn quota_is_not_invented() {
        assert_eq!(windows(&json!({"secondary":{"usedPercent":101}})).len(), 0);
        let w = windows(
            &json!({"primary":{"usedPercent":0,"private":"hidden"},"secondary":{"usedPercent":100}}),
        );
        assert_eq!(w.len(), 2);
        assert!(w[0].get("private").is_none());
        assert!(w[0]["minutes"].is_null());
    }
    #[test]
    fn agy_remaining_and_missing_values() {
        let w = agy_windows(&json!({"command":{"data":{"groups":[{"buckets":[
            {"window":"weekly","remaining_fraction":1,"reset_time":"2026-12-29T03:03:27Z","id":"private"},
            {"window":"daily","remaining_fraction":0.25},
            {"remaining_fraction":0},{"remaining_fraction":-1},{}
        ]}]}}}));
        assert_eq!(w.len(), 3);
        assert_eq!(w[0]["minutes"], 10080);
        assert_eq!(w[0]["used"], 0.0);
        assert_eq!(w[1]["used"], 75.0);
        assert_eq!(w[2]["used"], 100.0);
        assert!(!w[0]["resetIso"].is_null());
        assert!(!format!("{w:?}").contains("private"));
    }
    #[test]
    fn refuses_unknown_commands() {
        assert!(program("cmd.exe").is_err())
    }
}
