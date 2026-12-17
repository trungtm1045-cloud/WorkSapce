use super::{database, hidden_command, AppHandle, SState};
use semver::Version;
use sha2::{Digest, Sha256};
use std::{
    fs,
    path::Path,
    process::{Command, Stdio},
    sync::Mutex,
};

const SOURCE: &str = "https://github.com/trungtm1045-cloud/WorkSapce.git";
const PREFIX: &str = "refs/tags/portable-v";
static BUSY: Mutex<()> = Mutex::new(());

struct StartupCheck {
    child: std::process::Child,
    exe: std::path::PathBuf,
    expected: String,
    previous: String,
}
static STARTUP: Mutex<Option<StartupCheck>> = Mutex::new(None);

// The outgoing process retains the exact child handle across Tauri shutdown.
// Allow for the replacement's single-instance wait, then watch for early crashes.
pub(crate) fn finish_update() -> std::io::Result<()> {
    let Some(mut check) = STARTUP.lock().unwrap().take() else { return Ok(()) };
    let deadline = std::time::Instant::now() + std::time::Duration::from_secs(25);
    while std::time::Instant::now() < deadline {
        if let Some(status) = check.child.try_wait()? {
            if !status.success() && restore_failed(&check.exe, &check.expected, &check.previous)? {
                Command::new(&check.exe).spawn()?;
            }
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(200));
    }
    Ok(())
}

fn restore_failed(exe: &Path, expected: &str, previous: &str) -> std::io::Result<bool> {
    let backup = exe.with_extension("exe.previous");
    if checksum(&fs::read(exe)?) != expected || checksum(&fs::read(&backup)?) != previous {
        return Ok(false);
    }
    let failed = exe.with_extension(format!("exe.failed-{}",std::process::id()));
    if failed.exists() { return Ok(false); }
    fs::rename(exe, &failed)?;
    if let Err(error) = fs::rename(&backup, exe) {
        fs::rename(&failed, exe)?;
        return Err(error);
    }
    Ok(true)
}

#[derive(serde::Serialize, Debug, PartialEq)]
pub(crate) struct Release {
    version: String,
    commit: String,
}

fn latest(refs: &str, current: &Version) -> Option<Release> {
    refs.lines()
        .filter_map(|line| {
            let (oid, tag) = line.split_once('\t')?;
            let v = Version::parse(tag.strip_prefix(PREFIX)?).ok()?;
            if !v.pre.is_empty()
                || !v.build.is_empty()
                || &v <= current
                || oid.len() != 40
                || !oid.bytes().all(|b| b.is_ascii_hexdigit())
            {
                return None;
            }
            Some((v, oid))
        })
        .max_by(|a, b| a.0.cmp(&b.0))
        .map(|(v, oid)| Release {
            version: v.to_string(),
            commit: oid.into(),
        })
}

// Use Git's configured credential helper without displaying prompts or returning credentials.
fn git(dir: &Path, args: &[&str]) -> Result<Vec<u8>, String> {
    use std::io::{Read,Seek};
    let io_error = |_| "Không đọc được kết quả Git.";
    let mut output = tempfile::tempfile().map_err(io_error)?;
    let mut child = hidden_command("git")
        .current_dir(dir)
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GCM_INTERACTIVE", "never")
        .env_remove("GIT_DIR")
        .env_remove("GIT_WORK_TREE")
        .args([
            "-c",
            "http.lowSpeedLimit=1024",
            "-c",
            "http.lowSpeedTime=30",
            "-c",
            "http.sslVerify=true",
            "-c",
            "http.followRedirects=false",
        ])
        .args(args)
        .stdin(Stdio::null())
        .stdout(output.try_clone().map_err(io_error)?)
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "Không mở được Git. Kiểm tra Git trong Environment Doctor.")?;
    let started = std::time::Instant::now();
    let limit = 128 * 1024 * 1024;
    let status = loop {
        if let Some(status) = child.try_wait().map_err(io_error)? { break status; }
        let oversized = args.first() == Some(&"fetch") && fs::read_dir(dir.join("objects/pack"))
            .into_iter().flatten().flatten().filter_map(|e| e.metadata().ok())
            .map(|m| m.len()).sum::<u64>() > limit;
        if oversized || output.metadata().is_ok_and(|m| m.len()>limit) || started.elapsed().as_secs() > 120 {
            let _ = hidden_command("taskkill").args(["/T","/F","/PID",&child.id().to_string()]).output();
            let _ = child.kill();
            let _ = child.wait();
            return Err("Git vượt giới hạn thời gian hoặc dung lượng tải.".into());
        }
        std::thread::sleep(std::time::Duration::from_millis(80));
    };
    if !status.success() {
        return Err("Không tải được bản phát hành. Kiểm tra mạng và quyền Git với trungtm1045-cloud/WorkSapce.".into());
    }
    if output.metadata().map_err(io_error)?.len() > limit { return Err("Gói quá lớn".into()); }
    output.rewind().map_err(io_error)?;
    let mut bytes = Vec::new();
    output.read_to_end(&mut bytes).map_err(io_error)?;
    Ok(bytes)
}

fn discover(source: &str, current: &Version) -> Result<Option<Release>, String> {
    let tmp = tempfile::tempdir().map_err(|e| e.to_string())?;
    let refs = git(
        tmp.path(),
        &[
            "ls-remote",
            "--refs",
            "--tags",
            source,
            "refs/tags/portable-v*",
        ],
    )?;
    Ok(latest(&String::from_utf8_lossy(&refs), current))
}

#[tauri::command(async)]
pub(crate) fn check_update(app: AppHandle) -> Result<Option<Release>, String> {
    let _lock = BUSY.try_lock().map_err(|_| "Đang kiểm tra cập nhật.")?;
    discover(SOURCE, &app.package_info().version)
}

fn checksum(data: &[u8]) -> String {
    Sha256::digest(data)
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

const RELEASE_KEY: &[u8] = include_bytes!("../release-public.der");

#[derive(serde::Deserialize)]
struct SignedManifest {
    schema: u32,
    product: String,
    version: String,
    windows: WindowsBinary,
}
#[derive(serde::Deserialize)]
struct WindowsBinary {
    file: String,
    size: usize,
    sha256: String,
}

fn verify_manifest(
    key: &[u8],
    raw: &[u8],
    signature: &[u8],
    version: &str,
) -> Result<WindowsBinary, String> {
    ring::signature::UnparsedPublicKey::new(&ring::signature::RSA_PKCS1_2048_8192_SHA256, key)
        .verify(raw, signature)
        .map_err(|_| "Chữ ký phát hành WorkSpace không hợp lệ. Đã hủy cập nhật.")?;
    let m: SignedManifest =
        serde_json::from_slice(raw).map_err(|_| "Không đọc được thông tin bản phát hành.")?;
    if m.schema != 1
        || m.product != "com.modozu.workspace"
        || m.version != version
        || m.windows.file != "WorkSpace.exe"
        || !(2..=100 * 1024 * 1024).contains(&m.windows.size)
        || m.windows.sha256.len() != 64
        || !m.windows.sha256.bytes().all(|x| x.is_ascii_hexdigit())
    {
        return Err("Thông tin đã ký không khớp phiên bản WorkSpace.".into());
    }
    Ok(m.windows)
}

fn metadata_blob(dir: &Path, name: &str, max: usize) -> Result<Vec<u8>, String> {
    let object = format!("FETCH_HEAD:{name}");
    let error = || format!("Thiếu hoặc sai tệp {name} trong bản phát hành.");
    let bytes = git(dir, &["cat-file", "-s", &object]).map_err(|_| error())?;
    let len = String::from_utf8_lossy(&bytes)
        .trim()
        .parse::<usize>()
        .map_err(|_| error())?;
    if len == 0 || len > max {
        return Err(error());
    }
    let raw = git(dir, &["cat-file", "blob", &object])?;
    if raw.len() != len {
        return Err(error());
    }
    Ok(raw)
}
fn download(dir: &Path, source: &str, release: &Release) -> Result<Vec<u8>, String> {
    download_signed(dir, source, release, RELEASE_KEY)
}
fn download_signed(
    dir: &Path,
    source: &str,
    release: &Release,
    key: &[u8],
) -> Result<Vec<u8>, String> {
    git(dir, &["init", "--bare", "--quiet"])?;
    let tag = format!("{PREFIX}{}", release.version);
    git(
        dir,
        &[
            "fetch",
            "--quiet",
            "--depth=1",
            "--no-tags",
            "--no-recurse-submodules",
            source,
            &tag,
        ],
    )?;
    let sha = git(dir, &["rev-parse", "FETCH_HEAD"])?;
    if String::from_utf8_lossy(&sha).trim() != release.commit {
        return Err("Tag đã thay đổi. Hãy kiểm tra lại phiên bản.".into());
    }
    let raw = metadata_blob(dir, "release.json", 8192)?;
    let signature = metadata_blob(dir, "release.sig", 512)?;
    let signed = verify_manifest(key, &raw, &signature, &release.version)?;
    let size = git(dir, &["cat-file", "-s", "FETCH_HEAD:WorkSpace.exe"])?;
    let size = String::from_utf8_lossy(&size)
        .trim()
        .parse::<usize>()
        .unwrap_or(0);
    if signed.size != size {
        return Err("Kích thước EXE không hợp lệ.".into());
    }
    let expected = metadata_blob(dir, "SHA256", 128)?;
    let bytes = git(dir, &["cat-file", "blob", "FETCH_HEAD:WorkSpace.exe"])?;
    if !bytes.starts_with(b"MZ")
        || bytes.len() != size
        || !checksum(&bytes).eq_ignore_ascii_case(&signed.sha256)
        || !signed
            .sha256
            .eq_ignore_ascii_case(String::from_utf8_lossy(&expected).trim())
    {
        return Err("EXE không khớp SHA-256. Đã hủy cập nhật.".into());
    }
    Ok(bytes)
}

fn swap(
    exe: &Path,
    staged: &Path,
    backup: &Path,
    start: impl FnOnce(&Path) -> std::io::Result<()>,
) -> Result<(), String> {
    fs::rename(exe, backup)
        .map_err(|e| format!("Không thể đổi tên EXE. Kiểm tra quyền ghi thư mục: {e}"))?;
    if let Err(error) = fs::rename(staged, exe).and_then(|_| start(exe)) {
        if exe.exists() {
            fs::rename(exe, staged).map_err(|e| format!("Bản cũ tại {}: {e}", backup.display()))?;
        }
        fs::rename(backup, exe).map_err(|e| format!("Bản cũ tại {}: {e}", backup.display()))?;
        return Err(format!("Đã khôi phục bản cũ: {error}"));
    }
    Ok(())
}

fn idle(state: &SState<'_>, pool: &database::Pool) -> Result<(), String> {
    let st = state.lock().map_err(|_| "Không đọc được trạng thái.")?;
    if !st.running.is_empty() || !st.ptys.is_empty() || !pool.idle_for_update() {
        return Err("Hãy dừng project do WorkSpace chạy, đóng terminal và ngắt kết nối Database trước khi cập nhật.".into());
    }
    Ok(())
}

#[tauri::command(async)]
pub(crate) fn install_update(
    phone: tauri::State<'_, crate::phonelink::Link>,
    app: AppHandle,
    state: SState<'_>,
    pool: tauri::State<'_, database::Pool>,
    version: String,
    commit: String,
) -> Result<(), String> {
    let _lock = BUSY.try_lock().map_err(|_| "Đang cập nhật.")?;
    if phone.open() { return Err("Đóng phiên PhoneLink trước khi cập nhật.".into()); }
    idle(&state, &pool)?;
    let release = discover(SOURCE, &app.package_info().version)?
        .filter(|r| r.version == version && r.commit == commit)
        .ok_or("Bản phát hành đã thay đổi. Hãy kiểm tra lại.")?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let tmp = tempfile::tempdir().map_err(|e| e.to_string())?;
    let bytes = download(tmp.path(), SOURCE, &release)?;
    let folder = tempfile::tempdir_in(exe.parent().ok_or("Thiếu thư mục EXE.")?)
        .map_err(|_| "Không có quyền ghi thư mục WorkSpace.")?;
    let staged = folder.path().join("WorkSpace.exe");
    fs::write(&staged, &bytes).map_err(|e| e.to_string())?;
    let backup = exe.with_extension("exe.previous");
    idle(&state, &pool)?;
    if phone.open() { return Err("Phiên PhoneLink vừa mở. Đã hoãn cập nhật.".into()); }
    let previous = checksum(&fs::read(&exe).map_err(|e| e.to_string())?);
    let expected = checksum(&bytes);
    phone.begin_update()?;
    let result = swap(&exe, &staged, &backup, |path| {
        let child = Command::new(path)
            .arg("--updated-from")
            .arg(std::process::id().to_string())
            .spawn()?;
        *STARTUP.lock().unwrap() = Some(StartupCheck {
            child, exe: path.to_path_buf(), expected, previous,
        });
        Ok(())
    });
    if let Err(message) = result {
        phone.abort_update();
        return Err(message);
    }
    drop(folder);
    drop(tmp);
    app.exit(0);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stable_tags_only() {
        let id = "a".repeat(40);
        let refs = ["0.1.9", "0.1.10", "0.2.0-beta.1", "1.0.0+dev", "bad"]
            .map(|v| format!("{id}\t{PREFIX}{v}"))
            .join("\n");
        assert_eq!(
            latest(&refs, &Version::new(0, 1, 0)).unwrap().version,
            "0.1.10"
        );
        assert!(latest(&refs, &Version::new(0, 1, 10)).is_none());
    }
    #[test]
    fn reject_wrong_key_version_and_modified_manifest() {
        let key = include_bytes!("../tests/fixtures/release-public.der");
        let raw = include_bytes!("../tests/fixtures/release.json");
        let sig = include_bytes!("../tests/fixtures/release.sig");
        assert!(verify_manifest(key, raw, sig, "1.0.1").is_ok());
        assert!(verify_manifest(RELEASE_KEY, raw, sig, "1.0.1").is_err());
        assert!(verify_manifest(key, raw, sig, "1.0.2").is_err());
        assert!(verify_manifest(key, raw, &[], "1.0.1").is_err());
        let mut bad = *raw;
        bad[10] ^= 1;
        assert!(verify_manifest(key, &bad, sig, "1.0.1").is_err());
    }

    #[test]
    #[ignore = "requires the final signed package"]
    fn verify_packaged_release() {
        let path = std::env::var_os("WORKSPACE_TEST_PACKAGE").unwrap();
        let dir = Path::new(&path);
        let bin = verify_manifest(
            RELEASE_KEY,
            &fs::read(dir.join("release.json")).unwrap(),
            &fs::read(dir.join("release.sig")).unwrap(),
            env!("CARGO_PKG_VERSION"),
        )
        .unwrap();
        let exe = fs::read(dir.join(bin.file)).unwrap();
        assert_eq!(bin.size, exe.len());
        assert!(bin.sha256.eq_ignore_ascii_case(&checksum(&exe)));
    }

    #[test]
    fn fetch_and_validate_local_release() {
        let repo = tempfile::tempdir().unwrap();
        let dir = repo.path();
        git(dir, &["init", "-q"]).unwrap();
        let data = b"MZ-Test";
        fs::write(dir.join("WorkSpace.exe"), data).unwrap();
        let key = include_bytes!("../tests/fixtures/release-public.der");
        fs::write(
            dir.join("release.json"),
            include_bytes!("../tests/fixtures/release.json"),
        )
        .unwrap();
        fs::write(
            dir.join("release.sig"),
            include_bytes!("../tests/fixtures/release.sig"),
        )
        .unwrap();
        for mode in ["valid", "tampered", "unsigned"] {
            if mode == "unsigned" {
                fs::write(dir.join("release.sig"), b"").unwrap();
            }
            let valid = mode == "valid";
            let digest = if valid {
                checksum(data)
            } else {
                fs::write(dir.join("WorkSpace.exe"), b"MZ-Fake").unwrap();
                checksum(b"MZ-Fake")
            };
            fs::write(dir.join("SHA256"), digest).unwrap();
            git(
                dir,
                &[
                    "add",
                    "-f",
                    "WorkSpace.exe",
                    "SHA256",
                    "release.json",
                    "release.sig",
                ],
            )
            .unwrap();
            git(
                dir,
                &[
                    "-c",
                    "user.name=Test",
                    "-c",
                    "user.email=test@example.org",
                    "commit",
                    "--no-gpg-sign",
                    "-qm",
                    "release",
                ],
            )
            .unwrap();
            git(dir, &["tag", "-f", "portable-v1.0.1"]).unwrap();
            let source = dir.to_str().unwrap();
            let release = discover(source, &Version::new(1, 0, 0)).unwrap().unwrap();
            let tmp = tempfile::tempdir().unwrap();
            let result = download_signed(tmp.path(), source, &release, key);
            if valid {
                assert_eq!(result.unwrap(), data)
            } else if mode == "unsigned" {
                assert!(result.unwrap_err().contains("release.sig"))
            } else {
                assert!(result.unwrap_err().contains("SHA-256"))
            }
            let tmp = tempfile::tempdir().unwrap();
            let changed = Release {
                commit: "0".repeat(40),
                ..release
            };
            assert!(download(tmp.path(), source, &changed)
                .unwrap_err()
                .contains("Tag"));
        }
    }
    #[test]
    fn early_crash_restores_only_the_verified_pair() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("app.exe");
        fs::write(&exe, "new").unwrap();
        fs::write(exe.with_extension("exe.previous"), "old").unwrap();
        assert!(!restore_failed(&exe, &checksum(b"other"), &checksum(b"old")).unwrap());
        assert!(restore_failed(&exe, &checksum(b"new"), &checksum(b"old")).unwrap());
        assert_eq!(fs::read(exe).unwrap(), b"old");
    }
    #[test]
    fn failed_start_restores_previous_exe() {
        let dir = tempfile::tempdir().unwrap();
        let exe = dir.path().join("app");
        let staged = dir.path().join("stage");
        fs::write(&exe, "old").unwrap();
        fs::write(&staged, "new").unwrap();
        assert!(swap(&exe, &staged, &dir.path().join("previous"), |_| Err(
            std::io::ErrorKind::PermissionDenied.into()
        ))
        .is_err());
        assert_eq!(fs::read(exe).unwrap(), b"old");
    }
}
