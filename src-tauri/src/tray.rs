use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

static HIDE_ON_CLOSE: AtomicBool = AtomicBool::new(true);
static READY: AtomicBool = AtomicBool::new(false);

#[tauri::command]
pub fn startup_mode(enabled: Option<bool>) -> Result<bool, String> {
    #[cfg(windows)]
    return startup_registration(enabled).map_err(|e| format!("Không thể cập nhật cấu hình khởi động Windows: {e}"));
    #[cfg(not(windows))]
    {
        let _ = enabled;
        Ok(false)
    }
}

#[cfg(windows)]
fn startup_registration(enabled: Option<bool>) -> std::io::Result<bool> {
    use std::io::ErrorKind;
    use winreg::{enums::*, RegKey};
    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const NAME: &str = "WorkSpace (com.modozu.workspace)";
    let user = RegKey::predef(HKEY_CURRENT_USER);
    // Reading Settings must never create a key or require write access.
    if enabled == Some(true) {
        let path = std::env::current_exe()?;
        let path = path.to_str().ok_or(ErrorKind::InvalidData)?;
        let command = format!("\"{path}\"");
        if command.encode_utf16().count() >= 260 {
            return Err(std::io::Error::new(ErrorKind::InvalidInput, "Đường dẫn WorkSpace quá dài."));
        }
        user.create_subkey(RUN)?.0.set_value(NAME, &command)?;
        return Ok(true);
    }
    let access = if enabled.is_some() { KEY_SET_VALUE } else { KEY_QUERY_VALUE };
    let key = match user.open_subkey_with_flags(RUN, access) {
        Ok(key) => key,
        Err(e) if e.kind() == ErrorKind::NotFound => return Ok(false),
        Err(e) => return Err(e),
    };
    let result = if enabled == Some(false) {
        key.delete_value(NAME).map(|_| false)
    } else {
        key.get_value::<String, _>(NAME).map(|value| !value.is_empty())
    };
    match result {
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(false),
        other => other,
    }
}

pub fn restore(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let hidden = !win.is_visible().unwrap_or(false);
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        if hidden {
            let _ = win.emit("workspace-hidden", false);
        }
    }
}

fn menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let open = MenuItem::with_id(app, "show-main", crate::locale::text("Mở WorkSpace", "Open WorkSpace"), true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit-workspace", crate::locale::text("Thoát WorkSpace", "Quit WorkSpace"), true, None::<&str>)?;
    let qr = MenuItem::with_id(app, "quick-qr", crate::locale::text("Quick Share · Mã QR", "Quick Share · QR code"), true, None::<&str>)?;
    let files = MenuItem::with_id(
        app,
        "quick-files",
        crate::locale::text("PhoneLink · Gửi tệp…", "PhoneLink · Send files…"),
        true,
        None::<&str>,
    )?;
    let dir = MenuItem::with_id(
        app,
        "quick-folder",
        crate::locale::text("PhoneLink · Gửi thư mục…", "PhoneLink · Send folder…"),
        true,
        None::<&str>,
    )?;
    let power=MenuItem::with_id(app,"power-toggle",crate::locale::text("Bật / tắt PowerToy","Toggle PowerToy"),true,None::<&str>)?;
    let revoke=MenuItem::with_id(app,"away-stop",crate::locale::text("PhoneLink · Thu hồi truy cập khi vắng mặt","PhoneLink · Revoke away access"),true,None::<&str>)?;
    Menu::with_items(app, &[&open, &qr, &files, &dir, &revoke, &power, &quit])
}

pub fn refresh_language(app: &AppHandle) -> tauri::Result<()> {
    if let Some(tray) = app.tray_by_id("workspace") {
        tray.set_menu(Some(menu(app)?))?;
        tray.set_tooltip(Some(crate::locale::text("WorkSpace · Nhấp để mở, chuột phải để chia sẻ hoặc thoát", "WorkSpace · Click to open, right-click to share or quit")))?;
    }
    Ok(())
}

pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    let menu = menu(app.handle())?;
    let Some(icon) = app.default_window_icon() else {
        return Ok(());
    };
    TrayIconBuilder::with_id("workspace")
        .tooltip("WorkSpace · Nhấp để mở, chuột phải để chia sẻ hoặc thoát")
        .icon(icon.clone())
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "show-main" => restore(app),
            "away-stop" => app.state::<crate::phonelink::Link>().revoke_away(),
            "power-toggle" => {let _=app.emit_to("main","power-toggle",());},
            id @ ("quick-qr" | "quick-files" | "quick-folder") => crate::quick_share::tray(app, id),
            "quit-workspace" => {
                if READY.load(Ordering::Relaxed) && app.get_webview_window("main").is_some() {
                    let _ = app.emit_to("main", "quit-workspace", ());
                } else {
                    app.exit(0);
                }
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                restore(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

#[tauri::command]
pub fn background_mode(app: AppHandle, enabled: bool) -> bool {
    READY.store(true, Ordering::Relaxed);
    HIDE_ON_CLOSE.store(enabled, Ordering::Relaxed);
    app.tray_by_id("workspace").is_some()
}

#[tauri::command]
pub fn hide_to_tray(win: tauri::Window) -> bool {
    if win.label() != "main"
        || !HIDE_ON_CLOSE.load(Ordering::Relaxed)
        || win.app_handle().tray_by_id("workspace").is_none()
        || win.hide().is_err()
    {
        return false;
    }
    win.state::<crate::phonelink::Link>().revoke_away();
    let _ = win.emit("workspace-hidden", true);
    true
}

#[tauri::command]
pub fn restore_workspace(app: AppHandle) {
    restore(&app);
}

#[tauri::command]
pub fn quit_workspace(app: AppHandle) {
    app.exit(0);
}

// The portable updater launches its replacement just before the old app exits.
// Wait for that specific process to release the single-instance lock.
pub fn wait_for_update() {
    let mut args = std::env::args_os().skip(1);
    if args.next().as_deref() != Some(std::ffi::OsStr::new("--updated-from")) {
        return;
    }
    let Some(id) = args
        .next()
        .and_then(|s| s.to_string_lossy().parse::<u32>().ok())
    else {
        return;
    };
    let pid = sysinfo::Pid::from_u32(id);
    let mut system = sysinfo::System::new();
    for _ in 0..100 {
        if system.refresh_processes(sysinfo::ProcessesToUpdate::Some(&[pid]), true) == 0 {
            break;
        }
        std::thread::sleep(std::time::Duration::from_millis(100));
    }
}
