// Capture and input require separate, short-lived approvals.
#[path = "desktop_input.rs"]
mod desktop_input;
#[derive(Default)]
struct DesktopView {
    away: bool,
    id: String,
    requested: Option<Instant>,
    approved: Option<Instant>,
    last: Option<Instant>,
    reader: bool,
    quality: u8,
    sent: u64,
    bytes: u64,
    dropped: u64,
    write_ms: u64,
    frame: Option<(Instant, Vec<u8>)>,
    input: desktop_input::Control,
}
impl DesktopView {
    fn valid(&self) -> bool {
        match self.approved {
            None => self.requested.is_some_and(|t| t.elapsed().as_secs() < 45),
            Some(t) => {
                t.elapsed().as_secs() < 300 && self.last.is_some_and(|t| t.elapsed().as_secs() < 5)
            }
        }
    }
    fn info(&self) -> Value {
        if !self.valid() {
            return Value::Null;
        }
        json!({"sent":self.sent,"bytes":self.bytes,"dropped":self.dropped,"writeMs":self.write_ms,"id":self.id,"away":self.away,"quality":self.quality,"ready":self.reader,"control":self.input.state(),"ticket":self.input.ticket,
            "seconds":self.approved.map_or(0,|t|300u64.saturating_sub(t.elapsed().as_secs()))})
    }
}
fn desktop_allowed(d: &Data) -> bool {
    d.approved
        && d.trust
            .as_ref()
            .is_some_and(|t| !t.ios && !t.block_screen && !t.digest.is_empty())
}
fn desktop_open() -> bool {
    // Fail closed on lock screen, secure desktops and access errors.
    #[link(name = "user32")]
    extern "system" {
        fn OpenInputDesktop(flags: u32, inherit: i32, access: u32) -> isize;
        fn GetUserObjectInformationW(
            h: isize,
            index: i32,
            data: *mut u16,
            len: u32,
            needed: *mut u32,
        ) -> i32;
        fn CloseDesktop(h: isize) -> i32;
    }
    let mut buf = [0u16; 64];
    let mut needed = 0;
    unsafe {
        let h = OpenInputDesktop(0, 0, 1);
        if h == 0 {
            return false;
        }
        let ok = GetUserObjectInformationW(h, 2, buf.as_mut_ptr(), 128, &mut needed);
        CloseDesktop(h);
        ok != 0
            && String::from_utf16_lossy(&buf[..buf.iter().position(|v| *v == 0).unwrap_or(64)])
                .eq_ignore_ascii_case("Default")
    }
}
fn desktop_command(s: &Session, action: &str, value: &str) -> Result<Value> {
    use base64::Engine;
    let (id, data) = value.split_once(':').unwrap_or((value, ""));
    if id.len() != 32 || !s.active() {
        return Ok(json!(false));
    }
    let frame = if action == "desktop_frame" {
        if data.len() > 2_800_000 {
            return Ok(json!(false));
        }
        let Ok(b) = base64::engine::general_purpose::STANDARD.decode(data) else {
            return Ok(json!(false));
        };
        if !b.starts_with(&[255, 216]) || !b.ends_with(&[255, 217]) {
            return Ok(json!(false));
        }
        Some(b)
    } else {
        None
    };
    let mut d = s.data.lock().unwrap();
    if !desktop_allowed(&d) || d.desktop.id != id {
        return Ok(json!(false));
    }
    phone_away::sweep(&mut d);
    let permission = pad_allowed(&d);
    if action == "desktop_revoke" && d.desktop.away {
        d.away.drop_control();
    }
    let v = &mut d.desktop;
    if action == "desktop_stop" || !v.valid() || !desktop_open() {
        *v = DesktopView::default();
        return Ok(json!(false));
    }
    if action == "desktop_revoke" {
        v.input.revoke();
        return Ok(json!(true));
    }
    if action == "desktop_monitors" && permission && v.input.state() == 1 {
        return Ok(json!(v.input.choices()));
    }
    if action == "desktop_grant" && permission && v.approved.is_some() {
        return Ok(json!(v.input.grant(data)));
    }
    if action == "desktop_quality" {
        if let Ok(q @ 0..=5) = data.parse::<u8>() {
            v.quality = q;
            return Ok(json!(true));
        }
        return Ok(json!(false));
    }
    if action == "desktop_allow" && v.reader && v.approved.is_none() {
        v.input.source = data
            .split_once('x')
            .and_then(|(w, h)| Some((w.parse().ok()?, h.parse().ok()?)));
        v.approved = Some(Instant::now());
        v.last = v.approved;
    } else if frame.is_some() && v.approved.is_some() && v.reader {
        v.last = Some(Instant::now());
        if v.frame.is_some() {
            v.dropped += 1;
        }
        v.frame = frame.map(|bytes| (Instant::now(), bytes));
    } else {
        return Ok(json!(false));
    }
    Ok(json!(true))
}
fn desktop_request(
    r: &mut BufReader<Wire>,
    s: &Session,
    auth: &str,
    ip: &str,
    path: &str,
    len: u64,
) -> io::Result<()> {
    let allowed = |d: &Data| {
        s.active() && desktop_allowed(d) && !auth.is_empty() && auth == d.key && ip == d.peer
    };
    let limit = if path == "/desktop/input" {
        4096
    } else if path.starts_with("/desktop/away/") {
        256
    } else {
        34
    };
    if len > limit || !allowed(&s.data.lock().unwrap()) {
        return respond(r.get_mut(), 403, "{}");
    }
    let mut bytes = vec![0; len as usize];
    r.read_exact(&mut bytes)?;
    let arg = std::str::from_utf8(&bytes).unwrap_or("");
    let mut d = s.data.lock().unwrap();
    if !allowed(&d) {
        drop(d);
        return respond(r.get_mut(), 403, "{}");
    }
    if path.starts_with("/desktop/away/") {
        let (status, body) = phone_away::route(&mut d, path, auth, arg);
        drop(d);
        return respond(r.get_mut(), status, &body.to_string());
    }
    phone_away::sweep(&mut d);
    let reserved = d.away.active();
    let permission = pad_allowed(&d);
    let v = &mut d.desktop;
    if path == "/desktop/input" {
        let ok = permission
            && v.valid()
            && v.reader
            && v.approved.is_some()
            && desktop_open()
            && serde_json::from_slice::<Value>(&bytes)
                .is_ok_and(|msg| msg["id"] == v.id && v.input.apply(&msg));
        drop(d);
        return respond(r.get_mut(), if ok { 200 } else { 403 }, "{}");
    }
    let level = |x: &str| x.parse::<u8>().ok().filter(|q| *q <= 5);
    let mut out = json!({});
    let status = match path {
        "/desktop/request" if !reserved && !v.valid() && level(arg).is_some() => {
            *v = DesktopView {
                id: secret(),
                requested: Some(Instant::now()),
                quality: level(arg).unwrap_or(0),
                ..Default::default()
            };
            out = v.info();
            200
        }
        "/desktop/control"
            if permission
                && v.valid()
                && v.approved.is_some()
                && v.reader
                && v.id == arg
                && v.input.state() == 0 =>
        {
            v.input.ticket = secret();
            v.input.pending = Some(Instant::now());
            200
        }
        "/desktop/release" if v.valid() && v.id == arg => {
            v.input.revoke();
            200
        }
        "/desktop/stop" if !arg.is_empty() && v.id == arg => {
            *v = DesktopView::default();
            200
        }
        "/desktop/quality"
            if v.valid()
                && arg
                    .split_once(':')
                    .is_some_and(|(id, q)| id == v.id && q.len() == 1 && level(q).is_some()) =>
        {
            v.quality = arg.split_once(':').and_then(|(_, q)| level(q)).unwrap_or(0);
            200
        }
        "/desktop/view" | "/desktop/view2" if v.valid() && !v.reader && arg == v.id => {
            let enhanced = path == "/desktop/view2";
            if v.away {
                if !enhanced || !reserved || !desktop_open() {
                    drop(d);
                    return respond(r.get_mut(), 403, "{}");
                }
                v.approved = Some(Instant::now());
                v.last = v.approved;
            }
            v.input.capable = enhanced && permission && !v.away;
            v.reader = true;
            drop(d);
            let w = r.get_mut();
            let result = (|| -> io::Result<()> {
                w.sock.set_write_timeout(Some(Duration::from_secs(3)))?;
                write!(w,"HTTP/1.1 200 OK\r\nConnection: close\r\nCache-Control: no-store\r\nContent-Type: application/octet-stream\r\n\r\n")?;
                w.flush()?;
                let mut beat = Instant::now();
                loop {
                    let frame = {
                        let mut state = s.data.lock().unwrap();
                        if !allowed(&state)
                            || state.desktop.id != arg
                            || !state.desktop.valid()
                            || state.desktop.away && !state.away.active()
                        {
                            break;
                        }
                        state
                            .desktop
                            .frame
                            .take()
                            .map(|(at, data)| (state.desktop.input.stamp(at), data))
                    };
                    if let Some((stamp, data)) = frame {
                        if !desktop_open() {
                            break;
                        }
                        let began = Instant::now();
                        w.write_all(&(data.len() as u32).to_be_bytes())?;
                        if enhanced {
                            w.write_all(&stamp)?;
                        }
                        w.write_all(&data)?;
                        w.flush()?;
                        beat = Instant::now();
                        let mut state = s.data.lock().unwrap();
                        let view = &mut state.desktop;
                        if view.id != arg {
                            break;
                        }
                        view.sent += 1;
                        view.bytes += data.len() as u64;
                        view.write_ms += beat.duration_since(began).as_millis() as u64;
                    } else {
                        if beat.elapsed().as_secs() >= 1 {
                            w.write_all(&[0; 4])?;
                            w.flush()?;
                            beat = Instant::now();
                        }
                        thread::sleep(Duration::from_millis(10));
                    }
                }
                Ok(())
            })();
            let mut state = s.data.lock().unwrap();
            if state.desktop.id == arg {
                state.desktop = DesktopView::default()
            }
            return result;
        }
        _ => 409,
    };
    d.revision += 1;
    drop(d);
    respond(r.get_mut(), status, &out.to_string())
}
#[test]
fn desktop_expiry() {
    let mut v = DesktopView::default();
    assert!(!v.valid());
    v.requested = Some(Instant::now());
    assert!(v.valid());
    v.approved = v.requested;
    assert!(!v.valid());
    v.last = v.requested;
    assert!(v.valid());
    v.last = Some(Instant::now() - Duration::from_secs(6));
    assert!(!v.valid());
    assert!(v.info().is_null());
}
