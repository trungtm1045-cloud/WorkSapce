//! Separate Edge controller on the UI thread. Never register it as a Tauri webview.
use tauri::Manager;
#[cfg(windows)]
mod native {
    use std::{cell::RefCell, path::PathBuf};
    use tauri::Emitter;
    use webview2_com::{Microsoft::Web::WebView2::Win32::*, *};
    use windows::{
        core::{Interface, HSTRING, PCWSTR, PWSTR},
        Win32::Foundation::{HWND, RECT},
    };

    struct Pane {
        id: String,
        bounds: RECT,
        controller: Option<ICoreWebView2Controller>,
    }
    impl Drop for Pane {
        fn drop(&mut self) {
            if let Some(c) = self.controller.take() {
                unsafe {
                    let _ = c.Close();
                }
            }
        }
    }
    thread_local! {static PANE:RefCell<Option<Pane>>=const {RefCell::new(None)};}
    fn allowed(raw: &str) -> bool {
        let Ok(u) = tauri::Url::parse(raw) else {
            return false;
        };
        matches!(u.scheme(), "http" | "https")
            && u.username().is_empty()
            && u.password().is_none()
            && u.host_str().is_some_and(|host| {
                !matches!(
                    host.trim_end_matches('.'),
                    "tauri.localhost" | "ipc.localhost" | "asset.localhost"
                )
            })
    }
    fn current(id: &str) -> bool {
        PANE.with(|state| state.borrow().as_ref().is_some_and(|p| p.id == id))
    }
    fn failure(app: &tauri::AppHandle, id: &str) {
        if current(id) {
            let _ = app.emit_to("main", "studio-web-error", id);
        }
    }
    unsafe fn configure(
        c: ICoreWebView2Controller,
        id: &str,
        app: tauri::AppHandle,
        url: &str,
    ) -> windows::core::Result<()> {
        if !current(id) {
            return c.Close();
        }
        let view = c.CoreWebView2()?;
        let cfg = view.Settings()?;
        cfg.SetIsWebMessageEnabled(false)?;
        cfg.SetAreHostObjectsAllowed(false)?;
        cfg.SetAreDevToolsEnabled(false)?;
        cfg.SetAreDefaultContextMenusEnabled(false)?;
        cfg.SetAreDefaultScriptDialogsEnabled(false)?;
        let private = cfg.cast::<ICoreWebView2Settings4>()?;
        private.SetIsGeneralAutofillEnabled(false)?;
        private.SetIsPasswordAutosaveEnabled(false)?;
        let mut token = 0;
        view.add_PermissionRequested(
            &PermissionRequestedEventHandler::create(Box::new(|_, args| {
                if let Some(a) = args {
                    a.SetState(COREWEBVIEW2_PERMISSION_STATE_DENY)?
                }
                Ok(())
            })),
            &mut token,
        )?;
        view.add_NewWindowRequested(
            &NewWindowRequestedEventHandler::create(Box::new(|_, args| {
                if let Some(a) = args {
                    a.SetHandled(true)?
                }
                Ok(())
            })),
            &mut token,
        )?;
        view.cast::<ICoreWebView2_4>()?.add_DownloadStarting(
            &DownloadStartingEventHandler::create(Box::new(|_, args| {
                if let Some(a) = args {
                    a.SetCancel(true)?
                }
                Ok(())
            })),
            &mut token,
        )?;
        view.add_NavigationStarting(
            &NavigationStartingEventHandler::create(Box::new(|_, args| {
                if let Some(a) = args {
                    let mut ptr = PWSTR::null();
                    a.Uri(&mut ptr)?;
                    if !allowed(&take_pwstr(ptr)) {
                        a.SetCancel(true)?
                    }
                }
                Ok(())
            })),
            &mut token,
        )?;
        let key = id.to_owned();
        view.add_SourceChanged(
            &SourceChangedEventHandler::create(Box::new(move |view, _| {
                if let Some(v) = view {
                    let mut ptr = PWSTR::null();
                    v.Source(&mut ptr)?;
                    let source = take_pwstr(ptr);
                    if allowed(&source) {
                        let _ = app.emit_to("main", "studio-web-source", (&key, source));
                    }
                }
                Ok(())
            })),
            &mut token,
        )?;
        let bounds = PANE.with(|state| state.borrow().as_ref().map(|p| p.bounds));
        let Some(bounds) = bounds else {
            return c.Close();
        };
        c.SetBounds(bounds)?;
        c.SetIsVisible(true)?;
        view.Navigate(&HSTRING::from(url))?;
        PANE.with(|state| {
            if let Some(p) = state.borrow_mut().as_mut() {
                p.controller = Some(c)
            }
        });
        Ok(())
    }
    unsafe fn create(
        app: tauri::AppHandle,
        parent: HWND,
        dir: PathBuf,
        id: String,
        url: String,
    ) -> windows::core::Result<()> {
        let callback =
            CreateCoreWebView2EnvironmentCompletedHandler::create(Box::new(move |result, env| {
                if !current(&id) {
                    return Ok(());
                }
                let start = || -> windows::core::Result<()> {
                    result?;
                    let e = env
                        .ok_or_else(windows::core::Error::empty)?
                        .cast::<ICoreWebView2Environment10>()?;
                    let options = e.CreateCoreWebView2ControllerOptions()?;
                    options.SetIsInPrivateModeEnabled(true)?;
                    let key = id.clone();
                    let handle = app.clone();
                    let handler = CreateCoreWebView2ControllerCompletedHandler::create(Box::new(
                        move |result, controller| {
                            if let Some(c) = controller {
                                if result.is_err()
                                    || configure(c.clone(), &key, handle.clone(), &url).is_err()
                                {
                                    let _ = c.Close();
                                    failure(&handle, &key)
                                }
                            } else {
                                failure(&handle, &key)
                            }
                            Ok(())
                        },
                    ));
                    e.CreateCoreWebView2ControllerWithOptions(parent, &options, &handler)
                };
                if start().is_err() {
                    failure(&app, &id)
                }
                Ok(())
            }));
        CreateCoreWebView2EnvironmentWithOptions(
            PCWSTR::null(),
            &HSTRING::from(dir.as_os_str()),
            None,
            &callback,
        )
    }
    pub fn apply(
        app: tauri::AppHandle,
        parent: isize,
        dir: PathBuf,
        id: String,
        op: String,
        raw: String,
        b: [i32; 4],
    ) -> std::result::Result<(), String> {
        let bounds = RECT {
            left: b[0],
            top: b[1],
            right: b[2],
            bottom: b[3],
        };
        if matches!(op.as_str(), "open" | "resize")
            && (b[0] < 0
                || b[1] < 0
                || b[2] <= b[0]
                || b[3] <= b[1]
                || b[2] > 32768
                || b[3] > 32768)
        {
            return Err("bounds".into());
        }
        if matches!(op.as_str(), "open" | "navigate") && (!allowed(&raw) || raw.len() > 8192) {
            return Err("url".into());
        }
        if op == "open" {
            PANE.with(|state| {
                state.replace(Some(Pane {
                    id: id.clone(),
                    bounds,
                    controller: None,
                }))
            });
            return unsafe { create(app, HWND(parent as _), dir, id, raw) }
                .map_err(|_| "webview".into());
        }
        if !current(&id) {
            return Ok(());
        }
        if op == "close" {
            PANE.with(|state| state.take());
            return Ok(());
        }
        let ctl = PANE.with(|state| {
            state.borrow_mut().as_mut().and_then(|p| {
                if op == "resize" {
                    p.bounds = bounds
                }
                p.controller.clone()
            })
        });
        let Some(c) = ctl else {
            return if op == "resize" {
                Ok(())
            } else {
                Err("pending".into())
            };
        };
        unsafe {
            let v = c.CoreWebView2().map_err(|_| "webview")?;
            match op.as_str() {
                "back" => v.GoBack(),
                "forward" => v.GoForward(),
                "reload" => v.Reload(),
                "stop" => v.Stop(),
                "navigate" => v.Navigate(&HSTRING::from(raw)),
                "resize" => c.SetBounds(bounds),
                _ => return Err("invalid".into()),
            }
            .map_err(|_| "webview".into())
        }
    }
    #[cfg(test)]
    #[test]
    fn web_scope() {
        for url in [
            "file:///a",
            "javascript:alert(1)",
            "https://ipc.localhost/",
            "https://u:p@site.org",
            "http://tauri.localhost",
        ] {
            assert!(!allowed(url))
        }
        assert!(allowed("http://localhost:7019/swagger"));
    }
}
#[tauri::command(async)]
pub fn studio_web(
    window: tauri::WebviewWindow,
    id: String,
    op: String,
    url: String,
    bounds: [i32; 4],
) -> Result<(), String> {
    if window.label() != "main" || id.len() > 64 {
        return Err("denied".into());
    }
    #[cfg(windows)]
    {
        let app = window.app_handle().clone();
        let dir = app
            .path()
            .app_local_data_dir()
            .map_err(|_| "storage")?
            .join("studio-browser");
        let hwnd = window.hwnd().map_err(|_| "webview")?.0 as isize;
        let (tx, rx) = std::sync::mpsc::channel();
        window
            .run_on_main_thread(move || {
                let _ = tx.send(native::apply(app, hwnd, dir, id, op, url, bounds));
            })
            .map_err(|_| "webview")?;
        rx.recv_timeout(std::time::Duration::from_secs(5))
            .map_err(|_| "timeout")?
    }
    #[cfg(not(windows))]
    Err("Windows only".into())
}
