use super::*;
use mongodb::{
    bson::{doc, Bson, Document},
    sync::{Client, Database},
};
use mysql::prelude::Queryable;
use rusqlite::{types::ValueRef, Connection, OpenFlags};

pub(super) enum Extra {
    My(mysql::Conn),
    Lite(Connection),
    Mongo(Database),
    Analytics(analytics::Db),
}
pub(super) fn validate(p: &Profile) -> Result<(), String> {
    if matches!(p.engine,Engine::Sqlite|Engine::Duckdb) {
        let path = Path::new(&p.database);
        if !path.is_absolute()
            || p.database.starts_with(r"\\")
            || p.database.starts_with("//")
            || !path.is_file()
        {
            return Err("Hãy chọn file database cục bộ đã tồn tại.".into());
        }
        return Ok(());
    }
    if p.host.is_empty()
        || p.host.len() > 253
        || !p
            .host
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b".-_".contains(&b))
        || p.port == 0
        || p.database.is_empty()
        || p.database.contains('\0')
        || p.user.contains('\0')
        || p.password.contains('\0')
    {
        return Err("Kiểm tra host, cổng và database.".into());
    }
    if p.user.is_empty() && (p.engine != Engine::Mongodb || !p.password.is_empty()) {
        return Err("Nhập tài khoản.".into());
    }
    if p.engine==Engine::Oracle { analytics::oracle_address(p)?; }
    if p.ssl != "verify-full"
        && !(p.ssl == "disable"
            && matches!(p.host.to_lowercase().as_str(), "localhost" | "127.0.0.1"))
    {
        return Err("Kết nối từ xa yêu cầu TLS có xác minh chứng chỉ.".into());
    }
    Ok(())
}

pub(super) fn open(p: &Profile) -> Result<(Driver, String), String> {
    let timeout = Duration::from_secs(8);
    let (extra, info) = match p.engine {
        Engine::Oracle|Engine::Clickhouse|Engine::Duckdb=>{
            let (db,info)=analytics::open(p)?;
            (Extra::Analytics(db),info)
        }
        Engine::Sqlite => {
            let c = Connection::open_with_flags(&p.database, OpenFlags::SQLITE_OPEN_READ_WRITE)
                .map_err(|e| e.to_string())?;
            c.execute_batch("PRAGMA trusted_schema=OFF; PRAGMA foreign_keys=ON;")
                .map_err(|e| e.to_string())?;
            c.query_row("PRAGMA schema_version", [], |r| r.get::<_, i64>(0))
                .map_err(|e| e.to_string())?;
            (Extra::Lite(c), format!("SQLite {}", rusqlite::version()))
        }
        Engine::Mysql | Engine::Mariadb => {
            let opts = mysql::OptsBuilder::new()
                .ip_or_hostname(Some(p.host.clone()))
                .tcp_port(p.port)
                .prefer_socket(false)
                .user(Some(&p.user))
                .pass(Some(&p.password))
                .db_name(Some(&p.database))
                .tcp_connect_timeout(Some(timeout))
                .read_timeout(Some(Duration::from_secs(30)))
                .write_timeout(Some(timeout))
                .ssl_opts((p.ssl == "verify-full").then(mysql::SslOpts::default))
                .local_infile_handler(Some(mysql::LocalInfileHandler::new(|_, _| {
                    Err(std::io::Error::other("LOCAL INFILE disabled"))
                })));
            let mut c = mysql::Conn::new(opts).map_err(|e| e.to_string())?;
            let info = c
                .query_first::<String, _>("SELECT VERSION()")
                .map_err(|e| e.to_string())?
                .unwrap_or_default();
            (Extra::My(c), info)
        }
        Engine::Mongodb => {
            use mongodb::options::{ClientOptions, Credential, ServerAddress, Tls, TlsOptions};
            let mut opts = ClientOptions::default();
            opts.hosts = vec![ServerAddress::Tcp {
                host: p.host.clone(),
                port: Some(p.port),
            }];
            opts.connect_timeout = Some(timeout);
            opts.server_selection_timeout = Some(timeout);
            opts.max_pool_size = Some(3);
            opts.direct_connection = Some(true);
            if p.ssl == "verify-full" {
                opts.tls = Some(Tls::Enabled(TlsOptions::default()));
            }
            if !p.user.is_empty() {
                opts.credential = Some(
                    Credential::builder()
                        .username(p.user.clone())
                        .password(p.password.clone())
                        .source(if p.auth_source.is_empty() {
                            p.database.clone()
                        } else {
                            p.auth_source.clone()
                        })
                        .build(),
                );
            }
            let db = Client::with_options(opts)
                .map_err(|e| e.to_string())?
                .database(&p.database);
            db.run_command(doc! {"ping":1})
                .run()
                .map_err(|e| e.to_string())?;
            (Extra::Mongo(db), "MongoDB · PING OK".to_owned())
        }
        _ => return Err("Sai loại driver.".into()),
    };
    Ok((Driver::Extra(Box::new(extra)), info))
}

pub(super) struct Grid {
    columns: Vec<String>, rows: Vec<Value>, limit: usize, budget: usize, cut: bool,
}
impl Grid {
    pub(super) fn new(columns:Vec<String>,limit:usize)->Self{
        Self{columns, rows:vec![],limit,budget:4_000_000,cut:false}
    }
    pub(super) fn add(&mut self,data:Vec<Value>)->bool{
        self.cut=!push(&mut self.rows,Value::Array(data),&mut self.budget,self.limit);
        !self.cut
    }
    pub(super) fn finish(self)->Result<Value,String>{
        if self.cut&&self.rows.is_empty(){return Err("Dòng đầu vượt 4 MB. Hãy chọn ít cột hơn.".into())}
        Ok(result(self.columns,self.rows,self.cut))
    }
}
fn result(columns: Vec<String>, rows: Vec<Value>, cut: bool) -> Value {
    json!({"sets":[{"columns":columns,"rows":rows,"cut":cut}]})
}
fn plan(i: &Value, lite: bool) -> Result<(String, Vec<String>, usize), String> {
    let mut args = Vec::new();
    let mut n = 20000;
    let quote = |name: &str| -> Result<String, String> {
        if name.is_empty() || name.contains('\0') {
            return Err("Thiếu tên bảng/cột.".into());
        }
        Ok(format!(
            "\u{60}{}\u{60}",
            name.replace('\u{60}', "\u{60}\u{60}")
        ))
    };
    let sql=match i["op"].as_str(){
        Some("catalog")=>if lite{
            "SELECT 'main',name,CASE type WHEN 'table' THEN 'BASE TABLE' ELSE 'VIEW' END FROM sqlite_schema WHERE type IN ('table','view') AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' ORDER BY name"
        }else{"SELECT TABLE_SCHEMA,TABLE_NAME,TABLE_TYPE FROM information_schema.tables WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME"}.into(),
        Some("columns")=>if lite{
            "SELECT 'main',m.name,c.name,c.type FROM sqlite_schema m JOIN pragma_table_info(m.name) c WHERE m.type IN ('table','view') ORDER BY m.name,c.cid"
        }else{"SELECT TABLE_SCHEMA,TABLE_NAME,COLUMN_NAME,DATA_TYPE FROM information_schema.columns WHERE TABLE_SCHEMA=DATABASE() ORDER BY TABLE_NAME,ORDINAL_POSITION"}.into(),
        Some("objects")=>if lite{
            "SELECT 'main',name,upper(type),name,tbl_name FROM sqlite_schema WHERE type IN ('trigger','index') AND sql IS NOT NULL"
        }else{"SELECT ROUTINE_SCHEMA,ROUTINE_NAME,ROUTINE_TYPE,ROUTINE_NAME,DATA_TYPE FROM information_schema.routines WHERE ROUTINE_SCHEMA=DATABASE()
        UNION ALL SELECT TRIGGER_SCHEMA,TRIGGER_NAME,'TRIGGER',TRIGGER_NAME,EVENT_OBJECT_TABLE FROM information_schema.triggers WHERE TRIGGER_SCHEMA=DATABASE()
        UNION ALL SELECT EVENT_SCHEMA,EVENT_NAME,'EVENT',EVENT_NAME,STATUS FROM information_schema.events WHERE EVENT_SCHEMA=DATABASE()"}.into(),
        Some("definition")=>{
            let id=i["objectId"].as_str().ok_or("Thiếu tên đối tượng.")?;
            let kind=i["kind"].as_str().ok_or("Thiếu loại.")?;
            if lite{
                args.push(id.into());args.push(kind.to_lowercase());
                "SELECT sql FROM sqlite_schema WHERE name=? AND type=?".into()
            }else{
                let k=match kind{"PROCEDURE"|"FUNCTION"|"TRIGGER"|"EVENT"|"VIEW"|"TABLE"=>kind,_=>return Err("Không hỗ trợ.".into())};
                format!("SHOW CREATE {k} {}",quote(id)?)
            }
        }
        Some("indexes")=>{
            let table=i["table"].as_str().ok_or("Thiếu tên.")?;
            if lite{args.push(table.into());"SELECT l.name,c.name,l.[unique] FROM pragma_index_list(?) l JOIN pragma_index_info(l.name) c".into()}
            else{format!("SHOW INDEX FROM {}",quote(table)?)}
        }
        Some("query")=>{
            n=match i["limit"].as_u64(){Some(5000)=>5000,Some(1000)=>1000,_=>500};
            i["sql"].as_str().filter(|s|!s.trim().is_empty()&&s.len()<=500000).ok_or("Cần SQL tối đa 500 KB.")?.into()
        }
        Some("page")=>{
            n=i["size"].as_u64().unwrap_or(50).clamp(1,200) as usize;
            let mut q=format!("SELECT * FROM {}",quote(i["table"].as_str().unwrap_or(""))?);
            if let Some(col)=i["filterColumn"].as_str(){
                let col=quote(col)?;
                let op=i["operator"].as_str().unwrap_or("");
                let cond=match op{
                    "null"=>format!("{col} IS NULL"),"notnull"=>format!("{col} IS NOT NULL"),
                    "="|"<>"|">"|"<"|">="|"<="|"contains"=>{
                        args.push(i["value"].as_str().unwrap_or("").into());
                        if op=="contains"{format!("INSTR(LOWER({col}),LOWER(?))>0")}else{format!("{col} {op} ?")}
                    }
                    _=>return Err("Sai điều kiện lọc.".into())
                };
                q.push_str(&format!(" WHERE {cond}"));
            }
            if let Some(c)=i["sortColumn"].as_str(){
                q.push_str(&format!(" ORDER BY {} {}",quote(c)?,if i["descending"]==true{"DESC"}else{"ASC"}));
            }
            format!("{q} LIMIT {} OFFSET {}",n+1,i["offset"].as_u64().unwrap_or(0))
        }
        _=>return Err("Thao tác chưa hỗ trợ trên kết nối này.".into())
    };
    Ok((sql, args, n))
}
fn binary(b: &[u8]) -> String {
    std::str::from_utf8(b)
        .map(str::to_owned)
        .unwrap_or_else(|_| {
            let mut s = String::from("0x");
            for v in b.iter().take(32768) {
                s.push_str(&format!("{v:02x}"))
            }
            s
        })
}
fn push(rows: &mut Vec<Value>, row: Value, budget: &mut usize, limit: usize) -> bool {
    let len = row.to_string().len();
    if rows.len() >= limit || len > *budget {
        return false;
    }
    *budget -= len;
    rows.push(row);
    true
}
impl Extra {
    pub(super) fn browse(&mut self, i: &Value) -> Result<Value, String> {
        if let Extra::Analytics(db)=self{return db.browse(i)}
        if let Extra::Mongo(db) = self {
            return mongo(db, i);
        }
        let (sql, args, limit) = plan(i, matches!(self, Extra::Lite(_)))?;
        let mut rows = Vec::new();
        let mut budget = 4_000_000;
        let mut cut = false;
        let mut columns;
        match self {
            Extra::Lite(c) => {
                use rusqlite::fallible_iterator::FallibleIterator;
                let mut batch = rusqlite::Batch::new(c, &sql);
                let mut stmt = batch
                    .next()
                    .map_err(|e| e.to_string())?
                    .ok_or("Chọn một lệnh SQL.")?;
                if batch.next().map_err(|e| e.to_string())?.is_some() {
                    return Err("SQLite chạy từng lệnh. Bôi đen một câu SQL để chạy.".into());
                }
                columns = stmt
                    .column_names()
                    .into_iter()
                    .map(str::to_string)
                    .collect::<Vec<_>>();
                if columns.is_empty() {
                    let n = stmt.execute([]).map_err(|e| e.to_string())?;
                    return Ok(json!({"sets":[],"affected":n}));
                }
                let mut it = stmt
                    .query(rusqlite::params_from_iter(args))
                    .map_err(|e| e.to_string())?;
                while let Some(r) = it.next().map_err(|e| e.to_string())? {
                    let mut row = Vec::new();
                    for j in 0..columns.len() {
                        row.push(match r.get_ref(j).map_err(|e| e.to_string())? {
                            ValueRef::Null => Value::Null,
                            ValueRef::Integer(n) => json!(n.to_string()),
                            ValueRef::Real(n) => json!(n.to_string()),
                            ValueRef::Text(b) | ValueRef::Blob(b) => json!(binary(b)),
                        });
                    }
                    if !push(&mut rows, Value::Array(row), &mut budget, limit) {
                        cut = true;
                        break;
                    }
                }
            }
            Extra::My(c) => {
                let mut it = c.exec_iter(sql, args).map_err(|e| e.to_string())?;
                columns = it
                    .columns()
                    .as_ref()
                    .iter()
                    .map(|v| v.name_str().to_string())
                    .collect();
                if columns.is_empty() {
                    return Ok(json!({"sets":[],"affected":it.affected_rows()}));
                }
                for r in &mut it {
                    let row = r
                        .map_err(|e| e.to_string())?
                        .unwrap()
                        .into_iter()
                        .map(|v| match v {
                            mysql::Value::NULL => Value::Null,
                            mysql::Value::Bytes(b) => json!(binary(&b)),
                            v => json!(v.as_sql(false).trim_matches('\'')),
                        })
                        .collect();
                    if !push(&mut rows, Value::Array(row), &mut budget, limit) {
                        cut = true;
                        break;
                    }
                }
                if i["op"] == "definition" {
                    let index = columns
                        .iter()
                        .position(|s| {
                            s.to_lowercase().starts_with("create ") || s == "SQL Original Statement"
                        })
                        .unwrap_or(1);
                    columns = vec!["Definition".into()];
                    rows = rows.into_iter().map(|r| json!([r[index]])).collect();
                }
            }
            _ => unreachable!(),
        }
        if cut && rows.is_empty() {
            return Err("Dòng đầu vượt giới hạn 4 MB. Hãy chọn ít cột hơn.".into());
        }
        Ok(result(columns, rows, cut))
    }
}

fn mongo(db: &Database, i: &Value) -> Result<Value, String> {
    let op = i["op"].as_str().unwrap_or_default();
    if op == "catalog" {
        let mut names = db
            .list_collection_names()
            .run()
            .map_err(|e| e.to_string())?;
        names.sort();
        return Ok(result(
            vec!["database".into(), "collection".into(), "kind".into()],
            names
                .iter()
                .map(|n| json!([db.name(), n, "COLLECTION"]))
                .collect(),
            false,
        ));
    }
    if matches!(op, "objects" | "columns") {
        return Ok(result(vec![], vec![], false));
    }
    let name = i["table"]
        .as_str()
        .filter(|s| !s.is_empty())
        .ok_or("Chọn collection.")?;
    let coll = db.collection::<Document>(name);
    if op == "indexes" {
        let mut rows = vec![];
        for index in coll.list_indexes().run().map_err(|e| e.to_string())? {
            rows.push(json!([index.map_err(|e| e.to_string())?]));
        }
        return Ok(result(vec!["Index".into()], rows, false));
    }
    if op != "page" {
        return Err("Chọn collection để truy vấn MongoDB.".into());
    }
    let size = i["size"].as_u64().unwrap_or(50).clamp(1, 200) as usize;
    let offset = i["offset"].as_u64().unwrap_or(0).min(i64::MAX as u64);
    let mut stages = Vec::new();
    for (key, stage) in [
        ("filter", "$match"),
        ("sort", "$sort"),
        ("projection", "$project"),
    ] {
        if let Some(v) = i.get(key) {
            let doc = Bson::try_from(v.clone()).map_err(|e| e.to_string())?;
            if !doc.as_document().is_some_and(|d| d.is_empty()) {
                stages.push(doc! {(stage):doc});
            }
        }
    }
    if let Some(pipeline) = i["pipeline"].as_array() {
        for stage in pipeline {
            let stage = Bson::try_from(stage.clone())
                .map_err(|e| e.to_string())?
                .as_document()
                .cloned()
                .ok_or("Stage phải là object.")?;
            if stage.len() != 1
                || !matches!(
                    stage.keys().next().map(String::as_str),
                    Some(
                        "$match"
                            | "$sort"
                            | "$project"
                            | "$group"
                            | "$limit"
                            | "$skip"
                            | "$count"
                            | "$unwind"
                            | "$addFields"
                            | "$set"
                            | "$unset"
                            | "$lookup"
                            | "$replaceRoot"
                            | "$sample"
                            | "$sortByCount"
                    )
                )
            {
                return Err("Stage không hỗ trợ. Không cho phép ghi từ pipeline.".into());
            }
            stages.push(stage);
        }
    }
    stages.push(doc! {"$skip":offset as i64});
    stages.push(doc! {"$limit":size as i64+1});
    let cursor = coll
        .aggregate(stages)
        .max_time(Duration::from_secs(20))
        .run()
        .map_err(|e| e.to_string())?;
    let mut rows = vec![];
    let mut budget = 4_000_000;
    let mut cut = false;
    for item in cursor {
        let d = item.map_err(|e| e.to_string())?;
        let v = Bson::Document(d).into_relaxed_extjson();
        if !push(&mut rows, json!([v]), &mut budget, size) {
            cut = true;
            break;
        }
    }
    if cut && rows.is_empty() {
        return Err("Document quá lớn, hãy dùng projection.".into());
    }
    Ok(result(vec!["Document".into()], rows, cut))
}
#[cfg(test)]
mod tests {
    use super::*;
    fn sql_checks(c: &mut Session, lite: bool) {
        let mut run = |q: Value| c.browse(&q).unwrap();
        for sql in [
            "CREATE TABLE ws_test (id INTEGER PRIMARY KEY, label VARCHAR(100))",
            "INSERT INTO ws_test VALUES (1,'Việt Nam'),(2,'O''Brien'),(3,NULL)",
            "CREATE VIEW ws_view AS SELECT * FROM ws_test",
            "CREATE INDEX ix_ws ON ws_test(label)",
        ] {
            run(json!({"op":"query","sql":sql}));
        }
        let cat = run(json!({"op":"catalog"}));
        assert!(cat["sets"][0]["rows"]
            .as_array()
            .unwrap()
            .iter()
            .any(|r| r[1] == "ws_view" && r[2] == "VIEW"));
        for op in ["columns", "objects", "indexes", "definition"] {
            let d = run(json!({"op":op,"table":"ws_test","objectId":"ws_test","kind":"TABLE"}));
            if op != "objects" {
                assert!(!d["sets"][0]["rows"].as_array().unwrap().is_empty(), "{op}");
            }
        }
        let mut q = json!({"op":"page","table":"ws_test","size":2,"sortColumn":"id"});
        let d = run(q.clone());
        assert_eq!(d["sets"][0]["rows"][0][1], "Việt Nam");
        assert_eq!(d["sets"][0]["cut"], true);
        q["offset"] = json!(2);
        assert_eq!(run(q.clone())["sets"][0]["rows"], json!([["3", null]]));
        q["offset"] = json!(0);
        q["filterColumn"] = json!("label");
        q["operator"] = json!("=");
        q["value"] = json!("O'Brien");
        assert_eq!(run(q.clone())["sets"][0]["rows"], json!([["2", "O'Brien"]]));
        q["value"] = json!("' OR 1=1 --");
        assert_eq!(run(q)["sets"][0]["rows"], json!([]));
        assert!(c
            .browse(&json!({"op":"query","sql":"SELECT * FROM ws_missing"}))
            .is_err());
        if !lite {
            c.browse(&json!({"op":"query","sql":"SELECT 1"})).unwrap();
        }
    }
    #[test]
    #[ignore = "requires the pinned DuckDB DLL in WS_DUCK_DLL"]
    fn duckdb_file() {
        let dir = tempfile::tempdir().unwrap();
        let dll=dir.path().join("duckdb-1.4.4-x64.dll");
        fs::copy(std::env::var("WS_DUCK_DLL").unwrap(),dll).unwrap();
        duck::configure(dir.path());
        let path=dir.path().join("Dữ liệu.duckdb");
        duck::create(&path).unwrap();
        assert!(duck::create(&path).is_err());
        let mut p=blank(Engine::Duckdb);
        p.database=path.display().to_string();
        let (mut c,_)=super::super::open(&p).unwrap();
        sql_checks(&mut c,true);
        let v=c.browse(&json!({"op":"query","sql":"SELECT 9223372036854775807::BIGINT, 42.12::DECIMAL(6,2), DATE '2026-01-02', TRUE, NULL"})).unwrap();
        assert_eq!(v["sets"][0]["rows"][0],json!(["9223372036854775807","42.12","2026-01-02","true",null]));
        drop(c);
        let (mut c,_)=super::super::open(&p).unwrap();
        assert_eq!(c.browse(&json!({"op":"query","sql":"SELECT COUNT(*) FROM ws_test"})).unwrap()["sets"][0]["rows"][0][0],"3");
    }
    #[test]
    fn sqlite_file() {
        let temp = tempfile::tempdir().unwrap();
        let path = temp.path().join("Việt Nam.db");
        let mut p = blank(Engine::Sqlite);
        p.database = path.display().to_string();
        assert!(super::super::open(&p).is_err());
        assert!(!path.exists());
        Connection::open(&path).unwrap();
        {
            let (mut c, _) = super::super::open(&p).unwrap();
            sql_checks(&mut c, true);
        }
        let (mut c, _) = super::super::open(&p).unwrap();
        assert_eq!(
            c.browse(&json!({"op":"page","table":"ws_test"})).unwrap()["sets"][0]["rows"]
                .as_array()
                .unwrap()
                .len(),
            3
        );
    }
    #[test]
    #[ignore = "only with isolated disposable localhost servers"]
    fn portable_servers() {
        for (engine, key) in [
            (Engine::Mysql, "WS_MY"),
            (Engine::Mariadb, "WS_MA"),
            (Engine::Mongodb, "WS_MO"),
        ] {
            let mut p = blank(engine);
            p.port = std::env::var(key).unwrap().parse().unwrap();
            p.host = "127.0.0.1".into();
            p.database = std::env::var("WS_FIXTURE_DB").unwrap();
            assert!(p.database.starts_with("ws_fixture_") && p.port > 1024);
            p.ssl = "disable".into();
            if engine != Engine::Mongodb {
                p.user = "root".into();
            }
            let (mut c, info) = super::super::open(&p).unwrap();
            println!("{engine:?} {info}");
            if engine != Engine::Mongodb {
                sql_checks(&mut c, false);
                continue;
            }
            if let Driver::Extra(extra) = &c.0 {
                if let Extra::Mongo(db) = extra.as_ref() {
                    db.collection::<Document>("items")
                        .insert_many([doc! {"sku":1}, doc! {"sku":2}])
                        .run()
                        .unwrap();
                }
            }
            let mut run = |q: Value| c.browse(&q).unwrap();
            assert_eq!(
                run(json!({"op":"catalog"}))["sets"][0]["rows"][0][1],
                "items"
            );
            let d = run(
                json!({"op":"page","table":"items","projection":{"_id":0},"sort":{"sku":-1},"size":1}),
            );
            assert_eq!(d["sets"][0]["rows"][0][0]["sku"], 2);
            assert_eq!(d["sets"][0]["cut"], true);
            let d = run(
                json!({"op":"page","table":"items","filter":{"sku":1},"pipeline":[{"$count":"n"}]}),
            );
            assert_eq!(d["sets"][0]["rows"][0][0]["n"], 1);
            assert_eq!(
                run(json!({"op":"indexes","table":"items"}))["sets"][0]["rows"]
                    .as_array()
                    .unwrap()
                    .len(),
                1
            );
            assert!(c
                .browse(&json!({"op":"page","table":"items","pipeline":[{"$out":"bad"}]}))
                .is_err());
        }
    }
}
