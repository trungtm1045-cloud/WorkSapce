use crate::database::protect;
use reqwest::{blocking::Client, Url};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    io::{Read, Write},
    path::Path,
    sync::Mutex,
    time::Duration,
};
use tauri::Manager;
mod kafka;
mod s3;
#[cfg(test)]
mod tests;
type Result<T> = std::result::Result<T, String>;
const LIMIT: u64 = 8 * 1024 * 1024;
#[derive(Clone, Serialize, Deserialize, Default)]
#[serde(default)]
struct Profile {
    name: String,
    kind: String,
    endpoint: String,
    user: String,
    secret: String,
    region: String,
    scope: String,
}
#[derive(Deserialize, Default)]
#[serde(default)]
pub(crate) struct Request {
    op: String,
    name: String,
    draft: Option<Profile>,
    view: String,
    resource: String,
    query: String,
    cursor: String,
}
fn validate(p: &Profile) -> Result<Url> {
    if !matches!(
        p.kind.as_str(),
        "rabbit" | "kafka" | "minio" | "elastic" | "opensearch"
    ) {
        return Err("Loại kết nối không hỗ trợ.".into());
    }
    let url = Url::parse(&p.endpoint)
        .map_err(|_| "Cần địa chỉ đầy đủ gồm giao thức, máy chủ và cổng.")?;
    let kafka = p.kind == "kafka";
    let tls = matches!(url.scheme(), "https" | "kafkas");
    if !(if kafka {
        matches!(url.scheme(), "kafka" | "kafkas") && url.port().is_some()
    } else {
        matches!(url.scheme(), "http" | "https")
    }) || url.host().is_none()
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
        || !matches!(url.path(), "" | "/")
    {
        return Err(
            "Địa chỉ chỉ gồm giao thức, host và cổng. Tách riêng tài khoản và mật khẩu.".into(),
        );
    }
    if !tls && !matches!(url.host_str(), Some("localhost" | "127.0.0.1" | "[::1]")) {
        return Err(
            "Máy chủ từ xa cần HTTPS hoặc kafkas://. Chỉ cho phép kết nối thường trên loopback."
                .into(),
        );
    }
    if p.user.is_empty() != p.secret.is_empty()
        || p.user.contains('\0')
        || p.secret.contains('\0')
        || p.user.len() + p.secret.len() > 8192
    {
        return Err("Nhập đủ tài khoản và mật khẩu hoặc để trống cả hai.".into());
    }
    if kafka && !tls && !p.user.is_empty() {
        return Err("Kafka SASL/PLAIN cần kafkas:// với TLS.".into());
    }
    if !p.scope.is_empty() && !matches!(p.kind.as_str(), "rabbit" | "kafka") {
        safe(&p.scope)?;
    }
    Ok(url)
}
fn safe(v: &str) -> Result<()> {
    if v.is_empty()
        || v.len() > 255
        || v.starts_with('_')
        || matches!(v, "." | "..")
        || !v
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b))
    {
        return Err("Tên index hoặc bucket không hợp lệ.".into());
    }
    Ok(())
}
fn row(name: &str, info: String, data: Value) -> Value {
    json!({"name":name,"info":info,"data":data})
}
fn page(items: Vec<Value>, next: String) -> Value {
    json!({"items":items,"next":next})
}
fn read(req: reqwest::blocking::RequestBuilder) -> Result<Vec<u8>> {
    let response = req.send().map_err(|e| {
        if e.is_timeout() {
            "Hết thời gian chờ máy chủ."
        } else {
            "Không kết nối được. Kiểm tra cổng, TLS và chứng chỉ."
        }
    })?;
    match response.status().as_u16() {
        200..=299 => (),
        401 => return Err("401 · Xác thực thất bại. Kiểm tra tài khoản.".into()),
        403 => {
            return Err(
                "403 · Máy chủ từ chối. Kiểm tra quyền đọc, khóa truy cập và phạm vi.".into(),
            )
        }
        404 => return Err("404 · Không tìm thấy tài nguyên. Kiểm tra cổng API và phạm vi.".into()),
        n => {
            return Err(format!(
                "Máy chủ trả HTTP {n}. Kiểm tra cấu hình và truy vấn."
            ))
        }
    }
    let mut bytes = vec![];
    response
        .take(LIMIT + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| "Không đọc được phản hồi.")?;
    if bytes.len() as u64 > LIMIT {
        return Err("Phản hồi vượt 8 MiB. Hãy thu hẹp phạm vi.".into());
    }
    Ok(bytes)
}
fn num(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        Value::Number(n) => n.to_string(),
        _ => "—".into(),
    }
}
fn query(p: &Profile, r: &Request) -> Result<Value> {
    let mut url = validate(p)?;
    if r.query.len() > 2048 || r.cursor.len() > 8192 {
        return Err("Bộ lọc quá dài.".into());
    }
    if p.kind == "kafka" {
        return kafka::list(p, r, url);
    }
    let client = Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(5))
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|_| "Lỗi khởi tạo HTTP.")?;
    if p.kind == "minio" {
        return s3::list(&client, p, r, url);
    }
    let rabbit = p.kind == "rabbit";
    let search = !rabbit && (r.view == "search" || !p.scope.is_empty());
    let offset = if r.cursor.is_empty() {
        0
    } else {
        r.cursor
            .parse::<usize>()
            .map_err(|_| "Trang không hợp lệ.")?
    };
    if offset > 1000000 {
        return Err("Giới hạn phân trang.".into());
    }
    let mut request = if rabbit {
        let view = match r.view.as_str() {
            "exchanges" => "exchanges",
            "bindings" => "bindings",
            _ => "queues",
        };
        url.set_path(&format!("/api/{view}"));
        if !p.scope.is_empty() {
            url.path_segments_mut().unwrap().push(&p.scope);
        }
        if view != "bindings" {
            url.query_pairs_mut()
                .append_pair("pagination", "true")
                .append_pair("page", &(offset + 1).to_string())
                .append_pair("page_size", "100")
                .append_pair("name", &r.query)
                .append_pair("use_regex", "false");
        }
        client.get(url)
    } else if search {
        let index = if !p.scope.is_empty() {
            &p.scope
        } else {
            &r.resource
        };
        safe(index)?;
        if offset > 9950 {
            return Err("Đã tới 10.000 kết quả. Hãy thu hẹp tìm kiếm.".into());
        }
        url.set_path(&format!("/{index}/_search"));
        let clause = if r.query.is_empty() {
            json!({"match_all":{}})
        } else {
            json!({"simple_query_string":{"query":r.query}})
        };
        client
            .post(url)
            .header("Content-Type", "application/json")
            .body(json!({"query":clause,"from":offset,"size":50,"timeout":"8s"}).to_string())
    } else {
        url.set_path("/_cat/indices");
        url.set_query(Some(
            "format=json&h=index,health,status,docs.count,store.size",
        ));
        client.get(url)
    };
    if !p.user.is_empty() {
        request = request.basic_auth(&p.user, Some(&p.secret))
    }
    let data: Value = serde_json::from_slice(&read(request)?)
        .map_err(|_| "Không nhận được JSON. Hãy kiểm tra địa chỉ API.")?;
    let mut next = String::new();
    let list = if search {
        if data["timed_out"] == true || data["_shards"]["failed"].as_u64().unwrap_or(0) > 0 {
            return Err("Tìm kiếm chưa hoàn tất. Hãy kiểm tra quyền và thu hẹp truy vấn.".into());
        }
        &data["hits"]["hits"]
    } else if rabbit && data["items"].is_array() {
        if data["page_count"].as_u64().unwrap_or(0) > offset as u64 + 1 {
            next = (offset + 1).to_string()
        }
        &data["items"]
    } else {
        &data
    };
    let entries = list
        .as_array()
        .ok_or("Cấu trúc phản hồi không đúng loại dịch vụ.")?;
    if search
        && entries.len() == 50
        && data["hits"]["total"]["value"].as_u64().unwrap_or(u64::MAX) > offset as u64 + 50
    {
        next = (offset + 50).to_string()
    }
    let filter = r.query.to_lowercase();
    let mut items = Vec::new();
    for item in entries {
        let (name, info) = if rabbit {
            let vhost = num(&item["vhost"]);
            match r.view.as_str() {
                "bindings" => (
                    format!("{} → {}", num(&item["source"]), num(&item["destination"])),
                    format!("{vhost} · {}", num(&item["routing_key"])),
                ),
                "exchanges" => (
                    num(&item["name"]),
                    format!("{vhost} · {}", num(&item["type"])),
                ),
                _ => (
                    num(&item["name"]),
                    format!(
                        "{vhost} · {} message · {} consumer",
                        num(&item["messages"]),
                        num(&item["consumers"])
                    ),
                ),
            }
        } else if search {
            (num(&item["_id"]), num(&item["_index"]))
        } else {
            (
                num(&item["index"]),
                format!(
                    "{} · {} docs · {}",
                    num(&item["health"]),
                    num(&item["docs.count"]),
                    num(&item["store.size"])
                ),
            )
        };
        if !search
            && !filter.is_empty()
            && data.is_array()
            && !format!("{name} {info}").to_lowercase().contains(&filter)
        {
            continue;
        }
        items.push(row(
            if name.is_empty() { "(default)" } else { &name },
            info,
            item.clone(),
        ))
    }
    Ok(page(items, next))
}
fn operation(file: &Path, mut r: Request) -> Result<Value> {
    static LOCK: Mutex<()> = Mutex::new(());
    let guard = LOCK.lock().map_err(|_| "Kho kết nối đang bận.")?;
    let mut all: BTreeMap<String, Profile> = match std::fs::read(file) {
        Ok(mut buf) => serde_json::from_slice(&protect(&mut buf, false)?)
            .map_err(|_| "Không đọc được hồ sơ dịch vụ.")?,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => BTreeMap::new(),
        Err(_) => return Err("Không mở được kho dịch vụ.".into()),
    };
    match r.op.as_str() {
        "list" => {
            for p in all.values_mut() {
                p.secret.clear()
            }
            return Ok(json!(all.values().collect::<Vec<_>>()));
        }
        "remove" => {
            all.remove(&r.name).ok_or("Không tìm thấy hồ sơ.")?;
        }
        "save" | "read" => {
            let p = if let Some(mut p) = r.draft.take() {
                p.name = p.name.trim().to_string();
                if let Some(old) = all.get(&r.name) {
                    if p.secret.is_empty()
                        && !p.user.is_empty()
                        && p.endpoint == old.endpoint
                        && p.kind == old.kind
                        && p.user == old.user
                    {
                        p.secret = old.secret.clone()
                    }
                }
                p
            } else {
                all.get(&r.name).cloned().ok_or("Chọn kết nối.")?
            };
            if r.op == "read" {
                drop(guard);
                return query(&p, &r);
            }
            validate(&p)?;
            if p.name.is_empty() || p.name.len() > 150 {
                return Err("Cần tên kết nối, tối đa 150 byte.".into());
            }
            if p.name != r.name && all.contains_key(&p.name) {
                return Err("Tên kết nối đã tồn tại.".into());
            }
            if !r.name.is_empty() {
                all.remove(&r.name);
            }
            all.insert(p.name.clone(), p);
        }
        _ => return Err("Thao tác không hợp lệ.".into()),
    }
    let mut raw = serde_json::to_vec(&all).map_err(|_| "Không thể lưu hồ sơ.")?;
    let bytes = protect(&mut raw, true)?;
    let mut temp = tempfile::NamedTempFile::new_in(file.parent().unwrap())
        .map_err(|_| "Không thể tạo file tạm.")?;
    temp.write_all(&bytes)
        .map_err(|_| "Không ghi được kết nối.")?;
    temp.persist(file).map_err(|_| "Không thể lưu kết nối.")?;
    Ok(Value::Null)
}
#[tauri::command]
pub(crate) async fn service_browser(app: tauri::AppHandle, request: Request) -> Result<Value> {
    let path = app
        .path()
        .app_local_data_dir()
        .map_err(|_| "Thiếu thư mục dữ liệu.")?;
    tauri::async_runtime::spawn_blocking(move || {
        std::fs::create_dir_all(&path).map_err(|_| "Không tạo được thư mục dịch vụ.")?;
        operation(&path.join("services.dpapi"), request)
    })
    .await
    .map_err(|_| "Lỗi xử lý dịch vụ.")?
}
