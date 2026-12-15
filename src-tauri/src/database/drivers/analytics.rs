use super::*;
use extra::Grid;
pub(super) enum Db {
    Duck(duck::Duck),
    Oracle(oracle::Connection),
    Click(reqwest::blocking::Client, Profile),
}
pub(super) fn oracle_address(p: &Profile) -> Result<String, String> {
    if p.database.is_empty()
        || !p
            .database
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b".-_#$".contains(&c))
    {
        return Err("Service Name Oracle không hợp lệ.".into());
    }
    let (protocol, security) = if p.ssl == "verify-full" {
        ("TCPS", "(SECURITY=(SSL_SERVER_DN_MATCH=YES))")
    } else {
        ("TCP", "")
    };
    Ok(format!("(DESCRIPTION=(CONNECT_TIMEOUT=8)(RETRY_COUNT=0)(ADDRESS=(PROTOCOL={protocol})(HOST={})(PORT={}))(CONNECT_DATA=(SERVICE_NAME={})){})",p.host,p.port,p.database,security))
}
fn ora(e: oracle::Error) -> String {
    let msg = e.to_string();
    if msg.contains("DPI-1047") {
        return "Cần Oracle Instant Client Basic x64. Giải nén, thêm thư mục chứa oci.dll vào PATH rồi thoát hẳn WorkSpace và mở lại.".into();
    }
    msg
}
pub(super) fn open(p: &Profile) -> Result<(Db, String), String> {
    match p.engine {
        Engine::Duckdb => Ok((
            Db::Duck(duck::Duck::open(&p.database)?),
            "DuckDB 1.4.4".into(),
        )),
        Engine::Oracle => {
            let mut db = oracle::Connection::connect(&p.user, &p.password, oracle_address(p)?)
                .map_err(ora)?;
            db.set_autocommit(true);
            db.set_call_timeout(Some(Duration::from_secs(30)))
                .map_err(ora)?;
            let user: String = db.query_row_as("SELECT USER FROM dual", &[]).map_err(ora)?;
            Ok((Db::Oracle(db), format!("Oracle · {user} · Auto-commit")))
        }
        Engine::Clickhouse => {
            let c = reqwest::blocking::Client::builder()
                .no_proxy()
                .connect_timeout(Duration::from_secs(8))
                .timeout(Duration::from_secs(35))
                .redirect(reqwest::redirect::Policy::none())
                .build()
                .map_err(|e| e.to_string())?;
            let data = click(&c, p, "SELECT version()", &[], 1)?;
            let version = data["sets"][0]["rows"][0][0]
                .as_str()
                .ok_or("Máy chủ không trả về phiên bản ClickHouse.")?;
            Ok((Db::Click(c, p.clone()), format!("ClickHouse {version}")))
        }
        _ => Err("Driver không hợp lệ.".into()),
    }
}
fn compact(bytes: &[u8], limit: usize) -> Result<Value, String> {
    if bytes.is_empty() {
        return Ok(json!({"sets":[],"affected":0}));
    }
    let data: Value = serde_json::from_slice(bytes)
        .map_err(|_| "Cần kết quả JSONCompact. Hãy bỏ FORMAT khỏi SQL.")?;
    if data.get("exception").is_some() {
        return Err("ClickHouse báo lỗi trong lúc trả dữ liệu.".into());
    }
    let meta = data["meta"]
        .as_array()
        .ok_or("Thiếu metadata ClickHouse.")?;
    let mut grid = Grid::new(
        meta.iter()
            .map(|c| c["name"].as_str().unwrap_or("?").to_owned())
            .collect(),
        limit,
    );
    for row in data["data"].as_array().ok_or("Thiếu data ClickHouse.")? {
        let cells = row
            .as_array()
            .ok_or("Lỗi định dạng JSONCompact.")?
            .iter()
            .map(|v| match v {
                Value::Number(n) => json!(n.to_string()),
                _ => v.clone(),
            })
            .collect();
        if !grid.add(cells) {
            break;
        }
    }
    grid.finish()
}
fn click(
    client: &reqwest::blocking::Client,
    p: &Profile,
    sql: &str,
    args: &[String],
    limit: usize,
) -> Result<Value, String> {
    let scheme = if p.ssl == "verify-full" {
        "https"
    } else {
        "http"
    };
    let mut url = reqwest::Url::parse(&format!("{scheme}://{}:{}/", p.host, p.port))
        .map_err(|_| "Địa chỉ ClickHouse không hợp lệ.")?;
    url.query_pairs_mut()
        .append_pair("database", &p.database)
        .append_pair("default_format", "JSONCompact")
        .append_pair("max_execution_time", "30")
        .append_pair("output_format_json_quote_64bit_integers", "1")
        .append_pair("output_format_json_quote_decimals", "1");
    for (i, a) in args.iter().enumerate() {
        let escaped = a
            .replace('\\', "\\\\")
            .replace('\t', "\\t")
            .replace('\n', "\\n")
            .replace('\r', "\\r");
        url.query_pairs_mut()
            .append_pair(&format!("param_v{i}"), &escaped);
    }
    let response = client
        .post(url)
        .basic_auth(&p.user, Some(&p.password))
        .body(sql.to_string())
        .send()
        .map_err(|_| "Không kết nối được ClickHouse. Kiểm tra cổng HTTP(S), TLS và timeout.")?;
    let status = response.status();
    let mut buf = vec![];
    response
        .take(8_388_609)
        .read_to_end(&mut buf)
        .map_err(|_| "Không đọc được kết quả ClickHouse.")?;
    if !status.is_success() {
        return Err(match status.as_u16() {
            401 | 403 => format!("ClickHouse {status} · Kiểm tra tài khoản và quyền truy cập."),
            _ => format!(
                "ClickHouse {status} · {}",
                String::from_utf8_lossy(&buf)
                    .chars()
                    .take(600)
                    .collect::<String>()
            ),
        });
    }
    if buf.len() > 8_388_608 {
        return Err("Phản hồi ClickHouse vượt 8 MiB. Thêm LIMIT.".into());
    }
    compact(&buf, limit)
}
fn oracle_query(
    c: &oracle::Connection,
    sql: &str,
    args: &[String],
    limit: usize,
) -> Result<Value, String> {
    let mut stmt = c.statement(sql).build().map_err(ora)?;
    let params: Vec<&dyn oracle::sql_type::ToSql> = args
        .iter()
        .map(|s| s as &dyn oracle::sql_type::ToSql)
        .collect();
    if !stmt.is_query() {
        stmt.execute(&params).map_err(ora)?;
        return Ok(json!({"sets":[],"affected":stmt.row_count().map_err(ora)?}));
    }
    let rows = stmt.query(&params).map_err(ora)?;
    let cols: Vec<String> = rows
        .column_info()
        .iter()
        .map(|c| c.name().to_string())
        .collect();
    let n = cols.len();
    let mut grid = Grid::new(cols, limit);
    for row in rows {
        let row = row.map_err(ora)?;
        let mut data = vec![];
        for j in 0..n {
            data.push(json!(row.get::<_, Option<String>>(j).map_err(ora)?))
        }
        if !grid.add(data) {
            break;
        }
    }
    grid.finish()
}
fn quote(s: &str, ch: bool) -> Result<String, String> {
    if s.is_empty() || s.contains('\0') {
        return Err("Tên bảng hoặc cột trống.".into());
    }
    let s = if ch {
        s.replace('\\', "\\\\")
    } else {
        s.to_owned()
    };
    Ok(format!("\"{}\"", s.replace('"', "\"\"")))
}
fn plan(engine: Engine, i: &Value) -> Result<(String, Vec<String>, usize), String> {
    let oracle = engine == Engine::Oracle;
    let ch = engine == Engine::Clickhouse;
    let mut args = vec![];
    let mut n = 20000;
    let s = |k: &str| i[k].as_str().unwrap_or("");
    let name = |key: &str| quote(s(key), ch);
    let q=match s("op"){
 "catalog"=>if oracle{
 "SELECT USER,object_name,CASE WHEN object_type='TABLE' THEN 'BASE TABLE' ELSE object_type END FROM user_objects WHERE object_type IN ('TABLE','VIEW') AND object_name NOT LIKE 'BIN$%' ORDER BY 2"
 }else if ch{"SELECT database,name,if(engine IN ('View','MaterializedView','LiveView'),'VIEW','BASE TABLE') FROM system.tables WHERE database=currentDatabase() ORDER BY name"}
 else{"SELECT table_schema,table_name,table_type FROM information_schema.tables WHERE table_catalog=current_database() ORDER BY 1,2"}.into(),
 "columns"=>if oracle{"SELECT USER,table_name,column_name,data_type FROM user_tab_columns ORDER BY table_name,column_id"}
 else if ch{"SELECT database,table,name,type FROM system.columns WHERE database=currentDatabase() ORDER BY table,position"}
 else{"SELECT table_schema,table_name,column_name,data_type FROM information_schema.columns WHERE table_catalog=current_database() ORDER BY 1,2,ordinal_position"}.into(),
 "objects"=>if oracle{"SELECT USER,object_name,object_type,object_name,status FROM user_objects WHERE object_type IN ('INDEX','TRIGGER','FUNCTION','PROCEDURE','SEQUENCE','SYNONYM') ORDER BY 2"}
 else if ch{"SELECT database,name,'INDEX',name,table FROM system.data_skipping_indices WHERE database=currentDatabase()"}
 else{"SELECT schema_name,index_name,'INDEX',index_name,table_name FROM duckdb_indexes() WHERE database_name=current_database() UNION ALL SELECT schema_name,sequence_name,'SEQUENCE',sequence_name,'Sequence' FROM duckdb_sequences() WHERE database_name=current_database()"}.into(),
 "indexes"|"definition"=>{
 let indexes=s("op")=="indexes";
 let key=if indexes{s("table")}else{s("objectId")};
 args.push(key.into());
 if oracle{
 if indexes{"SELECT index_name,column_name,column_position,descend FROM user_ind_columns WHERE table_name=:1 ORDER BY 1,3".into()}
 else{
 let kind=match s("kind"){"TABLE"|"VIEW"|"TRIGGER"|"PROCEDURE"|"FUNCTION"|"INDEX"=>s("kind"),_=>return Err("Loại đối tượng không hỗ trợ.".into())};
 format!("SELECT DBMS_METADATA.GET_DDL('{kind}',:1) FROM dual")
 }
 }else if ch{
 if indexes{"SELECT name,expr,type,granularity FROM system.data_skipping_indices WHERE database=currentDatabase() AND table={v0:String}"}
 else if s("kind")=="INDEX"{args.push(s("ownerTable").into());"SELECT expr FROM system.data_skipping_indices WHERE database=currentDatabase() AND name={v0:String} AND table={v1:String}"}
 else{"SELECT create_table_query FROM system.tables WHERE database=currentDatabase() AND name={v0:String}"}.into()
 }else{
 args.push(i["schema"].as_str().unwrap_or("main").into());
 if indexes{"SELECT index_name,is_unique,sql FROM duckdb_indexes() WHERE table_name=? AND schema_name=?".into()}
 else{
 let (dict,col)=match s("kind"){"TABLE"=>("tables","table_name"),"VIEW"=>("views","view_name"),"INDEX"=>("indexes","index_name"),_=>return Err("Loại đối tượng không hỗ trợ.".into())};
 format!("SELECT sql FROM duckdb_{dict}() WHERE {col}=? AND schema_name=?")
 }
 }
 },
 "query"=>{
 n=match i["limit"].as_u64(){Some(5000)=>5000,Some(1000)=>1000,_=>500};
 let sql=s("sql").trim();
 if sql.is_empty()||sql.len()>500000{return Err("Cần một câu SQL tối đa 500 KB.".into())}
 if oracle&&!sql.to_ascii_uppercase().starts_with("BEGIN")&&!sql.to_ascii_uppercase().starts_with("DECLARE"){sql.trim_end_matches(';').into()}else{sql.into()}
 },
 "page"=>{
 n=i["size"].as_u64().unwrap_or(50).clamp(1,200) as usize;
 let offset=i["offset"].as_u64().unwrap_or(0);
 let table=if s("schema").is_empty(){name("table")?}else{format!("{}.{}",name("schema")?,name("table")?)};
 let mut sql=format!("SELECT * FROM {table}");
 if !s("filterColumn").is_empty(){
 let col=name("filterColumn")?;
 let op=s("operator");
 let cond=match op{
 "null"=>format!("{col} IS NULL"),"notnull"=>format!("{col} IS NOT NULL"),
 "="|"<>"|">"|"<"|">="|"<="|"contains"=>{
 args.push(s("value").into());
 let bind=if oracle{":1"}else if ch{"{v0:String}"}else{"?"};
 if op=="contains"{
 if ch{format!("positionCaseInsensitiveUTF8(toString({col}),{bind})>0")}
 else if oracle{format!("INSTR(LOWER({col}),LOWER({bind}))>0")}
 else{format!("INSTR(LOWER(CAST({col} AS VARCHAR)),LOWER({bind}))>0")}
 }else{format!("{col} {op} {bind}")}
 },
 _=>return Err("Điều kiện lọc không hợp lệ.".into())
 };
 sql.push_str(&format!(" WHERE {cond}"))
 }
 if !s("sortColumn").is_empty(){sql.push_str(&format!(" ORDER BY {} {}",name("sortColumn")?,if i["descending"]==true{"DESC"}else{"ASC"}))}
 if oracle{format!("{sql} OFFSET {offset} ROWS FETCH NEXT {} ROWS ONLY",n+1)}else{format!("{sql} LIMIT {} OFFSET {offset}",n+1)}
 }
 _=>return Err("Thao tác chưa hỗ trợ.".into())
 };
    Ok((q, args, n))
}
impl Db {
    pub(super) fn browse(&mut self, i: &Value) -> Result<Value, String> {
        let kind = match self {
            Self::Duck(_) => Engine::Duckdb,
            Self::Oracle(_) => Engine::Oracle,
            Self::Click(..) => Engine::Clickhouse,
        };
        let (q, args, n) = plan(kind, i)?;
        match self {
            Self::Duck(c) => c.run(&q, &args, n),
            Self::Oracle(c) => oracle_query(c, &q, &args, n),
            Self::Click(c, p) => click(c, p, &q, &args, n),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn oracle_endpoint_and_parameters() {
        let mut p = blank(Engine::Oracle);
        p.database = "FREEPDB1".into();
        p.user = "demo".into();
        p.host = "db.example.org".into();
        p.port = 1522;
        p.ssl = "disable".into();
        assert!(p.validate().is_err());
        p.ssl = "verify-full".into();
        p.validate().unwrap();
        let addr = oracle_address(&p).unwrap();
        assert!(addr.contains("(PROTOCOL=TCPS)") && addr.contains("(SSL_SERVER_DN_MATCH=YES)"));
        p.database = "x)(bad".into();
        assert!(p.validate().is_err());
        let (sql,args,n)=plan(Engine::Oracle,&json!({"op":"page","schema":"DEMO","table":"A\"B","filterColumn":"X","operator":"=","value":"O'Brien","size":5,"offset":10,"sortColumn":"id"})).unwrap();
        assert_eq!(
            sql,
            r#"SELECT * FROM "DEMO"."A""B" WHERE "X" = :1 ORDER BY "id" ASC OFFSET 10 ROWS FETCH NEXT 6 ROWS ONLY"#
        );
        assert_eq!(args, vec!["O'Brien"]);
        assert_eq!(n, 5);
    }

    #[test]
    fn clickhouse_types_and_limit() {
        let body = r#"{"meta":[{"name":"id"},{"name":"amount"},{"name":"tags"},{"name":"extra"}],"data":[["18446744073709551615","10.25",["α","Việt"],null],[1,2,[],null]]}"#;
        let v = compact(body.as_bytes(), 1).unwrap();
        assert_eq!(
            v["sets"][0]["rows"][0],
            json!(["18446744073709551615", "10.25", ["α", "Việt"], null])
        );
        assert_eq!(v["sets"][0]["cut"], true);
        assert!(compact(br#"{"exception":"error"}"#, 10).is_err());
        assert!(compact(b"not json", 1).is_err());
    }

    #[test]
    fn clickhouse_http() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let mut p = blank(Engine::Clickhouse);
        p.port = listener.local_addr().unwrap().port();
        p.host = "127.0.0.1".into();
        p.database = "default".into();
        p.user = "test".into();
        p.password = "fixture".into();
        let server = std::thread::spawn(move || {
            for i in 0..3 {
                let (mut conn, _) = listener.accept().unwrap();
                conn.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
                let mut reader = BufReader::new(&mut conn);
                let mut lines = vec![];
                for line in reader.by_ref().lines() {
                    let line = line.unwrap();
                    if line.is_empty() {
                        break;
                    }
                    lines.push(line);
                }
                let len = lines
                    .iter()
                    .find_map(|line| {
                        line.to_lowercase()
                            .strip_prefix("content-length: ")?
                            .parse::<usize>()
                            .ok()
                    })
                    .unwrap();
                let mut data = vec![0; len];
                reader.read_exact(&mut data).unwrap();
                let sql = String::from_utf8(data).unwrap();
                assert!(
                    lines[0].contains("default_format=JSONCompact")
                        && !lines[0].contains("fixture")
                );
                assert!(lines
                    .iter()
                    .any(|l| l.to_lowercase().starts_with("authorization: basic ")));
                let response = match i {
                    0 => {
                        assert_eq!(sql, "SELECT version()");
                        r#"{"meta":[{"name":"version"}],"data":[["25.1"]]}"#
                    }
                    1 => {
                        assert!(sql.contains("{v0:String}") && !sql.contains("O'Brien"));
                        assert!(lines[0].contains("param_v0=O%27Brien"));
                        r#"{"meta":[{"name":"v"}],"data":[["O'Brien"]]}"#
                    }
                    _ => "denied",
                };
                let code = if i == 2 { 403 } else { 200 };
                write!(conn,"HTTP/1.1 {code} Test\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{response}",response.len()).unwrap();
            }
        });
        let (mut db, info) = open(&p).unwrap();
        assert_eq!(info, "ClickHouse 25.1");
        let result=db.browse(&json!({"op":"page","schema":"default","table":"items","filterColumn":"v","operator":"contains","value":"O'Brien"})).unwrap();
        assert_eq!(result["sets"][0]["rows"][0][0], "O'Brien");
        assert!(db
            .browse(&json!({"op":"catalog"}))
            .unwrap_err()
            .contains("403"));
        server.join().unwrap();
    }
}
