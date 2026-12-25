//! Separate Edge controller on the UI thread. Never register it as a Tauri webview.
use tauri::Manager;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum BotProvider { Gpt, Claude, Gemini, Grok, DeepSeek, Muse }
impl BotProvider {
    fn parse(key:&str)->Result<Self,String> {
        match key {
            "gpt"=>Ok(Self::Gpt),"claude"=>Ok(Self::Claude),"gemini"=>Ok(Self::Gemini),
            "grok"=>Ok(Self::Grok),"deepseek"=>Ok(Self::DeepSeek),"muse"=>Ok(Self::Muse),
            _=>Err("invalid".into())
        }
    }
    fn key(self)->&'static str {
        match self {Self::Gpt=>"gpt",Self::Claude=>"claude",Self::Gemini=>"gemini",
            Self::Grok=>"grok",Self::DeepSeek=>"deepseek",Self::Muse=>"muse"}
    }
    fn url(self)->&'static str {
        match self {
            Self::Gpt=>"https://chatgpt.com/",
            Self::Claude=>"https://claude.ai/",
            Self::Gemini=>"https://gemini.google.com/",
            Self::Grok=>"https://grok.com/",
            Self::DeepSeek=>"https://chat.deepseek.com/",
            Self::Muse=>"https://muse.ai/",
        }
    }
}

#[cfg(windows)]
fn bot_directory(root:&std::path::Path,provider:BotProvider)->Result<std::path::PathBuf,String>{
    use std::os::windows::fs::MetadataExt;
    use std::path::{Path,PathBuf};
    fn child(parent:&Path,name:&str)->Result<PathBuf,String>{
        let dir=parent.join(name);
        match std::fs::create_dir(&dir){
            Ok(())=>{},
            Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>{},
            Err(_)=>return Err("storage".into())
        }
        let meta=std::fs::symlink_metadata(&dir).map_err(|_|"storage")?;
        if !meta.is_dir() || meta.file_type().is_symlink() || meta.file_attributes()&0x400!=0 {
            return Err("storage".into());
        }
        let real=dir.canonicalize().map_err(|_|"storage")?;
        if real.parent()!=Some(parent){return Err("storage".into());}
        Ok(real)
    }
    std::fs::create_dir_all(root).map_err(|_|"storage")?;
    let root=root.canonicalize().map_err(|_|"storage")?;
    let base=child(&root,"studio-bot-web")?;
    child(&base,provider.key())
}

#[cfg(windows)]
mod native {
    use super::BotProvider;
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
        persistent: bool,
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
    // Match complete DNS labels, never paths, URL parameters or substring matches.
    fn bot_host(provider:BotProvider,raw:&str)->Option<String>{
        if !allowed(raw){return None}
        let u=tauri::Url::parse(raw).ok()?;
        if u.scheme()!="https" || u.port().is_some(){return None}
        let host=u.host_str()?;
        let domains:&[&str]=match provider{
            BotProvider::Gpt=>&["chatgpt.com","auth.openai.com","auth0.openai.com","platform.openai.com"],
            BotProvider::Claude=>&["claude.ai","auth.anthropic.com","console.anthropic.com"],
            BotProvider::Gemini=>&["gemini.google.com","consent.google.com"],
            BotProvider::Grok=>&["grok.com","accounts.x.ai","x.com"],
            BotProvider::DeepSeek=>&["chat.deepseek.com","accounts.deepseek.com"],
            BotProvider::Muse=>&["muse.ai"],
        };
        let idp=matches!(host,"accounts.google.com"|"appleid.apple.com"|"account.apple.com"|"login.microsoftonline.com"|"login.live.com");
        (idp||domains.iter().any(|d|host==*d||host.strip_suffix(d).is_some_and(|prefix|prefix.ends_with('.')))).then(||host.to_owned())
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
        provider: Option<BotProvider>,
    ) -> windows::core::Result<()> {
        let persistent=provider.is_some();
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
        let popup_key=id.to_owned();
        let popup_app=app.clone();
        view.add_NewWindowRequested(
            &NewWindowRequestedEventHandler::create(Box::new(move |_, args| {
                if let Some(a) = args {
                    a.SetHandled(true)?;
                    if persistent && current(&popup_key) {
                        let _=popup_app.emit_to("main","studio-bot-web-popup",&popup_key);
                    }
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
        let nav_app=app.clone();let nav_id=id.to_owned();
        view.add_NavigationStarting(
            &NavigationStartingEventHandler::create(Box::new(move |_, args| {
                if let Some(a) = args {
                    let mut ptr = PWSTR::null();
                    a.Uri(&mut ptr)?;
                    let source=take_pwstr(ptr);
                    if let Some(bot)=provider {
                        if bot_host(bot,&source).is_none(){
                            a.SetCancel(true)?;
                            if current(&nav_id){let _=nav_app.emit_to("main","studio-bot-blocked",&nav_id);}
                        }
                    } else if !allowed(&source) {
                        a.SetCancel(true)?
                    }
                }
                Ok(())
            })),
            &mut token,
        )?;
        if let Some(bot)=provider {
            view.add_FrameNavigationStarting(
                &NavigationStartingEventHandler::create(Box::new(move |_,args| {
                    if let Some(a)=args {
                        let mut ptr=PWSTR::null();
                        a.Uri(&mut ptr)?;
                        let uri=take_pwstr(ptr);
                        if uri!="about:blank" && uri!="about:srcdoc" && bot_host(bot,&uri).is_none() && !matches!(tauri::Url::parse(&uri).ok().filter(|u|u.scheme()=="https"&&u.port().is_none()&&u.username().is_empty()&&u.password().is_none()).and_then(|u|u.host_str().map(String::from)).as_deref(),Some("challenges.cloudflare.com"|"www.google.com"|"www.recaptcha.net")){
                            a.SetCancel(true)?;
                        }
                    }
                    Ok(())
                })),
                &mut token,
            )?;
        }
        let key = id.to_owned();
        if let Some(bot)=provider {
            let origin_app=app.clone();let origin_key=id.to_owned();
            view.add_SourceChanged(&SourceChangedEventHandler::create(Box::new(move |view,_|{
                if let Some(v)=view {
                    let mut ptr=PWSTR::null();v.Source(&mut ptr)?;
                    if let Some(host)=bot_host(bot,&take_pwstr(ptr)){
                        let _=origin_app.emit_to("main","studio-bot-origin",(&origin_key,host));
                    }
                }
                Ok(())
            })),&mut token)?;
            let handle=app.clone();
            view.add_NavigationCompleted(
                &NavigationCompletedEventHandler::create(Box::new(move |_,args|{
                    if current(&key) {
                        if let Some(a)=args {
                            let mut ok=windows::core::BOOL(0);
                            a.IsSuccess(&mut ok)?;
                            if ok.as_bool(){
                                let _=handle.emit_to("main","studio-bot-web-ready",&key);
                            } else {
                                let mut status=COREWEBVIEW2_WEB_ERROR_STATUS_UNKNOWN;
                                a.WebErrorStatus(&mut status)?;
                                if status!=COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED {
                                    failure(&handle,&key);
                                }
                            }
                        }
                    }
                    Ok(())
                })),
                &mut token,
            )?;
        } else {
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
        }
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
        provider: Option<BotProvider>,
    ) -> windows::core::Result<()> {
        let persistent=provider.is_some();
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
                    options.SetIsInPrivateModeEnabled(!persistent)?;
                    let key = id.clone();
                    let handle = app.clone();
                    let handler = CreateCoreWebView2ControllerCompletedHandler::create(Box::new(
                        move |result, controller| {
                            if let Some(c) = controller {
                                if result.is_err()
                                    || configure(c.clone(), &key, handle.clone(), &url, provider).is_err()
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
        provider: Option<BotProvider>,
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
        let raw=if let Some(provider)=provider {
            if op!="open"{return Err("invalid".into());}
            provider.url().to_owned()
        }else{raw};
        if matches!(op.as_str(), "open" | "navigate") && (!allowed(&raw) || raw.len() > 8192) {
            return Err("url".into());
        }
        if op == "open" {
            let persistent=provider.is_some();
            if provider.is_some_and(|p|bot_host(p,&raw).is_none()){return Err("url".into());}
            PANE.with(|state| {
                state.replace(Some(Pane {
                    id: id.clone(),
                    bounds,
                    controller: None,
                    persistent,
                }))
            });
            return unsafe { create(app, HWND(parent as _), dir, id, raw, provider) }
                .map_err(|_| "webview".into());
        }
        if !current(&id) {
            return Ok(());
        }
        if op == "close" {
            PANE.with(|state| state.take());
            return Ok(());
        }
        if op=="navigate" && PANE.with(|state|state.borrow().as_ref().is_some_and(|p|p.persistent)){
            return Err("denied".into());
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
        let allowed_bot=|url:&str|bot_host(BotProvider::Gpt,url).is_some();
        for bad in ["https://chatgpt.com.example.org","https://claude.ai","https://evilchatgpt.com","https://chatgpt.com:8443","https://user@chatgpt.com"]{assert!(!allowed_bot(bad))}
        assert_eq!(bot_host(BotProvider::Gemini,"https://accounts.google.com/?code=test").as_deref(),Some("accounts.google.com"));
        assert!(!allowed_bot("http://chatgpt.com/"));
        assert!(!allowed_bot("https://127.0.0.1/"));
        assert!(!allowed_bot("https://foo.localhost/"));
        assert!(!allowed_bot("https://ipc.localhost/"));
        assert!(allowed_bot("https://accounts.google.com/"));
        assert!(allowed_bot("https://chatgpt.com/"));
    }
    #[cfg(test)]
    #[test]
    fn studio_bot_web_profile_isolation(){
        let temp=tempfile::tempdir().unwrap();
        let root=temp.path();
        let providers=[BotProvider::Gpt,BotProvider::Claude,BotProvider::Gemini,
            BotProvider::Grok,BotProvider::DeepSeek,BotProvider::Muse];
        let mut dirs=std::collections::HashSet::new();
        for provider in providers{
            assert_eq!(BotProvider::parse(provider.key()).unwrap(),provider);
            assert!(bot_host(provider,provider.url()).is_some());
            let dir=super::bot_directory(root,provider).unwrap();
            assert_eq!(super::bot_directory(root,provider).unwrap(),dir);
            assert!(dirs.insert(dir));
        }
        assert!(BotProvider::parse("../gpt").is_err());
    }
}
#[tauri::command(async)]
pub fn studio_web(
    window: tauri::WebviewWindow,
    id: String,
    op: String,
    url: String,
    bounds: [i32; 4],
    provider: Option<String>,
) -> Result<(), String> {
    if window.label() != "main" || id.len() > 64 {
        return Err("denied".into());
    }
    #[cfg(windows)]
    {
        let app = window.app_handle().clone();
        let provider=provider.as_deref().map(BotProvider::parse).transpose()?;
        if provider.is_some() && op!="open"{return Err("invalid".into());}
        let root=app.path().app_local_data_dir().map_err(|_| "storage")?;
        let dir=if let Some(provider)=provider{
            bot_directory(&root,provider)?
        }else{root.join("studio-browser")};
        let hwnd = window.hwnd().map_err(|_| "webview")?.0 as isize;
        let (tx, rx) = std::sync::mpsc::channel();
        window
            .run_on_main_thread(move || {
                let _ = tx.send(native::apply(app, hwnd, dir, id, op, url, bounds, provider));
            })
            .map_err(|_| "webview")?;
        rx.recv_timeout(std::time::Duration::from_secs(5))
            .map_err(|_| "timeout")?
    }
    #[cfg(not(windows))]
    Err("Windows only".into())
}
