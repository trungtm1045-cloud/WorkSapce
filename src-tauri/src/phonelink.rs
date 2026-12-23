use mdns_sd::{ServiceDaemon, ServiceEvent, ServiceInfo};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    fs::File,
    io::{self, BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicUsize, Ordering::Relaxed},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tauri::Manager;
include!("phone_trust.rs");
include!("phone_library.rs");
include!("phone_transfer.rs");
include!("phone_pulse.rs");
include!("phone_notifications.rs");
include!("phone_events.rs");
include!("phone_dev.rs");
include!("phone_screen.rs");
include!("phone_pad.rs");
include!("phone_desktop.rs");
#[path="phone_away.rs"]
mod phone_away;
#[path="phone_projects.rs"]
mod phone_projects;
include!("phone_video.rs");
include!("phone_apk.rs");
const KIND: &str = "_phonelink._tcp.local.";
const MAX: u64 = 512 * 1024 * 1024;
const TTL: u64 = 900;
type Result<T> = std::result::Result<T, String>;
#[derive(Default)]
pub struct Link(Mutex<Option<Arc<Session>>>, AtomicBool);
#[derive(Default)]
struct Data {
    moves: u32,
    pad: PhonePad,
    desktop: DesktopView,
    away: phone_away::Lease,
    projects: phone_projects::Share,
    media_scope: String,
    media_cmd: Option<(Instant,String)>,
    catalog: Value,
    library_cmd: Value,
    library_started: Option<Instant>,
    web_uploads: std::collections::HashMap<String, (String,u64)>,
    clips: Vec<Value>,
    clip_version:u64,
    screen: Screen,
    dev_session: String,
    source: String,
    web: bool,
    build_event: Value,
    pulse: Pulse,
    center: NotificationState,
    stats: LinkStats,
    socket: String,
    revision: u64,
    sleep_request:Option<Instant>,
    last_sync: Option<Instant>,
    retry_until: Option<Instant>,
    signal: Option<Arc<dyn Fn(&str,u8) + Send + Sync>>,
    offers: Vec<Offer>,
    parts: Vec<Receipt>,
    canceled: Vec<String>,
    recovering: std::collections::HashSet<String>,
    writing: std::collections::HashSet<String>,
    last: Option<Instant>,
    trust: Option<Trust>,
    peer: String,
    code: String,
    key: String,
    approved: bool,
    outgoing: String,
    incoming: String,
    file: Option<(File, String, u64)>,
    pending: usize,
    received: Vec<String>,
    bytes: u64,
}
struct Session {
    persistent: AtomicBool,
    #[cfg(test)]
    cert: rustls::pki_types::CertificateDer<'static>,
    start: Instant,
    stop: AtomicBool,
    count: AtomicUsize,
    url: String,
    qr: String,
    token: String,
    fp: String,
    folder: PathBuf,
    data: Mutex<Data>,
}
impl Link {
    pub(crate) fn revoke_away(&self){
        if let Some(s)=self.0.lock().unwrap().as_ref(){phone_away::revoke(&mut s.data.lock().unwrap());}
    }
    pub(crate) fn begin_update(&self) -> Result<()> {
        let slot = self.0.lock().unwrap();
        if slot.as_ref().is_some_and(|s| s.active()) || self.1.swap(true, Relaxed) {
            return Err("Đóng phiên PhoneLink trước khi cập nhật.".into());
        }
        Ok(())
    }
    pub(crate) fn abort_update(&self) {
        self.1.store(false, Relaxed);
    }
    pub(crate) fn open(&self) -> bool {
        self.0.lock().unwrap().as_ref().is_some_and(|s| s.active())
    }
}
impl Data {
    fn expire_library(&mut self) {
        if self.library_started.is_some_and(|t| t.elapsed() >= Duration::from_secs(45)) {
            self.library_cmd = Value::Null;
            self.library_started = None;
        }
    }
    fn stop_interactive(&mut self) {
        self.projects=Default::default();
        self.screen = Screen::default();
        self.pad = PhonePad::default();
        self.desktop = DesktopView::default();
        self.sleep_request = None;
        self.media_cmd = None;
        self.center.cancel();
        self.revision += 1;
    }
    fn reset_peer_state(&mut self) {
        self.stop_interactive();
        self.media_scope.clear();
        self.catalog = Value::Null;
        self.library_cmd = Value::Null;
    }
    fn live_mode(&self) -> &'static str {
        if self.screen.expired() { "" }
        else if self.screen.ticket.is_empty() { "waiting" }
        else if self.screen.studio { "studio" }
        else if self.screen.epoch != 0 { "control" }
        else { "screen" }
    }
}
fn secret() -> String {
    format!("{:032x}", rand::random::<u128>())
}
impl Session {
    fn active(&self) -> bool {
        !self.stop.load(Relaxed)
            && (self.persistent.load(Relaxed) || self.start.elapsed().as_secs() < TTL)
    }
    fn view(&self) -> Value {
        let mut d = self.data.lock().unwrap();
        d.expire_library();
        let (connection,age)=presence(&d);
        json!({"liveMode":d.live_mode(),"desktop":d.desktop.info(),"away":d.away.info(),"receivedBytes":d.bytes,"pad":d.pad.view(),"replyStatus":d.center.status(),"catalogId":d.catalog["id"],"mediaEnabled":!d.media_scope.is_empty(),"libraryBusy":!d.library_cmd.is_null(),"clipsId":d.clip_version,"stats":d.stats.view(!d.socket.is_empty()),"connection":connection,"lastSeenSeconds":age,"session":d.dev_session,"pulse":d.pulse.view(),"offers":offers(&d),"uploads":unfinished(&d),"android":d.trust.as_ref().map(Trust::public),"online":matches!(connection,"online"|"sleeping"),"moves":d.moves,"url":d.trust.as_ref().map(|t|format!("https://{}:{}",t.ip,t.port)).unwrap_or_else(||self.url.clone()),"qr":if d.peer.is_empty()&&!d.approved{&self.qr}else{""},"fingerprint":self.fp,"remaining":TTL.saturating_sub(self.start.elapsed().as_secs()),"peer":d.peer,"code":d.code,"approved":d.approved,"file":d.file.as_ref().map(|x|&x.1),"incoming":d.incoming,"received":d.received,"folder":self.folder})
    }
}
fn overlay(ip:std::net::Ipv4Addr)->bool{
    let [a,b,_,_]=ip.octets();
    a==100&&(64..=127).contains(&b)
}
fn vpn_routes()->Value{
    let mut names=std::collections::BTreeMap::new();
    for a in if_addrs::get_if_addrs().unwrap_or_default(){
        if let std::net::IpAddr::V4(ip)=a.ip(){
            if overlay(ip){names.insert(ip.to_string(),a.name);}
        }
    }
    json!(names)
}
#[test]
fn vpn_bounds(){
    for (ip,ok) in [("100.63.255.255",false),("100.64.0.1",true),("100.127.255.254",true),("100.128.0.0",false),("8.8.8.8",false)]{
        assert_eq!(overlay(ip.parse().unwrap()),ok);
    }
}
fn lan_routes() -> Vec<(String,String)> {
    if_addrs::get_if_addrs().unwrap_or_default().into_iter().filter_map(|a|match a.ip(){
        std::net::IpAddr::V4(ip) if ip.is_private()=>Some((ip.to_string(),a.name)),
        _=>None
    }).collect()
}
fn preferred_ip(t:&Trust, routes:&[(String,String)]) -> Option<String> {
    let mut candidates=routes.iter().filter(|(_,name)|t.adapter.is_empty() || name==&t.adapter);
    if candidates.clone().any(|(ip,_)|ip==&t.ip){return Some(t.ip.clone())}
    if t.adapter.is_empty()||t.ios||!(t.enabled||t.auto_lan()){return None}
    let first=candidates.next()?;
    candidates.next().is_none().then(||first.0.clone())
}
#[test]
fn reconnect_stays_on_selected_adapter(){
    let mut t=Trust{enabled:true,adapter:"wifi".into(),ip:"192.168.0.1".into(),..Default::default()};
    let mut r=vec![("10.0.0.1".into(),"vpn".into())];
    assert_eq!(preferred_ip(&t,&r),None);
    r.push(("192.168.0.2".into(),"wifi".into()));
    assert_eq!(preferred_ip(&t,&r).as_deref(),Some("192.168.0.2"));
    t.enabled=false;assert_eq!(preferred_ip(&t,&r),None);t.enabled=true;
    r.push(("192.168.0.3".into(),"wifi".into()));
    assert_eq!(preferred_ip(&t,&r),None);
    r.push((t.ip.clone(),"wifi".into()));
    assert_eq!(preferred_ip(&t,&r),Some(t.ip));
}
fn addresses() -> Vec<String> {
    let mut ips = vec![];
    for a in if_addrs::get_if_addrs().unwrap_or_default() {
        if let std::net::IpAddr::V4(ip) = a.ip() {
            if ip.is_private() {
                ips.push(ip.to_string())
            }
        }
    }
    ips.sort();
    ips.dedup();
    ips
}
fn discover() -> Result<Value> {
    let daemon = ServiceDaemon::new().map_err(|e| e.to_string())?;
    let rx = daemon.browse(KIND).map_err(|e| e.to_string())?;
    let start = Instant::now();
    let mut found = std::collections::BTreeMap::new();
    while start.elapsed() < Duration::from_secs(3) {
        if let Ok(ServiceEvent::ServiceResolved(i)) = rx.recv_timeout(Duration::from_millis(150)) {
            for ip in i.get_addresses_v4() {
                if ip.is_private() {
                    found.insert(
                        format!("{}:{}", ip, i.get_port()),
                        i.get_fullname().split('.').next().unwrap_or("").to_string(),
                    );
                }
            }
        }
    }
    let _ = daemon.shutdown();
    Ok(json!(found))
}
#[tauri::command]
pub async fn phone(
    window: tauri::WebviewWindow,
    app: tauri::AppHandle,
    state: tauri::State<'_, Link>,
    action: String,
    value: Option<String>,
) -> Result<Value> {
    if window.label() != "main" { return Err("Chỉ cửa sổ chính được quản lý PhoneLink.".into()); }
    phone_action(app,state,action,value).await
}
pub(crate) async fn phone_action(
    app: tauri::AppHandle,
    state: tauri::State<'_, Link>,
    action: String,
    value: Option<String>,
) -> Result<Value> {
    let v = value.unwrap_or_default();
    if action == "scan" {
        return tauri::async_runtime::spawn_blocking(discover)
            .await
            .map_err(|e| e.to_string())?;
    }
    if action=="adapters" {
        let mut names=std::collections::BTreeMap::new();
        for a in if_addrs::get_if_addrs().unwrap_or_default(){
            if let std::net::IpAddr::V4(ip)=a.ip(){
                if ip.is_private(){names.insert(ip.to_string(),a.name);}
            }
        }
        return Ok(json!(names))
    }
    if action=="vpn_routes"{return Ok(vpn_routes())}
    if action == "ips" {
        return Ok(json!(addresses()));
    }
    let path = app
        .path()
        .app_local_data_dir()
        .map_err(|e| e.to_string())?
        .join("android-pair.dpapi");
    let current = {
        let mut slot = state.0.lock().unwrap();
        if matches!(action.as_str(),"profiles"|"choose_device"|"edit_device"){
            if slot.is_some()&&action!="profiles"{return Err("Đóng phiên trước khi đổi thiết bị".into())}
            return profiles_action(&path,&action,&v);
        }
        if action=="privacy"||action=="erase_audit" {
            let mut t=Trust::load(&path)?.ok_or("Chưa ghép thiết bị")?;
            let args:Value=serde_json::from_str(&v).map_err(|_|"Thiếu hồ sơ")?;
            if args["id"]!=t.id(){return Err("Thiết bị đã đổi".into())}
            if action=="erase_audit"{
                t.audit.clear();t.save(&path)?;
                if let Some(s)=slot.as_ref(){
                    if let Some(p)=s.data.lock().unwrap().trust.as_mut().filter(|p|p.id()==t.id()){p.audit.clear();}
                }
            }else{
                if let Some(s)=slot.as_ref(){
                    let d=s.data.lock().unwrap();
                    if !d.approved||d.trust.as_ref().map(Trust::id)!=Some(t.id())||args["session"]!=d.dev_session{
                        return Err("Phiên đã thay đổi, mở lại trung tâm quyền.".into())
                    }
                }
                t.privacy(&args)?;t.save(&path)?;
                if let Some(old)=slot.take(){old.stop.store(true,Relaxed);}
            }
            return Ok(t.public())
        }
        if action == "trusted" {
            return Ok(Trust::load(&path)?
                .map(|t| t.public())
                .unwrap_or(Value::Null));
        }
        if action == "revoke" {
            if slot
                .as_ref()
                .is_some_and(|s| s.data.lock().unwrap().trust.is_some())
            {
                if let Some(old) = slot.take() {
                    old.stop.store(true, Relaxed);
                }
            }
            if let Some(t)=Trust::load(&path)?{t.forget(&path)?;}
            return Ok(Value::Null);
        }
        if action == "stop" && slot.as_ref().is_some_and(|s| s.persistent.load(Relaxed)) {
            if let Some(mut t) = Trust::load(&path)? {
                t.remember_lan_choice();
                if t.enabled {t.log("Đóng phiên");}
                t.enabled = false;
                t.save(&path)?;
            }
        }
        if slot
            .as_ref()
            .is_some_and(|s| !s.active() || action == "stop")
        {
            if let Some(old) = slot.take() {
                old.stop.store(true, Relaxed)
            }
        }
        if matches!(action.as_str(), "start" | "pair" | "resume" | "restore" | "vpn") {
            if state.1.load(Relaxed) {
                return Err("Đang cập nhật WorkSpace. Hãy mở lại phiên sau khi hoàn tất.".into());
            }
            let saved = Trust::load(&path)?;
            if action == "restore" && (slot.is_some() || !saved.as_ref().is_some_and(Trust::auto_lan))
            {
                return Ok(Value::Null);
            }

            let v = if action == "restore" {
                preferred_ip(saved.as_ref().unwrap(),&lan_routes()).ok_or("Chờ card mạng đã ghép")?
            } else {
                v.clone()
            };
            if slot.is_some() {
                return Err("Hãy đóng phiên cũ trước.".into());
            }
            if action=="vpn"{
                if vpn_routes()[v.as_str()].is_null() || !saved.as_ref().is_some_and(|t|!t.ios&&!t.digest.is_empty()){
                    return Err("Chọn IPv4 VPN đang hoạt động và ghép Android qua LAN trước.".into())
                }
            }else if !addresses().contains(&v) {
                return Err("Chọn IPv4 nội bộ đang hoạt động.".into());
            }
            let dir = app
                .path()
                .download_dir()
                .map_err(|e| e.to_string())?
                .join("WorkSpace PhoneLink");
            let trust = match action.as_str() {
                "pair" => Some(Trust::default()),
                "resume" | "restore" | "vpn" => {
                    let mut t=saved.ok_or("Chưa ghép điện thoại")?;
                    t.log(if action=="vpn"{"Mở phiên qua VPN"}else if action=="resume"{"Mở phiên"}else{"Tự mở lại phiên"});
                    Some(t)
                },
                _ => None,
            };
            let session = launch(&v, dir, trust)?;
            if session.persistent.load(Relaxed) {
                if let Err(e) = session
                    .data
                    .lock()
                    .unwrap()
                    .trust
                    .as_ref()
                    .unwrap()
                    .save(&path)
                {
                    session.stop.store(true, Relaxed);
                    return Err(e);
                }
            }
            let handle = app.clone();
            session.data.lock().unwrap().signal = Some(Arc::new(move |kind,level| {
                use tauri::Emitter;
                let _ = handle.emit("phonelink-alert", json!({"kind":kind,"level":level}));
            }));
            *slot = Some(session);
        }
        slot.clone()
    };
    let Some(s) = current else {
        if matches!(action.as_str(),"quick_offer"|"drop"|"apk_send"){return Err("Phiên đã đóng. Hãy kết nối lại.".into())}
        return Ok(Value::Null);
    };
    if action.starts_with("projects_"){return Ok(phone_projects::command(&s,&action,&v))}
    if action.starts_with("away_"){
        if matches!(action.as_str(),"away_arm"|"away_tick") && !app.get_webview_window("main").is_some_and(|w|w.is_visible().unwrap_or(false)){
            phone_away::revoke(&mut s.data.lock().unwrap());
            return Ok(json!(false))
        }
        let result=phone_away::command(&s,&action,&v);
        if action=="away_arm" && result==true {
            let owner=s.clone();
            thread::spawn(move||{
                let mut previous=0;
                loop{
                    let status={
                        let d=owner.data.lock().unwrap();
                        if !owner.active()||!d.away.active(){0}
                        else if d.desktop.away&&d.desktop.valid()&&d.desktop.reader{2}else{1}
                    };
                    if status!=previous||status==0{
                        if let Some(tray)=app.tray_by_id("workspace"){
                            let _=tray.set_tooltip(Some(match status{1=>"WorkSpace · Remote Desktop · ON",2=>"WorkSpace · Remote Desktop · LIVE",_=>"WorkSpace"}));
                        }
                        previous=status;
                    }
                    if status==0{break}
                    thread::sleep(Duration::from_millis(500));
                }
            });
        }
        return Ok(result)
    }
    if action.starts_with("desktop_"){return desktop_command(&s,&action,&v)}
    if action=="stop_live" {
        let mut d=s.data.lock().unwrap();
        if !d.approved || v.is_empty() || d.dev_session!=v {return Err("Phiên đã thay đổi.".into())}
        phone_away::revoke(&mut d);
        d.stop_interactive();
    }
    if matches!(action.as_str(),"pad_allow"|"pad_stop"|"pad_alive"){
        let mut d=s.data.lock().unwrap();
        if !s.active()||!pad_allowed(&d)||!d.pad.command(&action,&v){return Err("Yêu cầu điều khiển đã hết hạn.".into())}
        if action!="pad_alive"{d.revision+=1;}
        return Ok(Value::Null)
    }
    if action=="screen"||action=="studio" { return open_screen(app,s,action=="studio"); }
    match action.as_str() {
        "media"|"pin_clip"|"clips"|"library"|"browse"|"forget_clips"|"clip_image"|"read_image"=>return library_action(&s,&action,&v),
        "standby"=>{
            let mut d=s.data.lock().unwrap();
            if !d.approved || !d.pulse.fresh() || !d.pulse.remote || d.socket.is_empty() || d.pulse.standby || d.dev_session!=v {
                return Err("Mở PhoneLink và cho phép màn hình chờ trên điện thoại.".into())
            }
            d.sleep_request=Some(Instant::now());
        }
        "wallpaper"=>{
            let owner=s.clone();
            tauri::async_runtime::spawn_blocking(move||{
                {
                    let d=owner.data.lock().unwrap();
                    if !d.approved||!d.trust.as_ref().is_some_and(|t|t.files&&!t.ios){return Err("Cần quyền tệp Android".to_string())}
                }
                if let Some(path)=rfd::FileDialog::new().add_filter("Ảnh",&["jpg","jpeg","png","webp"]).pick_file(){
                    if path.metadata().map_err(|e|e.to_string())?.len()>12*1024*1024{return Err("Ảnh tối đa 12 MiB".into())}
                    enqueue(&owner,vec![path])?;
                }
                Ok(())
            }).await.map_err(|e|e.to_string())??;
        }
        "reply"=>queue_reply(&mut s.data.lock().unwrap(),&v)?,
        "notifications" => {
            let slot = state.0.lock().unwrap();
            if !slot
                .as_ref()
                .is_some_and(|x| Arc::ptr_eq(x, &s) && x.active())
            {
                return Err("Phiên đã đóng".into());
            }
            let mut d = s.data.lock().unwrap();
            if !d.approved {
                return Err("Chưa duyệt thiết bị".into());
            }
            let mut t = d.trust.clone().ok_or("Chỉ hỗ trợ Android")?;
            if t.ios { return Err("Thông báo iOS chỉ hỗ trợ thử nghiệm ANCS riêng.".into()); }
            t.notifications = v == "on";
            t.log(if t.notifications{"Bật nhận thông báo"}else{"Tắt nhận thông báo"});
            t.save(&path)?;
            d.trust = Some(t);
            d.revision+=1;
            d.pulse.enabled = false;
            d.pulse.alerts.clear();
            d.center.cancel();
        }
        "approve" => {
            let slot = state.0.lock().unwrap();
            if !slot
                .as_ref()
                .is_some_and(|x| Arc::ptr_eq(x, &s) && x.active())
            {
                return Err("Phiên đã đóng.".into());
            }
            let (v, permissions) = v.split_once(':').unwrap_or((&v, ""));
            let mut d = s.data.lock().unwrap();
            if v.is_empty() || d.code != v {
                return Err("Mã đã thay đổi.".into());
            }
            if d.approved {
                return Err("Đã duyệt".into());
            }
            if let Some(t) = d.trust.as_mut() {
                t.text = permissions.contains('t');
                t.files = permissions.contains('f');
                if !t.text && !t.files {
                    return Err("Chọn ít nhất một quyền.".into());
                }
                t.keep_previous(Trust::load(&path)?)?;
                t.log("Đã ghép thiết bị");
                t.save(&path)?;
                s.persistent.store(true, Relaxed);
            }
            d.approved = true
        }
        "dev_share" | "dev_event" => {
            dev_update(&s, &action, &v)?;
            return Ok(json!(true));
        }
        "dev_port" => {
            let ip = s
                .data
                .lock()
                .unwrap()
                .trust
                .as_ref()
                .filter(|t| t.text)
                .ok_or("Cần quyền văn bản")?
                .ip
                .clone();
            let port = v.parse::<u16>().map_err(|_| "Cổng không hợp lệ")?;
            tauri::async_runtime::spawn_blocking(move || checked_port(&ip, port))
                .await
                .map_err(|e| e.to_string())??;
            return Ok(json!(true));
        }
        "dev_files" => {
            let msg: Value = serde_json::from_str(&v).map_err(|_| "Thiếu project")?;
            {
                let d = s.data.lock().unwrap();
                if !d.approved
                    || !d.trust.as_ref().is_some_and(|t| t.files)
                    || msg["session"] != d.dev_session
                {
                    return Err("Thiếu quyền file hoặc phiên đã đổi".into());
                }
            }
            let root = msg["root"].as_str().ok_or("Thiếu thư mục")?.to_owned();
            let owner = s.clone();
            return tauri::async_runtime::spawn_blocking(move || {
                let paths = rfd::FileDialog::new()
                    .set_title(crate::locale::text("Chọn file để gửi sang điện thoại", "Choose files to send to phone"))
                    .set_directory(&root)
                    .pick_files()
                    .unwrap_or_default();
                let selected = dev_files(&root, paths)?;
                let count = selected.len();
                enqueue(&owner, selected)?;
                Ok(json!(count))
            })
            .await
            .map_err(|e| e.to_string())?;
        }
        "send" => {
            if v.len() > 65536 {
                return Err("Tối đa 64 KiB văn bản.".into());
            }
            let mut d = s.data.lock().unwrap();
            if !d.approved||d.trust.as_ref().is_some_and(|t|!t.text){return Err("Cần quyền văn bản".into())}
            d.web = false;
            d.source.clear();
            d.revision+=1;
            remember_clip(&mut d,"pc",&v);
            d.outgoing = v
        }
        "clear" => {
            let mut d = s.data.lock().unwrap();
            d.file = None;
            d.offers.clear();d.revision+=1;
        }
        "remove" => {let mut d=s.data.lock().unwrap();d.offers.retain(|x| x.id != v);d.revision+=1;},
        "cancel" => cancel_part(&mut s.data.lock().unwrap(), &v),
        "apk_send" => {
            let owner=s.clone();
            tauri::async_runtime::spawn_blocking(move||offer_apk(&owner,&v)).await.map_err(|e|e.to_string())??;
        }
        "quick_offer" => {
            let payload:Value=serde_json::from_str(&v).map_err(|e|e.to_string())?;
            let file=PathBuf::from(payload["path"].as_str().ok_or("Thiếu đường dẫn")?);
            let owner=s.clone();
            tauri::async_runtime::spawn_blocking(move||{
                let valid=|d:&Data|owner.active()&&d.approved&&d.trust.is_none()&&payload["session"]==d.dev_session&&payload["peer"]==d.peer;
                if !valid(&owner.data.lock().unwrap()){return Err("Phiên QR đã đổi".to_string())}
                let offer=prepare(file,MAX).map_err(|e|e.to_string())?;
                let mut d=owner.data.lock().unwrap();
                if !valid(&d){return Err("Phiên QR đã đổi".to_string())}
                d.file=Some((offer.file,offer.name,offer.size));
                Ok(())
            }).await.map_err(|e|e.to_string())??;
        }
        "multi" | "directory" | "drop" => {
            if !s
                .data
                .lock()
                .unwrap()
                .trust
                .as_ref()
                .is_some_and(|t| t.files)
            {
                return Err("Chưa cấp quyền file".into());
            }
            let owner = s.clone();
            tauri::async_runtime::spawn_blocking(move || {
                let paths = match action.as_str() {
                    "multi" => rfd::FileDialog::new().pick_files().unwrap_or_default(),
                    "directory" => rfd::FileDialog::new().pick_folder().into_iter().collect(),
                    _ => {
                        let payload:Value=serde_json::from_str(&v).map_err(|e|e.to_string())?;
                        let d=owner.data.lock().unwrap();
                        if !d.approved||!d.trust.as_ref().is_some_and(|t|t.files&&!t.ios)||payload["session"]!=d.dev_session{
                            return Err("Phiên đã thay đổi. Hãy thả lại tệp.".to_string())
                        }
                        serde_json::from_value::<Vec<PathBuf>>(payload["paths"].clone()).map_err(|e|e.to_string())?
                    },
                };
                enqueue(&owner, paths)
            })
            .await
            .map_err(|e| e.to_string())??;
        }
        "pick" => {
            let path = tauri::async_runtime::spawn_blocking(|| rfd::FileDialog::new().pick_file())
                .await
                .map_err(|e| e.to_string())?;
            if let Some(p) = path {
                let f = File::open(&p).map_err(|e| e.to_string())?;
                let m = f.metadata().map_err(|e| e.to_string())?;
                if !m.is_file() || m.len() > MAX {
                    return Err("Chọn file tối đa 512 MiB.".into());
                }
                s.data.lock().unwrap().file = Some((
                    f,
                    p.file_name()
                        .unwrap_or_default()
                        .to_string_lossy()
                        .into_owned(),
                    m.len(),
                ));
            }
        }
        _ => (),
    }
    Ok(if s.active() { s.view() } else { Value::Null })
}
#[cfg(test)]
fn start(ip: &str, folder: PathBuf) -> Result<Arc<Session>> {
    launch(ip, folder, None)
}
fn launch(ip: &str, folder: PathBuf, mut trust: Option<Trust>) -> Result<Arc<Session>> {
    // Keep the last successful VPN port separate from LAN, even after fallback bind.
    let port = trust.as_ref().map_or(0, |t| {
        if ip.parse().is_ok_and(overlay) {
            if let Some((host, port)) = &t.vpn_endpoint {
                if host == ip { return *port; }
            }
        }
        t.port
    });
    let mut listener = TcpListener::bind((ip, port))
        .or_else(|_| TcpListener::bind((ip, 0)))
        .map_err(|e| e.to_string())?;
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let addr = listener.local_addr().map_err(|e| e.to_string())?;
    let vpn=matches!(addr.ip(),std::net::IpAddr::V4(ip) if overlay(ip));
    let persistent = trust.as_ref().is_some_and(|t| !t.digest.is_empty());
    let (der, private) = if let Some(t) = trust.as_ref().filter(|_| persistent) {
        (
            rustls::pki_types::CertificateDer::from(t.cert.clone()),
            t.key.clone(),
        )
    } else {
        let cert =
            rcgen::generate_simple_self_signed(vec![ip.to_owned()]).map_err(|e| e.to_string())?;
        (cert.cert.der().clone(), cert.key_pair.serialize_der())
    };
    if let Some(t) = trust.as_mut() {
        t.cert = der.to_vec();
        t.key = private.clone();
        t.adapter = lan_routes().into_iter().find(|(address,_)|address==ip).map(|(_,name)|name).unwrap_or_default();
        t.ip = ip.to_string();
        t.port = addr.port();
        if vpn { t.vpn_endpoint = Some((ip.to_owned(), t.port)); }
        if persistent { t.remember_lan_choice(); }
        t.enabled = !vpn;
    }
    let fp = Sha256::digest(&der)
        .iter()
        .map(|x| format!("{x:02X}"))
        .collect::<Vec<_>>()
        .join(":");
    let config = rustls::ServerConfig::builder_with_provider(Arc::new(
        rustls::crypto::ring::default_provider(),
    ))
    .with_safe_default_protocol_versions()
    .map_err(|e| e.to_string())?
    .with_no_client_auth()
    .with_single_cert(
        vec![der.clone()],
        rustls::pki_types::PrivatePkcs8KeyDer::from(private).into(),
    )
    .map_err(|e| e.to_string())?;
    let config = Arc::new(config);
    let token = secret();
    let url = format!("https://{addr}");
    let payload = if trust.is_some() {
        format!("PL1|{addr}|{}|{token}", fp.replace(':', ""))
    } else {
        format!("{url}/#{token}")
    };
    let qr = qrcode::QrCode::new(payload)
        .map_err(|e| e.to_string())?
        .render::<qrcode::render::svg::Color>()
        .build();
    let s = Arc::new(Session {
        #[cfg(test)]
        cert: der,
        persistent: AtomicBool::new(persistent),
        start: Instant::now(),
        stop: AtomicBool::new(false),
        count: AtomicUsize::new(0),
        url,
        qr,
        token,
        fp,
        folder,
        data: Mutex::new(Data {
            dev_session: secret(),
            trust,
            approved: persistent,
            ..Data::default()
        }),
    });
    let owner = s.clone();
    thread::spawn(move || {
        let advertise = |addr:std::net::SocketAddr| {
        let daemon = if vpn || addr.ip().is_loopback() {
            None
        } else {
            ServiceDaemon::new().ok()
        };
        let name = format!("WorkSpace-{}", &owner.fp.replace(':', "")[..12]);
        if !addr.ip().is_loopback() {
            if let (Some(m), Ok(info)) = (
                &daemon,
                ServiceInfo::new(
                    KIND,
                    &name,
                    &format!("{name}.local."),
                    addr.ip(),
                    addr.port(),
                    None,
                ),
            ) {
                let _ = m.register(info);
            }
        }
        daemon
        };
        let mut daemon=advertise(addr);
        let mut check=Instant::now();
        if owner.persistent.load(Relaxed)&&owner.folder.is_dir(){
            let _=cache_usage(&owner.folder,std::path::Path::new(""));
        }
        let clients = Arc::new(Mutex::new(std::collections::HashMap::new()));
        let mut sweep = Instant::now();
        while owner.active() {
            if sweep.elapsed().as_secs() >= 2 {
                let mut d = owner.data.lock().unwrap();
                phone_away::sweep(&mut d);
                if d.screen.expired() { d.screen=Screen::default(); }
                if d.pulse.at.is_some() && !d.pulse.fresh() {
                    d.pulse = Pulse::default()
                }
                sweep = Instant::now();
            }
            if !vpn && check.elapsed().as_secs()>=12 && owner.persistent.load(Relaxed) && !addr.ip().is_loopback(){
                check=Instant::now();
                let routes=lan_routes();
                let next={
                    let d=owner.data.lock().unwrap();
                    d.trust.as_ref().filter(|t|d.approved && !t.ios)
                        .and_then(|t|preferred_ip(t,&routes).filter(|ip|ip!=&t.ip))
                };
                if let Some(ip)=next {
                    if let Ok(new)=TcpListener::bind((ip.as_str(),addr.port())){
                        if let (Ok(()),Ok(local))=(new.set_nonblocking(true),new.local_addr()){
                            let mut d=owner.data.lock().unwrap();
                            if owner.active() && d.approved {
                                if let Some(t)=d.trust.as_mut(){
                                    t.ip=ip;
                                    d.reset_peer_state();
                                    d.moves=d.moves.saturating_add(1);
                                    d.last=None;
                                    d.pulse=Pulse::default();
                                    d.socket.clear();
                                    listener=new;
                                    drop(d);
                                    if let Some(old)=daemon.take(){let _=old.shutdown();}
                                    daemon=advertise(local);
                                }
                            }
                        }
                    }
                }
            }
            match listener.accept() {
                Ok((tcp, peer)) => {
                    if !matches!(peer.ip(),std::net::IpAddr::V4(a) if (vpn&&overlay(a))||(!vpn&&(a.is_private()||a.is_loopback())))
                        || owner.count.load(Relaxed) >= 6
                    {
                        continue;
                    }
                    let ip = peer.ip();
                    let clients = clients.clone();
                    {
                        let mut counts = clients.lock().unwrap();
                        let count = counts.entry(ip).or_insert(0usize);
                        if *count >= 4 { continue; }
                        *count += 1;
                    }
                    owner.count.fetch_add(1, Relaxed);
                    let s = owner.clone();
                    let cfg = config.clone();
                    thread::spawn(move || {
                        let _ = serve(tcp, cfg, &s, peer.ip().to_string());
                        s.count.fetch_sub(1, Relaxed);
                        let mut counts = clients.lock().unwrap();
                        if let Some(count) = counts.get_mut(&ip) {
                            *count -= 1;
                            if *count == 0 { counts.remove(&ip); }
                        }
                    });
                }
                Err(_) => thread::sleep(Duration::from_millis(60)),
            }
        }
        *owner.data.lock().unwrap() = Data::default();
        if let Some(m) = daemon {
            let _ = m.shutdown();
        }
    });
    Ok(s)
}
type Wire = rustls::StreamOwned<rustls::ServerConnection, TcpStream>;
fn respond(w: &mut Wire, status: u16, body: &str) -> io::Result<()> {
    let kind = if body.starts_with("<!") {
        "text/html"
    } else {
        "application/json"
    };
    write!(w,"HTTP/1.1 {status} Response\r\nConnection: close\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\r\nContent-Type: {kind}; charset=utf-8\r\nContent-Length: {}\r\n\r\n{body}",body.len())?;
    w.flush()
}
fn serve(
    tcp: TcpStream,
    cfg: Arc<rustls::ServerConfig>,
    s: &Session,
    ip: String,
) -> io::Result<()> {
    tcp.set_nonblocking(false)?;
    let timeout = Some(Duration::from_secs(10));
    tcp.set_read_timeout(timeout)?;
    tcp.set_write_timeout(timeout)?;
    let Some(conn) = rustls::ServerConnection::new(cfg).ok() else {
        return Ok(());
    };
    let mut r = BufReader::new(rustls::StreamOwned::new(conn, tcp));
    let deadline = Instant::now() + Duration::from_secs(12);
    let mut buf = Vec::new();
    while buf.len() < 16384 && s.active() && Instant::now() < deadline {
        if (&mut r)
            .take((16384 - buf.len()) as u64)
            .read_until(b'\n', &mut buf)?
            == 0
        {
            return Ok(());
        }
        if buf.ends_with(b"\r\n\r\n") {
            break;
        }
    }
    if Instant::now() >= deadline {
        return Ok(());
    }
    let mut headers = [httparse::EMPTY_HEADER; 64];
    let mut req = httparse::Request::new(&mut headers);
    if !matches!(req.parse(&buf), Ok(httparse::Status::Complete(_))) || !s.active() {
        return Ok(());
    }
    let h = |k: &str| {
        req.headers
            .iter()
            .find(|x| x.name.eq_ignore_ascii_case(k))
            .and_then(|x| std::str::from_utf8(x.value).ok())
            .unwrap_or("")
    };
    let path = req.path.unwrap_or("");
    let method = req.method.unwrap_or("");
    let endpoint=format!("https://{}",r.get_ref().sock.local_addr()?);
    if h("host") != &endpoint[8..]
        || (!h("origin").is_empty() && h("origin") != endpoint)
        || !h("transfer-encoding").is_empty()
    {
        return respond(r.get_mut(), 403, "{}");
    }
    if method=="GET"&&matches!(path,"/events"|"/screen/avc"){return event_stream(r,s,&h,path=="/screen/avc");}
    if (method, path) == ("GET", "/") {
        return respond(r.get_mut(), 200, &crate::locale::share_page());
    }
    if method != "POST" {
        return respond(r.get_mut(), 405, "{}");
    }
    let len = h("content-length").parse::<u64>().unwrap_or(u64::MAX);
    let auth = h("x-phone");
    if path=="/projects/action"{return phone_projects::request(&mut r,s,auth,&ip,len)}
    if path.starts_with("/desktop/"){return desktop_request(&mut r,s,auth,&ip,path,len)}
    if path.starts_with("/screen/") { return screen_request(&mut r,s,path,auth,len); }
    if path == "/pulse" {
        return pulse_request(&mut r, s, auth, len);
    }
    {
        let mut d = s.data.lock().unwrap();
        if path == "/resume"
            && d.approved
            && d.trust.as_ref().is_some_and(|t| t.digest == digest(auth))
        {
            d.peer = ip;
            d.reset_peer_state();
            d.key = secret();
            d.last = Some(Instant::now());
            let result = json!({"key":d.key}).to_string();
            drop(d);
            return respond(r.get_mut(), 200, &result);
        }
        if path == "/join" && auth == s.token && d.peer.is_empty() && !d.approved {
            if let Some(t) = d.trust.as_mut() {
                let credential = h("x-device");
                if credential.len() != 64 || !credential.bytes().all(|b| b.is_ascii_hexdigit()) {
                    drop(d);
                    return respond(r.get_mut(), 403, "{}");
                }
                t.ios = h("x-platform") == "ios";
                t.digest = digest(credential);
                t.name = percent_encoding::percent_decode_str(h("x-model"))
                    .decode_utf8_lossy()
                    .chars()
                    .filter(|c| !c.is_control())
                    .take(48)
                    .collect();
            }
            d.peer = ip;
            d.code = format!("{:06}", rand::random_range(0..1000000));
            d.key = secret();
            let result = json!({"key":d.key,"code":d.code}).to_string();
            drop(d);
            return respond(r.get_mut(), 200, &result);
        }
        if d.key.is_empty() || auth != d.key || ip != d.peer {
            drop(d);
            return respond(r.get_mut(), 403, "{}");
        }
        d.last = Some(Instant::now());
        let text = d.trust.as_ref().map_or(true, |t| t.text);
        let files = d.trust.as_ref().map_or(true, |t| t.files);
        if matches!(path,"/apk-info"|"/apk")&&len==0{
            drop(d);return apk_request(r.get_mut(),s,auth,path)
        }
        if path.starts_with("/pad/"){
            drop(d);return pad_request(&mut r,s,auth,&ip,path,len)
        }
        if path == "/state" {
            d.expire_library();
            let result = if d.approved {
                let media=take_media(&mut d,h("x-media"));
                json!({"projects":phone_projects::mobile(&d),"away":if desktop_allowed(&d){d.away.mobile()}else{Value::Null},"desktopV2":true,"desktopView":desktop_allowed(&d),"allowScreen":d.trust.as_ref().is_some_and(|t| !t.block_screen),"pad":d.pad.view(),"media":media,"apkVersion":if apk_allowed(&d){env!("CARGO_PKG_VERSION")}else{""},"library":if files{&d.library_cmd}else{&Value::Null},"source":if text{d.source.as_str()}else{""},"web":text&&d.web,"event":if dev_allowed(&d){&d.build_event}else{&Value::Null},"notifications":d.trust.as_ref().is_some_and(|t|t.notifications),"offers":if files{offers(&d)}else{vec![]},"approved":true,"allowText":text,"allowFiles":files,"text":if text{d.outgoing.as_str()}else{""},"fileBytes":d.file.as_ref().filter(|_|files).map(|x|x.2),"file":d.file.as_ref().filter(|_|files).map(|x|&x.1)})
            } else {
                json!({"approved":false})
            };
            drop(d);
            return respond(r.get_mut(), 200, &result.to_string());
        }
        if path=="/catalog"{
            let ok=d.approved && files && d.trust.as_ref().is_some_and(|x|!x.ios);
            drop(d);
            if !ok{return respond(r.get_mut(),403,"{}")}
            return catalog_post(&mut r,s,auth,len)
        }
        if matches!(path, "/check" | "/push" | "/pull" | "/cancel") {
            let granted = d.approved && files && d.trust.is_some();
            drop(d);
            if !granted {
                return respond(r.get_mut(), 403, "{}");
            }
            return transfer(&mut r, s, path, len, &h);
        }
        if !d.approved
            || (!files && matches!(path, "/upload" | "/get"))
            || (!text && path == "/text")
        {
            drop(d);
            return respond(r.get_mut(), 403, "{}");
        }
    }
    match path {
        "/text" if len <= 65536 => {
            let mut body = String::new();
            if (&mut r).take(len).read_to_string(&mut body)? as u64 != len || !s.active() {
                return Ok(());
            }
            let mut d=s.data.lock().unwrap();
            if !s.active()||auth!=d.key{drop(d);return respond(r.get_mut(),403,"{}")}
            remember_clip(&mut d,"phone",&body);
            d.incoming = body;drop(d);
        }
        "/upload" if len <= MAX => {
            let name = percent_encoding::percent_decode_str(h("x-name")).decode_utf8_lossy();
            let clean: String = name
                .chars()
                .take(100)
                .map(|c| {
                    if c.is_alphanumeric() || " ._-".contains(c) {
                        c
                    } else {
                        '_'
                    }
                })
                .collect();
            let upload = h("x-upload-id").to_owned();
            if !upload.is_empty() && (upload.len()!=32 || !upload.bytes().all(|b| b.is_ascii_hexdigit())) {
                return respond(r.get_mut(),400,"{}");
            }
            let name = format!("{}-{}.download", &secret()[..12], clean);
            {
                let mut d = s.data.lock().unwrap();
                if let Some((prior, size)) = d.web_uploads.get(&upload) {
                    let completed = *size == len && prior == &clean;
                    drop(d);
                    if completed {
                        stream(&mut r, &mut io::sink(), len, s)?;
                        return respond(r.get_mut(),200,"{}");
                    }
                    return respond(r.get_mut(),409,"{}");
                }
                if d.bytes + len > MAX || d.received.len() + d.pending >= 50 {
                    drop(d);
                    return respond(r.get_mut(), 413, "{}");
                }
                if !upload.is_empty() {
                    d.web_uploads.insert(upload.clone(), (clean.clone(), u64::MAX));
                }
                d.bytes += len;
                d.pending += 1;
            }
            let result = (|| -> io::Result<()> {
                std::fs::create_dir_all(&s.folder)?;
                let mut tmp = tempfile::NamedTempFile::new_in(&s.folder)?;
                stream(&mut r, &mut tmp, len, s)?;
                if !s.active() {
                    return Err(io::ErrorKind::Interrupted.into());
                }
                tmp.persist_noclobber(s.folder.join(&name))
                    .map_err(|e| e.error)?;
                Ok(())
            })();
            {
                let mut d = s.data.lock().unwrap();
                d.pending -= 1;
                if result.is_err() {
                    d.web_uploads.remove(&upload);
                    d.bytes -= len;
                    drop(d);
                    return respond(r.get_mut(), 500, "{}");
                }
                if let Some(entry) = d.web_uploads.get_mut(&upload) {
                    entry.1 = len;
                }
                d.received.push(name);
            }
        }
        "/get" => {
            use std::os::windows::fs::FileExt;
            let file = s
                .data
                .lock()
                .unwrap()
                .file
                .as_ref()
                .map(|(f, n, l)| (f.try_clone(), n.clone(), *l));
            let Some((f, n, len)) = file else {
                return respond(r.get_mut(), 404, "{}");
            };
            let f = f?;
            let w = r.get_mut();
            let name =
                percent_encoding::utf8_percent_encode(&n, percent_encoding::NON_ALPHANUMERIC);
            write!(w,"HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {len}\r\nCache-Control: no-store\r\nContent-Disposition: attachment; filename*=UTF-8''{name}\r\nConnection: close\r\n\r\n")?;
            let mut pos = 0;
            let mut block = [0; 65536];
            while pos < len && s.active() {
                let n = {
                    let guard = s.data.lock().unwrap();
                    if guard.file.as_ref().map(|x| (&x.1, x.2)) != Some((&n, len)) {
                        break;
                    }
                    f.seek_read(&mut block[..(len - pos).min(65536) as usize], pos)?
                };
                if n == 0 {
                    break;
                }
                w.write_all(&block[..n])?;
                pos += n as u64;
            }
            return w.flush();
        }
        _ => return respond(r.get_mut(), 413, "{}"),
    }
    respond(r.get_mut(), 200, "{}")
}
fn stream(r: &mut impl Read, w: &mut impl Write, mut len: u64, s: &Session) -> io::Result<()> {
    let mut buf = [0; 65536];
    while len > 0 {
        let n = r.read(&mut buf[..len.min(65536) as usize])?;
        if n == 0 || !s.active() {
            return Err(io::ErrorKind::Interrupted.into());
        }
        w.write_all(&buf[..n])?;
        len -= n as u64;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    fn call(s: &Session, path: &str, key: &str, body: &[u8], expected: u16) -> Vec<u8> {
        request_test(s,path,key,body,expected,"")
    }
    pub(super) fn request_test(s:&Session,path:&str,key:&str,body:&[u8],expected:u16,extra:&str)->Vec<u8>{
        let mut roots = rustls::RootCertStore::empty();
        roots.add(s.cert.clone()).unwrap();
        let cfg = rustls::ClientConfig::builder_with_provider(Arc::new(
            rustls::crypto::ring::default_provider(),
        ))
        .with_safe_default_protocol_versions()
        .unwrap()
        .with_root_certificates(roots)
        .with_no_client_auth();
        let sock = TcpStream::connect(&s.url[8..]).unwrap();
        sock.set_read_timeout(Some(Duration::from_secs(5))).unwrap();
        let cli =
            rustls::ClientConnection::new(Arc::new(cfg), "127.0.0.1".try_into().unwrap()).unwrap();
        let mut w = rustls::StreamOwned::new(cli, sock);
        // Submit headers and body together. Denials can close before the second TLS write.
        let mut request=Vec::new();
        write!(request,"POST /{path} HTTP/1.1\r\nHost: {}\r\nOrigin: {}\r\nX-Phone: {key}\r\n{extra}X-Name: ..%2F..%2Fbad.exe\r\nContent-Length: {}\r\n\r\n",&s.url[8..],s.url,body.len()).unwrap();
        request.extend_from_slice(body);
        w.write_all(&request).unwrap();
        w.flush().unwrap();
        let mut r = BufReader::new(w);
        let mut line = String::new();
        let mut size = 0;
        r.read_line(&mut line).unwrap();
        assert!(line.starts_with(&format!("HTTP/1.1 {expected} ")), "{line}");
        loop {
            line.clear();
            assert_ne!(r.read_line(&mut line).unwrap(), 0);
            if line == "\r\n" {
                break;
            }
            if let Some(x) = line.strip_prefix("Content-Length: ") {
                size = x.trim().parse().unwrap()
            }
        }
        let mut out = vec![0; size];
        r.read_exact(&mut out).unwrap();
        out
    }
    #[test]
    fn background_presence_and_privacy(){
        let mut d=Data::default();
        assert_eq!(presence(&d),("offline",None));
        d.pulse=parse_pulse(br#"{"background":true,"sleeping":true,"interval":9999,"enabled":true,"alerts":[{"id":"x","app":"chat","preview":"private"}]}"#,true).unwrap();
        assert_eq!(d.pulse.alerts[0]["preview"],"");
        assert_eq!(d.pulse.interval,90);
        d.pulse.at=Some(Instant::now()-Duration::from_secs(95));
        d.last_sync=d.pulse.at;
        assert_eq!(presence(&d).0,"sleeping");
        assert!(presence(&d).1.unwrap()>=95);
        d.retry_until=Some(Instant::now()+Duration::from_secs(30));
        d.pulse.at=Some(Instant::now()-Duration::from_secs(121));
        assert!(d.pulse.view().is_null());
        assert_eq!(presence(&d).0,"reconnecting");
        d.retry_until=Some(Instant::now()-Duration::from_secs(1));
        assert_eq!(presence(&d).0,"offline");
        d.pulse=parse_pulse(br#"{"sleeping":true,"interval":0}"#,false).unwrap();
        assert_eq!(d.pulse.interval,15);
        assert_eq!(presence(&d).0,"online");
    }
    #[test]
    fn ios_native_session(){
        let dir=tempfile::tempdir().unwrap();
        let s=launch("127.0.0.1",dir.path().to_owned(),Some(Trust::default())).unwrap();
        let auth="a".repeat(64);
        let headers=format!("X-Device: {auth}\r\nX-Model: iPhone\r\nX-Platform: ios\r\n");
        let join:Value=serde_json::from_slice(&request_test(&s,"join",&s.token,&[],200,&headers)).unwrap();
        let key=join["key"].as_str().unwrap();
        assert_eq!(s.view()["android"]["platform"],"ios");
        call(&s,"text",key,b"test",403);
        {
            let mut d=s.data.lock().unwrap();
            d.approved=true;
            d.trust.as_mut().unwrap().text=true;
            d.screen.viewer="ios".into();
            d.screen.poll=Some(Instant::now());
        }
        call(&s,"text",key,b"hello",200);
        assert_eq!(s.view()["incoming"],"hello");
        call(&s,"upload",key,b"ignored",403);
        s.data.lock().unwrap().trust.as_mut().unwrap().files=true;
        call(&s,"upload",key,b"share",200);
        let state:Value=serde_json::from_slice(&call(&s,"state",key,&[],200)).unwrap();
        assert_eq!(state["allowScreen"],true);
        call(&s,"pad/request",key,&[],403);
        let id=secret();
        let header=|offset| format!("X-Id: {id}\r\nX-Offset: {offset}\r\nX-Total: 5\r\nX-Sha: {}\r\nX-Name: hello.txt\r\n",digest("hello"));
        let part=|op,body:&[u8],offset|->Value{
            serde_json::from_slice(&request_test(&s,op,key,body,200,&header(offset))).unwrap()
        };
        assert_eq!(part("check",b"",0)["offset"],0);
        assert_eq!(part("push",b"he",0)["offset"],2);
        assert_eq!(part("check",b"",0)["offset"],2);
        request_test(&s,"push",key,b"bad",409,&header(0));
        assert_eq!(part("push",b"llo",2)["done"],true);
        assert_eq!(part("check",b"",0)["offset"],5);
        assert_eq!(s.view()["received"].as_array().unwrap().len(),2);
        let reply:Value=serde_json::from_slice(&call(&s,"screen/start",&auth,&[],200)).unwrap();
        let ticket=reply["ticket"].as_str().unwrap();
        let frame=[0,0,0,0,0,0,0,0,255,216,255,217];
        call(&s,"screen/control/1",ticket,&frame,403);
        call(&s,"screen/frame",ticket,&frame,200);
        assert_eq!(s.view()["liveMode"],"screen");
        call(&s,"resume",&auth,&[],200);
        call(&s,"screen/frame",ticket,&frame,403);
        assert_eq!(s.view()["liveMode"],"");
        call(&s,"state",key,&[],403);
        s.stop.store(true,Relaxed);
    }
    #[test]
    fn stopping_live_revokes_input_without_losing_transfers(){
        let mut d=Data::default();
        d.received.push("finished".into());
        d.catalog=json!({"id":"page"});
        d.media_cmd=Some((Instant::now(),"next".into()));
        d.sleep_request=Some(Instant::now());
        d.pad.id=secret();
        d.screen=Screen{viewer:"live".into(),ticket:"grant".into(),poll:Some(Instant::now()),epoch:1,..Default::default()};
        assert_eq!(d.live_mode(),"control");
        d.stop_interactive();
        assert_eq!(d.live_mode(),"");
        assert!(d.screen.ticket.is_empty()&&d.pad.id.is_empty()&&d.sleep_request.is_none()&&d.media_cmd.is_none());
        assert_eq!(d.catalog["id"],"page");
        d.reset_peer_state();
        assert!(d.catalog.is_null());
        assert_eq!(d.received,["finished"]);
    }
    #[test]
    fn gestures_require_fresh_matching_grant(){
        let mut s=Screen{viewer:"v".into(),ticket:"t".into(),poll:Some(Instant::now()),..Default::default()};
        let frame=||vec![0;12];
        let tap="[1,5000,5000,5000,5000,60]";
        s.accept_frame(frame(),0);
        assert!(s.enqueue(tap).is_err());
        s.accept_frame(frame(),1);
        for bad in ["[]","[2,0,0,0,0,40]","[1,1,1,10000,1,60]","[1,1,1,1,1,700]"]{assert!(s.enqueue(bad).is_err())}
        s.enqueue(tap).unwrap();
        assert!(s.enqueue(tap).is_err());
        assert!(s.accept_frame(frame(),2).is_none());
        assert!(s.enqueue(tap).is_err());
        s.accept_frame(frame(),1);
        s.enqueue(tap).unwrap();
        assert!(s.accept_frame(frame(),0).is_none());
        s.accept_frame(frame(),1);
        s.enqueue(tap).unwrap();
        s.pending.as_mut().unwrap().0=Instant::now()-Duration::from_secs(1);
        assert!(s.accept_frame(frame(),1).is_none());
        s.enqueue(tap).unwrap();
        assert!(s.accept_frame(frame(),1).unwrap().contains("gesture"));
        assert!(s.accept_frame(frame(),1).is_none());
    }
    #[test]
    fn phone_project_requests_require_a_live_grant() {
        let dir = tempfile::tempdir().unwrap();
        let s = start("127.0.0.1",dir.path().to_owned()).unwrap();
        let key=secret();
        let id=secret();
        let body=format!("{id}:start");
        let path="projects/action";
        call(&s,path,&key,body.as_bytes(),403);
        let session={
            let mut d=s.data.lock().unwrap();
            d.approved=true;
            d.peer="127.0.0.1".into();
            d.key=key.clone();
            d.trust=Some(Trust{digest:digest("android"),..Default::default()});
            d.dev_session.clone()
        };
        let grant=json!({"session":session,"items":[{"id":id,"actions":["start"]}]}).to_string();
        call(&s,path,&key,body.as_bytes(),403);
        assert!(phone_projects::command(&s,"projects_sync",&grant).is_null());
        call(&s,path,"bad",body.as_bytes(),403);
        call(&s,path,&key,format!("{id}:shell").as_bytes(),409);
        call(&s,path,&key,format!("{id}:stop").as_bytes(),409);
        call(&s,path,&key,body.as_bytes(),200);
        call(&s,path,&key,body.as_bytes(),409);
        let mut ticket=phone_projects::command(&s,"projects_sync",&grant);
        assert_eq!(ticket["op"],"start");
        ticket["session"]=json!(session);
        ticket["approve"]=json!(false);
        assert_eq!(phone_projects::command(&s,"projects_decide",&ticket.to_string()),false);
        assert!(phone_projects::command(&s,"projects_sync",&grant).is_null());
        call(&s,path,&key,body.as_bytes(),409);
        phone_projects::command(&s,"projects_clear",&grant);
        call(&s,path,&key,body.as_bytes(),403);
    }
    #[test]
    fn desktop_requires_android_and_explicit_grant() {
        let dir = tempfile::tempdir().unwrap();
        let s = start("127.0.0.1", dir.path().to_owned()).unwrap();
        let key = secret();
        call(&s, "desktop/request", &key, b"1", 403);
        {
            let mut d = s.data.lock().unwrap();
            d.approved = true;
            d.peer = "127.0.0.1".into();
            d.key = key.clone();
            d.trust = Some(Trust { digest: digest("android"), block_screen:true, ..Default::default() });
        }
        call(&s, "desktop/request", &key, b"1", 403);
        s.data.lock().unwrap().trust.as_mut().unwrap().block_screen=false;
        call(&s, "desktop/request", "wrong", b"1", 403);
        call(&s, "desktop/request", &key, b"6", 409);
        let body = call(&s, "desktop/request", &key, b"0", 200);
        let info:Value = serde_json::from_slice(&body).unwrap();
        let id = info["id"].as_str().unwrap();
        assert_eq!(info["seconds"], 0);
        assert_eq!(info["ready"], false);
        call(&s, "desktop/request", &key, b"0", 409);
        call(&s, "desktop/view", &key, b"wrong", 409);
        call(&s, "desktop/quality", &key, format!("{id}:5").as_bytes(), 200);
        assert_eq!(s.data.lock().unwrap().desktop.quality, 5);
        call(&s, "desktop/stop", &key, id.as_bytes(), 200);
        call(&s, "desktop/view", &key, id.as_bytes(), 409);
        assert!(s.data.lock().unwrap().desktop.info().is_null());
        s.stop.store(true,Relaxed);
    }
    #[test]
    fn screen_consent_limits_and_stop() {
        let dir=tempfile::tempdir().unwrap();
        let s=start("127.0.0.1",dir.path().to_owned()).unwrap();
        let auth="a".repeat(64);
        call(&s,"screen/start",&auth,&[],403);
        {
            let mut d=s.data.lock().unwrap();
            d.approved=true;
            d.trust=Some(Trust{digest:digest(&auth),..Default::default()});
        }
        call(&s,"screen/start",&auth,&[],403);
        {
            let mut d=s.data.lock().unwrap();
            d.screen.viewer="test".into();
            d.screen.poll=Some(Instant::now());
        }
        s.data.lock().unwrap().trust.as_mut().unwrap().block_screen=true;
        call(&s,"screen/start",&auth,&[],403);
        s.data.lock().unwrap().trust.as_mut().unwrap().block_screen=false;
        s.data.lock().unwrap().trust.as_mut().unwrap().block_control=true;
        call(&s,"screen/start",&"b".repeat(64),&[],403);
        let res:Value=serde_json::from_slice(&call(&s,"screen/start",&auth,&[],200)).unwrap();
        let key=res["ticket"].as_str().unwrap();
        call(&s,"screen/start",&auth,&[],403);
        let frame=[2,0,0,0,30,0,0,0,1,2,255,216,255,217];
        call(&s,"screen/frame",&auth,&frame,403);
        assert_eq!(res["control"],false);
        call(&s,"screen/control/1",key,&frame,403);
        call(&s,"screen/frame",key,&frame[..13],400);
        call(&s,"screen/frame",key,&frame,200);
        assert_eq!(s.data.lock().unwrap().screen.packet,frame);
        call(&s,"screen/end",key,&[],200);
        assert!(s.data.lock().unwrap().screen.packet.is_empty());
        call(&s,"screen/frame",key,&frame,403);
        let stale=Screen{viewer:"test".into(),poll:Some(Instant::now()-Duration::from_secs(6)),..Default::default()};
        assert!(stale.expired());
        s.stop.store(true,Relaxed);
    }
    #[test]
    fn quick_share_https() {
        let dir = tempfile::tempdir().unwrap();
        let s = start("127.0.0.1", dir.path().to_owned()).unwrap();
        assert!(s.qr.contains("<svg"));
        call(&s, "join", "invalid", &[], 403);
        let join: Value = serde_json::from_slice(&call(&s, "join", &s.token, &[], 200)).unwrap();
        let k = join["key"].as_str().unwrap();
        assert_eq!(join["code"].as_str().unwrap().len(), 6);
        call(&s, "join", &s.token, &[], 403);
        call(&s, "text", k, b"forbidden", 403);
        call(&s, "get", k, &[], 403);
        call(&s, "upload", k, b"bad", 403);
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 0);
        s.data.lock().unwrap().approved = true;
        call(&s, "state", "other", &[], 403);
        call(&s, "text", k, "Tiếng Việt".as_bytes(), 200);
        assert_eq!(s.data.lock().unwrap().incoming, "Tiếng Việt");
        let body = (0..155555).map(|n| (n % 251) as u8).collect::<Vec<_>>();
        call(&s, "upload", k, &body, 200);
        let name = s.data.lock().unwrap().received[0].clone();
        assert!(!name.contains('/'));
        assert!(name.ends_with(".download"));
        let path = dir.path().join(name);
        assert_eq!(std::fs::read(&path).unwrap(), body);
        s.data.lock().unwrap().file =
            Some((File::open(path).unwrap(), "test".into(), body.len() as u64));
        assert_eq!(call(&s, "get", k, &[], 200), body);
        s.data.lock().unwrap().bytes = MAX;
        call(&s, "upload", k, b"x", 413);
        s.stop.store(true, Relaxed);
        assert!(!s.active());
        assert!(stream(&mut &b"test"[..], &mut Vec::new(), 4, &s).is_err());
    }
    #[test]
    fn incomplete_transfer() {
        let dir = tempfile::tempdir().unwrap();
        let s = start("127.0.0.1", dir.path().to_owned()).unwrap();
        assert!(stream(&mut &b"abc"[..], &mut Vec::new(), 4, &s).is_err());
        s.stop.store(true, Relaxed)
    }
}
