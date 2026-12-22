use std::{
    io,
    path::{Component, Path, PathBuf, Prefix},
    sync::Mutex,
};
use tauri::{AppHandle, Emitter, Manager};
use winreg::{enums::HKEY_CURRENT_USER, RegKey};

const VERB: &str = "com.modozu.workspace.PhoneLink";
const OWNER: &str = "WorkSpace-PhoneLink-v1";
const FLAG: &str = "--phonelink-send";

fn command(exe: &str) -> String {
    format!("\"{exe}\" {FLAG} \"%1\"")
}
fn keys() -> [String; 2] {
    ["*", "Directory"].map(|kind| format!(r"{kind}\shell\{VERB}"))
}

fn owned(root: &RegKey, path: &str) -> io::Result<bool> {
    match root.open_subkey(path) {
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(false),
        Err(e) => Err(e),
        Ok(k) if k.get_value::<String, _>("Owner").ok().as_deref() == Some(OWNER) => Ok(true),
        Ok(_) => Err(io::Error::other("Mục Explorer thuộc ứng dụng khác.")),
    }
}
fn configure(root: &RegKey, exe: &str, action: &str) -> io::Result<&'static str> {
    let paths = keys();
    let present = [owned(root, &paths[0])?, owned(root, &paths[1])?];
    let cmd = command(exe);
    if action == "enable" {
        for path in &paths {
            let (k, _) = root.create_subkey(path)?;
            k.set_value("Owner", &OWNER)?;
            k.set_value("", &crate::locale::text("Gửi đến PhoneLink", "Send to PhoneLink"))?;
            k.set_value("Icon", &format!("\"{exe}\",0"))?;
            k.set_value("MultiSelectModel", &"Document")?;
            k.create_subkey("command")?.0.set_value("", &cmd)?;
        }
    } else if action == "disable" {
        for (path, exists) in paths.iter().zip(present) {
            if exists {
                let child = format!(r"{path}\command");
                if root.open_subkey(&child).is_ok() {
                    root.delete_subkey(&child)?;
                }
                root.delete_subkey(path)?;
            }
        }
    }
    let mut count = 0;
    for path in &paths {
        if owned(root, path)? {
            count += 1;
            if root
                .open_subkey(format!(r"{path}\command"))
                .and_then(|k| k.get_value::<String, _>(""))
                .ok()
                .as_ref()
                != Some(&cmd)
            {
                return Ok("repair");
            }
        }
    }
    Ok(match count {
        0 => "off",
        2 => "on",
        _ => "repair",
    })
}

#[derive(Default, serde::Serialize)]
pub struct Inbox {
    paths: Vec<String>,
    qr: bool,
    overflow: bool,
}
impl Inbox {
    fn add(&mut self, paths: impl IntoIterator<Item = String>) {
        for p in paths {
            let path = Path::new(&p);
            let local = matches!(path.components().next(),Some(Component::Prefix(d)) if matches!(d.kind(),Prefix::Disk(_)));
            if !local
                || !path.is_absolute()
                || path.file_name().is_none()
                || p[2..].contains(':')
                || p.chars().any(|c| {
                    c.is_control() || matches!(c, '"' | '*' | '?' | '<' | '>' | '|' | '\u{fffd}')
                })
                || path.components().any(|c| c == Component::ParentDir)
            {
                self.overflow = true;
                continue;
            }
            if self.paths.contains(&p) {
                continue;
            }
            if self.paths.len() >= 50 {
                self.overflow = true;
                break;
            }
            self.paths.push(p)
        }
    }
    fn args(&mut self, args: Vec<String>) -> bool {
        if args.len() < 3 || args[1] != FLAG {
            return false;
        }
        self.add(args.into_iter().skip(2));
        true
    }
}
#[derive(Default)]
pub struct Pending(Mutex<Inbox>);
fn wake(app: &AppHandle) {
    crate::tray::restore(app);
    let _ = app.emit_to("main", "phone-quick-share", ());
}
pub fn startup(app: &AppHandle, args: Vec<String>) {
    let received = app.state::<Pending>().0.lock().unwrap().args(args);
    if received {
        wake(app)
    } else {
        crate::tray::restore(app)
    }
}
pub fn tray(app: &AppHandle, id: &str) {
    if id == "quick-qr" {
        app.state::<Pending>().0.lock().unwrap().qr = true;
        wake(app);
        return;
    }
    let folder = id == "quick-folder";
    let app = app.clone();
    tauri::async_runtime::spawn_blocking(move || {
        let dialog = rfd::FileDialog::new().set_title(crate::locale::text("PhoneLink · Chọn để xem trước", "PhoneLink · Select to preview"));
        let paths: Vec<PathBuf> = if folder {
            dialog.pick_folder().into_iter().collect()
        } else {
            dialog.pick_files().unwrap_or_default()
        };
        if paths.is_empty() {
            return;
        }
        app.state::<Pending>()
            .0
            .lock()
            .unwrap()
            .add(paths.into_iter().map(|p| p.to_string_lossy().into_owned()));
        wake(&app)
    });
}
#[tauri::command]
pub fn quick_share(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, Pending>,
    action: String,
) -> Result<serde_json::Value, String> {
    if window.label() != "main" {
        return Err("Chỉ dùng từ cửa sổ chính.".into());
    }
    if action == "take" {
        return Ok(serde_json::json!(std::mem::take(
            &mut *state.0.lock().unwrap()
        )));
    }
    if !matches!(action.as_str(), "status" | "enable" | "disable") {
        return Err("Thao tác không hợp lệ".into());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let root = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey_with_flags(
            r"Software\Classes",
            winreg::enums::KEY_READ
                | if action == "status" {
                    0
                } else {
                    winreg::enums::KEY_WRITE
                },
        )
        .map_err(|e| e.to_string())?;
    configure(
        &root,
        exe.to_str().ok_or("Đường dẫn EXE không hợp lệ")?,
        &action,
    )
    .map(Into::into)
    .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cold_and_warm_launch_queue() {
        let mut q = Inbox::default();
        let args = |arg: &str| vec!["WorkSpace.exe".into(), FLAG.into(), arg.into()];
        assert!(!q.args(vec!["app".into(), "--updated-from".into(), "123".into()]));
        let first = r"D:\Báo cáo\A & B (1).pdf";
        assert!(q.args(args(first)));
        assert!(q.args(args(first)));
        assert!(q.args(args(r"C:\Ảnh mới")));
        assert_eq!(q.paths, vec![first, r"C:\Ảnh mới"]);
        let prev = std::mem::take(&mut q);
        assert!(q.paths.is_empty() && !prev.overflow);
        for bad in [
            r"\\server\file",
            r"C:\",
            r"relative.txt",
            r"C:\..\file",
            r"C:\test:stream",
            "C:\\bad\nname",
            "--flag",
        ] {
            q.args(args(bad));
        }
        assert!(q.overflow && q.paths.is_empty());
        q.add((0..60).map(|i| format!(r"D:\test{i}")));
        assert_eq!(q.paths.len(), 50);
    }
    #[test]
    #[ignore = "writes only a disposable HKCU test subtree"]
    fn isolated_explorer_registration() {
        let hk = RegKey::predef(HKEY_CURRENT_USER);
        let key = format!(
            r"Software\WorkSpaceTests-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        );
        let (root, _) = hk.create_subkey(&key).unwrap();
        let exe = r"D:\Ứng dụng & Apps\WorkSpace.exe";
        assert_eq!(configure(&root, exe, "status").unwrap(), "off");
        assert_eq!(configure(&root, exe, "enable").unwrap(), "on");
        for path in keys() {
            let cmd: String = root
                .open_subkey(format!(r"{path}\command"))
                .unwrap()
                .get_value("")
                .unwrap();
            assert_eq!(
                cmd,
                "\"D:\\Ứng dụng & Apps\\WorkSpace.exe\" --phonelink-send \"%1\""
            );
        }
        assert_eq!(configure(&root, "new.exe", "status").unwrap(), "repair");
        assert_eq!(configure(&root, "new.exe", "enable").unwrap(), "on");
        assert_eq!(configure(&root, "new.exe", "disable").unwrap(), "off");
        let (foreign, _) = root.create_subkey(&keys()[0]).unwrap();
        foreign.set_value("Owner", &"other").unwrap();
        assert!(configure(&root, exe, "disable").is_err());
        assert!(configure(&root, exe, "enable").is_err());
        drop(foreign);
        root.delete_subkey(&keys()[0]).unwrap();
        for kind in ["*", "Directory"] {
            root.delete_subkey(format!(r"{kind}\shell")).unwrap();
            root.delete_subkey(kind).unwrap();
        }
        drop(root);
        hk.delete_subkey(key).unwrap();
    }
}
