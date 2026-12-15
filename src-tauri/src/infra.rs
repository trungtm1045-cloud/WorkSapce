use super::hidden_command;
use serde_json::{json, Value};
use std::{
    io::Read,
    process::{Command, Stdio},
    thread,
    time::{Duration, Instant},
};

const FORMAT: &str = r#"{"id":{{json .ID}},"name":{{json .Names}},"state":{{json .State}},"image":{{json .Image}},"status":{{json .Status}},"ports":{{json .Ports}},"project":{{json (.Label "com.docker.compose.project")}},"service":{{json (.Label "com.docker.compose.service")}}}"#;

fn drain(mut stream: impl Read) -> Vec<u8> {
    let mut buf = [0; 8192];
    let mut bytes = Vec::new();
    while let Ok(n) = stream.read(&mut buf) {
        if n == 0 {
            break;
        }
        if bytes.len() < 2 * 1024 * 1024 {
            bytes.extend_from_slice(&buf[..n]);
        }
    }
    bytes
}
fn execute(cmd: &mut Command, logs: bool) -> Result<String, String> {
    let mut child = cmd
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    let stdout = child.stdout.take().unwrap();
    let stderr = child.stderr.take().unwrap();
    let out = thread::spawn(move || drain(stdout));
    let err = thread::spawn(move || drain(stderr));
    let start = Instant::now();
    let status = loop {
        if let Some(status) = child.try_wait().map_err(|e| e.to_string())? {
            break status;
        }
        if start.elapsed() > Duration::from_secs(30) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Quá 30 giây. Làm mới để kiểm tra trạng thái thực tế.".into());
        }
        thread::sleep(Duration::from_millis(60));
    };
    let read = |handle: thread::JoinHandle<Vec<u8>>| {
        String::from_utf8_lossy(&handle.join().unwrap_or_default())
            .trim()
            .to_owned()
    };
    let (mut output, error) = (read(out), read(err));
    if !status.success() {
        return Err(if error.is_empty() {
            format!("Lệnh thất bại ({status})")
        } else {
            error
        });
    }
    if logs && !error.is_empty() {
        output.push('\n');
        output.push_str(&error)
    }
    Ok(output)
}
fn containers(output: &str, compose: bool) -> Result<Value, String> {
    let mut rows = vec![];
    for line in output.lines().filter(|s| !s.trim().is_empty()) {
        let mut row: Value =
            serde_json::from_str(line).map_err(|_| "Docker trả về dữ liệu không hợp lệ.")?;
        if compose && row["project"].as_str().unwrap_or("").is_empty() {
            continue;
        }
        row["detail"] = json!(["image", "status", "ports"]
            .iter()
            .filter_map(|k| row[*k].as_str())
            .filter(|v| !v.is_empty())
            .collect::<Vec<_>>()
            .join(" · "));
        rows.push(row);
    }
    Ok(Value::Array(rows))
}
fn validate(kind: &str, action: &str, key: &str) -> Result<(), String> {
    if !matches!(kind, "docker" | "compose" | "iis" | "services")
        || !matches!(action, "list" | "logs" | "start" | "stop" | "restart")
    {
        return Err("Thao tác không hỗ trợ.".into());
    }
    if action != "list"
        && (key.is_empty()
            || key.chars().any(char::is_control)
            || (matches!(kind, "docker" | "compose")
                && (key.len() != 64 || !key.bytes().all(|b| b.is_ascii_hexdigit()))))
    {
        return Err("Mã tài nguyên không hợp lệ.".into());
    }
    Ok(())
}
#[tauri::command(async)]
pub(crate) fn infrastructure(
    kind: String,
    action: String,
    key: String,
    context: String,
) -> Result<Value, String> {
    validate(&kind, &action, &key)?;
    let logs = action == "logs";
    if matches!(kind.as_str(), "docker" | "compose") {
        let docker = super::stacks::runtime_path("docker")
            .filter(|p| p.ends_with(".exe"))
            .ok_or(
                "Chưa tìm thấy docker.exe trong PATH. Kiểm tra Docker Desktop và mở lại WorkSpace.",
            )?;
        if std::env::var_os("DOCKER_HOST").is_some() && std::env::var_os("DOCKER_CONTEXT").is_none()
        {
            return Err(
                "Đang dùng DOCKER_HOST. Hãy chọn DOCKER_CONTEXT cụ thể để xác định đúng máy đích."
                    .into(),
            );
        }
        let current = execute(hidden_command(&docker).args(["context", "show"]), false)?;
        let mut cmd = hidden_command(&docker);
        cmd.args(["--context", &current]);
        if action == "list" {
            let output = execute(
                cmd.args(["ps", "-a", "--no-trunc", "--format", FORMAT]),
                false,
            )?;
            return Ok(json!({"context":current,"rows":containers(&output,kind=="compose")?}));
        }
        if current != context {
            return Err("Docker context đã đổi. Hãy làm mới.".into());
        }
        if logs {
            cmd.args(["logs", "--timestamps", "--tail", "200", &key]);
        } else {
            cmd.args([&action, &key]);
        }
        return execute(&mut cmd, logs).map(Value::String);
    }
    let root = std::env::var("SystemRoot").map_err(|e| e.to_string())?;
    let mut cmd = hidden_command(&format!(
        r"{root}\System32\WindowsPowerShell\v1.0\powershell.exe"
    ));
    cmd.env("WS_INFRA_KIND", &kind)
        .env("WS_INFRA_ACTION", &action)
        .env("WS_INFRA_KEY", &key)
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            include_str!("infra.ps1"),
        ]);
    let output = execute(&mut cmd, logs).map_err(|e| {
        if kind == "iis" {
            format!("IIS · Kiểm tra quyền quản trị và cấu hình site. {e}")
        } else {
            e
        }
    })?;
    if action == "list" {
        let rows: Vec<Value> =
            serde_json::from_str(&output).map_err(|_| "Không đọc được danh sách dịch vụ.")?;
        Ok(json!({"context":"Local","rows":rows}))
    } else {
        Ok(Value::String(output))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn compose_membership() {
        let data = r#"{"name":"web","state":"running","image":"nginx","ports":"8080","project":"demo","service":"api"}
{"name":"separate","project":"","state":"exited"}"#;
        let c = containers(data, true).unwrap();
        assert_eq!(c.as_array().unwrap().len(), 1);
        assert_eq!(c[0]["detail"], "nginx · 8080");
        assert_eq!(
            containers(data, false).unwrap().as_array().unwrap().len(),
            2
        );
        assert!(containers("error", true).is_err());
    }
    #[test]
    fn only_known_actions() {
        assert!(validate("services", "delete", "test").is_err());
        assert!(validate("iis", "stop", "").is_err());
        assert!(validate("docker", "restart", "--all").is_err());
        assert!(validate("compose", "logs", &"f".repeat(64)).is_ok());
    }
}
