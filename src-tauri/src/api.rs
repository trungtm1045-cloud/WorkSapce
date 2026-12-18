use crate::database::protect;
use reqwest::{
    blocking::Client,
    header::{HeaderName, HeaderValue},
    Method, Url,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::{
    io::{Read, Write},
    path::Path,
    time::{Duration, Instant},
};
use tauri::Manager;
type Result<T> = std::result::Result<T, String>;
const LIMIT: usize = 5 * 1024 * 1024;

#[derive(Deserialize, Default)]
#[serde(default)]
pub(crate) struct Input {
    op: String,
    method: String,
    url: String,
    body: String,
    headers: Vec<(String, String)>,
    key: String,
}

fn parse(text: &str) -> Result<Value> {
    if text.len() > LIMIT {
        return Err("Tài liệu vượt giới hạn 5 MiB.".into());
    }
    let text = text.trim_start_matches('\u{feff}').trim();
    let doc: Value = if text.starts_with('{') {
        serde_json::from_str(text).map_err(|_| "JSON không hợp lệ.")?
    } else {
        let yaml: serde_yaml_ng::Value = serde_yaml_ng::from_str(text)
            .map_err(|_| "YAML không hợp lệ. Hãy chọn file mô tả API thay vì trang Swagger UI.")?;
        serde_json::to_value(yaml).map_err(|_| "Không chuyển được YAML sang JSON.")?
    };
    if !(doc["swagger"] == "2.0" || doc["openapi"].as_str().is_some_and(|s| s.starts_with("3.")))
        || !doc["paths"].is_object()
    {
        return Err("Cần Swagger 2.0 hoặc OpenAPI 3.x có mục paths.".into());
    }
    Ok(doc)
}

fn url_for(raw: &str) -> Result<Url> {
    let url = Url::parse(raw).map_err(|_| "Cần URL đầy đủ gồm giao thức và máy chủ.")?;
    if !url.username().is_empty()
        || url.password().is_some()
        || url.fragment().is_some()
        || url.host().is_none()
    {
        return Err("Không đặt thông tin đăng nhập hoặc fragment trong URL.".into());
    }
    if url.scheme() != "https"
        && !(url.scheme() == "http"
            && matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]")))
    {
        return Err("Dùng HTTPS cho máy chủ từ xa. HTTP chỉ dùng cho localhost.".into());
    }
    Ok(url)
}

fn send(input: Input) -> Result<Value> {
    let spec = input.op == "spec";
    let method = if spec {
        Method::GET
    } else {
        if !matches!(
            input.method.as_str(),
            "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE" | "OPTIONS"
        ) {
            return Err("Phương thức HTTP không hỗ trợ.".into());
        }
        Method::from_bytes(input.method.as_bytes()).map_err(|_| "Sai phương thức.")?
    };
    let url = url_for(&input.url)?;
    if input.body.len() > LIMIT || input.headers.len() > 100 {
        return Err("Giới hạn 5 MiB và 100 header.".into());
    }
    let client = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(6))
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|_| "Không tạo được HTTP client.")?;
    let mut request = client.request(method, url);
    for (k, v) in input.headers {
        let key = HeaderName::try_from(k.trim()).map_err(|_| "Tên header không hợp lệ.")?;
        if matches!(
            key.as_str(),
            "host"
                | "content-length"
                | "transfer-encoding"
                | "connection"
                | "upgrade"
                | "proxy-authorization"
                | "accept-encoding"
        ) {
            return Err(format!("Header {key} do HTTP client quản lý."));
        }
        let mut value = HeaderValue::from_str(&v).map_err(|_| "Giá trị header không hợp lệ.")?;
        value.set_sensitive(true);
        request = request.header(key, value);
    }
    if !spec && !input.body.is_empty() {
        request = request.body(input.body)
    }
    let start = Instant::now();
    let response = request.send().map_err(|e| {
        if e.is_timeout() {
            "Quá thời gian chờ. Kiểm tra server trước khi gửi lại."
        } else {
            "Không gửi được request. Kiểm tra host, cổng, TLS và chứng chỉ."
        }
    })?;
    let status = response.status();
    if spec && !status.is_success() {
        return Err(format!(
            "OpenAPI trả HTTP {status}. Kiểm tra đường dẫn và quyền truy cập."
        ));
    }
    let headers = response
        .headers()
        .iter()
        .map(|(k, v)| {
            format!(
                "{}: {}",
                k,
                if matches!(
                    k.as_str(),
                    "set-cookie" | "authorization" | "proxy-authorization"
                ) {
                    "[đã ẩn]"
                } else {
                    v.to_str().unwrap_or("[binary]")
                }
            )
        })
        .collect::<Vec<_>>()
        .join("\n");
    let mut buf = vec![];
    response
        .take((LIMIT + 1) as u64)
        .read_to_end(&mut buf)
        .map_err(|_| "Không đọc được phản hồi.")?;
    if buf.len() > LIMIT {
        return Err(format!("HTTP {status} · Phản hồi vượt 5 MiB."));
    }
    if spec {
        return parse(std::str::from_utf8(&buf).map_err(|_| "Tài liệu phải là UTF-8.")?);
    }
    let body = std::str::from_utf8(&buf).unwrap_or("[Dữ liệu nhị phân, không hiển thị]");
    Ok(
        json!({"status":status.as_u16(),"reason":status.canonical_reason(),"ms":start.elapsed().as_millis(),"bytes":buf.len(),"headers":headers,"body":body}),
    )
}

// Environment and request books have separate DPAPI scopes. Responses are never persisted.
fn environment(dir: &Path, i: Input) -> Result<Value> {
    use sha2::{Digest, Sha256};
    let id: String = Sha256::digest(i.key.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect();
    let file = dir.join(format!("api-{id}.dpapi"));
    let err = "Không đọc hoặc ghi được cấu hình API.";
    if i.op == "load" {
        return match std::fs::read(file) {
            Ok(mut buf) => {
                serde_json::from_slice(&protect(&mut buf, false)?).map_err(|_| err.to_string())
            }
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Value::Null),
            Err(_) => Err(err.into()),
        };
    }
    if i.key.starts_with("request-book:") {
        if i.body.len()>2*1024*1024 {return Err("Bộ sưu tập vượt 2 MiB.".into());}
    } else if i.body.len() > 65536 {
        return Err("Cấu hình môi trường vượt 64 KiB.".into());
    }
    let data: Value = serde_json::from_str(&i.body).map_err(|_| err)?;
    if !data.is_object() {
        return Err(err.into());
    }
    let bytes = protect(&mut i.body.into_bytes(), true)?;
    std::fs::create_dir_all(dir).map_err(|_| err)?;
    let mut temp = tempfile::NamedTempFile::new_in(dir).map_err(|_| err)?;
    temp.write_all(&bytes).map_err(|_| err)?;
    temp.persist(file).map_err(|_| err)?;
    Ok(Value::Null)
}

#[tauri::command]
pub(crate) async fn api_client(app: tauri::AppHandle, input: Input) -> Result<Value> {
    tauri::async_runtime::spawn_blocking(move || match input.op.as_str() {
        "spec" | "send" => send(input),
        "parse" => parse(&input.body),
        "save" | "load" => environment(
            &app.path()
                .app_local_data_dir()
                .map_err(|_| "Thiếu thư mục dữ liệu.")?,
            input,
        ),
        _ => Err("Thao tác API không hợp lệ.".into()),
    })
    .await
    .map_err(|_| "Không xử lý được API.")?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn discover_project_schema_paths() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::write(
            dir.path().join("Program.cs"),
            r#"c.SwaggerEndpoint("/docs/v2/api.json", "v2");
               c.SwaggerEndpoint("https://other.invalid/api.json", "remote");
               c.RouteTemplate = "schema/{documentName}/openapi.json";"#,
        )
        .unwrap();
        let defaults = crate::project_defaults(dir.path().display().to_string(), "dotnet".into());
        assert_eq!(
            defaults["specPaths"],
            json!(["/docs/v2/api.json", "/schema/v1/openapi.json"])
        );
    }
    #[test]
    fn openapi_formats() {
        let doc=parse("openapi: 3.0.3\npaths:\n  /one:\n    get:\n      responses:\n        200:\n          description: OK").unwrap();
        assert_eq!(
            doc["paths"]["/one"]["get"]["responses"]["200"]["description"],
            "OK"
        );
        assert!(parse(r#"{"swagger":"2.0","paths":{}}"#).is_ok());
        assert!(parse("<html>Swagger</html>").is_err());
        assert!(parse(r#"{"openapi":"3.0.1"}"#).is_err());
    }
    #[test]
    fn validate_target() {
        for u in [
            "http://server",
            "https://user:abc@server",
            "file:///C:/file",
            "http://localhost:80/#x",
        ] {
            assert!(url_for(u).is_err())
        }
        assert!(url_for("http://localhost:8000/a").is_ok());
        assert!(url_for("https://example.org/").is_ok());
    }
    #[test]
    fn isolated_environments() {
        let dir = tempfile::tempdir().unwrap();
        let run = |key: &str, op: &str| {
            environment(
                dir.path(),
                Input {
                    key: key.into(),
                    op: op.into(),
                    body: r#"{"base":"http://localhost","vars":"sample-secret"}"#.into(),
                    ..Default::default()
                },
            )
            .unwrap()
        };
        run("api-local", "save");
        assert_eq!(run("api-local", "load")["vars"], "sample-secret");
        assert_eq!(run("api-test", "load"), Value::Null);
        let file = dir
            .path()
            .read_dir()
            .unwrap()
            .next()
            .unwrap()
            .unwrap()
            .path();
        assert!(!String::from_utf8_lossy(&std::fs::read(file).unwrap()).contains("sample-secret"))
    }
    #[test]
    fn preserve_http_errors_and_disable_redirects() {
        for code in [302, 401, 422, 500] {
            let server = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
            let url = format!("http://{}/test", server.local_addr().unwrap());
            let task = std::thread::spawn(move || {
                let (mut conn, _) = server.accept().unwrap();
                let mut buf = [0; 2048];
                let n = conn.read(&mut buf).unwrap();
                assert!(buf[..n].starts_with(b"POST /test "));
                write!(conn,"HTTP/1.1 {code} Test\r\nContent-Length: 2\r\nSet-Cookie: secret\r\nLocation: /other\r\nConnection: close\r\n\r\nok").unwrap()
            });
            let result = send(Input {
                method: "POST".into(),
                url,
                ..Default::default()
            })
            .unwrap();
            assert_eq!(result["status"], code);
            assert_eq!(result["body"], "ok");
            assert!(!result["headers"].to_string().contains("secret"));
            task.join().unwrap()
        }
    }
}
