use super::stacks;
use std::{fs, path::Path};

// Check direct dependencies, including packages hoisted by a workspace.
pub(super) fn missing_packages(dir: &Path) -> Vec<String> {
    let Some(pkg) = super::read_json_file(&dir.join("package.json")) else { return vec![] };
    let roots: Vec<_> = dir.ancestors().take(6).collect();
    if roots.iter().any(|r| r.join(".pnp.cjs").is_file() || r.join(".pnp.js").is_file()) {
        return vec![];
    }
    let modules: Vec<_> = roots.iter().map(|r| r.join("node_modules")).filter(|m|m.is_dir()).collect();
    let mut missing = std::collections::BTreeSet::new();
    for group in ["dependencies", "devDependencies"] {
        let Some(entries) = pkg[group].as_object() else { continue };
        for name in entries.keys() {
            if name.is_empty() || name.len()>214 || name.split('/').count()!=if name.starts_with('@'){2}else{1}
                || name.split('/').any(|part| part.is_empty() || part.starts_with('.') || !part.bytes().all(|b| b.is_ascii_alphanumeric() || b"@-_.".contains(&b))) {
                continue;
            }
            if !modules.iter().any(|r| r.join(name).join("package.json").is_file()) {
                missing.insert(name.clone());
            }
        }
    }
    missing.into_iter().collect()
}

#[test]
fn missing_packages_checks_hoisted_and_partial_installs() {
    let temp=tempfile::tempdir().unwrap();
    let root=temp.path();
    let dir=root.join("client");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("package.json"),r#"{"dependencies":{"@test/ui":"1"},"devDependencies":{"test-build":"1","../x":"1"}}"#).unwrap();
    assert_eq!(missing_packages(&dir),vec!["@test/ui","test-build"]);
    fs::create_dir_all(root.join("node_modules/@test/ui")).unwrap();
    fs::write(root.join("node_modules/@test/ui/package.json"),"{}").unwrap();
    assert_eq!(missing_packages(&dir),vec!["test-build"]);
    fs::write(root.join(".pnp.cjs"),"").unwrap();
    assert!(missing_packages(&dir).is_empty());
}

pub fn install(dir: &Path, stack: &str) -> String {
    if dir.join("package.json").is_file()
        && !matches!(
            stack,
            "dotnet" | "go" | "rust" | "java" | "spring" | "kotlin"
        )
    {
        return format!("{} install", stacks::manager(dir));
    }
    match stack {
        "dotnet" if dir.join("packages.config").is_file() => {
            return format!(
                "{} /t:Restore /p:RestorePackagesConfig=true",
                super::project_build::msbuild()
            )
        }
        "dotnet" => "dotnet restore",
        "rust" => "cargo fetch",
        "go" => "go mod download",
        "flutter" => "flutter pub get",
        "java" | "spring" | "kotlin" if dir.join("pom.xml").exists() => {
            if dir.join("mvnw.cmd").exists() {
                ".\\mvnw.cmd dependency:resolve"
            } else {
                "mvn dependency:resolve"
            }
        }
        "java" | "spring" | "kotlin" => {
            if dir.join("gradlew.bat").exists() {
                ".\\gradlew.bat dependencies"
            } else {
                "gradle dependencies"
            }
        }
        "python" | "django" | "fastapi" | "flask" if dir.join("requirements.txt").exists() => {
            if dir.join(".venv/Scripts/python.exe").exists() {
                ".\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt"
            } else {
                "python -m pip install -r requirements.txt"
            }
        }
        "laravel" => "composer install",
        _ => "",
    }
    .into()
}

#[tauri::command(async)]
pub fn project_changes(path: String, since: u64) -> serde_json::Value {
    let root = Path::new(&path);
    let mut pending = vec![root.to_owned()];
    let mut seen = 0;
    let mut changed = false;
    let mut partial = false;
    'scan: while let Some(dir) = pending.pop() {
        let Ok(entries) = fs::read_dir(dir) else {
            partial = true;
            continue;
        };
        for entry in entries.flatten() {
            seen += 1;
            if seen > 10000 {
                partial = true;
                break 'scan;
            }
            let file = entry.path();
            let Ok(t) = entry.file_type() else { continue };
            if t.is_dir() {
                if !matches!(
                    entry.file_name().to_str(),
                    Some("bin" | "obj" | "node_modules" | "dist" | "target" | "build" | "vendor")
                ) && !entry.file_name().to_string_lossy().starts_with('.')
                {
                    pending.push(file)
                }
            } else if t.is_file()
                && matches!(
                    file.extension().and_then(|v| v.to_str()),
                    Some(
                        "cs" | "csproj"
                            | "props"
                            | "targets"
                            | "fs"
                            | "vb"
                            | "js"
                            | "jsx"
                            | "ts"
                            | "tsx"
                            | "vue"
                            | "go"
                            | "rs"
                            | "java"
                            | "kt"
                            | "dart"
                    )
                )
                && entry
                    .metadata()
                    .and_then(|m| m.modified())
                    .ok()
                    .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                    .is_some_and(|d| d.as_millis() > since as u128)
            {
                changed = true;
                break 'scan;
            }
        }
    }
    serde_json::json!({"changed":changed,"partial":partial})
}

#[tauri::command]
pub async fn project_health(port: u16, route: String) -> Result<u16, String> {
    if port == 0
        || !route.starts_with('/')
        || route.starts_with("//")
        || route.contains(['\\', '\r', '\n', '#'])
    {
        return Err("Đường dẫn kiểm tra không hợp lệ".into());
    }
    reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(3))
        .build()
        .map_err(|_| "Không khởi tạo được HTTP client")?
        .get(format!("http://127.0.0.1:{port}{route}"))
        .send()
        .await
        .map(|v| v.status().as_u16())
        .map_err(|_| "Chưa nhận được phản hồi HTTP".into())
}

#[tauri::command(async)]
pub fn project_links(path: String) -> Vec<String> {
    let dir = Path::new(&path);
    let mut refs = Vec::new();
    let mut files = super::project_files(dir);
    files.extend(
        [
            "appsettings.json",
            "appsettings.Development.json",
            "appsettings.Local.json",
            "Web.config",
            ".env",
            ".env.local",
        ]
        .map(|n| dir.join(n)),
    );
    for file in files.into_iter().take(16) {
        if !file.metadata().is_ok_and(|m| m.len() < 1024 * 1024) {
            continue;
        }
        let Ok(text) = fs::read_to_string(file) else {
            continue;
        };
        for s in text.split("ProjectReference Include=\"").skip(1) {
            if let Some(name) = s
                .split('"')
                .next()
                .and_then(|n| Path::new(n).file_stem())
                .and_then(|n| n.to_str())
            {
                refs.push(name.to_lowercase())
            }
        }
        for host in ["localhost:", "127.0.0.1:"] {
            for s in text.split(host).skip(1).take(100) {
                if let Ok(port) = s
                    .chars()
                    .take_while(char::is_ascii_digit)
                    .collect::<String>()
                    .parse::<u16>()
                {
                    refs.push(format!(":{port}"))
                }
            }
        }
        if text.contains("ConnectionStrings")
            || text.contains("<connectionStrings")
            || text.contains("DATABASE_URL=")
        {
            refs.push("[db]".into())
        }
    }
    refs.sort();
    refs.dedup();
    refs
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn manifests_and_change_detection() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path();
        fs::write(root.join("package.json"), r#"{"packageManager":"pnpm@9"}"#).unwrap();
        assert_eq!(install(root, "vite"), "pnpm install");
        fs::create_dir(root.join("node_modules")).unwrap();
        fs::write(root.join("node_modules/a.js"), "").unwrap();
        let check = || project_changes(root.display().to_string(), 0);
        assert_eq!(check()["changed"], false);
        fs::write(root.join("abc.cs"), "").unwrap();
        assert_eq!(check()["changed"], true);
        fs::write(root.join(".env"), "url=http://localhost:1234/?secret=never").unwrap();
        assert_eq!(project_links(root.display().to_string()), vec![":1234"]);
    }
    #[test]
    fn local_health() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        std::thread::spawn(move || {
            use std::io::{Read, Write};
            let (mut sock, _) = listener.accept().unwrap();
            let mut data = [0; 1024];
            let n = sock.read(&mut data).unwrap();
            assert!(data[..n].starts_with(b"GET /health "));
            sock.write_all(b"HTTP/1.1 204 No Content\r\nConnection: close\r\n\r\n")
                .unwrap();
        });
        assert_eq!(
            tauri::async_runtime::block_on(project_health(port, "/health".into())),
            Ok(204)
        );
        assert!(
            tauri::async_runtime::block_on(project_health(port, "//example.invalid".into()))
                .is_err()
        );
    }
}

#[tauri::command(async)]
pub fn package_info(path: String) -> Result<String, String> {
    let dir = Path::new(&path);
    let manifest = dir.join("package.json");
    let pkg = super::read_json_file(&manifest).ok_or("Không đọc được package.json")?;
    let mut out = vec![format!(
        "{} dependencies · {} devDependencies",
        pkg["dependencies"].as_object().map_or(0, |v| v.len()),
        pkg["devDependencies"].as_object().map_or(0, |v| v.len())
    )];
    let mut found = false;
    for root in dir.ancestors().take(6) {
        if root.join("node_modules").is_dir() || root.join(".pnp.cjs").is_file() {
            found = true
        }
        if root.join(".git").exists() {
            break;
        }
    }
    if !found {
        out.push("Chưa thấy node_modules hoặc .pnp.cjs".into())
    }
    let lock = [
        "package-lock.json",
        "yarn.lock",
        "pnpm-lock.yaml",
        "bun.lock",
        "bun.lockb",
    ]
    .into_iter()
    .find(|f| dir.join(f).is_file());
    if let Some(lock) = lock {
        out.push(lock.to_owned());
        let stamp = |p: &Path| p.metadata().ok()?.modified().ok();
        if stamp(&manifest) > stamp(&dir.join(lock)) {
            out.push("package.json mới hơn lock file. Kiểm tra trước khi cài.".into())
        }
        if lock == "package-lock.json" {
            if let Some(v) = super::read_json_file(&dir.join(lock)) {
                let root = &v["packages"][""];
                if root.is_object()
                    && ["dependencies", "devDependencies"]
                        .iter()
                        .any(|k| pkg[*k] != root[*k])
                {
                    out.push("Khai báo dependency khác package-lock.json".into())
                }
            }
        }
    }
    if let Some(required) = pkg["engines"]["node"].as_str() {
        let installed = super::hidden_command("node")
            .arg("--version")
            .output()
            .ok()
            .filter(|o| o.status.success())
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_owned())
            .unwrap_or_else(|| "Chưa tìm thấy".into());
        out.push(format!("Node yêu cầu {required} · hiện tại {installed}"));
    }
    Ok(out.join("\n"))
}
