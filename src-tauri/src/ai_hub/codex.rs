use super::*;
use std::{
    io::{BufRead, BufReader, Read, Write},
    process::{Child, Stdio},
    sync::mpsc,
    time::Instant,
};
const HASH: &str = "3f42b12274b353ecb3ec555e6c8d0a43f6c6cb29c3a546179bc12dee4855deb6";
const SETTINGS:&str="cli_auth_credentials_store = \"keyring\"\napproval_policy = \"never\"\nsandbox_mode = \"read-only\"\n[analytics]\nenabled = false\n";

pub(super) struct Server {
    child: Child,
    pub(super) rx: mpsc::Receiver<Value>,
    deadline: Instant,
}
impl Drop for Server {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}
impl Server {
    pub(super) fn send(&mut self, v: Value) -> Result<()> {
        writeln!(self.child.stdin.as_mut().ok_or("Thiếu kênh Codex.")?, "{v}")?;
        Ok(())
    }
    pub(super) fn call(&mut self, id: u32, method: &str, params: Value) -> Result<Value> {
        self.send(json!({"id":id,"method":method,"params":params}))?;
        loop {
            let v = self
                .rx
                .recv_timeout(self.deadline.saturating_duration_since(Instant::now()))
                .map_err(|_| "Codex ngắt kết nối hoặc quá thời gian.")?;
            if v.get("method").is_some() {
                if v.get("id").is_some() {
                    return Err("Codex yêu cầu quyền ngoài phạm vi A1.".into());
                }
                continue;
            }
            if v["id"] == id {
                return Ok(v.get("result").ok_or("Codex từ chối yêu cầu.")?.clone());
            }
        }
    }
}
fn base(key: &str) -> Result<PathBuf> {
    Ok(PathBuf::from(
        std::env::var_os(key).ok_or("Thiếu thư mục người dùng.")?,
    ))
}
fn login(s: &mut Server) -> Result<()> {
    let login = s.call(6, "account/login/start", json!({"type":"chatgpt"}))?;
    let login_id = field(&login, "loginId", 256)?;
    let url = tauri::Url::parse(field(&login, "authUrl", 16384)?)?;
    if !matches!(
        url.origin().ascii_serialization().as_str(),
        "https://auth.openai.com" | "https://chatgpt.com" | "https://auth.chatgpt.com"
    ) || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("Địa chỉ đăng nhập Codex không hợp lệ.".into());
    }
    let shell = base("SYSTEMROOT")?.join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
    if !crate::hidden_command(shell.to_str().ok_or("Thiếu trình mở liên kết.")?)
        .env("WS_LOGIN_URL", url.as_str())
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            "Start-Process -FilePath $env:WS_LOGIN_URL -ErrorAction Stop",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()?
        .success()
    {
        return Err("Không mở được trình duyệt.".into());
    }
    s.deadline = Instant::now() + Duration::from_secs(300);
    loop {
        let v =
            s.rx.recv_timeout(s.deadline.saturating_duration_since(Instant::now()))
                .map_err(|_| "Hết thời gian đăng nhập Codex.")?;
        if v["method"] == "account/login/completed" && v["params"]["loginId"] == login_id {
            if v["params"]["success"] != true {
                return Err("Đăng nhập chưa thành công.".into());
            }
            s.deadline = Instant::now() + Duration::from_secs(40);
            return Ok(());
        }
    }
}
fn paths(dir: &Path, slot: &str, sign_in: bool) -> Result<(PathBuf, PathBuf)> {
    if matches!(slot, "A" | "B") {
        if sign_in {
            return Err("Không đăng nhập đè hồ sơ Spike 0.".into());
        }
        let root = base("LOCALAPPDATA")?.join(r"WorkSpace-Spike0\trial-01");
        return Ok((
            root.join(format!("home-{slot}")),
            root.join(format!("fake-{slot}")),
        ));
    }
    if slot.len() != 32 || !slot.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Sai hồ sơ.".into());
    }
    let root = dir.join("profiles").join(slot);
    let home = root.join("home");
    let cwd = root.join("empty");
    if sign_in && !root.try_exists()? {
        fs::create_dir_all(&root)?;
        fs::create_dir(&home)?;
        fs::create_dir(&cwd)?;
        fs::OpenOptions::new()
            .create_new(true)
            .write(true)
            .open(home.join("config.toml"))?
            .write_all(SETTINGS.as_bytes())?;
    }
    Ok((home, cwd))
}
pub(super) fn probe(dir: &Path, slot: &str, sign_in: bool) -> Result<(String, Value)> {
    let (_, _, subject, h) = connect(dir, slot, sign_in)?;
    Ok((subject, h))
}
pub(super) fn connect(
    dir: &Path,
    slot: &str,
    sign_in: bool,
) -> Result<(Server, PathBuf, String, Value)> {
    let (home, cwd) = paths(dir, slot, sign_in)?;
    let exe=base("APPDATA")?.join(r"npm\node_modules\@openai\codex\node_modules\@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe");
    for dir in [&home, &cwd] {
        if !dir.is_dir()
            || fs::canonicalize(dir)? != PathBuf::from(format!(r"\\?\{}", dir.display()))
        {
            return Err("Không tìm thấy thư mục Codex riêng hoặc đường dẫn đã thay đổi.".into());
        }
    }
    if home.join("auth.json").try_exists()?
        || fs::read_to_string(home.join("config.toml"))? != SETTINGS
    {
        return Err("Cấu hình Codex khác Spike 0. Đã dừng để bảo vệ tài khoản.".into());
    }
    let mut hash = Sha256::new();
    let mut file = fs::File::open(&exe)?;
    let mut buf = [0; 65536];
    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hash.update(&buf[..n]);
    }
    if hash
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>()
        != HASH
    {
        return Err("Cần kiểm chứng lại bản Codex CLI. A1 chỉ nhận bản 0.172.0 đã thử.".into());
    }
    let mut cmd = crate::hidden_command(exe.to_str().ok_or("Đường dẫn Codex không hợp lệ.")?);
    cmd.env_clear()
        .env("CODEX_HOME", &home)
        .env("OTEL_SDK_DISABLED", "true");
    for k in "SYSTEMROOT WINDIR USERPROFILE HOMEDRIVE HOMEPATH APPDATA LOCALAPPDATA TEMP TMP COMSPEC PROGRAMFILES PROGRAMFILES(X86) PROGRAMDATA PATH PATHEXT SYSTEMDRIVE USERNAME USERDOMAIN".split_whitespace(){
  if let Some(v)=std::env::var_os(k){cmd.env(k,v);}
 }
    let mut child = cmd
        .current_dir(&cwd)
        .args([
            "app-server",
            "--listen",
            "stdio://",
            "-c",
            "features.apps=false",
            "-c",
            "features.plugins=false",
            "-c",
            "features.shell_tool=false",
            "-c",
            "features.multi_agent=false",
            "-c",
            "features.js_repl=false",
            "-c",
            "web_search=disabled",
            "-c",
            "windows.sandbox=mxc",
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()?;
    let out = child.stdout.take().ok_or("Thiếu đầu ra Codex.")?;
    let (tx, rx) = mpsc::sync_channel(16);
    let mut s = Server {
        child,
        rx,
        deadline: Instant::now() + Duration::from_secs(40),
    };
    std::thread::Builder::new().spawn(move || {
        for line in BufReader::new(out.take(8 * 1024 * 1024)).lines() {
            let Some(v) = line.ok().and_then(|l| serde_json::from_str(&l).ok()) else {
                break;
            };
            if tx.send(v).is_err() {
                break;
            }
        }
    })?;
    s.call(1,"initialize",json!({"clientInfo":{"name":"workspace_ai_hub","title":"WorkSpace","version":env!("CARGO_PKG_VERSION")},"capabilities":{"experimentalApi":false}}))?;
    s.send(json!({"method":"initialized"}))?;
    let cfg = s.call(2, "config/read", json!({"includeLayers":false}))?;
    let c = &cfg["config"];
    if c["cli_auth_credentials_store"] != "keyring"
        || c["sandbox_mode"] != "read-only"
        || c["approval_policy"] != "never"
        || c["web_search"] != "disabled"
        || c["mcp_servers"].as_object().is_some_and(|m| !m.is_empty())
    {
        return Err("Chính sách Codex chưa khớp.".into());
    }
    let mut user = s.call(3, "account/read", json!({"refreshToken":false}))?;
    if sign_in && user.get("account") == Some(&Value::Null) {
        login(&mut s)?;
        user = s.call(7, "account/read", json!({"refreshToken":false}))?;
    }
    if user["account"]["type"] != "chatgpt" {
        return Err("Hồ sơ cần đăng nhập ChatGPT.".into());
    }
    let subject = field(&user, "userId", 512)?;
    let models = s.call(4, "model/list", json!({"limit":100}))?;
    let list: Vec<_> = models["data"]
        .as_array()
        .ok_or("Thiếu danh sách model.")?
        .iter()
        .filter_map(|v| v["id"].as_str())
        .collect();
    let quota = s
        .call(5, "account/rateLimits/read", json!({}))
        .unwrap_or_default();
    let windows:Vec<_>=["primary","secondary"].iter().filter_map(|k|{
  let w=&quota["rateLimits"][*k];
  Some(json!({"used":w["usedPercent"].as_f64()?,"reset":w["resetsAt"].as_i64(),"minutes":w["windowDurationMins"].as_i64()}))
 }).collect();
    let masked = user["account"]["email"]
        .as_str()
        .and_then(|v| v.chars().next())
        .map(|x| format!("{x}***"));
    Ok((
        s,
        cwd,
        subject.into(),
        json!({"plan":user["account"]["planType"],"masked":masked,"models":list,"windows":windows,"allowed":quota["ordinaryUsageAllowed"]==true && quota["rateLimits"].is_object() && quota["rateLimits"]["spendControlReached"]!=true && !windows.iter().any(|w|w["used"].as_f64().unwrap_or(100.)>=100.)}),
    ))
}
