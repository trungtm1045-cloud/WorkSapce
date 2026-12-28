use super::{project_files, read_json_file, stacks};
use std::{fs, path::Path};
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
use super::project_shell;
use std::{
    io::{BufRead, BufReader, Read},
    process::Stdio,
    sync::{mpsc, Mutex},
    thread,
    time::Duration,
};

// A build is independent of the server PID and cannot stop a running project.
#[cfg(windows)]
mod tree {
    use std::{
        io,
        os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle},
        process::Child,
        ptr,
    };
    use windows_sys::Win32::{
        Foundation::INVALID_HANDLE_VALUE,
        System::{Diagnostics::ToolHelp::*, JobObjects::*, Threading::*},
    };
    pub struct Tree(OwnedHandle);
    impl Tree {
        // Attach before cmd runs so even the first descendant belongs to the job.
        pub fn attach(child: &Child) -> io::Result<Self> {
            unsafe {
                let raw = CreateJobObjectW(ptr::null(), ptr::null());
                if raw.is_null() {
                    return Err(io::Error::last_os_error());
                }
                let job = Self(OwnedHandle::from_raw_handle(raw));
                if AssignProcessToJobObject(raw, child.as_raw_handle()) == 0 {
                    return Err(io::Error::last_os_error());
                }
                let snap = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
                if snap == INVALID_HANDLE_VALUE {
                    return Err(io::Error::last_os_error());
                }
                let _snapshot = OwnedHandle::from_raw_handle(snap);
                let mut entry: THREADENTRY32 = std::mem::zeroed();
                entry.dwSize = std::mem::size_of::<THREADENTRY32>() as u32;
                let mut valid = Thread32First(snap, &mut entry);
                while valid != 0 {
                    if entry.th32OwnerProcessID == child.id() {
                        let h = OpenThread(THREAD_SUSPEND_RESUME, 0, entry.th32ThreadID);
                        if h.is_null() {
                            return Err(io::Error::last_os_error());
                        }
                        let _thread = OwnedHandle::from_raw_handle(h);
                        if ResumeThread(h) == u32::MAX {
                            return Err(io::Error::last_os_error());
                        }
                        return Ok(job);
                    }
                    valid = Thread32Next(snap, &mut entry);
                }
                Err(io::Error::last_os_error())
            }
        }
        pub fn stop(&self) -> Result<(), String> {
            if unsafe { TerminateJobObject(self.0.as_raw_handle(), 1) } == 0 {
                return Err(io::Error::last_os_error().to_string());
            }
            Ok(())
        }
        pub fn empty(&self) -> Result<bool, String> {
            unsafe {
                let mut info: JOBOBJECT_BASIC_ACCOUNTING_INFORMATION = std::mem::zeroed();
                if QueryInformationJobObject(
                    self.0.as_raw_handle(),
                    JobObjectBasicAccountingInformation,
                    (&mut info as *mut JOBOBJECT_BASIC_ACCOUNTING_INFORMATION).cast(),
                    std::mem::size_of_val(&info) as u32,
                    ptr::null_mut(),
                ) == 0
                {
                    return Err(io::Error::last_os_error().to_string());
                }
                Ok(info.ActiveProcesses == 0)
            }
        }
    }
}
struct Build {
    token: String,
    cancel: bool,
    #[cfg(windows)]
    tree: Option<tree::Tree>,
}
static ACTIVE: Mutex<Option<Build>> = Mutex::new(None);
static LAST_CANCELLED: Mutex<Option<String>> = Mutex::new(None);
struct Slot(String);
impl Drop for Slot {
    fn drop(&mut self) {
        if let Ok(mut job) = ACTIVE.lock() {
            *job = None
        }
    }
}

// true means requested, false confirms this cancelled job has exited.
fn stop_build(token: String) -> Result<bool, String> {
    let mut job = ACTIVE
        .lock()
        .map_err(|_| "Không đọc được trạng thái build")?;
    if let Some(b) = job.as_mut().filter(|b| b.token == token) {
        #[cfg(windows)]
        if let Some(tree) = &b.tree {
            tree.stop()?
        }
        b.cancel = true;
        return Ok(true);
    }
    if LAST_CANCELLED
        .lock()
        .is_ok_and(|last| last.as_ref() == Some(&token))
    {
        return Ok(false);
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

#[cfg(test)]
fn execute(
    path: String,
    command: String,
    token: String,
    output: impl Fn(Vec<String>),
) -> Result<Option<i32>, String> {
    reserve(token)?.run(path, command, output)
}

/// Register cancellation before dispatching the worker. Dropping a queued task releases the slot.
fn reserve(token: String) -> Result<Slot, String> {
    {
        let mut active = ACTIVE
            .lock()
            .map_err(|_| "Không đọc được trạng thái build")?;
        if active.is_some() {
            return Err("Đã có một tác vụ build đang chạy".into());
        }
        *active = Some(Build {
            token: token.clone(),
            cancel: false,
            #[cfg(windows)]
            tree: None,
        });
    }
    Ok(Slot(token))
}
impl Slot {
    fn run(
        self,
        path: String,
        command: String,
        output: impl Fn(Vec<String>),
    ) -> Result<Option<i32>, String> {
        let token = self.0.clone();
        if ACTIVE
            .lock()
            .map_err(|_| "Không đọc được trạng thái build")?
            .as_ref()
            .is_some_and(|b| b.cancel)
        {
            *LAST_CANCELLED
                .lock()
                .map_err(|_| "Không đọc được trạng thái build")? = Some(token);
            return Ok(None);
        }
        if !Path::new(&path).is_dir() {
            return Err("Không tìm thấy thư mục project".into());
        }
        if command.trim().is_empty() || command.contains(['\0', '\r', '\n']) {
            return Err("Lệnh build không hợp lệ".into());
        }
        let mut shell = project_shell(&command);
        if shell.get_current_dir().is_none() {
            shell.current_dir(&path);
        }
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            use windows_sys::Win32::System::Threading::{CREATE_NO_WINDOW, CREATE_SUSPENDED};
            shell.creation_flags(CREATE_NO_WINDOW | CREATE_SUSPENDED);
        }
        let mut child = shell
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|e| e.to_string())?;
        #[cfg(windows)]
        {
            let attached = tree::Tree::attach(&child)
                .map_err(|e| e.to_string())
                .and_then(|tree| {
                    let mut active = ACTIVE
                        .lock()
                        .map_err(|_| "Không đọc được trạng thái build")?;
                    let b = active.as_mut().ok_or("Tác vụ này đã kết thúc")?;
                    if b.cancel {
                        tree.stop()?
                    }
                    b.tree = Some(tree);
                    Ok(())
                });
            if let Err(e) = attached {
                let _ = child.kill();
                let _ = child.wait();
                return Err(e);
            }
        }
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
            if !idle && !cancelled {
                output(lines)
            }
            let already_finished = finished.is_some();
            if !already_finished {
                finished = child.try_wait().map_err(|e| e.to_string())?;
            }
            {
                let guard = ACTIVE
                    .lock()
                    .map_err(|_| "Không đọc được trạng thái build")?;
                let b = guard.as_ref().ok_or("Tác vụ này đã kết thúc")?;
                if b.cancel {
                    #[cfg(not(windows))]
                    if !cancelled && finished.is_none() {
                        child.kill().map_err(|e| e.to_string())?
                    }
                    cancelled = true;
                    #[cfg(windows)]
                    let empty = b.tree.as_ref().ok_or("Tác vụ này đã kết thúc")?.empty()?;
                    #[cfg(not(windows))]
                    let empty = true;
                    if finished.is_some() && empty {
                        *LAST_CANCELLED
                            .lock()
                            .map_err(|_| "Không đọc được trạng thái build")? = Some(token);
                        return Ok(None);
                    }
                } else if let Some(status) = finished {
                    if disconnected || (idle && already_finished) {
                        return Ok(Some(status.code().unwrap_or(-1)));
                    }
                }
            }
            if disconnected {
                thread::sleep(Duration::from_millis(80))
            }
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
        let pending = reserve("queued".into()).unwrap();
        assert!(reserve("duplicate".into()).is_err());
        assert_eq!(stop_build("queued".into()), Ok(true));
        assert_eq!(
            pending.run(".".into(), "echo unexpected".into(), |_| panic!(
                "spawned cancelled command"
            )),
            Ok(None)
        );
        assert_eq!(stop_build("queued".into()), Ok(false));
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
        assert!(stop_build("test".into()).is_err());
        #[cfg(windows)]
        {
            let result = execute(
                ".".into(),
                "echo started && ping -n 5 127.0.0.1 >nul".into(),
                "cancel".into(),
                |_| {
                    assert!(stop_build("other".into()).is_err());
                    stop_build("cancel".into()).unwrap();
                },
            );
            assert_eq!(result, Ok(None));
            assert_eq!(stop_build("cancel".into()), Ok(false));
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
use tauri::ipc::Channel;
#[tauri::command(async)]
pub fn cancel_build(window: tauri::Window, token: String) -> Result<bool, String> {
    if window.label() != "main" {
        return Err("denied".into());
    }
    stop_build(token)
}

#[tauri::command]
pub async fn build_project(
    window: tauri::Window,
    path: String,
    command: String,
    token: String,
    output: Channel<Vec<String>>,
) -> Result<Option<i32>, String> {
    if window.label() != "main" {
        return Err("denied".into());
    }
    let slot = reserve(token)?;
    tauri::async_runtime::spawn_blocking(move || {
        slot.run(path, command, |lines| {
            let _ = output.send(lines);
        })
    })
    .await
    .map_err(|e| e.to_string())?
}
