use super::*;
use extra::Grid;
pub(super) enum Db {
    Oracle(oracle::Connection),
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
        Engine::Oracle => {
            let mut db = oracle::Connection::connect(&p.user, &p.password, oracle_address(p)?)
                .map_err(ora)?;
            db.set_autocommit(true);
            db.set_call_timeout(Some(Duration::from_secs(30)))
                .map_err(ora)?;
            let user: String = db.query_row_as("SELECT USER FROM dual", &[]).map_err(ora)?;
            Ok((Db::Oracle(db), format!("Oracle · {user} · Auto-commit")))
        }
        _ => Err("Unsupported driver".into()),
    }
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
fn quote(s: &str) -> Result<String, String> {
    if s.is_empty() || s.contains('\0') {
        return Err("Tên bảng hoặc cột trống.".into());
    }
    Ok(format!("\"{}\"", s.replace('"', "\"\"")))
}
fn plan(i: &Value) -> Result<(String, Vec<String>, usize), String> {
    let mut args = vec![];
    let mut n = 20000;
    let s = |k: &str| i[k].as_str().unwrap_or("");
    let name = |key: &str| quote(s(key));
    let q=match s("op"){
 "catalog"=>{
 "SELECT USER,object_name,CASE WHEN object_type='TABLE' THEN 'BASE TABLE' ELSE object_type END FROM user_objects WHERE object_type IN ('TABLE','VIEW') AND object_name NOT LIKE 'BIN$%' ORDER BY 2"
 }.into(),
 "columns"=>{"SELECT USER,table_name,column_name,data_type FROM user_tab_columns ORDER BY table_name,column_id"}.into(),
 "objects"=>{"SELECT USER,object_name,object_type,object_name,status FROM user_objects WHERE object_type IN ('INDEX','TRIGGER','FUNCTION','PROCEDURE','SEQUENCE','SYNONYM') ORDER BY 2"}.into(),
 "indexes"|"definition"=>{
 let indexes=s("op")=="indexes";
 let key=if indexes{s("table")}else{s("objectId")};
 args.push(key.into());
 {
 if indexes{"SELECT index_name,column_name,column_position,descend FROM user_ind_columns WHERE table_name=:1 ORDER BY 1,3".into()}
 else{
 let kind=match s("kind"){"TABLE"|"VIEW"|"TRIGGER"|"PROCEDURE"|"FUNCTION"|"INDEX"=>s("kind"),_=>return Err("Loại đối tượng không hỗ trợ.".into())};
 format!("SELECT DBMS_METADATA.GET_DDL('{kind}',:1) FROM dual")
 }
 }
 },
 "query"=>{
 n=match i["limit"].as_u64(){Some(5000)=>5000,Some(1000)=>1000,_=>500};
 let sql=s("sql").trim();
 if sql.is_empty()||sql.len()>500000{return Err("Cần một câu SQL tối đa 500 KB.".into())}
 if !sql.to_ascii_uppercase().starts_with("BEGIN")&&!sql.to_ascii_uppercase().starts_with("DECLARE"){sql.trim_end_matches(';').into()}else{sql.into()}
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
 let bind=":1";
 if op=="contains"{

 format!("INSTR(LOWER({col}),LOWER({bind}))>0")

 }else{format!("{col} {op} {bind}")}
 },
 _=>return Err("Điều kiện lọc không hợp lệ.".into())
 };
 sql.push_str(&format!(" WHERE {cond}"))
 }
 if !s("sortColumn").is_empty(){sql.push_str(&format!(" ORDER BY {} {}",name("sortColumn")?,if i["descending"]==true{"DESC"}else{"ASC"}))}
 format!("{sql} OFFSET {offset} ROWS FETCH NEXT {} ROWS ONLY",n+1)
 }
 _=>return Err("Thao tác chưa hỗ trợ.".into())
 };
    Ok((q, args, n))
}
impl Db {
    pub(super) fn browse(&mut self, i: &Value) -> Result<Value, String> {
        let (q, args, n) = plan(i)?;
        let Self::Oracle(c) = self;
        oracle_query(c, &q, &args, n)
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
        let (sql,args,n)=plan(&json!({"op":"page","schema":"DEMO","table":"A\"B","filterColumn":"X","operator":"=","value":"O'Brien","size":5,"offset":10,"sortColumn":"id"})).unwrap();
        assert_eq!(
            sql,
            r#"SELECT * FROM "DEMO"."A""B" WHERE "X" = :1 ORDER BY "id" ASC OFFSET 10 ROWS FETCH NEXT 6 ROWS ONLY"#
        );
        assert_eq!(args, vec!["O'Brien"]);
        assert_eq!(n, 5);
    }
}
