// One receive window, one Android consent, bounded queues. No disk cache.
#[derive(Default)]
struct Screen {
    viewer: String,
    studio: bool,
    ticket: String,
    poll: Option<Instant>,
    last: Option<Instant>,
    first_frame_pending: bool,
    packet: Vec<u8>,
    video: Video,
    epoch: u16,
    pending: Option<(Instant, [u16; 6])>,
}
impl Screen {
    // [Android grant/rotation epoch, x0, y0, x1, y1, duration ms].
    // Coordinates are ten-thousandths of the captured display, not the PC window.
    fn enqueue(&mut self, input: &str) -> Result<()> {
        let gesture: [u16; 6] = serde_json::from_str(input).map_err(|_| "Invalid gesture")?;
        if self.expired()
            || self.ticket.is_empty()
            || self.epoch == 0
            || gesture[0] != self.epoch
            || !self
                .last
                .is_some_and(|t| t.elapsed() < Duration::from_millis(700))
            || gesture[1..5].iter().any(|v| *v > 9999)
            || !(40..=600).contains(&gesture[5])
            || self.pending.is_some()
        {
            return Err("Gesture unavailable".into());
        }
        self.pending = Some((Instant::now(), gesture));
        Ok(())
    }
    fn take_gesture(&mut self, epoch: u16) -> Option<[u16; 6]> {
        let next = self.pending.take().filter(|(t, g)| {
            epoch != 0
                && epoch == self.epoch
                && epoch == g[0]
                && t.elapsed() < Duration::from_millis(350)
        });
        self.epoch = epoch;
        next.map(|(_, g)| g)
    }
    fn accept_frame(&mut self, mut body: Vec<u8>, epoch: u16) -> Option<String> {
        let next = self.take_gesture(epoch);
        // Only the local viewer sees this grant. Leave the low 16 bits for upload time.
        body[6..8].copy_from_slice(&epoch.to_le_bytes());
        self.first_frame_pending = false;
        self.packet = body;
        self.last = Some(Instant::now());
        next.map(|g| json!({"gesture":g}).to_string())
    }
    fn ready(&self) -> bool {
        !self.viewer.is_empty() && self.poll.is_some_and(|t| t.elapsed().as_secs() < 5)
    }
    fn expired(&self) -> bool {
        let timeout = if self.first_frame_pending { 10 } else { 5 };
        !self.ready() || self.last.is_some_and(|t| t.elapsed().as_secs() >= timeout)
    }
}
fn open_screen(app: tauri::AppHandle, s: Arc<Session>, studio: bool) -> Result<Value> {
    let id = format!("screen-{}", secret());
    let ios;
    {
        let mut d = s.data.lock().unwrap();
        if !d.approved || d.trust.is_none() {
            return Err("Cần ghép điện thoại trước.".into());
        }
        if !d.screen.viewer.is_empty() && !d.screen.expired() {
            return Err("Cửa sổ xem đang mở.".into());
        }
        if d.trust.as_ref().is_some_and(|t| t.block_screen) {
            return Err("Đã tắt quyền màn hình trên PC.".into());
        }
        ios = d.trust.as_ref().is_some_and(|t| t.ios);
        d.screen = Screen {
            viewer: id.clone(),
            studio,
            poll: Some(Instant::now()),
            ..Default::default()
        };
    }
    let label = id.clone();
    let clear = move || {
        let mut d = s.data.lock().unwrap();
        if d.screen.viewer == id {
            d.screen = Screen::default()
        }
    };
    let win = tauri::WebviewWindowBuilder::new(
        &app,
        &label,
        tauri::WebviewUrl::App("screen.html".into()),
    )
    .initialization_script(format!(
        "window.phoneIOS={ios};window.phoneStudio={studio};"
    ))
    .title(if studio {
        "PhoneLink · Camera & Mic"
    } else {
        crate::locale::text("PhoneLink · Màn hình điện thoại", "PhoneLink · Phone screen")
    })
    .inner_size(
        if studio { 820. } else { 414. },
        if studio { 570. } else { 740. },
    )
    .min_inner_size(310., 350.)
    .always_on_top(true)
    .build();
    match win {
        Ok(w) => w.on_window_event(move |event| {
            if matches!(event, tauri::WindowEvent::Destroyed) {
                clear()
            }
        }),
        Err(e) => {
            clear();
            return Err(e.to_string());
        }
    }
    Ok(Value::Null)
}
#[tauri::command]
pub fn screen_frame(
    window: tauri::WebviewWindow,
    state: tauri::State<'_, Link>,
    action: String,
) -> Result<tauri::ipc::Response> {
    let slot = state.0.lock().unwrap();
    let s = slot.as_ref().filter(|s| s.active()).ok_or("closed")?;
    let mut d = s.data.lock().unwrap();
    if action.starts_with("gesture:")
        && d.trust
            .as_ref()
            .is_none_or(|t| t.ios || t.block_control || t.block_screen)
    {
        return Err("Đã tắt điều khiển".into());
    }
    let screen = &mut d.screen;
    if screen.viewer != window.label() {
        return Err("closed".into());
    }
    if action == "stop" || screen.expired() {
        *screen = Screen::default();
        return Err("closed".into());
    }
    if let Some(input) = action.strip_prefix("gesture:") {
        screen.enqueue(input)?;
        return Ok(tauri::ipc::Response::new(Vec::<u8>::new()));
    }
    if action == "cancel" {
        screen.pending = None;
        return Ok(tauri::ipc::Response::new(Vec::<u8>::new()));
    }
    if matches!(action.as_str(), "avc" | "jpeg" | "key") {
        if action != "avc" {
            screen.take_gesture(0);
        }
        match action.as_str() {
            "avc" if screen.ticket.is_empty() => screen.video.capable = true,
            "jpeg" => {
                screen.video.capable = false;
                screen.video.reset();
            }
            "key" => screen.video.reset(),
            _ => {}
        }
        return Ok(tauri::ipc::Response::new(Vec::<u8>::new()));
    }
    if action != "read" {
        return Err("invalid action".into());
    }
    screen.poll = Some(Instant::now());
    if let Some(frame) = screen.video.queue.pop_front() {
        return Ok(tauri::ipc::Response::new(frame));
    }
    Ok(tauri::ipc::Response::new(std::mem::take(
        &mut screen.packet,
    )))
}
fn screen_request(
    r: &mut BufReader<Wire>,
    s: &Session,
    path: &str,
    auth: &str,
    len: u64,
) -> io::Result<()> {
    if len > 524288 {
        return respond(r.get_mut(), 413, "{}");
    }
    let authorized = {
        let d = s.data.lock().unwrap();
        let opening = matches!(path, "/screen/start" | "/screen/camera");
        s.active() && d.approved && !auth.is_empty() && !d.screen.expired()
            && d.trust.as_ref().is_some_and(|t| !t.block_screen &&
                if opening { len == 0 && auth.len() == 64 && t.digest == digest(auth) }
                else { auth == d.screen.ticket })
    };
    if !authorized {
        // Close after sending the rejection. Unread TLS records otherwise cause a
        // Windows TCP reset that hides the 403 from a client with a stale ticket.
        respond(r.get_mut(), 403, "{}")?;
        if len > 0 {
            r.get_mut().sock.set_read_timeout(Some(Duration::from_millis(150)))?;
            let mut discard = [0u8; 4096];
            let mut remaining = len as usize;
            let start = Instant::now();
            while remaining > 0 && start.elapsed() < Duration::from_millis(150) {
                let count = remaining.min(discard.len());
                match r.read(&mut discard[..count]) {
                    Ok(0) | Err(_) => break,
                    Ok(n) => remaining -= n,
                }
            }
        }
        return Ok(());
    }
    let mut body = vec![0; len as usize];
    r.read_exact(&mut body)?;
    let mut d = s.data.lock().unwrap();
    let valid = s.active()
        && d.approved
        && d.trust.as_ref().is_some_and(|t| !t.block_screen)
        && !d.screen.expired();
    let ios = d.trust.as_ref().is_some_and(|t| t.ios);
    let control = !d.screen.studio && d.trust.as_ref().is_some_and(|t| !t.ios && !t.block_control);
    let (status, reply) = if !valid || (!control && path.starts_with("/screen/control/")) {
        (403, None)
    } else if ((path == "/screen/start" && !d.screen.studio)
        || (path == "/screen/camera" && d.screen.studio && !ios))
        && len == 0
        && d.screen.ticket.is_empty()
        && auth.len() == 64
        && d.trust.as_ref().is_some_and(|t| t.digest == digest(auth))
    {
        d.screen.first_frame_pending = true;
        d.screen.ticket = secret();
        d.screen.last = Some(Instant::now());
        (
            200,
            Some(json!({"ticket":d.screen.ticket,"control":control,"hdControl":control&&d.screen.video.capable,"avc":!ios&&!d.screen.studio&&d.screen.video.capable}).to_string()),
        )
    } else if auth.is_empty() || auth != d.screen.ticket {
        (403, None)
    } else if path == "/screen/end" {
        d.screen = Screen::default();
        (200, None)
    } else if valid_frame(&body)
        && (!ios || body[..4] == [0; 4])
        && (path == "/screen/frame" || path.starts_with("/screen/control/"))
    {
        let epoch = path
            .strip_prefix("/screen/control/")
            .and_then(|n| n.parse::<u16>().ok())
            .unwrap_or(0);
        d.screen.video = Video::default();
        let reply = d.screen.accept_frame(body, epoch);
        d.last = Some(Instant::now());
        (200, reply)
    } else {
        (400, None)
    };
    drop(d);
    respond(r.get_mut(), status, reply.as_deref().unwrap_or("{}"))
}
// LE u32 PCM byte count, u32 previous upload ms, PCM16 mono 16kHz, JPEG.
fn valid_frame(b: &[u8]) -> bool {
    if b.len() < 12 {
        return false;
    }
    let n = u32::from_le_bytes(b[..4].try_into().unwrap()) as usize;
    n <= 16000
        && n % 2 == 0
        && b.len() >= 12 + n
        && b[8 + n..].starts_with(&[255, 216])
        && b.ends_with(&[255, 217])
}
