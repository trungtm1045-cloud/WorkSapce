use percent_encoding::percent_decode_str;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{collections::BTreeMap, ptr::null_mut, sync::Mutex};
use std::{fs, net::SocketAddr, path::Path, process::Command, time::Duration};
mod drivers;
mod pgpass;
use drivers::{Engine, Session};

#[derive(Clone, Deserialize, Serialize)]
pub(crate) struct Profile {
    #[serde(default, rename="pgPass")]
    pg_pass: Option<String>,
    #[serde(default, rename="showAll")]
    show_all: bool,
    #[serde(default)]
    engine: Engine,
    #[serde(default,rename="authSource")]
    auth_source: String,
    #[serde(default)]
    windows: bool,
    host: String,
    port: u16,
    database: String,
    user: String,
    #[serde(default)]
    name: String,
    #[serde(default)]
    password: String,
    #[serde(default)]
    ssl: String,
}

fn decode(s: &str) -> Result<String, String> {
    percent_decode_str(s)
        .decode_utf8()
        .map(|s| s.into_owned())
        .map_err(|_| "DATABASE_URL sai mã hóa.".into())
}

fn parse_env(contents: &str) -> Result<Profile, String> {
    let value = contents
        .lines()
        .find_map(|line| {
            let line = line.trim().trim_start_matches('\u{feff}');
            let (key, value) = line
                .strip_prefix("export ")
                .unwrap_or(line)
                .split_once('=')?;
            (key.trim() == "DATABASE_URL").then(|| {
                value
                    .trim()
                    .split(" #")
                    .next()
                    .unwrap_or("")
                    .trim()
                    .trim_matches(['\'', '"'])
            })
        })
        .ok_or("Không tìm thấy DATABASE_URL trong .env.")?;
    let url = tauri::Url::parse(value).map_err(|_| "DATABASE_URL không hợp lệ.")?;
    if !matches!(url.scheme(), "postgres" | "postgresql") {
        return Err("Chỉ hỗ trợ PostgreSQL.".into());
    }
    let profile = Profile {
        pg_pass:None,show_all:false,
        engine: Engine::Postgres,auth_source:String::new(),
        windows: false,
        host: url.host_str().unwrap_or_default().into(),
        port: url.port().unwrap_or(5432),
        database: decode(url.path().trim_start_matches('/'))?,
        user: decode(url.username())?,
        name: String::new(),
        password: decode(url.password().unwrap_or_default())?,
        ssl: url
            .query_pairs()
            .find(|(k, _)| k == "sslmode")
            .map(|(_, v)| v.into_owned())
            .unwrap_or_else(|| "prefer".into()),
    };
    // JDBC often supplies the login separately in the driver dialog.
    if profile.host.is_empty() || profile.database.is_empty() {
        return Err("URL cần máy chủ và tên database.".into());
    }
    Ok(profile)
}

fn local_addr(p: &Profile) -> Result<SocketAddr, String> {
    let ip = match p.host.as_str() {
        "localhost" | "127.0.0.1" => "127.0.0.1",
        "[::1]" | "::1" => "::1",
        _ => {
            return Err(
                "Chỉ kết nối PostgreSQL trên máy này (localhost, 127.0.0.1 hoặc ::1).".into(),
            )
        }
    };
    validate_fields(p)?;
    Ok(SocketAddr::new(ip.parse().unwrap(), p.port))
}

fn validate_fields(p: &Profile) -> Result<(), String> {
    if p.database.trim().is_empty() {
        return Err("Nhập tên database hoặc bật Show all.".into());
    }
    if p.database.contains(['=', '/', '\\', '\0']) || p.database.len()>63 {
        return Err("Tên database PostgreSQL không hợp lệ. Kiểm tra tên và giới hạn 63 byte.".into());
    }
    if p.port == 0
        || p.user.is_empty()
        || p.database.is_empty()
        || p.database.contains(['=', '/', '\\'])
        || [&p.user, &p.database, &p.password]
            .iter()
            .any(|s| s.contains('\0'))
    {
        return Err("Kiểm tra lại cổng, tên database và tài khoản.".into());
    }
    Ok(())
}

impl Profile {
    fn validate(&self) -> Result<(), String> {
        if self.engine == Engine::Postgres {
            self.host_and_ssl().map(|_| ())
        } else {
            drivers::validate(self)
        }
    }
    fn host_and_ssl(&self) -> Result<(String, &str), String> {
        validate_fields(self)?;
        if let Ok(addr) = local_addr(self) {
            return Ok((
                addr.ip().to_string(),
                match self.ssl.as_str() {
                    "verify-full" | "require" => "verify-full",
                    "disable" => "disable",
                    _ => "prefer",
                },
            ));
        }
        if self.host.is_empty()
            || self.host.len() > 253
            || !self.host.split('.').all(|part| {
                !part.is_empty()
                    && part.len() <= 63
                    && !part.starts_with('-')
                    && !part.ends_with('-')
                    && part.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
            })
        {
            return Err("Nhập tên máy chủ hoặc IPv4, không kèm giao thức và cổng.".into());
        }
        if self.ssl=="private-plain" {
            if !self.host.parse::<std::net::Ipv4Addr>().is_ok_and(|ip|ip.is_private()){
                return Err("Không TLS chỉ hỗ trợ IPv4 nội bộ. Với máy cục bộ, chọn Tắt trên localhost.".into());
            }
            return Ok((self.host.clone(),"disable"))
        }
        Ok((self.host.clone(), "verify-full"))
    }

    pub(super) fn configure(&self, cmd: &mut Command) -> Result<(), String> {
        let (host, ssl) = self.host_and_ssl()?;
        let host = if host == "::1" {
            "[::1]".to_string()
        } else {
            host
        };
        let encode = |s: &str| {
            percent_encoding::utf8_percent_encode(s, percent_encoding::NON_ALPHANUMERIC).to_string()
        };
        let url = format!(
            "postgresql://{}:{}@{}:{}/{}?sslmode={}",
            encode(&self.user),
            encode(&pgpass::password(self)?),
            host,
            self.port,
            encode(&self.database),
            ssl
        );
        cmd.env("DATABASE_URL", url);
        Ok(())
    }
}

fn parse(raw: &str) -> Result<Profile, String> {
    let raw = raw.trim().strip_prefix("jdbc:").unwrap_or(raw.trim());
    if let Some(result) = drivers::url(raw) {
        return result;
    }
    if raw.starts_with("postgres://") || raw.starts_with("postgresql://") {
        let url = tauri::Url::parse(raw).map_err(|_| "URL không hợp lệ.")?;
        let mut u = url.clone();
        for (k, v) in url.query_pairs() {
            match k.as_ref() {
                "user" => {
                    let _ = u.set_username(&v);
                }
                "password" => {
                    let _ = u.set_password(Some(&v));
                }
                _ => {}
            }
        }
        return parse_env(&format!("DATABASE_URL={u}"));
    }
    let mut fields = BTreeMap::new();
    let mut part = String::new();
    let mut quote = None;
    for c in raw.chars().chain([';']) {
        if let Some(q) = quote {
            if q == c {
                quote = None
            } else {
                part.push(c)
            }
        } else if matches!(c, '\'' | '"' | '{') && part.trim_end().ends_with('=') {
            quote = Some(if c == '{' { '}' } else { c })
        } else if c == ';' {
            if let Some((k, v)) = part.split_once('=') {
                fields.insert(
                    k.trim().to_lowercase().replace(' ', ""),
                    v.trim().to_owned(),
                );
            }
            part.clear()
        } else {
            part.push(c)
        }
    }
    if quote.is_some() {
        return Err("Thiếu dấu đóng chuỗi.".into());
    }
    let field = |names: &[&str]| {
        names
            .iter()
            .find_map(|n| fields.get(*n))
            .cloned()
            .unwrap_or_default()
    };
    let port = field(&["port"]);
    if fields.contains_key("datasource")
        || fields.contains_key("initialcatalog")
        || fields.contains_key("integratedsecurity")
        || fields.contains_key("trusted_connection")
        || (fields.contains_key("server")
            && !fields.contains_key("port")
            && !fields.contains_key("sslmode")
            && !fields.contains_key("username"))
    {
        return drivers::sql_fields(&fields);
    }
    let p = Profile {
        pg_pass:None,show_all:false,
        engine: Engine::Postgres,auth_source:String::new(),
        windows: false,
        host: field(&["host", "server"]),
        port: if port.is_empty() {
            5432
        } else {
            port.parse().map_err(|_| "Cổng không hợp lệ.")?
        },
        database: field(&["database", "initialcatalog"]),
        user: field(&["username", "user", "userid", "uid"]),
        password: field(&["password", "pwd"]),
        ssl: field(&["sslmode"]).to_lowercase(),
        name: String::new(),
    };
    p.host_and_ssl()?;
    Ok(p)
}
fn scan_file(name: &str, body: &str, out: &mut Vec<Profile>) {
    let mut add = |key: &str, val: &str| {
        let parsed = if key.to_lowercase().contains("redis")
            && !val.contains("://")
            && val.contains(':')
            && !val.contains(';')
            && key != "REDIS_ADDR"
        {
            drivers::redis_string(val)
        } else {
            parse(val)
        };
        if let Ok(mut p) = parsed {
            p.name = format!("{name} · {key}");
            out.push(p)
        }
    };
    if name.to_lowercase().ends_with(".json") {
        fn walk(v: &Value, key: &str, add: &mut impl FnMut(&str, &str)) {
            match v {
                Value::Object(o) => {
                    for (k, v) in o {
                        walk(v, &format!("{key}.{k}"), add)
                    }
                }
                Value::Array(a) => {
                    for (i, v) in a.iter().enumerate() {
                        walk(v, &format!("{key}[{i}]"), add)
                    }
                }
                Value::String(s) => add(key.trim_start_matches('.'), s),
                _ => {}
            }
        }
        if let Ok(v) = json5::from_str::<Value>(body.trim_start_matches('\u{feff}')) {
            walk(&v, "", &mut add)
        }
    } else {
        let mut vars = BTreeMap::new();
        for line in body.lines() {
            let line = line.trim().trim_start_matches('\u{feff}');
            if line.starts_with('#') {
                continue;
            }
            if let Some((k, v)) = line.strip_prefix("export ").unwrap_or(line).split_once('=') {
                let val = v
                    .trim()
                    .split(" #")
                    .next()
                    .unwrap_or("")
                    .trim()
                    .trim_matches(['\'', '"']);
                add(k.trim(), val);
                vars.insert(k.trim(), val);
            }
        }
        if let Some(mut p) = drivers::redis_env(&vars) {
            p.name = format!("{name} · REDIS");
            out.push(p)
        }
        for prefix in ["DB_", "POSTGRES_", "PG"] {
            let get = |k: &str| {
                vars.get(format!("{prefix}{k}").as_str())
                    .copied()
                    .unwrap_or("")
            };
            let first = |a, b| if get(a).is_empty() { get(b) } else { get(a) };
            let p = Profile {
                pg_pass:None,show_all:false,
                engine: Engine::Postgres,auth_source:String::new(),
                windows: false,
                name: format!("{name} · {prefix}"),
                host: get("HOST").into(),
                port: if get("PORT").is_empty() {
                    5432
                } else {
                    get("PORT").parse().unwrap_or(0)
                },
                database: first(
                    "DATABASE",
                    if prefix == "POSTGRES_" { "DB" } else { "NAME" },
                )
                .into(),
                user: first("USER", "USERNAME").into(),
                password: get("PASSWORD").into(),
                ssl: get("SSLMODE").into(),
            };
            if p.host_and_ssl().is_ok() {
                out.push(p)
            }
        }
    }
}
fn scan(dir: &Path) -> Vec<Profile> {
    let mut out = vec![];
    for e in fs::read_dir(dir).into_iter().flatten().flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        let n = name.to_lowercase();
        if !(n == ".env"
            || n.starts_with(".env.")
            || (n.starts_with("appsetting") && n.ends_with(".json")))
        {
            continue;
        }
        if !e.file_type().is_ok_and(|t| t.is_file())
            || !e.metadata().is_ok_and(|m| m.len() < 2_000_000)
        {
            continue;
        }
        if let Ok(body) = fs::read_to_string(e.path()) {
            scan_file(&name, &body, &mut out)
        }
    }
    out.sort_by_key(|p| p.name.clone());
    out
}

include!("secure_store.rs");
type Profiles = BTreeMap<String, Profile>;

// Drafts are separate from credentials and must not wait behind running queries.
fn sql_drafts(dir: &Path, input: &Value) -> Result<Value, String> {
    use sha2::{Digest, Sha256};
    static LOCK: Mutex<()> = Mutex::new(());
    let _guard=LOCK.lock().map_err(|_|"Không thể truy cập bản nháp.")?;
    let key=input["key"].as_str().filter(|s|!s.is_empty()).ok_or("Thiếu khóa kết nối.")?;
    let hash:String=Sha256::digest(key.as_bytes()).iter().map(|b|format!("{b:02x}")).collect();
    let file=dir.join(format!("tabs-{hash}.dpapi"));
    let err="Không thể đọc hoặc ghi bản nháp SQL trên máy.";
    if let Some(data)=input.get("data") {
        let mut bytes=serde_json::to_vec(data).map_err(|_|err)?;
        if bytes.len()>16*1024*1024 {return Err("Bản nháp vượt giới hạn 16 MiB mỗi kết nối.".into());}
        let encrypted=protect(&mut bytes,true)?;
        let mut temp=tempfile::NamedTempFile::new_in(dir).map_err(|_|err)?;
        std::io::Write::write_all(&mut temp,&encrypted).map_err(|_|err)?;
        temp.persist(file).map_err(|_|err)?;
        return Ok(Value::Null);
    }
    if !file.try_exists().map_err(|_|err)? {return Ok(Value::Null);}
    let mut raw=fs::read(file).map_err(|_|err)?;
    serde_json::from_slice(&protect(&mut raw,false)?).map_err(|_|err.into())
}

#[test]
fn encrypted_tabs_per_connection(){
    let dir=tempfile::tempdir().unwrap();
    for text in ["SELECT 12345","SELECT 22222"] {
        let data=json!({"tabs":[{"sql":text}]});
        sql_drafts(dir.path(),&json!({"key":"a","data":data})).unwrap();
        assert_eq!(sql_drafts(dir.path(),&json!({"key":"a"})).unwrap(),data);
        assert!(sql_drafts(dir.path(),&json!({"key":"b"})).unwrap().is_null());
        let bytes=fs::read(fs::read_dir(dir.path()).unwrap().next().unwrap().unwrap().path()).unwrap();
        assert!(!bytes.windows(text.len()).any(|s|s==text.as_bytes()));
    }
}
fn read_store(file: &Path) -> Result<Profiles, String> {
    if !file.try_exists().map_err(|_| "Không đọc được kho.")? {
        return Ok(Profiles::new());
    }
    let mut data = fs::read(file).map_err(|_| "Không đọc được kho.")?;
    serde_json::from_slice(&protect(&mut data, false)?)
        .map_err(|_| "Kho kết nối không hợp lệ.".into())
}
fn save_store(file: &Path, profiles: &Profiles) -> Result<(), String> {
    let data = protect(
        &mut serde_json::to_vec(profiles).map_err(|_| "Lỗi cấu hình.")?,
        true,
    )?;
    let tmp = file.with_extension("tmp");
    fs::write(&tmp, data)
        .and_then(|_| fs::rename(tmp, file))
        .map_err(|_| "Không lưu được kho kết nối.".into())
}
fn connect(p: &Profile) -> Result<(postgres::Client, String), String> {
    use postgres::config::SslMode;
    let (host, ssl) = p.host_and_ssl()?;
    let mut cfg = postgres::Config::new();
    cfg.host(&host)
        .port(p.port)
        .user(&p.user)
        .password(pgpass::password(p)?)
        .dbname(&p.database)
        .keepalives(true).keepalives_idle(Duration::from_secs(60))
        .connect_timeout(Duration::from_secs(5))
        .application_name("WorkSpace");
    let mut client = if ssl == "disable" {
        cfg.ssl_mode(SslMode::Disable).connect(postgres::NoTls)
    } else {
        let tls = native_tls::TlsConnector::new().map_err(|_| "Không khởi tạo được TLS.")?;
        cfg.ssl_mode(if ssl == "prefer" {
            SslMode::Prefer
        } else {
            SslMode::Require
        })
        .connect(postgres_native_tls::MakeTlsConnector::new(tls))
    }
    .map_err(|e| {
        let mut cause = std::error::Error::source(&e);
        while let Some(err) = cause {
            if err.to_string().contains("does not support TLS") {
                return format!("{host}:{} · PostgreSQL không hỗ trợ TLS trên cổng này.",p.port);
            }
            if err.downcast_ref::<native_tls::Error>().is_some(){
                return format!("{host}:{} · Bắt tay TLS thất bại. Kiểm tra tên máy chủ và chứng chỉ được Windows tin cậy.",p.port);
            }
            if let Some(io) = err.downcast_ref::<std::io::Error>() {
                match io.kind() {
                    std::io::ErrorKind::ConnectionRefused => {
                        return format!(
                            "{host}:{} từ chối kết nối. Kiểm tra cổng PostgreSQL.",
                            p.port
                        )
                    }
                    std::io::ErrorKind::TimedOut => {
                        return format!("Hết thời gian chờ {host}:{}.", p.port)
                    }
                    _ => {}
                }
            }
            cause = err.source();
        }
        let reason = match e.code().map(|c| c.code()) {
            Some("28P01" | "28000") => {
                "Đăng nhập bị từ chối. Kiểm tra tài khoản và mật khẩu trên máy chủ này."
            }
            Some("3D000") => "Database không tồn tại trên máy chủ. Kiểm tra tên database đã nhập.",
            Some("42501") => "Tài khoản thiếu quyền CONNECT.",
            _ => "Không kết nối được. Kiểm tra máy chủ, cổng và chứng chỉ TLS.",
        };
        format!("{} @ {host}:{} / {} · {reason}", p.user, p.port, p.database)
    })?;
    client
        .batch_execute("SET statement_timeout = '30s'")
        .map_err(|_| "Không đặt được thời gian chờ PostgreSQL.")?;
    let row = client
        .query_one(
            "SELECT current_setting('server_version'),pg_backend_pid()",
            &[],
        )
        .map_err(|_| "Không đọc được phiên PostgreSQL.")?;
    let info = format!(
        "PostgreSQL {} · PID {}",
        row.get::<_, String>(0),
        row.get::<_, i32>(1)
    );
    Ok((client, info))
}

#[derive(Default)]
pub(crate) struct Pool(Mutex<Sources>);
impl Pool {
    pub(crate) fn idle_for_update(&self) -> bool {
        self.0.try_lock().is_ok_and(|s| s.live.is_empty())
    }
}
#[derive(Default)]
struct Sources {
    pg_parent: BTreeMap<String,String>,
    transactions: std::collections::HashSet<String>,
    locked: std::collections::HashSet<String>,
    drafts: Profiles,
    live: BTreeMap<String, (Profile, Session, String)>,
    seq: u64,
}
impl Sources {
    fn disconnect(&mut self,id:&str){
        let children:Vec<_>=self.pg_parent.iter().filter(|(_,root)|root.as_str()==id).map(|(child,_)|child.clone()).collect();
        for key in children.iter().map(String::as_str).chain(std::iter::once(id)){
            self.live.remove(key);
            self.locked.remove(key);
            self.transactions.remove(key);
            self.pg_parent.remove(key);
        }
    }
}
fn public(id: &str, p: &Profile) -> Value {
    json!({"id":id,"engine":p.engine,"authSource":p.auth_source,"windows":p.windows,"name":p.name,"host":p.host,"port":p.port,"database":p.database,"user":p.user,"ssl":p.ssl,"secret":!p.password.is_empty(),"pgPass":p.pg_pass,"showAll":p.show_all})
}
#[tauri::command(async)]
pub(crate) fn db_binding(
    state: super::SState<'_>,
    path: String,
    clear: bool,
) -> Result<bool, String> {
    let mut st = state.lock().map_err(|_| "Lỗi trạng thái.")?;
    if clear {
        st.databases.remove(&path);
    }
    Ok(st.databases.contains_key(&path))
}
#[tauri::command(async)]
pub(crate) fn db_action(
    app: tauri::AppHandle,
    state: super::SState<'_>,
    pool: tauri::State<'_, Pool>,
    action: String,
    input: Value,
) -> Result<Value, String> {
    use tauri::Manager;
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "Không tìm thấy thư mục dữ liệu.")?;
    fs::create_dir_all(&dir).map_err(|_| "Không tạo được thư mục dữ liệu.")?;
    std::thread::scope(|scope| {
        scope
            .spawn(|| execute(&pool, &state, &dir, &action, &input))
            .join()
            .map_err(|_| "Không xử lý được kết nối.")?
    })
}
fn execute(
    pool: &Pool,
    state: &Mutex<super::AppState>,
    dir: &Path,
    action: &str,
    input: &Value,
) -> Result<Value, String> {
    if action=="cancel" {return drivers::explorer::cancel(input);}
    if action=="pgpass_file"{
        return Ok(json!(rfd::FileDialog::new().set_title(crate::locale::text("Chọn pgpass.conf hoặc .pgpass", "Select pgpass.conf or .pgpass")).pick_file()))
    }
    if action == "drafts" {
        return sql_drafts(dir, input);
    }
    let mut s = pool.0.lock().map_err(|_| "Lỗi trạng thái.")?;
    if action=="pg_open" {
        let root=input["id"].as_str().ok_or("Thiếu phiên gốc.")?;
        let name=input["database"].as_str().ok_or("Thiếu database.")?;
        let mut profile=s.live.get(root).filter(|(p,_,_)|p.show_all&&p.engine==Engine::Postgres)
            .ok_or("Phiên PostgreSQL đã đóng.")?.0.clone();
        if profile.database==name{return Ok(json!(root))}
        if let Some(key)=s.pg_parent.iter().find_map(|(key,parent)|{
            (parent==root && s.live.get(key).is_some_and(|(p,_,_)|p.database==name)).then_some(key)
        }){return Ok(json!(key))}
        if s.live.len()>=12{return Err("Tối đa 12 kết nối. Hãy ngắt một kết nối trước.".into())}
        profile.database=name.to_owned();
        let (client,info)=drivers::open(&profile)?;
        s.seq+=1;
        let key=format!("tmp{}",s.seq);
        s.live.insert(key.clone(),(profile,client,info));
        s.pg_parent.insert(key.clone(),root.to_owned());
        return Ok(json!(key))
    }
    if action=="pg_databases" {
        let (p,session,_)=s.live.get_mut(input["id"].as_str().unwrap_or("")).ok_or("Phiên đã đóng.")?;
        if !p.show_all{return Err("Chưa bật Show all databases.".into())}
        return session.pg_databases()
    }
    if action=="pg_schemas"{
        let (_,session,_)=s.live.get_mut(input["id"].as_str().unwrap_or("")).ok_or("Phiên đã đóng.")?;
        return session.pg_schemas()
    }
    if action == "browse" {
        let id = input["id"].as_str().ok_or("Thiếu phiên.")?;
        let tx=s.transactions.contains(id);
        if let Some(op @ ("begin"|"rollback"|"finish"|"export_table"))=input["op"].as_str(){
            if op!="export_table" && s.locked.contains(id){return Err("Read-only".into())}
            if (op=="begin" && tx)||(matches!(op,"rollback"|"finish")&&!tx){return Err("Transaction state changed".into())}
            let (_,session,_)=s.live.get_mut(id).ok_or("Phiên đã đóng.")?;
            let result=session.control(op,input);
            if op=="begin" && result.is_ok(){s.transactions.insert(id.into());}
            if matches!(op,"rollback"|"finish") && result.is_ok(){s.transactions.remove(id);}
            return result
        }
        if tx&&matches!(input["op"].as_str(),Some("plan"|"commit")){return Err("Commit / rollback".into())}
        if input["op"]=="lock" {
            if tx&&input["enabled"]==true{return Err("Commit / rollback".into())}
            if input["enabled"]==true {s.locked.insert(id.into());}else{s.locked.remove(id);}
            return Ok(Value::Null);
        }
        if s.locked.contains(id) && matches!(input["op"].as_str(),Some("query"|"plan"|"commit")) {
            return Err("Kết nối chỉ đọc. Hãy dùng trình duyệt bảng.".into());
        }
        if matches!(input["op"].as_str(),Some("plan"|"commit")){
            let profile=&s.live.get(id).ok_or("Phiên đã đóng.")?.0;
            let (mut isolated,_)=drivers::open(profile)?;
            return isolated.browse(input);
        }
        let (_, session, _) = s
            .live
            .get_mut(id)
            .ok_or("Phiên đã đóng. Kết nối lại để tiếp tục.")?;
        return session.browse(input);
    }
    let file = dir.join("postgres.dpapi");
    let mut saved = read_store(&file)?;
    let id = input["id"].as_str().unwrap_or("");
    let path = input["path"].as_str().unwrap_or("");
    match action {
        "list" => {
            let closed:Vec<_>=s.live.iter_mut().filter_map(|(k,(_,c,_))|c.is_closed().then(||k.clone())).collect();
            for k in closed{s.disconnect(&k)}
            return Ok(
                json!({"saved":saved.iter().filter(|(_,p)|p.engine.supported()).map(|(k,p)|public(k,p)).collect::<Vec<_>>(),"live":s.live.iter().map(|(k,(p,_,info))|{
                    let mut profile=public(k,p);
                    profile["parentId"]=json!(s.pg_parent.get(k));
                    json!({"profile":profile,"info":info})
                }).collect::<Vec<_>>()}),
            );
        }
        "scan" | "parse" => {
            let rows = if action == "scan" {
                scan(Path::new(path))
            } else {
                let raw = input["raw"].as_str().unwrap_or("").trim();
                if input["engine"] == "redis" && !raw.contains("://") {
                    vec![drivers::redis_string(raw)?]
                } else {
                    vec![parse(raw)?]
                }
            };
            if action == "scan" {
                s.drafts.clear();
            }
            let mut result = vec![];
            for p in rows {
                s.seq += 1;
                let key = format!("tmp{}", s.seq);
                result.push(public(&key, &p));
                s.drafts.insert(key, p);
            }
            return Ok(json!(result));
        }
        "delete" => {
            saved.remove(id);
            save_store(&file, &saved)?;
            s.disconnect(id);
            return Ok(Value::Null);
        }
        "disconnect" => {
            s.disconnect(id);
            return Ok(Value::Null);
        }
        "apply" => {
            let (p, c, _) = s.live.get_mut(id).ok_or("Hãy kết nối trước.")?;
            if p.engine != Engine::Postgres {
                return Err("DATABASE_URL chỉ áp dụng cho PostgreSQL.".into());
            }
            if c.is_closed() || !Path::new(path).is_dir() {
                return Err("Kiểm tra phiên kết nối và project.".into());
            }
            state
                .lock()
                .map_err(|_| "Lỗi trạng thái.")?
                .databases
                .insert(path.into(), p.clone());
            return Ok(Value::Null);
        }
        _ => {}
    }
    let mut p: Profile = serde_json::from_value(input["profile"].clone())
        .map_err(|_| "Kiểm tra cổng và các trường kết nối.")?;
    if p.engine==Engine::Postgres && p.show_all && p.database.trim().is_empty(){
        p.database="postgres".into();
    }
    p.validate()?;
    if matches!(p.engine,Engine::Redis|Engine::Postgres) && p.ssl=="private-plain" && input["confirmPlain"]!=true {
        return Err("Cần xác nhận kết nối không TLS trong mạng nội bộ.".into());
    }
    if p.engine==Engine::Postgres && p.pg_pass.is_some(){
        p.password.clear();
    } else if input["reuse"] == true {
        let old = s
            .live
            .get(id)
            .map(|v| &v.0)
            .or_else(|| saved.get(id))
            .or_else(|| s.drafts.get(id))
            .ok_or("Nhập lại mật khẩu.")?;
        if old.engine != p.engine
            || old.windows != p.windows
            || old.host != p.host
            || old.port != p.port
            || old.user != p.user
            || old.auth_source != p.auth_source
        {
            return Err("Máy chủ, cổng hoặc tài khoản đã đổi. Nhập lại mật khẩu.".into());
        }
        p.password = old.password.clone();
    }
    let key = if id.is_empty() {
        s.seq += 1;
        format!("tmp{}", s.seq)
    } else {
        id.into()
    };
    if action == "save" {
        let key = if saved.contains_key(id) {
            key
        } else {
            format!(
                "db{}",
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_nanos()
            )
        };
        if s.live.contains_key(&key) {
            return Err("Ngắt phiên trước khi sửa kết nối đã lưu.".into());
        }
        saved.insert(key.clone(), p.clone());
        save_store(&file, &saved)?;
        return Ok(public(&key, &p));
    }
    if !matches!(action, "connect" | "test") {
        return Err("Thao tác không hợp lệ.".into());
    }
    if action=="connect" && s.live.contains_key(&key){return Err("Ngắt phiên hiện tại trước khi kết nối lại.".into())}
    if action=="connect"&&s.live.len()>=12{return Err("Tối đa 12 kết nối. Hãy ngắt một kết nối trước.".into())}
    let (client, info) = match drivers::open(&p) {
        Err(e) if p.engine==Engine::Postgres && p.show_all && p.database!="postgres" && e.contains("Database không tồn tại")=>{
            p.database="postgres".into();
            drivers::open(&p)?
        }
        result=>result?
    };
    if action == "connect" {
        s.live
            .insert(key.clone(), (p.clone(), client, info.clone()));
    }
    Ok(json!({"profile":public(&key,&p),"info":info}))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn sources() {
        assert_eq!(
            parse("jdbc:postgresql://localhost:5432/demo")
                .unwrap()
                .database,
            "demo"
        );
        let mut v = vec![];
        scan_file(
            "appsettings.json",
            r#"{"ConnectionStrings":{"Main":"Host=localhost;Database=a;Username=u;Password='p;w'","Log":"Server=localhost;Database=b;User Id=u;"}}"#,
            &mut v,
        );
        scan_file(
            ".env",
            "URL=postgresql://u:p%40ss@localhost/db\nDB_HOST=localhost\nDB_NAME=main\nDB_USER=u",
            &mut v,
        );
        assert_eq!(v.len(), 4);
        assert_eq!(v[2].password, "p@ss");
        assert!(public("x", &v[2]).get("password").is_none());
        let file = std::env::temp_dir().join(format!("ws-{}.dpapi", std::process::id()));
        let items = BTreeMap::from([("x".into(), v[2].clone())]);
        save_store(&file, &items).unwrap();
        save_store(&file, &items).unwrap();
        assert_eq!(read_store(&file).unwrap()["x"].password, "p@ss");
        fs::remove_file(file).unwrap();
    }
    #[test]
    #[ignore]
    fn postgres_live() {
        let p = scan(Path::new(&std::env::var("WORKSPACE_TEST_PG_DIR").unwrap())).remove(0);
        let (mut a, _) = connect(&p).unwrap();
        let (mut b, _) = connect(&p).unwrap();
        a.simple_query("SELECT 1").unwrap();
        b.simple_query("SELECT 1").unwrap();
        let dir = std::env::var("WORKSPACE_TEST_PG_DIR").unwrap();
        let pool = Pool::default();
        let state = Mutex::new(super::super::AppState::new());
        let act = |action: &str, input: Value| {
            execute(&pool, &state, Path::new(&dir), action, &input).unwrap()
        };
        let rows = act("scan", json!({"path":dir}));
        let saved = act(
            "save",
            json!({"profile":rows[0],"reuse":true,"id":rows[0]["id"]}),
        );
        let id = &saved["id"];
        let args = json!({"profile":saved,"id":id,"reuse":true});
        act("test", args.clone());
        assert_eq!(act("list", json!({}))["live"], json!([]));
        act("connect", args);
        assert_eq!(act("list", json!({}))["live"].as_array().unwrap().len(), 1);
        act("apply", json!({"id":id,"path":dir}));
        assert!(state.lock().unwrap().databases.contains_key(&dir));
        act("disconnect", json!({"id":id}));
        act("delete", json!({"id":id}));
        assert_eq!(act("list", json!({}))["saved"], json!([]));
    }
}
