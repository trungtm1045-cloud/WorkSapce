//! Open provider-owned assistants inside isolated, ordinary browser profiles.
use serde_json::{json,Value};
use std::{env,ffi::OsString,path::{Path,PathBuf},process::Command};

#[derive(Clone,Copy,Debug,Eq,PartialEq)]
enum Provider { Dot, Duet, Spark, Muse, GrokBot }
impl Provider {
    fn parse(name:&str)->Result<Self,String> {
        match name {
            "dot"=>Ok(Self::Dot),"duet"=>Ok(Self::Duet),"spark"=>Ok(Self::Spark),
            "muse"=>Ok(Self::Muse),"grokbot"=>Ok(Self::GrokBot),_=>Err("invalid".into())
        }
    }
    fn key(self)->&'static str {
        match self {Self::Dot=>"dot",Self::Duet=>"duet",Self::Spark=>"spark",Self::Muse=>"muse",Self::GrokBot=>"grokbot"}
    }
    fn url(self)->&'static str {
        match self {
            Self::Dot=>"https://chatgpt.com/dots",
            Self::Duet=>"https://claude.ai/duet",
            Self::Spark=>"https://gemini.google.com/",
            Self::Muse=>"https://muse.ai/",
            Self::GrokBot=>"https://grok.com/product/bot",
        }
    }
}

fn uuid(input:&str)->Result<String,String>{
    let b=input.as_bytes();
    if b.len()!=36 || !b.iter().enumerate().all(|(i,c)| {
        if matches!(i,8|13|18|23){*c==b'-'} else {c.is_ascii_hexdigit()}
    }) {return Err("invalid".into());}
    Ok(input.to_ascii_lowercase())
}

#[derive(Clone,Copy,Debug,Eq,PartialEq)]
enum Browser { Chrome, Edge }
impl Browser {
    fn key(self)->&'static str {match self{Self::Chrome=>"chrome",Self::Edge=>"edge"}}
    fn relative(self)->&'static str {
        match self {
            Self::Chrome=>r"Google\Chrome\Application\chrome.exe",
            Self::Edge=>r"Microsoft\Edge\Application\msedge.exe"
        }
    }
}
fn local_path(path:&Path)->bool{
    if !path.is_absolute(){return false;}
    #[cfg(windows)]
    {
        use std::path::{Component,Prefix};
        matches!(path.components().next(),Some(Component::Prefix(p)) if matches!(p.kind(),Prefix::Disk(_)|Prefix::VerbatimDisk(_)))
    }
    #[cfg(not(windows))]
    {true}
}
fn browser_roots()->Vec<PathBuf>{
    ["ProgramFiles","ProgramFiles(x86)","ProgramW6432","LOCALAPPDATA"].iter()
        .filter_map(|k|env::var_os(k).map(PathBuf::from))
        .filter(|p|local_path(p)).collect()
}
fn find_browser(roots:&[PathBuf],preferred:Option<Browser>)->Option<(Browser,PathBuf)>{
    let order=if preferred==Some(Browser::Edge){[Browser::Edge,Browser::Chrome]}else{[Browser::Chrome,Browser::Edge]};
    for browser in order{
        for root in roots.iter().filter(|r|local_path(r)){
            let candidate=root.join(browser.relative());
            if !candidate.is_file(){continue;}
            let Ok(real)=candidate.canonicalize() else {continue;};
            if local_path(&real) && !real.ancestors().any(|dir|dir.join(".git").exists()){
                return Some((browser,real));
            }
        }
    }
    None
}
fn profile_base(root:&Path,provider:Provider,id:&str)->PathBuf{
    root.join("bot-profiles").join(provider.key()).join(id)
}
fn ensure_child(parent:&Path,name:&str)->Result<PathBuf,String> {
    let target=parent.join(name);
    match std::fs::create_dir(&target){
        Ok(())=>{},
        Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>{},
        Err(_)=>return Err("storage".into())
    }
    let meta=std::fs::symlink_metadata(&target).map_err(|_|"storage")?;
    #[cfg(windows)] {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes()&0x400!=0 {return Err("storage".into());}
    }
    if !meta.is_dir() || meta.file_type().is_symlink(){return Err("storage".into());}
    let real=target.canonicalize().map_err(|_|"storage")?;
    if real.parent()!=Some(parent){return Err("storage".into());}
    Ok(real)
}
fn ensure_profile(root:&Path,provider:Provider,id:&str,browser:Browser)->Result<PathBuf,String>{
    std::fs::create_dir_all(root).map_err(|_|"storage")?;
    let root=root.canonicalize().map_err(|_|"storage")?;
    let root=ensure_child(&root,"bot-profiles")?;
    let root=ensure_child(&root,provider.key())?;
    let root=ensure_child(&root,id)?;
    ensure_child(&root,browser.key())
}
fn browser_args(profile:&Path,url:&str)->Vec<OsString>{
    let mut data=OsString::from("--user-data-dir=");
    data.push(profile);
    vec![data,OsString::from("--new-window"),OsString::from(url)]
}

fn grok_link(bot:&str)->String{
    format!("grokbot://app/v1/prompt?id={bot}&text=")
}
#[cfg(windows)]
fn registered_grok_handler()->bool{
    use winreg::{RegKey,enums::HKEY_CLASSES_ROOT};
    let root=RegKey::predef(HKEY_CLASSES_ROOT);
    let Ok(key)=root.open_subkey("grokbot") else{return false;};
    // Registration is managed by OS/user. No credential or browser data reads.
    key.get_raw_value("URL Protocol").is_ok() && key.open_subkey(r"shell\open\command").is_ok()
}
#[cfg(windows)]
fn open_native(uri:&str)->bool{
    use std::os::windows::ffi::OsStrExt;
    #[link(name="shell32")]
    extern "system" {
        fn ShellExecuteW(hwnd:*mut core::ffi::c_void,operation:*const u16,file:*const u16,
            parameters:*const u16,directory:*const u16,show_cmd:i32)->*mut core::ffi::c_void;
    }
    let wide:Vec<u16>=std::ffi::OsStr::new(uri).encode_wide().chain(Some(0)).collect();
    unsafe{
        ShellExecuteW(std::ptr::null_mut(),std::ptr::null(),wide.as_ptr(),std::ptr::null(),std::ptr::null(),1) as usize>32
    }
}

pub fn open(name:&str,id:&str,bot_id:Option<&str>,root:&Path)->Result<Value,String>{
    let provider=Provider::parse(name)?;
    let id=uuid(id)?;
    let bot=bot_id.filter(|v|!v.is_empty()).map(uuid).transpose()?;
    if bot.is_some() && provider!=Provider::GrokBot{return Err("invalid".into());}
    #[cfg(windows)]
    if provider==Provider::GrokBot {
        if let Some(bot)=bot.as_deref(){
            if registered_grok_handler() && open_native(&grok_link(bot)){
                return Ok(json!({"opened":true,"mode":"nativeApp"}));
            }
        }
    }
    let base=profile_base(root,provider,&id);
    let preferred=if base.join("chrome").is_dir(){Some(Browser::Chrome)}
        else if base.join("edge").is_dir(){Some(Browser::Edge)}else{None};
    let (browser,exe)=find_browser(&browser_roots(),preferred).ok_or("missingBrowser")?;
    let dir=ensure_profile(root,provider,&id,browser)?;
    // Ordinary window allows OAuth, password manager and the browser security UI.
    // User signs in manually. No interception, CDP, browser storage access or prompts.
    Command::new(exe).args(browser_args(&dir,provider.url())).current_dir(&dir)
        .spawn().map_err(|_|"launch")?;
    Ok(json!({"opened":true,"mode":if provider==Provider::GrokBot {"setup"}else{"browserProfile"}}))
}

#[cfg(test)]
mod tests{
    use super::*;
    const ID:&str="52d48576-78b0-49cd-b02e-befddd968187";
    #[test]
    fn studio_bots_validation(){
        assert_eq!(uuid(&ID.to_uppercase()).unwrap(),ID);
        for bad in ["", "../x","52d48576-78b0-49cd-b02e-befddd96818&", "52d48576-78b0-49cd-b02e-befddd968187/"] {
            assert!(uuid(bad).is_err());
        }
        assert!(Provider::parse("https://bad.example").is_err());
        assert_eq!(Provider::Duet.url(),"https://claude.ai/duet");
        assert_eq!(grok_link(ID),format!("grokbot://app/v1/prompt?id={ID}&text="));
    }
    #[test]
    fn studio_bots_isolated_profile_and_browser_paths(){
        let t=tempfile::tempdir().unwrap();
        let root=t.path().join("AppData Different");
        let other="52d48576-78b0-49cd-b02e-befddd968188";
        let first=ensure_profile(&root,Provider::Dot,ID,Browser::Chrome).unwrap();
        let second=ensure_profile(&root,Provider::Dot,other,Browser::Chrome).unwrap();
        let third=ensure_profile(&root,Provider::Duet,ID,Browser::Chrome).unwrap();
        let fourth=ensure_profile(&root,Provider::Dot,ID,Browser::Edge).unwrap();
        assert_ne!(first,second);assert_ne!(first,third);assert_ne!(first,fourth);
        assert_eq!(first,ensure_profile(&root,Provider::Dot,ID,Browser::Chrome).unwrap());
        assert_eq!(browser_args(&first,Provider::Dot.url()).len(),3);
        let pf=t.path().join("Other Program Files");
        for kind in [Browser::Chrome,Browser::Edge] {
            let p=pf.join(kind.relative());std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p,b"fixture, never execute").unwrap();
        }
        assert_eq!(find_browser(&[pf.clone()],None).unwrap().0,Browser::Chrome);
        assert_eq!(find_browser(&[pf],Some(Browser::Edge)).unwrap().0,Browser::Edge);
    }
}
