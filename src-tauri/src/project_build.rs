use super::{project_files, project_shell, read_json_file, stacks, NullKiller};
use portable_pty::ChildKiller;
use std::{
    fs,
    io::{BufRead, BufReader, Read},
    path::Path,
    process::Stdio,
    sync::{mpsc, Mutex},
    thread,
    time::Duration,
};
use tauri::ipc::Channel;

// Commands are displayed before execution. Never interpolate repository scripts into cmd.
pub(super) fn msbuild() -> String {
    for base in ["ProgramFiles", "ProgramFiles(x86)"]
        .into_iter()
        .filter_map(std::env::var_os)
    {
        let root = Path::new(&base).join("Microsoft Visual Studio");
        for version in ["18", "2022", "2019"] {
            for edition in ["Community", "Professional", "Enterprise", "BuildTools"] {
                let exe = root
                    .join(version)
                    .join(edition)
                    .join("MSBuild/Current/Bin/MSBuild.exe");
                if exe.is_file() {
                    return format!("\"{}\"", exe.display());
                }
            }
        }
    }
    "MSBuild.exe".into()
}

pub(super) fn defaults(dir: &Path, stack: &str) -> [String; 3] {
    let empty = || [String::new(), String::new(), String::new()];
    let commands = |a: &str, b: &str, c: &str| [a.to_owned(), b.to_owned(), c.to_owned()];
    match stack {
        "dotnet" => {
            let files = project_files(dir);
            let Some(file) = files.first() else {
                return empty();
            };
            if files.len() > 1 && file.file_stem() != dir.file_name() {
                return empty();
            }
            let Some(name) = file.file_name().and_then(|n| n.to_str()) else {
                return empty();
            };
            if name.contains(['%', '!', '"', '\r', '\n']) {
                return empty();
            }
            let xml = fs::read_to_string(file).unwrap_or_default();
            if xml.contains("WebApplication.targets") || xml.contains("<TargetFrameworkVersion>") {
                let exe = msbuild();
                ["Build","Rebuild","Clean"].map(|target|format!("{exe} \"{name}\" /t:{target} /p:Configuration=Debug /nologo /v:minimal /nr:false"))
            } else {
                [
                    format!("dotnet build \"{name}\""),
                    format!("dotnet build \"{name}\" -t:Rebuild"),
                    format!("dotnet clean \"{name}\""),
                ]
            }
        }
        "rust" => commands("cargo build", "cargo clean && cargo build", "cargo clean"),
        "go" => commands("go build ./...", "go build -a ./...", "go clean ./..."),
        "flutter" => commands(
            "flutter build apk --debug",
            "flutter clean && flutter build apk --debug",
            "flutter clean",
        ),
        "java" | "spring" | "kotlin" => {
            let run = stacks::command(dir, stack);
            let exe = run.split_whitespace().next().unwrap_or("gradle");
            let goal = if exe.contains("mvn") {
                "package"
            } else {
                "build"
            };
            [
                format!("{exe} {goal}"),
                format!("{exe} clean {goal}"),
                format!("{exe} clean"),
            ]
        }
        _ => {
            let Some(pkg) = read_json_file(&dir.join("package.json")) else {
                return empty();
            };
            let mgr = stacks::manager(dir);
            let script = |key: &str| {
                if pkg["scripts"][key]
                    .as_str()
                    .is_some_and(|s| !s.trim().is_empty())
                {
                    format!("{mgr} run {key}")
                } else {
                    String::new()
                }
            };
            let build = script("build");
            let clean = script("clean");
            let mut rebuild = script("rebuild");
            if rebuild.is_empty() && !build.is_empty() && !clean.is_empty() {
                rebuild = format!("{clean} && {build}")
            }
            [build, rebuild, clean]
        }
    }
}

// A build is independent of the server PID and cannot stop a running project.
static ACTIVE: Mutex<Option<(String, bool)>> = Mutex::new(None);
struct Slot;
impl Drop for Slot {
    fn drop(&mut self) {
        if let Ok(mut job) = ACTIVE.lock() {
            *job = None
        }
    }
}

#[tauri::command]
pub fn cancel_build(token: String) -> Result<(), String> {
    let mut job = ACTIVE
        .lock()
        .map_err(|_| "Không đọc được trạng thái build")?;
    if let Some((_, cancel)) = job.as_mut().filter(|(id, _)| *id == token) {
        *cancel = true;
        return Ok(());
    }
    Err("Tác vụ này đã kết thúc".into())
}

fn read_output(pipe: impl Read + Send + 'static, tx: mpsc::SyncSender<String>) {
    thread::spawn(move || {
        let mut reader = BufReader::new(pipe);
        let mut bytes = Vec::new();
        loop {
            bytes.clear();
            if !matches!(
                reader.by_ref().take(8192).read_until(b'\n', &mut bytes),
                Ok(1..)
            ) {
                break;
            }
            let s = String::from_utf8_lossy(&bytes);
            if tx
                .send(s.trim_end_matches(['\r', '\n']).to_owned())
                .is_err()
            {
                break;
            }
        }
    });
}

fn execute(
    path: String,
    command: String,
    token: String,
    output: impl Fn(Vec<String>),
) -> Result<Option<i32>, String> {
    if !Path::new(&path).is_dir() {
        return Err("Không tìm thấy thư mục project".into());
    }
    if command.trim().is_empty() || command.contains(['\0', '\r', '\n']) {
        return Err("Lệnh build không hợp lệ".into());
    }
    {
        let mut active = ACTIVE
            .lock()
            .map_err(|_| "Không đọc được trạng thái build")?;
        if active.is_some() {
            return Err("Đã có một tác vụ build đang chạy".into());
        }
        *active = Some((token, false));
    }
    let _slot = Slot;
    let mut child = project_shell(&command)
        .current_dir(path)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    let (tx, rx) = mpsc::sync_channel(256);
    if let Some(pipe) = child.stdout.take() {
        read_output(pipe, tx.clone())
    }
    if let Some(pipe) = child.stderr.take() {
        read_output(pipe, tx.clone())
    }
    drop(tx);
    let mut cancelled = false;
    let mut finished = None;
    loop {
        let mut lines = Vec::new();
        let disconnected = match rx.recv_timeout(Duration::from_millis(80)) {
            Ok(s) => {
                lines.push(s);
                lines.extend(rx.try_iter().take(63));
                false
            }
            Err(mpsc::RecvTimeoutError::Timeout) => false,
            Err(mpsc::RecvTimeoutError::Disconnected) => true,
        };
        let idle = lines.is_empty();
        if !idle {
            output(lines)
        }
        let already_finished = finished.is_some();
        if !already_finished {
            finished = child.try_wait().map_err(|e| e.to_string())?;
        }
        if let Some(status) = finished {
            if disconnected || (idle && already_finished) {
                return Ok(if cancelled {
                    None
                } else {
                    Some(status.code().unwrap_or(-1))
                });
            }
        } else if !cancelled && ACTIVE.lock().is_ok_and(|a| a.as_ref().is_some_and(|v| v.1)) {
            cancelled = NullKiller { pid: child.id() }.kill().is_ok() || child.kill().is_ok();
        }
        if disconnected {
            thread::sleep(Duration::from_millis(80))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn manual_commands() {
        let dir = std::env::temp_dir().join(format!("workspace-build-test-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let file = dir.join("Site Api.csproj");
        fs::write(&file, "<Project Sdk='Microsoft.NET.Sdk.Web'/>").unwrap();
        assert_eq!(
            defaults(&dir, "dotnet")[0],
            "dotnet build \"Site Api.csproj\""
        );
        fs::write(
            &file,
            "<TargetFrameworkVersion>v4.8</TargetFrameworkVersion>",
        )
        .unwrap();
        assert!(defaults(&dir, "dotnet")[1].contains("/t:Rebuild"));
        fs::write(
            dir.join("package.json"),
            r#"{"scripts":{"build":"example"},"packageManager":"pnpm@9"}"#,
        )
        .unwrap();
        assert_eq!(defaults(&dir, "node"), ["pnpm run build", "", ""]);
        fs::remove_file(file).unwrap();
        fs::remove_file(dir.join("package.json")).unwrap();
        fs::remove_dir(dir).unwrap();
    }
    #[test]
    fn manual_exit_codes() {
        let lines = Mutex::new(Vec::new());
        for n in [1, 0] {
            let command = if cfg!(windows) {
                format!("echo check && exit /b {n}")
            } else {
                format!("echo check && exit {n}")
            };
            assert_eq!(
                execute(".".into(), command, "test".into(), |s| lines
                    .lock()
                    .unwrap()
                    .extend(s)),
                Ok(Some(n))
            );
        }
        assert_eq!(lines.lock().unwrap().len(), 2);
        assert!(cancel_build("test".into()).is_err());
        #[cfg(windows)]
        {
            let result = execute(
                ".".into(),
                "echo started && ping -n 5 127.0.0.1 >nul".into(),
                "cancel".into(),
                |_| {
                    assert!(cancel_build("other".into()).is_err());
                    cancel_build("cancel".into()).unwrap();
                },
            );
            assert_eq!(result, Ok(None));
        }
    }

    #[cfg(windows)]
    #[test]
    #[ignore = "Requires Visual Studio MSBuild. Run independently."]
    fn msbuild_smoke() {
        let dir = std::env::temp_dir().join(format!("workspace msbuild {}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let file = dir.join("Sample API.csproj");
        fs::write(&file,r#"<Project>
          <PropertyGroup><TargetFrameworkVersion>v4.8</TargetFrameworkVersion></PropertyGroup>
          <Target Name="Build"><WriteLinesToFile File="sample.txt" Lines="ok" Overwrite="true"/></Target>
          <Target Name="Clean"><Delete Files="sample.txt"/></Target>
          <Target Name="Rebuild" DependsOnTargets="Clean;Build"/>
        </Project>"#).unwrap();
        for (i, cmd) in defaults(&dir, "dotnet").into_iter().enumerate() {
            let result = execute(dir.display().to_string(), cmd, "smoke".into(), |v| {
                println!("{v:?}")
            });
            assert_eq!(result, Ok(Some(0)));
            assert_eq!(dir.join("sample.txt").exists(), i != 2);
        }
        fs::remove_file(file).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}

#[tauri::command]
pub async fn build_project(
    path: String,
    command: String,
    token: String,
    output: Channel<Vec<String>>,
) -> Result<Option<i32>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        execute(path, command, token, |lines| {
            let _ = output.send(lines);
        })
    })
    .await
    .map_err(|e| e.to_string())?
}
