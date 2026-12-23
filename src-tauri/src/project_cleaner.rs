use serde_json::{json, Value};
use std::{
    fs,
    os::windows::{ffi::OsStrExt, fs::MetadataExt},
    path::Path,
};

fn size(path: &Path) -> Option<u64> {
    let meta = fs::symlink_metadata(path).ok()?;
    if meta.file_attributes() & 0x400 != 0 || path.file_name()?.eq_ignore_ascii_case(".git") {
        return None;
    }
    if meta.is_file() {
        return Some(meta.len());
    }
    fs::read_dir(path)
        .ok()?
        .try_fold(0u64, |n, e| n.checked_add(size(&e.ok()?.path())?))
}
fn allowed(root: &Path) -> Vec<&'static str> {
    let mut dirs = vec![];
    if root.join("package.json").is_file() {
        dirs.extend(["node_modules", ".next"])
    }
    if root.join("Cargo.toml").is_file() {
        dirs.push("target")
    }
    if fs::read_dir(root).into_iter().flatten().flatten().any(|e| {
        matches!(
            e.path().extension().and_then(|v| v.to_str()),
            Some("csproj" | "fsproj" | "vbproj")
        )
    }) {
        dirs.extend(["bin", "obj"])
    }
    dirs
}
#[repr(C)]
struct Operation {
    window: isize,
    op: u32,
    from: *const u16,
    to: *const u16,
    flags: u16,
    aborted: i32,
    mapping: isize,
    title: *const u16,
}
#[link(name = "shell32")]
extern "system" {
    fn SHFileOperationW(op: *mut Operation) -> i32;
}
fn recycle(path: &Path) -> Result<(), String> {
    let name: Vec<_> = path.as_os_str().encode_wide().chain([0, 0]).collect();
    if name.len() > 260 {
        return Err("MAX_PATH".into());
    }
    let mut op = Operation {
        window: 0,
        op: 3,
        from: name.as_ptr(),
        to: std::ptr::null(),
        flags: 0x40,
        aborted: 0,
        mapping: 0,
        title: std::ptr::null(),
    };
    let code = unsafe { SHFileOperationW(&mut op) };
    if code != 0 || op.aborted != 0 {
        return Err(format!("Windows · {code}"));
    }
    Ok(())
}
#[tauri::command(async)]
pub fn project_cleaner(
    state: crate::SState<'_>,
    id: String,
    path: String,
    remove: Option<String>,
    expected: Option<u64>,
) -> Result<Value, String> {
    let root = Path::new(&path);
    if !root.is_absolute()
        || root.parent().is_none()
        || path.starts_with("\\\\")
        || root.ancestors().any(|p| {
            p.symlink_metadata()
                .map_or(true, |m| m.file_attributes() & 0x400 != 0)
        })
    {
        return Err("Invalid project path".into());
    }
    let mut rows = vec![];
    for name in allowed(root) {
        if remove.as_ref().is_some_and(|r| r != name) {
            continue;
        }
        let dir = root.join(name);
        if !dir.is_dir() || std::env::current_exe().is_ok_and(|exe| exe.starts_with(&dir)) {
            continue;
        }
        let Some(bytes) = size(&dir) else { continue };
        if remove.is_some() {
            let tracked = crate::hidden_command("git")
                .current_dir(root)
                .args(["ls-files", "--", name])
                .output()
                .map_err(|e| e.to_string())?;
            let ignored = crate::hidden_command("git")
                .current_dir(root)
                .args(["check-ignore", "-q", "--", name])
                .status()
                .map_err(|e| e.to_string())?;
            if !ignored.success()
                || !tracked.status.success()
                || !tracked.stdout.is_empty()
                || Some(bytes) != expected
            {
                return Err(
                    "Chỉ dọn thư mục không được Git theo dõi và chưa đổi dung lượng.".into(),
                );
            }
            let app = state.lock().map_err(|_| "state")?;
            if app.running.contains_key(&id) || app.external.contains_key(&id) {
                return Err("Project đang chạy".into());
            }
            drop(app);
            recycle(&dir)?;
            return Ok(json!(true));
        }
        rows.push(json!({"name":name,"bytes":bytes,"path":dir}))
    }
    if remove.is_some() {
        return Err("Invalid target".into());
    }
    Ok(json!(rows))
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn scan_only() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path();
        fs::create_dir(p.join("target")).unwrap();
        assert!(allowed(p).is_empty());
        fs::write(p.join("Cargo.toml"), "").unwrap();
        assert_eq!(allowed(p), ["target"]);
        fs::write(p.join("target/test"), "abc").unwrap();
        assert_eq!(size(&p.join("target")), Some(3));
        fs::create_dir(p.join("target/.git")).unwrap();
        assert!(size(&p.join("target")).is_none());
    }
}
