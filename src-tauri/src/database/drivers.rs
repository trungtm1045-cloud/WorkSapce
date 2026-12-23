use super::*;
use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpStream, ToSocketAddrs};
use std::process::{Child, Stdio};
pub(super) mod explorer;
mod extra;
mod analytics;

#[derive(Default, Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(super) enum Engine {
    #[default]
    Postgres,
    Sqlserver,
    Redis,
    Mysql, Mariadb, Sqlite, Mongodb, Oracle, Clickhouse, Duckdb,
}

trait Stream: Read + Write + Send {}
impl<T: Read + Write + Send> Stream for T {}
type Redis = BufReader<Box<dyn Stream>>;
pub(super) struct Session(Driver);
enum Driver {
    Extra(Box<extra::Extra>),
    Pg(postgres::Client),
    Sql(Child),
    Redis(Redis),
}
impl Drop for Session {
    fn drop(&mut self) {
        if let Driver::Sql(c) = &mut self.0 {
            drop(c.stdin.take());
            let _ = c.wait();
        }
    }
}
impl Session {
    pub(super) fn control(&mut self,op:&str,input:&Value)->Result<Value,String>{
        let Driver::Pg(client)=&mut self.0 else{return Err("PostgreSQL only".into())};
        if op=="export_table"{
            let quote=|key:&str| input[key].as_str().filter(|v| !v.is_empty() && !v.contains(char::from(0)))
                .map(|v|format!(r#""{}""#,v.replace('"',r#""""#))).ok_or("Invalid identifier");
            let sql=format!("COPY (SELECT * FROM {}.{}) TO STDOUT WITH CSV HEADER",quote("schema")?,quote("table")?);
            let Some(path)=rfd::FileDialog::new().set_file_name("export.csv").add_filter("CSV",&["csv"]).save_file() else{return Ok(json!(null))};
            let mut file=tempfile::NamedTempFile::new_in(path.parent().ok_or("Invalid path")?).map_err(|e|e.to_string())?;
            let mut stream=client.copy_out(&sql).map_err(|e|e.to_string())?;
            let bytes=std::io::copy(&mut stream,&mut file).map_err(|e|e.to_string())?;
            file.as_file().sync_all().map_err(|e|e.to_string())?;
            file.persist(path).map_err(|e|e.to_string())?;
            return Ok(json!(bytes))
        }
        let sql=match op{"begin"=>"BEGIN","finish"=>"COMMIT","rollback"=>"ROLLBACK",_=>return Err("Invalid operation".into())};
        if op=="finish"{client.simple_query("SELECT 1").map_err(|e|e.to_string())?;}
        client.batch_execute(sql).map_err(|e|e.to_string())?;
        Ok(Value::Null)
    }
    pub(super) fn pg_schemas(&mut self)->Result<Value,String>{
        let Driver::Pg(client)=&mut self.0 else{return Err("Cần kết nối PostgreSQL.".into())};
        let rows=client.query("SELECT schema_name::text FROM information_schema.schemata WHERE schema_name <> 'information_schema' AND left(schema_name,3) <> 'pg_' ORDER BY 1",&[])
            .map_err(|_|"Không đọc được schema.")?;
        Ok(json!(rows.iter().map(|r|r.get::<_,String>(0)).collect::<Vec<_>>()))
    }
    pub(super) fn pg_databases(&mut self)->Result<Value,String>{
        let Driver::Pg(client)=&mut self.0 else{return Err("Cần kết nối PostgreSQL.".into())};
        let rows=client.query("SELECT datname::text, has_database_privilege(oid, 'CONNECT') FROM pg_database WHERE datallowconn AND NOT datistemplate ORDER BY datname",&[])
            .map_err(|_|"Không thể đọc danh sách database. Kiểm tra quyền trên pg_database.")?;
        Ok(Value::Array(rows.iter().map(|r|json!({"name":r.get::<_,String>(0),"allowed":r.get::<_,bool>(1)})).collect()))
    }
    pub(super) fn is_closed(&mut self) -> bool {
        match &mut self.0 {
            Driver::Extra(_)=>false,
            Driver::Pg(c) => c.is_closed(),
            Driver::Sql(c) => !matches!(c.try_wait(), Ok(None)),
            Driver::Redis(c) => request(c, &["PING"], "+PONG").is_err(),
        }
    }
}
pub(super) fn open(p: &Profile) -> Result<(Session, String), String> {
    p.validate()?;
    let (driver, info) = match p.engine {
        Engine::Postgres => {
            let (c, i) = connect(p)?;
            (Driver::Pg(c), i)
        }
        Engine::Sqlserver => sql(p)?,
        Engine::Redis => redis(p)?,
        _=>extra::open(p)?,
    };
    Ok((Session(driver), info))
}
fn blank(engine: Engine) -> Profile {
    let sql = engine == Engine::Sqlserver;
    Profile {
        pg_pass:None,show_all:false,
        engine,auth_source:String::new(),
        windows: false,
        name: String::new(),
        host: "localhost".into(),
        port: if sql { 1433 } else { 6379 },
        database: if sql { "master" } else { "0" }.into(),
        user: String::new(),
        password: String::new(),
        ssl: if sql { "verify-full" } else { "disable" }.into(),
    }
}
fn local(h: &str) -> bool {
    matches!(
        h.to_lowercase().as_str(),
        "localhost" | "." | "(local)" | "(localdb)" | "127.0.0.1" | "::1" | "[::1]"
    )
}
pub(super) fn validate(p: &Profile) -> Result<(), String> {
    if !p.engine.supported(){return Err("Driver đã được gỡ.".into())}
    if matches!(p.engine,Engine::Mysql|Engine::Mongodb|Engine::Oracle){return extra::validate(p)}
    let (host, instance) = p.host.split_once('\\').unwrap_or((&p.host, ""));
    if host.is_empty()
        || p.port == 0
        || p.host.len() > 300
        || p.password.contains('\0')
        || (!local(host)
            && !host
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b".-_".contains(&b)))
    {
        return Err("Kiểm tra máy chủ và cổng.".into());
    }
    if p.engine == Engine::Sqlserver {
        if p.host.contains('\\')
            && (instance.is_empty()
                || !instance
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"_$-".contains(&b)))
        {
            return Err("Tên instance không hợp lệ.".into());
        }
        if !p.windows && p.user.is_empty() {
            return Err("Nhập tài khoản SQL Server hoặc chọn Windows Authentication.".into());
        }
    } else if p.host.contains('\\') || p.database.parse::<u32>().is_err() {
        return Err("Redis cần máy chủ và số DB từ 0 trở lên.".into());
    }
    let internal_redis = p.engine == Engine::Redis && p.ssl == "private-plain"
        && host.parse::<std::net::Ipv4Addr>().is_ok_and(|ip|ip.is_private());
    if !local(host) && p.ssl != "verify-full" && !internal_redis {
        return Err("Kết nối từ xa cần bật TLS và xác minh chứng chỉ.".into());
    }
    Ok(())
}
fn endpoint(p: &mut Profile, addr: &str) -> Result<(), String> {
    let addr = addr.trim().strip_prefix("tcp:").unwrap_or(addr.trim());
    if let Some((host, port)) = addr
        .rsplit_once([',', ':'])
        .filter(|_| !addr.ends_with(']') && addr != "::1")
    {
        p.host = host.into();
        p.port = port.parse().map_err(|_| "Cổng không hợp lệ.")?;
    } else {
        p.host = addr.into()
    }
    Ok(())
}
fn yes(v: &str) -> bool {
    matches!(
        v.to_ascii_lowercase().as_str(),
        "true" | "yes" | "1" | "sspi"
    )
}
fn options(p: &mut Profile, fields: &BTreeMap<String, String>) {
    for (k, v) in fields {
        match k.as_str() {
            "database" | "initialcatalog" | "databasename" | "defaultdatabase" => {
                p.database = v.clone()
            }
            "user" | "username" | "userid" | "uid" => p.user = v.clone(),
            "password" | "pwd" => p.password = v.clone(),
            "integratedsecurity" | "trusted_connection" => p.windows = yes(v),
            "instancename" if !p.host.contains('\\') => p.host = format!("{}\\{}", p.host, v),
            "ssl" | "encrypt" | "tls" => {
                p.ssl = if yes(v) || v.eq_ignore_ascii_case("mandatory") {
                    "verify-full"
                } else {
                    "disable"
                }
                .into()
            }
            _ => {}
        }
    }
    if p.engine == Engine::Sqlserver {
        if p.user.is_empty()
            && !fields.contains_key("integratedsecurity")
            && !fields.contains_key("trusted_connection")
            && local(p.host.split('\\').next().unwrap_or(""))
        {
            p.windows = true;
        }
        if p.ssl != "disable" && fields.get("trustservercertificate").is_some_and(|v| yes(v)) {
            p.ssl = "trust".into()
        }
        if p.windows {
            p.user.clear();
            p.password.clear()
        }
    }
}
pub(super) fn sql_fields(fields: &BTreeMap<String, String>) -> Result<Profile, String> {
    let mut p = blank(Engine::Sqlserver);
    endpoint(
        &mut p,
        fields
            .get("datasource")
            .or_else(|| fields.get("server"))
            .ok_or("Thiếu Server.")?,
    )?;
    options(&mut p, fields);
    Ok(p)
}
fn parse_url(raw: &str, engine: Engine) -> Result<Profile, String> {
    let mut p = blank(engine);
    let (base, props) = raw.split_once(';').unwrap_or((raw, ""));
    let mut fields = BTreeMap::new();
    if !props.is_empty() {
        for pair in props.split(';') {
            if let Some((k, v)) = pair.split_once('=') {
                fields.insert(
                    k.trim().to_ascii_lowercase().replace(' ', ""),
                    v.trim().into(),
                );
            }
        }
    }
    let addr = base.split_once("://").unwrap().1;
    if engine == Engine::Sqlserver
        && (addr.contains('\\') || addr.starts_with("(local"))
        && !addr.contains('@')
    {
        endpoint(&mut p, addr)?;
    } else {
        let u = tauri::Url::parse(base).map_err(|_| "URL không hợp lệ.")?;
        p.host = u.host_str().ok_or("Thiếu host.")?.into();
        p.port = u.port().unwrap_or(p.port);
        p.user = decode(u.username())?;
        p.password = decode(u.password().unwrap_or(""))?;
        if !u.path().trim_matches('/').is_empty() {
            p.database = decode(u.path().trim_start_matches('/'))?
        }
        for (k, v) in u.query_pairs() {
            fields.insert(k.to_ascii_lowercase(), v.into_owned());
        }
    }
    options(&mut p, &fields);
    if raw.starts_with("rediss://") {
        p.ssl = "verify-full".into()
    }
    Ok(p)
}
pub(super) fn url(raw: &str) -> Option<Result<Profile, String>> {
    if raw.starts_with("redis://") || raw.starts_with("rediss://") {
        Some(parse_url(raw, Engine::Redis))
    } else if raw.starts_with("sqlserver://") || raw.starts_with("mssql://") {
        Some(parse_url(raw, Engine::Sqlserver))
    } else {
        None
    }
}
pub(super) fn redis_string(raw: &str) -> Result<Profile, String> {
    let mut parts = raw.split(',');
    let mut p = blank(Engine::Redis);
    endpoint(&mut p, parts.next().unwrap_or(""))?;
    let mut opts = BTreeMap::new();
    for part in parts {
        let (key, value) = part
            .split_once('=')
            .ok_or("Chỉ hỗ trợ một máy chủ Redis.")?;
        opts.insert(key.trim().to_ascii_lowercase(), value.trim().to_string());
    }
    options(&mut p, &opts);
    if p.host.is_empty() || p.host.contains(['=', '/', ' ']) {
        return Err("Địa chỉ Redis không hợp lệ.".into());
    }
    Ok(p)
}
pub(super) fn redis_env(vars: &BTreeMap<&str, &str>) -> Option<Profile> {
    let mut p = blank(Engine::Redis);
    endpoint(
        &mut p,
        vars.get("REDIS_ADDR").or_else(|| vars.get("REDIS_HOST"))?,
    )
    .ok()?;
    if let Some(v) = vars.get("REDIS_PORT") {
        p.port = v.parse().ok()?
    }
    p.user = vars
        .get("REDIS_USERNAME")
        .or_else(|| vars.get("REDIS_USER"))
        .unwrap_or(&"")
        .to_string();
    p.password = vars.get("REDIS_PASSWORD").unwrap_or(&"").to_string();
    p.database = vars.get("REDIS_DB").unwrap_or(&"0").to_string();
    if vars.get("REDIS_TLS").is_some_and(|v| yes(v)) {
        p.ssl = "verify-full".into()
    }
    Some(p)
}

fn sql(p: &Profile) -> Result<(Driver, String), String> {
    let mut config = p.clone();
    if !p.host.contains('\\') {
        let host = match p.host.as_str() {
            "." | "(local)" => "localhost",
            other => other,
        };
        config.host = format!("tcp:{},{}", host, p.port)
    }
    let exe = std::path::PathBuf::from(
        std::env::var_os("SystemRoot").unwrap_or_else(|| r"C:\Windows".into()),
    )
    .join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
    let mut cmd = crate::hidden_command(&exe.to_string_lossy());
    let mut child = cmd
        .args([
            "-NoLogo",
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("sql.ps1"),
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "Không mở được Windows PowerShell.")?;
    let mut line = String::new();
    let sent = writeln!(child.stdin.as_mut().unwrap(), "{}", json!(config));
    if sent.is_ok() {
        let _ = BufReader::new(child.stdout.as_mut().unwrap()).read_line(&mut line);
    }
    if let Some(info) = line.trim().strip_prefix("OK ") {
        return Ok((Driver::Sql(child), info.into()));
    }
    drop(child.stdin.take());
    let _ = child.wait();
    let reason = match line.split_whitespace().nth(1) {
        Some("18456") => "Đăng nhập bị từ chối. Kiểm tra chế độ xác thực và tài khoản.",
        Some("4060") => "Database không tồn tại hoặc tài khoản thiếu quyền.",
        Some("-2146893019") => {
            "Chứng chỉ chưa được tin cậy. Với máy cục bộ, chọn Tin cậy chứng chỉ local."
        }
        _ => "Kiểm tra instance, cổng, xác thực và chứng chỉ TLS.",
    };
    Err(format!("SQL Server {} · {reason} {}", p.host, line.trim()))
}
fn request(c: &mut Redis, args: &[&str], expected: &str) -> Result<(), String> {
    let mut msg = format!("*{}\r\n", args.len());
    for arg in args {
        msg.push('$');
        msg.push_str(&format!("{}\r\n{}\r\n", arg.len(), arg))
    }
    c.get_mut()
        .write_all(msg.as_bytes())
        .map_err(|_| "Redis đã đóng kết nối.")?;
    let mut reply = String::new();
    c.take(4096)
        .read_line(&mut reply)
        .map_err(|_| "Redis không phản hồi.")?;
    if reply.trim() == expected {
        return Ok(());
    }
    Err(match reply.split_whitespace().next() {
        Some("-WRONGPASS" | "-NOAUTH") => "Redis yêu cầu tài khoản hoặc mật khẩu hợp lệ.",
        Some("-NOPERM") => "Redis ACL từ chối lệnh.",
        _ if args[0] == "SELECT" => "Redis từ chối chọn số DB này. Kiểm tra lại số DB hoặc thử DB 0 (không gửi SELECT).",
        _ => "Redis không trả về phản hồi hợp lệ.",
    }
    .into())
}
fn redis(p: &Profile) -> Result<(Driver, String), String> {
    let host = p.host.trim_matches(['[', ']']);
    let timeout = Duration::from_secs(4);
    let socket = (host, p.port)
        .to_socket_addrs()
        .map_err(|_| "Không tìm thấy máy chủ Redis.")?
        .take(4)
        .find_map(|a| TcpStream::connect_timeout(&a, timeout).ok())
        .ok_or("Không kết nối được Redis. Kiểm tra host và cổng.")?;
    socket
        .set_read_timeout(Some(timeout))
        .and_then(|_| socket.set_write_timeout(Some(timeout)))
        .map_err(|_| "Lỗi cấu hình Redis.")?;
    let stream: Box<dyn Stream> = if p.ssl == "verify-full" {
        Box::new(
            native_tls::TlsConnector::new()
                .map_err(|_| "Lỗi TLS.")?
                .connect(host, socket)
                .map_err(|_| "Không bắt tay được TLS với Redis. Kiểm tra cổng TLS, tên máy trên chứng chỉ và CA. Nếu cổng Redis nội bộ dùng TCP thường, chọn chế độ không TLS cho IP riêng rồi xác nhận. Chưa gửi mật khẩu.")?,
        )
    } else {
        Box::new(socket)
    };
    let mut c = BufReader::new(stream);
    if !p.user.is_empty() {
        request(&mut c, &["AUTH", &p.user, &p.password], "+OK")?
    } else if !p.password.is_empty() {
        request(&mut c, &["AUTH", &p.password], "+OK")?
    }
    if p.database != "0" {
        request(&mut c, &["SELECT", &p.database], "+OK")?
    }
    request(&mut c, &["PING"], "+PONG")?;
    Ok((
        Driver::Redis(c),
        format!("Redis · DB {} · PONG", p.database),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn formats() {
        let mut internal=redis_string("192.168.1.10:6379").unwrap();
        assert!(validate(&internal).is_err());
        internal.ssl="private-plain".into();
        assert!(validate(&internal).is_ok());
        internal.host="203.0.113.1".into();
        assert!(validate(&internal).is_err());
        internal.host="example.org".into();
        assert!(validate(&internal).is_err());
        let redis = redis_string("localhost:6380,password=example,defaultDatabase=4").unwrap();
        assert_eq!(redis.database, "4");
        assert_eq!(redis.port, 6380);
        let p =
            parse(r"Server=.\SQLEXPRESS;Initial Catalog=App;Trusted_Connection=True;Encrypt=False")
                .unwrap();
        assert!(p.windows);
        assert_eq!(p.engine, Engine::Sqlserver);
        assert_eq!(p.database, "App");
        let p = parse("jdbc:sqlserver://localhost:1444;databaseName=Shop;integratedSecurity=true")
            .unwrap();
        assert!(p.windows);
        assert_eq!(p.port, 1444);
        let p = parse("mssql://guest:p%40ss@localhost:1433/App").unwrap();
        assert_eq!(p.password, "p@ss");
        let p = parse("rediss://alice:pass@example.org:6380/2").unwrap();
        assert_eq!(p.ssl, "verify-full");
        assert_eq!(p.database, "2");
        let mut v = vec![];
        scan_file(".env", "REDIS_ADDR=127.0.0.1:6379\nREDIS_DB=3", &mut v);
        assert_eq!(v[0].engine, Engine::Redis);
    }
    #[test]
    #[ignore]
    fn local_services() {
        for value in [
            "redis://127.0.0.1:6379/0",
            "Server=localhost;Database=master;Integrated Security=True;TrustServerCertificate=True",
            r"Server=.\SQLEXPRESS;Database=master;Trusted_Connection=True;Encrypt=False",
        ] {
            let p = parse(value).unwrap();
            let (mut c, info) = open(&p).unwrap();
            println!("{info}");
            assert!(!c.is_closed());
            if p.engine == Engine::Redis {
                let result = c
                    .browse(&json!({"op":"keys","pattern":"ws-explorer-test-*"}))
                    .unwrap();
                assert!(result["keys"].is_array());
            } else {
                let result = c.browse(&json!({"op":"catalog"})).unwrap();
                assert_eq!(result["sets"][0]["columns"].as_array().unwrap().len(), 3);
                let result=c.browse(&json!({"op":"query","sql":"SELECT 42 AS answer, NULL AS missing; SELECT N'Việt Nam' AS label"})).unwrap();
                assert_eq!(result["sets"][0]["rows"][0], json!(["42", null]));
                assert_eq!(result["sets"][1]["rows"][0][0], "Việt Nam");
            }
        }
    }
}

// Legacy variants keep encrypted profiles readable without exposing removed drivers.
impl Engine { pub(super) fn supported(self)->bool { !matches!(self,Self::Sqlite|Self::Mariadb|Self::Clickhouse|Self::Duckdb) } }
