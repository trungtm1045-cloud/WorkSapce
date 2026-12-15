use super::*;

const PG_LIST:&str="SELECT table_schema, table_name, table_type FROM information_schema.tables WHERE table_schema NOT IN ('information_schema','pg_catalog') AND table_schema NOT LIKE 'pg_toast%' ORDER BY 1,2";
const MS_LIST: &str =
    "SELECT TABLE_SCHEMA,TABLE_NAME,TABLE_TYPE FROM INFORMATION_SCHEMA.TABLES ORDER BY 1,2";

// Keep routine metadata separate so a restricted catalog cannot hide tables.
const PG_OBJECTS: &str = r#"
WITH ns AS (
 SELECT oid,nspname FROM pg_catalog.pg_namespace
 WHERE nspname !~ '^pg_' AND nspname <> 'information_schema' AND has_schema_privilege(oid,'USAGE')
)
SELECT n.nspname AS schema_name,p.proname AS object_name,
 CASE WHEN p.prokind='p' THEN 'PROCEDURE' ELSE 'FUNCTION' END AS kind,
 p.oid::text AS object_id,pg_get_function_identity_arguments(p.oid) AS detail
FROM pg_catalog.pg_proc p JOIN ns n ON n.oid=p.pronamespace
WHERE p.prokind IN ('f','p','w') AND has_function_privilege(p.oid,'EXECUTE')
UNION ALL
SELECT n.nspname,c.relname,CASE WHEN c.relkind='m' THEN 'MATERIALIZED VIEW' ELSE 'SEQUENCE' END,
 c.oid::text,format_type(s.seqtypid,NULL)
FROM pg_catalog.pg_class c JOIN ns n ON n.oid=c.relnamespace
LEFT JOIN pg_catalog.pg_sequence s ON s.seqrelid=c.oid
WHERE CASE c.relkind WHEN 'm' THEN has_table_privilege(c.oid,'SELECT')
 WHEN 'S' THEN has_sequence_privilege(c.oid,'USAGE,SELECT') ELSE false END
UNION ALL
SELECT n.nspname,t.tgname,'TRIGGER',t.oid::text,c.relname::text
FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid
JOIN ns n ON n.oid=c.relnamespace WHERE NOT t.tgisinternal AND has_table_privilege(c.oid,'SELECT')
ORDER BY 1,3,2,5"#;
const MS_OBJECTS: &str = r#"
SELECT SCHEMA_NAME(o.schema_id) AS schema_name,o.name AS object_name,
 CASE WHEN o.type IN ('P','PC') THEN 'PROCEDURE' WHEN o.type IN ('TR','TA') THEN 'TRIGGER'
 WHEN o.type='SO' THEN 'SEQUENCE' WHEN o.type='SN' THEN 'SYNONYM' ELSE 'FUNCTION' END AS kind,
 CONVERT(varchar(12),o.object_id) AS object_id,
 CASE WHEN o.type IN ('TR','TA') THEN OBJECT_NAME(o.parent_object_id)
 WHEN o.type='SN' THEN sy.base_object_name ELSE o.type_desc END AS detail
FROM sys.objects o LEFT JOIN sys.synonyms sy ON sy.object_id=o.object_id
WHERE o.is_ms_shipped=0 AND o.type IN ('P','PC','FN','IF','TF','FS','FT','TR','TA','SO','SN')
ORDER BY 1,3,2"#;

const PG_KEYS: &str = r#"
SELECT n.nspname,c.relname,con.conname,con.contype::text,a.attname,
 ns.nspname,ref.relname,b.attname
FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid
JOIN pg_namespace n ON n.oid=c.relnamespace
CROSS JOIN LATERAL unnest(con.conkey) WITH ORDINALITY k(num,pos)
JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=k.num
LEFT JOIN pg_class ref ON ref.oid=con.confrelid
LEFT JOIN pg_namespace ns ON ns.oid=ref.relnamespace
LEFT JOIN pg_attribute b ON b.attrelid=ref.oid AND b.attnum=con.confkey[k.pos::int]
WHERE con.contype IN ('p','f') AND n.nspname !~ '^pg_' AND has_table_privilege(c.oid,'SELECT')
ORDER BY 1,2,3,k.pos"#;
const MS_KEYS: &str = r#"
SELECT * FROM (
 SELECT SCHEMA_NAME(t.schema_id) s,t.name tbl,i.name constraint_name,'p' k,c.name col,
 NULL rs,NULL rt,NULL rc,ic.key_ordinal ord
 FROM sys.tables t JOIN sys.indexes i ON t.object_id=i.object_id AND i.is_primary_key=1
 JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id
 JOIN sys.columns c ON c.object_id=t.object_id AND c.column_id=ic.column_id WHERE ic.key_ordinal>0
 UNION ALL
 SELECT OBJECT_SCHEMA_NAME(f.parent_object_id),OBJECT_NAME(f.parent_object_id),OBJECT_NAME(f.constraint_object_id),'f',
 COL_NAME(f.parent_object_id,f.parent_column_id),OBJECT_SCHEMA_NAME(f.referenced_object_id),
 OBJECT_NAME(f.referenced_object_id),COL_NAME(f.referenced_object_id,f.referenced_column_id),f.constraint_column_id
 FROM sys.foreign_key_columns f
) x ORDER BY 1,2,3,9"#;

const PG_MONITOR:&str="SELECT a.pid,a.usename,a.state,a.wait_event_type,a.wait_event,
 CASE WHEN a.state='active' THEN now()-a.query_start END AS duration,
 pg_blocking_pids(a.pid) AS blocked_by,left(a.query,500) AS statement
 FROM pg_stat_activity a WHERE datname=current_database() AND pid<>pg_backend_pid()
 ORDER BY duration DESC NULLS LAST LIMIT 500";
const MS_MONITOR:&str="SELECT TOP 500 s.session_id,s.login_name,s.status,r.wait_type,
 r.total_elapsed_time AS duration_ms,r.blocking_session_id,LEFT(t.text,500) AS statement_text
 FROM sys.dm_exec_sessions s LEFT JOIN sys.dm_exec_requests r ON r.session_id=s.session_id
 OUTER APPLY sys.dm_exec_sql_text(r.sql_handle) t WHERE s.is_user_process=1 AND s.session_id<>@@SPID
 AND s.database_id=DB_ID() ORDER BY duration_ms DESC";

enum Stop {
    Pg(postgres::CancelToken),
    Sql(tempfile::TempDir),
}
static RUNNING: Mutex<Option<(String,Stop)>> = Mutex::new(None);
pub(in crate::database) fn cancel(input:&Value)->Result<Value,String>{
    let guard=RUNNING.lock().map_err(|_|"Lỗi trạng thái")?;
    let (_,stop)=guard.as_ref().filter(|(key,_)|input["job"]==key.as_str()).ok_or("Lệnh chưa chạy hoặc đã kết thúc.")?;
    match stop {
        Stop::Pg(token)=>token.cancel_query(postgres_native_tls::MakeTlsConnector::new(native_tls::TlsConnector::new().map_err(|_|"Lỗi TLS.")?)).map_err(|_|"Không gửi được yêu cầu hủy PostgreSQL.")?,
        Stop::Sql(dir)=>std::fs::write(dir.path().join("stop"),b"1").map_err(|_|"Không gửi được yêu cầu hủy SQL Server.")?,
    }
    Ok(Value::Null)
}

fn sql_text(input: &Value, pg: bool) -> Result<(String, usize), String> {
    match input["op"].as_str() {
        Some("columns") => {
            let sql = if pg {
                "SELECT table_schema::text,table_name::text,column_name::text,data_type::text,ordinal_position::int
                 FROM information_schema.columns WHERE table_schema NOT IN ('pg_catalog','information_schema')
                 UNION ALL SELECT n.nspname::text,c.relname::text,a.attname::text,format_type(a.atttypid,a.atttypmod),a.attnum::int
                 FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
                 JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid WHERE c.relkind='m' AND a.attnum>0
                 AND NOT a.attisdropped AND has_table_privilege(c.oid,'SELECT') ORDER BY 1,2,5"
            } else {
                "SELECT table_schema,table_name,column_name,data_type FROM information_schema.columns ORDER BY table_schema,table_name,ordinal_position"
            };
            Ok((sql.into(), 30000))
        }
        Some("objects") => Ok((if pg { PG_OBJECTS } else { MS_OBJECTS }.into(), 20000)),
        Some("definition") => {
            let id = input["objectId"].as_str().and_then(|s| s.parse::<u32>().ok())
                .ok_or("ID đối tượng không hợp lệ.")?;
            let sql = match (pg, input["kind"].as_str()) {
                (true, Some("FUNCTION" | "PROCEDURE")) => format!("SELECT pg_get_functiondef({id}::oid) AS definition"),
                (true, Some("TRIGGER")) => format!("SELECT pg_get_triggerdef({id}::oid,true) AS definition"),
                (true, Some("MATERIALIZED VIEW")) => format!("SELECT pg_get_viewdef({id}::oid,true) AS definition"),
                (false, Some("FUNCTION" | "PROCEDURE" | "TRIGGER")) => format!("SELECT OBJECT_DEFINITION({id}) AS definition"),
                _ => return Err("Không hỗ trợ xem định nghĩa đối tượng này.".into()),
            };
            Ok((sql, 1))
        }
        Some("catalog") => Ok((if pg { PG_LIST } else { MS_LIST }.into(), 20000)),
        Some("ddl")=>Ok((if pg {
            "SELECT n.nspname,c.relname,a.attname,format_type(a.atttypid,a.atttypmod),
            CASE WHEN a.attnotnull THEN ' NOT NULL' ELSE '' END,
            pg_get_expr(d.adbin,d.adrelid)
            FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid
            LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
            WHERE c.relkind IN ('r','p') AND n.nspname !~ '^pg_' AND a.attnum>0 AND NOT a.attisdropped
            AND has_table_privilege(c.oid,'SELECT') ORDER BY 1,2,a.attnum"
        }else{
            "SELECT SCHEMA_NAME(t.schema_id),t.name,c.name,QUOTENAME(TYPE_NAME(c.user_type_id))+
            CASE WHEN TYPE_NAME(c.user_type_id) IN ('varchar','char','nvarchar','nchar','varbinary','binary')
            THEN '('+CASE WHEN c.max_length=-1 THEN 'max' ELSE CONVERT(varchar(10),c.max_length/CASE WHEN TYPE_NAME(c.user_type_id) IN ('nvarchar','nchar') THEN 2 ELSE 1 END) END+')'
            WHEN TYPE_NAME(c.user_type_id) IN ('numeric','decimal') THEN '('+CONVERT(varchar(10),c.precision)+','+CONVERT(varchar(10),c.scale)+')' ELSE '' END,
            CASE WHEN c.is_nullable=0 THEN ' NOT NULL' ELSE '' END,OBJECT_DEFINITION(c.default_object_id)
            FROM sys.tables t JOIN sys.columns c ON t.object_id=c.object_id ORDER BY 1,2,c.column_id"
        }.into(),30000)),
        Some("relations")=>Ok((if pg {PG_KEYS}else{MS_KEYS}.into(),30000)),
        Some("monitor")=>Ok((if pg {PG_MONITOR}else{MS_MONITOR}.into(),500)),
        Some("query"|"plan"|"commit") => {
            let sql = input["sql"].as_str().unwrap_or("").trim();
            if sql.is_empty() || sql.len() > 500000 {
                return Err("Nhập SQL, tối đa 500 KB.".into());
            }
            let limit=match input["limit"].as_u64() {
                Some(1000)=>1000,
                Some(5000)=>5000,
                _=>500,
            };
            if input["op"]=="plan" && pg {
                let sql=sql.trim_end_matches(';');
                if sql.contains(';'){return Err("Chọn một câu SQL để xem kế hoạch.".into());}
                return Ok((format!("EXPLAIN (FORMAT TEXT) {sql}"),5000));
            }
            Ok((sql.into(), limit))
        }
        Some("page") => {
            let quote = |name: &str| -> Result<String, String> {
                let s = input[name]
                    .as_str()
                    .filter(|s| !s.is_empty() && !s.contains('\0'))
                    .ok_or("Thiếu tên bảng hoặc schema.")?;
                Ok(if pg {
                    format!("\"{}\"", s.replace('"', "\"\""))
                } else {
                    format!("[{}]", s.replace(']', "]]"))
                })
            };
            let table = format!("{}.{}", quote("schema")?, quote("table")?);
            let size = input["size"].as_u64().unwrap_or(50).clamp(1, 200);
            let offset = input["offset"].as_u64().unwrap_or(0).min(i64::MAX as u64);
            let count = size + 1;
            let mut condition = String::new();
            if !input["filterColumn"].is_null() {
                let col = quote("filterColumn")?;
                let value = input["value"].as_str().unwrap_or("");
                if value.len() > 8192 || value.contains('\0') {
                    return Err("Giá trị lọc không hợp lệ hoặc quá 8 KB.".into());
                }
                let escaped = value.replace('\'', "''");
                let literal = if pg {
                    format!("E'{}'", escaped.replace('\\', "\\\\"))
                } else {
                    format!("N'{escaped}'")
                };
                let expr = match input["operator"].as_str() {
                    Some("contains") if pg => format!("strpos(lower({col}::text),lower({literal})) > 0"),
                    Some("contains") => format!("CHARINDEX({literal},CONVERT(nvarchar(max),{col})) > 0"),
                    Some("null") => format!("{col} IS NULL"),
                    Some("notnull") => format!("{col} IS NOT NULL"),
                    Some(op @ ("=" | "<>" | ">" | "<" | ">=" | "<=")) => format!("{col} {op} {literal}"),
                    _ => return Err("Điều kiện lọc không hợp lệ.".into()),
                };
                condition = format!(" WHERE {expr}");
            }
            if let Some(pairs)=input["links"].as_array(){
                for pair in pairs{
                    let col=pair[0].as_str().ok_or("Thiếu cột")?;
                    let value=pair[1].as_str().ok_or("Thiếu giá trị")?.replace('\'', "''");
                    let expr=if pg {format!("\"{}\" = E'{}'",col.replace('"',"\"\""),value.replace('\\',"\\\\"))}
                        else {format!("[{}] = N'{value}'",col.replace(']',"]]"))};
                    condition.push_str(if condition.is_empty(){" WHERE "}else{" AND "});
                    condition.push_str(&expr);
                }
            }
            let mut order = Vec::new();
            if !input["sortColumn"].is_null() {
                let col = quote("sortColumn")?;
                let dir = if input["descending"] == true { "DESC" } else { "ASC" };
                order.push(format!("{col} {dir}"));
            }
            if pg && input["kind"] == "BASE TABLE" {
                order.push("tableoid,ctid".into());
            } else if !pg && order.is_empty() {
                order.push("(SELECT NULL)".into());
            }
            let mut sql = format!("SELECT * FROM {table}{condition}");
            if !order.is_empty() {
                sql.push_str(&format!(" ORDER BY {}",order.join(", ")));
            }
            if pg {
                sql.push_str(&format!(" LIMIT {count} OFFSET {offset}"));
            } else {
                sql.push_str(&format!(" OFFSET {offset} ROWS FETCH NEXT {count} ROWS ONLY"));
            }
            Ok((sql, size as usize))
        }
        _ => Err("Thao tác SQL không hợp lệ.".into()),
    }
}
fn pg_results(c: &mut postgres::Client, sql: &str, limit: usize) -> Result<Value, String> {
    use postgres::SimpleQueryMessage::*;
    let mut sets = Vec::new();
    let mut budget = 4_000_000usize;
    let mut affected = 0u64;
    let mut current = None;
    for msg in c.simple_query(sql).map_err(|e| {
        e.as_db_error()
            .map(|d| format!("{} · {}", d.code().code(), d.message()))
            .unwrap_or_else(|| e.to_string())
    })? {
        match msg {
            RowDescription(desc) => {
                current = Some((
                    desc.iter().map(|d| d.name().to_owned()).collect::<Vec<_>>(),
                    Vec::new(),
                    false,
                ));
            }
            Row(r) => {
                if let Some((_, rows, cut)) = current.as_mut() {
                    if rows.len() >= limit || budget == 0 {
                        *cut = true;
                        continue;
                    }
                    let mut row = vec![];
                    for i in 0..r.len() {
                        row.push(r.get(i).map(|v| {
                            budget = budget.saturating_sub(v.len() + 8);
                            if v.len() > 65536 {
                                *cut = true;
                                v.chars().take(16384).collect::<String>() + "…"
                            } else {
                                v.to_owned()
                            }
                        }));
                    }
                    rows.push(row);
                }
            }
            CommandComplete(n) => {
                if let Some((columns, rows, cut)) = current.take() {
                    sets.push(json!({"columns":columns,"rows":rows,"cut":cut}));
                } else {
                    affected += n
                }
            }
            _ => {}
        }
    }
    Ok(json!({"sets":sets,"affected":affected}))
}
fn sql_results(c: &mut Child, sql: &str, limit: usize, flag:Option<std::path::PathBuf>,plan:bool,edit:bool) -> Result<Value, String> {
    let mut line = String::new();
    let err = "Phiên SQL Server không phản hồi. Hãy kết nối lại.";
    writeln!(
        c.stdin.as_mut().ok_or(err)?,
        "{}",
        json!({"sql":sql,"limit":limit,"flag":flag,"plan":plan,"edit":edit})
    )
    .map_err(|_| err)?;
    BufReader::new(c.stdout.as_mut().ok_or(err)?)
        .read_line(&mut line)
        .map_err(|_| err)?;
    let data: Value = serde_json::from_str(&line).map_err(|_| err)?;
    if let Some(msg) = data["error"].as_str() {
        return Err(msg.into());
    }
    Ok(data)
}
impl Session {
    pub(in crate::database) fn browse(&mut self, input: &Value) -> Result<Value, String> {
        if let Driver::Extra(db)=&mut self.0 {return db.browse(input)}
        let mut flag=None;
        let job=input["job"].as_str();
        if let Some(key)=job {
            let stop=match &self.0{
                Driver::Pg(c)=>Stop::Pg(c.cancel_token()),
                Driver::Sql(_)=>{
                    let dir=tempfile::tempdir().map_err(|_|"Không tạo được thư mục tạm.")?;
                    flag=Some(dir.path().join("stop"));
                    Stop::Sql(dir)
                }
                _=>return Err("Không hỗ trợ hủy.".into())
            };
            *RUNNING.lock().map_err(|_|"Lỗi trạng thái")?=Some((key.into(),stop));
        }
        let result=(||match &mut self.0 {
            Driver::Pg(c) => {
                let (sql, n) = sql_text(input, true)?;
                if input["op"]=="commit"{
                    let mut tx=c.transaction().map_err(|e|e.to_string())?;
                    let count=tx.execute(&sql,&[]).map_err(|e|e.to_string())?;
                    if count!=1{return Err("Đã rollback vì dữ liệu đã đổi hoặc khóa không duy nhất.".into());}
                    tx.commit().map_err(|e|e.to_string())?;
                    return Ok(json!({"affected":1}));
                }
                pg_results(c, &sql, n)
            }
            Driver::Sql(c) => {
                let (sql, n) = sql_text(input, false)?;
                sql_results(c, &sql, n,flag,input["op"]=="plan",input["op"]=="commit")
            }
            Driver::Extra(_)=>unreachable!(),
            Driver::Redis(c) => redis_view(c, input),
        })();
        if job.is_some(){if let Ok(mut running)=RUNNING.lock(){running.take();}}
        result
    }
}

fn resp(reader: &mut impl BufRead, depth: usize, budget: &mut usize) -> Result<Value, String> {
    let err = "Phản hồi Redis không hợp lệ hoặc quá lớn. Hãy kết nối lại.";
    if depth > 10 || *budget == 0 {
        return Err(err.into());
    }
    let mut head = String::new();
    reader.take(8192).read_line(&mut head).map_err(|_| err)?;
    if !head.ends_with("\r\n") {
        return Err(err.into());
    }
    *budget = budget.saturating_sub(head.len() + 16);
    let body = head.get(1..head.len() - 2).ok_or(err)?;
    match head.as_bytes()[0] {
        b'+' | b':' => Ok(json!(body)),
        b'-' => Err(format!("Redis · {body}")),
        b'$' | b'*' if body == "-1" => Ok(Value::Null),
        b'$' => {
            let n = body.parse::<usize>().map_err(|_| err)?;
            *budget = budget.checked_sub(n).ok_or(err)?;
            let mut buf = vec![0; n + 2];
            reader.read_exact(&mut buf).map_err(|_| err)?;
            if &buf[n..] != b"\r\n" {
                return Err(err.into());
            }
            buf.truncate(n);
            Ok(match String::from_utf8(buf) {
                Ok(s) => Value::String(s),
                Err(e) => {
                    json!({"hex":e.into_bytes().iter().map(|b|format!("{b:02x}")).collect::<String>()})
                }
            })
        }
        b'*' => {
            let n = body.parse::<usize>().map_err(|_| err)?;
            let mut a = vec![];
            for _ in 0..n {
                a.push(resp(reader, depth + 1, budget)?)
            }
            Ok(Value::Array(a))
        }
        _ => Err(err.into()),
    }
}
fn command(c: &mut Redis, args: &[&str]) -> Result<Value, String> {
    let mut msg = format!("*{}\r\n", args.len());
    for arg in args {
        msg.push('$');
        msg.push_str(&format!("{}\r\n{}\r\n", arg.len(), arg))
    }
    c.get_mut()
        .write_all(msg.as_bytes())
        .map_err(|_| "Mất kết nối Redis.")?;
    let mut budget = 8 * 1024 * 1024;
    resp(c, 0, &mut budget)
}
fn redis_view(c: &mut Redis, input: &Value) -> Result<Value, String> {
    let cursor = input["cursor"].as_str().unwrap_or("0");
    if input["op"] == "keys" {
        let pattern = input["pattern"].as_str().unwrap_or("*");
        let r = command(c, &["SCAN", cursor, "MATCH", pattern, "COUNT", "100"])?;
        return Ok(json!({"cursor":r[0],"keys":r[1]}));
    }
    if input["op"] != "value" {
        return Err("Chọn một key Redis.".into());
    }
    let key = input["key"].as_str().ok_or("Key không hợp lệ.")?;
    let kind = command(c, &["TYPE", key])?;
    let ttl = command(c, &["TTL", key])?;
    let mut next = json!("0");
    let (value, count) = match kind.as_str().unwrap_or("") {
        "string" => (
            command(c, &["GETRANGE", key, "0", "1048575"])?,
            command(c, &["STRLEN", key])?,
        ),
        "hash" | "set" | "zset" => {
            let (scan, len) = match kind.as_str() {
                Some("hash") => ("HSCAN", "HLEN"),
                Some("set") => ("SSCAN", "SCARD"),
                _ => ("ZSCAN", "ZCARD"),
            };
            let r = command(c, &[scan, key, cursor, "COUNT", "100"])?;
            next = r[0].clone();
            (r[1].clone(), command(c, &[len, key])?)
        }
        "list" => {
            let start = cursor.parse::<u32>().unwrap_or(0) as u64;
            let len = command(c, &["LLEN", key])?;
            if len.as_str().unwrap_or("").parse::<u64>().unwrap_or(0) > start + 100 {
                next = json!((start + 100).to_string())
            }
            (
                command(
                    c,
                    &["LRANGE", key, &start.to_string(), &(start + 99).to_string()],
                )?,
                len,
            )
        }
        "stream" => {
            let start = if cursor == "0" { "-" } else { cursor };
            let mut r = command(c, &["XRANGE", key, start, "+", "COUNT", "101"])?;
            if let Some(a) = r.as_array_mut() {
                if a.len() > 100 {
                    next = a.pop().unwrap()[0].clone()
                }
            }
            (r, command(c, &["XLEN", key])?)
        }
        "none" => return Err("Key đã hết hạn hoặc bị xóa.".into()),
        _ => return Err("Kiểu Redis chưa được hỗ trợ.".into()),
    };
    Ok(json!({"kind":kind,"ttl":ttl,"value":value,"count":count,"cursor":next}))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn metadata_only() {
        for pg in [true,false] {
            let mut i=json!({"op":"definition","kind":"FUNCTION","objectId":"123"});
            let sql=sql_text(&i,pg).unwrap().0;
            assert!(sql.starts_with("SELECT ") && sql.contains("123"));
            i["objectId"]=json!("12x");
            assert!(sql_text(&i,pg).is_err());
        }
    }
    #[test]
    fn linked_rows_and_plans() {
        let mut page=json!({"op":"page","schema":"dbo","table":"b","links":[["id","42"],["name","O'Brien"]]});
        assert!(sql_text(&page,true).unwrap().0.contains(r#"WHERE "id" = E'42' AND "name" = E'O''Brien'"#));
        assert!(sql_text(&page,false).unwrap().0.contains("[name] = N'O''Brien'"));
        page=json!({"op":"plan","sql":"SELECT 1;"});
        assert_eq!(sql_text(&page,true).unwrap().0,"EXPLAIN (FORMAT TEXT) SELECT 1");
        page["sql"]=json!("SELECT 1; SELECT 2");
        assert!(sql_text(&page,true).is_err());
    }
    #[test]
    fn filtered_pages() {
        let mut i=json!({"op":"page","schema":"s","table":"t","kind":"BASE TABLE",
            "filterColumn":"a\"]","operator":"contains","value":"O'Brien\\_%","sortColumn":"n","descending":true,"offset":50});
        let pg=sql_text(&i,true).unwrap().0;
        assert!(pg.contains(r#"lower("a""]"::text),lower(E'O''Brien\\_%')"#));
        assert!(pg.ends_with(r#"ORDER BY "n" DESC, tableoid,ctid LIMIT 51 OFFSET 50"#));
        let ms=sql_text(&i,false).unwrap().0;
        assert!(ms.contains(r#"CHARINDEX(N'O''Brien\_%',CONVERT(nvarchar(max),[a"]]])"#));
        assert!(ms.ends_with("ORDER BY [n] DESC OFFSET 50 ROWS FETCH NEXT 51 ROWS ONLY"));
        i["operator"]=json!("null");
        assert!(sql_text(&i,true).unwrap().0.contains(" IS NULL ORDER BY"));
        i["operator"]=json!("bad");
        assert!(sql_text(&i,false).is_err());
    }
    #[test]
    fn quoting() {
        let i = json!({"op":"page","schema":"sales","table":"a\"]b","size":20,"offset":20});
        assert!(sql_text(&i, true)
            .unwrap()
            .0
            .contains("\"sales\".\"a\"\"]b\""));
        assert!(sql_text(&i, false).unwrap().0.contains("[sales].[a\"]]b]"));
    }
    #[test]
    fn redis_values() {
        let mut data = &b"*2\r\n$3\r\nfoo\r\n*2\r\n$0\r\n\r\n$-1\r\n"[..];
        let mut budget = 1024;
        assert_eq!(
            resp(&mut data, 0, &mut budget).unwrap(),
            json!(["foo", ["", null]])
        );
    }
}
