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
    let result = hidden_command("git")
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
        .output()
        .map_err(|_| "Không mở được Git. Kiểm tra Git trong Environment Doctor.")?;
    if !result.status.success() {
        return Err("Không tải được bản phát hành. Kiểm tra mạng và quyền Git với trungtm1045-cloud/WorkSapce.".into());
    }
    Ok(result.stdout)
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
    Sha256::digest(data).iter().map(|b| format!("{b:02x}")).collect()
}

fn download(dir: &Path, source: &str, release: &Release) -> Result<Vec<u8>, String> {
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
    let size = git(dir, &["cat-file", "-s", "FETCH_HEAD:WorkSpace.exe"])?;
    let size = String::from_utf8_lossy(&size)
        .trim()
        .parse::<usize>()
        .unwrap_or(0);
    if !(2..=100 * 1024 * 1024).contains(&size) {
        return Err("Kích thước EXE không hợp lệ.".into());
    }
    let expected = git(dir, &["cat-file", "blob", "FETCH_HEAD:SHA256"])?;
    let bytes = git(dir, &["cat-file", "blob", "FETCH_HEAD:WorkSpace.exe"])?;
    if !bytes.starts_with(b"MZ")
        || bytes.len() != size
        || !checksum(&bytes)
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
    app: AppHandle,
    state: SState<'_>,
    pool: tauri::State<'_, database::Pool>,
    version: String,
    commit: String,
) -> Result<(), String> {
    let _lock = BUSY.try_lock().map_err(|_| "Đang cập nhật.")?;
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
    swap(&exe, &staged, &backup, |path| {
        Command::new(path).arg("--updated-from").arg(std::process::id().to_string()).spawn().map(|_| ())
    })?;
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
    fn fetch_and_validate_local_release() {
        let repo = tempfile::tempdir().unwrap();
        let dir = repo.path();
        git(dir, &["init", "-q"]).unwrap();
        let data = b"MZ-Test";
        fs::write(dir.join("WorkSpace.exe"), data).unwrap();
        for valid in [true, false] {
            let digest = if valid {
                checksum(data)
            } else {
                "bad".into()
            };
            fs::write(dir.join("SHA256"), digest).unwrap();
            git(dir, &["add", "-f", "WorkSpace.exe", "SHA256"]).unwrap();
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
            let result = download(tmp.path(), source, &release);
            if valid {
                assert_eq!(result.unwrap(), data)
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
