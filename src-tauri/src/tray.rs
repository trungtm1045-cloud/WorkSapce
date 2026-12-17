use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager,
};

static HIDE_ON_CLOSE: AtomicBool = AtomicBool::new(true);
static READY: AtomicBool = AtomicBool::new(false);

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

pub fn setup(app: &tauri::App) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "show-main", "Mở WorkSpace", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit-workspace", "Thoát WorkSpace", true, None::<&str>)?;
    let qr = MenuItem::with_id(app, "quick-qr", "Quick Share · Mã QR", true, None::<&str>)?;
    let files = MenuItem::with_id(
        app,
        "quick-files",
        "PhoneLink · Gửi tệp…",
        true,
        None::<&str>,
    )?;
    let dir = MenuItem::with_id(
        app,
        "quick-folder",
        "PhoneLink · Gửi thư mục…",
        true,
        None::<&str>,
    )?;
    let menu = Menu::with_items(app, &[&open, &qr, &files, &dir, &quit])?;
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
