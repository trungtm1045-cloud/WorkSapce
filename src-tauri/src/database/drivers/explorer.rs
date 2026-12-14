use super::*;

const PG_LIST:&str="SELECT table_schema, table_name, table_type FROM information_schema.tables WHERE table_schema NOT IN ('information_schema','pg_catalog') AND table_schema NOT LIKE 'pg_toast%' ORDER BY 1,2";
const MS_LIST: &str =
    "SELECT TABLE_SCHEMA,TABLE_NAME,TABLE_TYPE FROM INFORMATION_SCHEMA.TABLES ORDER BY 1,2";

fn sql_text(input: &Value, pg: bool) -> Result<(String, usize), String> {
    match input["op"].as_str() {
        Some("columns") => {
            let exclusions = if pg {" WHERE table_schema NOT IN ('pg_catalog','information_schema')"} else {""};
            Ok((format!("SELECT table_schema, table_name, column_name, data_type FROM information_schema.columns{exclusions} ORDER BY table_schema, table_name, ordinal_position"), 30000))
        }
        Some("catalog") => Ok((if pg { PG_LIST } else { MS_LIST }.into(), 20000)),
        Some("query") => {
            let sql = input["sql"].as_str().unwrap_or("").trim();
            if sql.is_empty() || sql.len() > 500000 {
                return Err("Nhập SQL, tối đa 500 KB.".into());
            }
            Ok((sql.into(), 500))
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
            let sql = if pg {
                let order = if input["kind"] == "BASE TABLE" {
                    "ORDER BY tableoid,ctid"
                } else {
                    ""
                };
                format!("SELECT * FROM {table} {order} LIMIT {count} OFFSET {offset}")
            } else {
                format!("SELECT * FROM {table} ORDER BY (SELECT NULL) OFFSET {offset} ROWS FETCH NEXT {count} ROWS ONLY")
            };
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
fn sql_results(c: &mut Child, sql: &str, limit: usize) -> Result<Value, String> {
    let mut line = String::new();
    let err = "Phiên SQL Server không phản hồi. Hãy kết nối lại.";
    writeln!(
        c.stdin.as_mut().ok_or(err)?,
        "{}",
        json!({"sql":sql,"limit":limit})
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
        match &mut self.0 {
            Driver::Pg(c) => {
                let (sql, n) = sql_text(input, true)?;
                pg_results(c, &sql, n)
            }
            Driver::Sql(c) => {
                let (sql, n) = sql_text(input, false)?;
                sql_results(c, &sql, n)
            }
            Driver::Redis(c) => redis_view(c, input),
        }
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
