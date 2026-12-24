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
// Prefer known user/system installations, then search user-configured absolute
// local PATH directories for native provider executables. No renderer-supplied
// path, shell shim, current-directory executable or project checkout is run.
fn program_locations(agent: &str) -> Probe<&'static [(&'static str,&'static str)]> {
    match agent {
        "codex"=>Ok(&[
            ("APPDATA",r"npm\node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe"),
            ("LOCALAPPDATA",r"Programs\OpenAI\Codex\bin\codex.exe"),
            ("USERPROFILE",r".local\bin\codex.exe"),
            ("LOCALAPPDATA",r"Microsoft\WinGet\Links\codex.exe"),
            ("PROGRAMFILES",r"OpenAI\Codex\bin\codex.exe"),
        ]),
        "claude"=>Ok(&[
            ("APPDATA",r"npm\node_modules\@anthropic-ai\claude-code\bin\claude.exe"),
            ("USERPROFILE",r".local\bin\claude.exe"),
            ("LOCALAPPDATA",r"Programs\Claude\bin\claude.exe"),
            ("LOCALAPPDATA",r"Microsoft\WinGet\Links\claude.exe"),
        ]),
        "agy"=>Ok(&[
            ("LOCALAPPDATA",r"agy\bin\agy.exe"),
            ("USERPROFILE",r".local\bin\agy.exe"),
            ("LOCALAPPDATA",r"Microsoft\WinGet\Links\agy.exe"),
            ("LOCALAPPDATA",r"Programs\antigravity\bin\agy.exe"),
        ]),
        _=>Err("missing"),
    }
}
fn find_program(agent: &str, root: impl Fn(&str)->Probe<PathBuf>) -> Probe<PathBuf> {
    program_locations(agent)?.iter()
        .filter_map(|(key,relative)|root(key).ok().map(|p|p.join(relative)))
        .find(|p|p.is_file()).ok_or("missing")
}
fn cli_names(agent: &str) -> Probe<&'static [&'static str]> {
    match agent {
        "codex"=>Ok(&["codex.exe",r"node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe"]),
        "claude"=>Ok(&["claude.exe",r"node_modules\@anthropic-ai\claude-code\bin\claude.exe"]),
        "agy"=>Ok(&["agy.exe"]),
        _=>Err("missing"),
    }
}
fn local_absolute(path: &Path) -> bool {
    #[cfg(windows)]
    {
        use std::path::{Component, Prefix};
        path.is_absolute() && matches!(path.components().next(),
            Some(Component::Prefix(prefix)) if matches!(prefix.kind(), Prefix::Disk(_) | Prefix::VerbatimDisk(_)))
    }
    #[cfg(not(windows))]
    { path.is_absolute() }
}
fn in_source_checkout(dir: &Path) -> bool {
    dir.ancestors().any(|parent| parent.join(".git").exists()
        || (parent.join("src-tauri").join("Cargo.toml").is_file() && parent.join("ui").join("index.html").is_file()))
}
fn safe_path_dir(dir: &Path, excluded: &[PathBuf]) -> bool {
    local_absolute(dir) && !excluded.iter().any(|x| dir == x) && !in_source_checkout(dir)
}
fn find_path_program(agent: &str, dirs: impl IntoIterator<Item=PathBuf>, excluded: &[PathBuf]) -> Probe<PathBuf> {
    let names=cli_names(agent)?;
    for entry in dirs {
        if !local_absolute(&entry) {continue}
        let Ok(dir)=entry.canonicalize() else {continue};
        if !safe_path_dir(&dir,excluded) {continue}
        for basename in names {
            let candidate=dir.join(basename);
            if !candidate.is_file() {continue}
            let Ok(exe)=candidate.canonicalize() else {continue};
            if exe.extension().and_then(|v| v.to_str()).is_some_and(|v| v.eq_ignore_ascii_case("exe"))
                && exe.parent().is_some_and(|parent|safe_path_dir(parent,excluded)) {
                return Ok(exe)
            }
        }
    }
    Err("missing")
}
fn program(agent: &str) -> Probe<PathBuf> {
    if let Ok(path)=find_program(agent,base) {return Ok(path)}
    let excluded=[env::current_dir().ok(),env::current_exe().ok().and_then(|p|p.parent().map(Path::to_path_buf))]
        .into_iter().flatten().filter_map(|p|p.canonicalize().ok()).collect::<Vec<_>>();
    let path=env::var_os("PATH").ok_or("missing")?;
    find_path_program(agent,env::split_paths(&path),&excluded)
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
    Ok(Some(home))
}
fn initialized_scope(label:&str)->Probe<Option<PathBuf>>{
    let scope=isolated(label)?;
    if let Some(path)=&scope{
        if !profile_directory(path)?{return Err("signedOut")}
    }
    Ok(scope)
}
fn login_status(label:&str,path:&Path,dir:&Path)->Probe<bool>{
    if codex_label(label) {return Ok(codex(path,label)?.0["status"]=="local")}
    let isolated=initialized_scope(label)?;
    if label.starts_with('H') {
        let raw=scoped_output(path,&["auth","status","--json"],dir,isolated.as_deref())?;
        return serde_json::from_str::<Value>(&raw).map_err(|_|"protocol")?["loggedIn"].as_bool().ok_or("protocol")
    }
    let raw=scoped_output(path,&["login","--status"],dir,isolated.as_deref())?;
    Ok(raw.trim().starts_with("Signed in as "))
}
pub fn profile_info(label:&str)->Probe<Value>{
    if codex_label(label){
        // A clean installation has no added Codex accounts. Polling account
        // status must not initialize homes or pretend the default slot exists.
        if codex_profile_paths(&codex_profile_root()?,label)?.is_none(){
            return Ok(json!({"label":label,"status":"uninitialized","windows":[]}))
        }
        return Ok(codex(&program("codex")?,label)?.0)
    }
    let home=match initialized_scope(label){
        Ok(home)=>home,
        Err("signedOut")=>return Ok(json!({"label":label,"status":"uninitialized","windows":[]})),
        Err(err)=>return Err(err)
    };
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
// Serializes all authentication mutations, regardless of the originating view.
static AUTH_MUTATION:std::sync::Mutex<()>=std::sync::Mutex::new(());
pub fn login_empty(label:&str)->Probe<Value>{
    let _guard=AUTH_MUTATION.try_lock().map_err(|_|"busy")?;
    let codex=codex_label(label);
    let claude=label.starts_with('H');
    let scoped=if codex{None}else{isolated(label)?};
    let path=program(if codex{"codex"}else if claude{"claude"}else{"agy"})?;
    let root=base("LOCALAPPDATA")?.join("WorkSpace-Spike0").join("trial-01");
    let home=root.join(format!("home-{label}"));
    let dir=root.join(format!("fake-{label}"));
    if codex {let _=codex_profile_paths(&root,label)?;}
    // Only this explicit login action may initialize an empty Codex profile.
    std::fs::create_dir_all(&dir).map_err(|_|"storage")?;
    if codex{std::fs::create_dir_all(&home).map_err(|_|"storage")?;}
    if let Some(scope)=&scoped{std::fs::create_dir_all(scope).map_err(|_|"storage")?;}
    if login_status(label,&path,&dir)? {return Ok(json!(true))}
    let args:&[&str]=if codex{&["-c","cli_auth_credentials_store=\"keyring\"","login"]}else if claude{&["auth","login","--claudeai"]}else{&["login"]};
    let mut proc=spawn_scoped(&path,args,&dir,if codex{Some(&home)}else{None},scoped.as_deref())?;
    // The CLI owns its browser login; discard (never log) auth-flow output,
    // so a full pipe cannot block completion. No credentials are supplied via stdin.
    drop(proc.0.stdin.take());
    if let Some(mut out)=proc.0.stdout.take(){
        thread::spawn(move||{let _=std::io::copy(&mut out,&mut std::io::sink());});
    }
    for _ in 0..1200 {
        if let Some(exit)=proc.0.try_wait().map_err(|_|"launch")? {
            if !exit.success() || !login_status(label,&path,&dir)? {return Err("signedOut")}
            return Ok(json!(true));
        }
        thread::sleep(Duration::from_millis(250))
    }
    Err("timeout")
}
fn logout_target(label:&str,confirm_shared:bool)->Probe<(&'static str,&'static [&'static str])>{
    if codex_label(label){
        return Ok(("codex",&["-c","cli_auth_credentials_store=\"keyring\"","logout"]));
    }
    let bytes=label.as_bytes();
    if bytes.len()==2 && bytes[0]==b'H' && bytes[1].is_ascii_uppercase(){
        return Ok(("claude",&["auth","logout"]));
    }
    // Antigravity's official CLI shares the OS keyring across local surfaces.
    // We cannot prove that isolated HOME paths prevent account-wide logout.
    if label=="G" {
        return if confirm_shared {Ok(("agy",&["logout"]))} else {Err("sharedAuthScope")};
    }
    if bytes.len()==2 && bytes[0]==b'G' && bytes[1].is_ascii_uppercase() {
        return Err("sharedAuthScope");
    }
    Err("profile")
}
fn auth_command_exit(path:&Path,args:&[&str],dir:&Path,home:Option<&Path>,scope:Option<&Path>)->Probe<i32>{
    let mut proc=spawn_scoped(path,args,dir,home,scope)?;
    drop(proc.0.stdin.take());
    if let Some(mut out)=proc.0.stdout.take(){
        thread::spawn(move||{let _=std::io::copy(&mut out,&mut std::io::sink());});
    }
    for _ in 0..120 {
        if let Some(exit)=proc.0.try_wait().map_err(|_|"launch")?{
            return exit.code().ok_or("protocol")
        }
        thread::sleep(Duration::from_millis(250));
    }
    Err("timeout")
}
fn claude_logout_status(path:&Path,dir:&Path,scope:&Path)->Probe<bool>{
    // Current Claude CLI reports its effective config directory in JSON. Require
    // that proof before removing any credential; older CLI versions fail closed.
    let raw=scoped_output(path,&["auth","status"],dir,Some(scope))?;
    let info:Value=serde_json::from_str(&raw).map_err(|_|"protocol")?;
    let config=info["configDirectory"].as_str().ok_or("sharedAuthScope")?;
    let actual=Path::new(config).canonicalize().map_err(|_|"sharedAuthScope")?;
    if scope.canonicalize().map_err(|_|"sharedAuthScope")? != actual {return Err("sharedAuthScope")}
    info["loggedIn"].as_bool().ok_or("protocol")
}
pub(super) fn logout_profile(label:&str,confirm_shared:bool)->Probe<Value>{
    let _guard=AUTH_MUTATION.try_lock().map_err(|_|"busy")?;
    let (vendor,args)=logout_target(label,confirm_shared)?;
    let path=program(vendor)?;
    let root=base("LOCALAPPDATA")?.join("WorkSpace-Spike0").join("trial-01");
    let profile_home=root.join(format!("home-{label}"));
    // Shared Anti may be logged in independently of the Studio login dialog.
    let dir=if vendor=="agy"{
        let scratch=base("LOCALAPPDATA")?.join("WorkSpace").join("studio-check");
        std::fs::create_dir_all(&scratch).map_err(|_|"storage")?;scratch
    }else{root.join(format!("fake-{label}"))};
    if !dir.is_dir(){return Err("profile")}
    let home=if vendor=="codex" {
        if !profile_home.is_dir(){return Err("profile")}
        Some(profile_home.as_path())
    }else{None};
    let scope=if vendor=="claude"{initialized_scope(label)?}else{None};
    let signed_in=||match vendor{
        "codex"=>login_status(label,&path,&dir),
        "claude"=>claude_logout_status(&path,&dir,scope.as_deref().ok_or("profile")?),
        "agy"=>match auth_command_exit(&path,&["login","--status"],&dir,None,None)?{
            0=>Ok(true),1=>Ok(false),_=>Err("protocol")
        },
        _=>Err("profile")
    };
    if !signed_in()?{return Ok(json!(true))}
    if auth_command_exit(&path,args,&dir,home,scope.as_deref())?!=0 {return Err("logoutFailed")}
    if signed_in()?{return Err("logoutFailed")}
    Ok(json!(true))
}
fn codex_profile_root()->Probe<PathBuf>{
    Ok(base("LOCALAPPDATA")?.join("WorkSpace-Spike0").join("trial-01"))
}
fn profile_directory(path:&Path)->Probe<bool>{
    match std::fs::metadata(path){
        Ok(meta) if meta.is_dir()=>Ok(true),
        Ok(_)=>Err("profile"),
        Err(err) if err.kind()==std::io::ErrorKind::NotFound=>Ok(false),
        Err(_)=>Err("storage"),
    }
}
fn codex_profile_paths(root:&Path,label:&str)->Probe<Option<(PathBuf,PathBuf)>>{
    if !codex_label(label){return Err("profile")}
    let home=root.join(format!("home-{label}"));
    let dir=root.join(format!("fake-{label}"));
    // Inspect presence only. Never read or overwrite legacy auth material.
    match std::fs::symlink_metadata(home.join("auth.json")){
        Ok(_)=>return Err("authStore"),
        Err(err) if err.kind()==std::io::ErrorKind::NotFound=>{},
        Err(_)=>return Err("storage"),
    }
    if !profile_directory(&home)? || !profile_directory(&dir)?{
        return Ok(None)
    }
    Ok(Some((home,dir)))
}
fn connect_codex(path: &Path, label: &str, cwd: Option<&Path>) -> Probe<Server> {
    let (home,dir)=codex_profile_paths(&codex_profile_root()?,label)?.ok_or("signedOut")?;
    if let Some(cwd)=cwd{
        if !profile_directory(cwd)?{return Err("profile")}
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
// App-server GetAccountResponse.account is explicitly nullable. A missing or
// malformed field is a protocol error, not proof of sign-out. Only a verifiable
// ChatGPT account can own a Studio subscription-backed conversation.
fn codex_account_identity(info:&Value)->Probe<Option<String>>{
    let acc=info.get("account").ok_or("protocol")?;
    if acc.is_null(){return Ok(None)}
    let kind=acc["type"].as_str().ok_or("protocol")?;
    if kind!="chatgpt"{return Err("accountType")}
    let email=acc["email"].as_str().map(|s|s.trim().to_lowercase())
        .filter(|s|!s.is_empty()).ok_or("identity")?;
    Ok(Some(email))
}
fn codex(path: &Path, label: &str) -> Probe<(Value, Option<String>)> {
    let mut s=match connect_codex(path,label,None){
        Ok(s)=>s,
        Err("signedOut")=>return Ok((json!({"label":label,"status":"uninitialized","windows":[]}),None)),
        Err(err)=>return Err(err),
    };
    let info=s.rpc(2,"account/read",json!({"refreshToken":false}))?;
    let identity=codex_account_identity(&info)?;
    if identity.is_none(){return Ok((json!({"label":label,"status":"signedOut","windows":[]}),None))}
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
    #[test]
    fn clean_codex_profile_is_uninitialized_without_creating_directories(){
        let fixture=tempfile::tempdir().unwrap();
        let root=fixture.path().join("new-user").join("trial-01");
        assert_eq!(codex_profile_paths(&root,"A"),Ok(None));
        assert_eq!(codex_profile_paths(&root,"B"),Ok(None));
        assert!(!root.exists());
        let home=root.join("home-A");
        let dir=root.join("fake-A");
        std::fs::create_dir_all(&home).unwrap();
        assert_eq!(codex_profile_paths(&root,"A"),Ok(None));
        assert!(!dir.exists());
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(codex_profile_paths(&root,"A"),Ok(Some((home.clone(),dir))));
        assert_eq!(codex_profile_paths(&root,"B"),Ok(None));
        // Fixture is an empty marker, not an actual credential file.
        std::fs::write(home.join("auth.json"),b"").unwrap();
        assert_eq!(codex_profile_paths(&root,"A"),Err("authStore"));
        assert_eq!(codex_profile_paths(&root,"../A"),Err("profile"));
    }
    #[test]
    fn codex_schema_distinguishes_signed_out_and_unusable_accounts(){
        assert_eq!(codex_account_identity(&json!({"account":null})),Ok(None));
        assert_eq!(codex_account_identity(&json!({})),Err("protocol"));
        assert_eq!(codex_account_identity(&json!({"account":{"type":"apiKey"}})),Err("accountType"));
        assert_eq!(codex_account_identity(&json!({"account":{"type":"amazonBedrock"}})),Err("accountType"));
        assert_eq!(codex_account_identity(&json!({"account":{"type":"gcp"}})),Err("accountType"));
        assert_eq!(codex_account_identity(&json!({"account":{"type":"chatgpt","email":null}})),Err("identity"));
        assert_eq!(codex_account_identity(&json!({"account":{"type":"chatgpt","email":" person@example.invalid "}})),Ok(Some("person@example.invalid".into())));
    }
    #[test]
    fn logout_is_provider_scoped_and_shared_anti_requires_confirmation(){
        assert_eq!(logout_target("A",false),Ok(("codex",&["-c","cli_auth_credentials_store=\"keyring\"","logout"][..])));
        assert_eq!(logout_target("CXG",false).unwrap().0,"codex");
        assert_eq!(logout_target("HA",false),Ok(("claude",&["auth","logout"][..])));
        assert_eq!(logout_target("G",false),Err("sharedAuthScope"));
        assert_eq!(logout_target("G",true),Ok(("agy",&["logout"][..])));
        assert_eq!(logout_target("GB",true),Err("sharedAuthScope"));
        assert_eq!(logout_target("../other",true),Err("profile"));
    }
    #[test]
    fn finds_desktop_codex_and_native_cli_installations() {
        let home=tempfile::tempdir().unwrap();
        let locate=|key:&str|if key=="LOCALAPPDATA" { Ok(home.path().to_path_buf()) } else { Err("missing") };
        assert_eq!(find_program("codex",locate),Err("missing"));
        let exe=home.path().join(r"Programs\OpenAI\Codex\bin\codex.exe");
        std::fs::create_dir_all(exe.parent().unwrap()).unwrap();
        std::fs::write(&exe,b"fixture").unwrap();
        assert_eq!(find_program("codex",locate),Ok(exe));
        assert_eq!(find_program("cmd.exe",locate),Err("missing"));
        assert_eq!(find_program("agy",locate),Err("missing"));
    }
    #[test]
    fn custom_path_discovery_stays_native_and_ignores_projects() {
        let temp=tempfile::tempdir().unwrap();
        let current=temp.path().join("Current");
        let repo=temp.path().join("renamed-checkout");
        let installed=temp.path().join("Other User").join("Tools custom");
        let wrapper=temp.path().join("npm custom");
        for dir in [&current,&repo,&installed,&wrapper] {std::fs::create_dir_all(dir).unwrap();}
        std::fs::create_dir_all(repo.join(".git")).unwrap();
        for dir in [&current,&repo,&installed] {std::fs::write(dir.join("codex.exe"),b"fixture").unwrap();}
        std::fs::write(installed.join("agy.exe"),b"fixture").unwrap();
        std::fs::write(installed.join("claude.exe"),b"fixture").unwrap();
        std::fs::write(wrapper.join("codex.cmd"),b"fixture").unwrap();
        let excluded=vec![current.canonicalize().unwrap()];
        let rejected=vec![PathBuf::from("."),PathBuf::from("relative-bin"),current.clone(),repo.clone(),wrapper.clone()];
        assert_eq!(find_path_program("codex",rejected.clone(),&excluded),Err("missing"));
        let mut dirs=rejected;dirs.push(installed.clone());
        for (agent,filename) in [("codex","codex.exe"),("agy","agy.exe"),("claude","claude.exe")] {
            assert_eq!(find_path_program(agent,dirs.clone(),&excluded),Ok(installed.join(filename).canonicalize().unwrap()));
        }
        assert_eq!(find_path_program("cmd.exe",dirs,&excluded),Err("missing"));
    }
}
