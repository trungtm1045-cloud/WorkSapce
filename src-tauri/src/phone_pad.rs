// Explicit Android request + short-lived grant renewed by the visible desktop panel.
#[derive(Default)]
struct PhonePad {
    id: String,
    requested: Option<Instant>,
    granted: Option<Instant>,
    visible: Option<Instant>,
    last: Option<Instant>,
    seq: u64,
}
impl PhonePad {
    fn seconds(&self) -> u64 {
        if !self.visible.is_some_and(|t| t.elapsed().as_secs() < 5) {
            return 0;
        }
        self.granted
            .map_or(0, |t| 300u64.saturating_sub(t.elapsed().as_secs()))
    }
    fn pending(&self) -> bool {
        self.granted.is_none() && self.requested.is_some_and(|t| t.elapsed().as_secs() < 45)
    }
    fn view(&self) -> Value {
        if !self.pending() && self.seconds() == 0 {
            return Value::Null;
        }
        json!({"id":self.id,"seconds":self.seconds()})
    }
    fn command(&mut self, op: &str, id: &str) -> bool {
        if id.is_empty() || self.id != id {
            return false;
        }
        match op {
            "pad_stop" => *self = Self::default(),
            "pad_allow" if self.pending() => {
                self.granted = Some(Instant::now());
                self.visible = self.granted;
            }
            "pad_alive" if self.seconds() > 0 => self.visible = Some(Instant::now()),
            _ => return false,
        }
        true
    }
    fn accept(&mut self, id: &str, seq: u64, event: [i32; 3]) -> bool {
        if self.seconds() == 0
            || self.id != id
            || seq <= self.seq
            || self.last.is_some_and(|t| t.elapsed().as_millis() < 15)
        {
            return false;
        }
        let [kind, x, y] = event;
        let ok = match kind {
            0 => (-240..=240).contains(&x) && (-240..=240).contains(&y),
            1 => x == 0 && y == 0,
            2 => x == 0 && matches!(y, -1 | 1),
            _ => false,
        };
        if ok {
            self.seq = seq;
            self.last = Some(Instant::now());
        }
        ok
    }
}
fn pad_allowed(d: &Data) -> bool {
    d.approved
        && d.trust
            .as_ref()
            .is_some_and(|t| !t.ios && !t.block_control && !t.block_screen)
}
fn pad_request(
    r: &mut BufReader<Wire>,
    s: &Session,
    auth: &str,
    ip: &str,
    path: &str,
    len: u64,
) -> io::Result<()> {
    if len > 256 {
        return respond(r.get_mut(), 413, "{}");
    }
    let mut buf = vec![0; len as usize];
    r.read_exact(&mut buf)?;
    let mut d = s.data.lock().unwrap();
    let mut reply = json!({});
    let status =
        if !s.active() || !pad_allowed(&d) || auth.is_empty() || auth != d.key || ip != d.peer {
            403
        } else if path == "/pad/request" && len == 0 {
            if d.pad.pending() || d.pad.seconds() > 0 {
                409
            } else {
                d.pad = PhonePad {
                    id: secret(),
                    requested: Some(Instant::now()),
                    ..Default::default()
                };
                reply = d.pad.view();
                200
            }
        } else if let Ok(v) = serde_json::from_slice::<Value>(&buf) {
            let id = v["id"].as_str().unwrap_or("");
            if path == "/pad/stop" && d.pad.command("pad_stop", id) {
                200
            } else if path == "/pad/input" {
                if let Ok(event) = serde_json::from_value::<[i32; 3]>(v["event"].clone()) {
                    if d.pad.accept(id, v["seq"].as_u64().unwrap_or(0), event) {
                        apply_pad(event);
                        200
                    } else {
                        403
                    }
                } else {
                    400
                }
            } else {
                400
            }
        } else {
            400
        };
    drop(d);
    respond(r.get_mut(), status, &reply.to_string())
}
#[cfg(test)]
fn apply_pad(_: [i32; 3]) {}
#[cfg(not(test))]
fn apply_pad([kind, x, y]: [i32; 3]) {
    #[repr(C)]
    struct Point {
        x: i32,
        y: i32,
    }
    #[link(name = "user32")]
    extern "system" {
        fn GetCursorPos(p: *mut Point) -> i32;
        fn WindowFromPoint(p: Point) -> isize;
        fn GetAncestor(w: isize, flags: u32) -> isize;
        fn GetWindowThreadProcessId(w: isize, p: *mut u32) -> u32;
        fn GetAsyncKeyState(v: i32) -> i16;
        fn mouse_event(flags: u32, dx: u32, dy: u32, data: u32, extra: usize);
    }
    // Only bounded relative motion, a complete primary click, and one wheel notch.
    unsafe {
        if kind != 0 {
            // Keep desktop consent dialogs and modified clicks out of the remote input path.
            let mut point = Point { x: 0, y: 0 };
            let mut pid = 0;
            if GetCursorPos(&mut point) == 0
                || GetWindowThreadProcessId(GetAncestor(WindowFromPoint(point), 2), &mut pid) == 0
                || pid == std::process::id()
                || [16, 17, 18, 91, 92]
                    .iter()
                    .any(|k| GetAsyncKeyState(*k) < 0)
            {
                return;
            }
        }
        match kind {
            0 => mouse_event(1, x as u32, y as u32, 0, 0),
            1 => mouse_event(2 | 4, 0, 0, 0, 0),
            2 => mouse_event(0x800, 0, 0, (120 * y) as u32, 0),
            _ => {}
        }
    }
}
#[test]
fn pad_requires_local_consent_and_fresh_sequence() {
    let mut p = PhonePad {
        id: "one".into(),
        requested: Some(Instant::now()),
        ..Default::default()
    };
    assert!(!p.accept("one", 1, [1, 0, 0]));
    assert!(!p.command("pad_allow", "bad"));
    assert!(p.command("pad_allow", "one"));
    assert!(!p.accept("one", 1, [0, 999, 1]));
    assert!(!p.accept("one", 1, [3, 0, 0]));
    assert!(p.accept("one", 1, [1, 0, 0]));
    p.last = None;
    assert!(!p.accept("one", 1, [1, 0, 0]));
    p.visible = Some(Instant::now() - Duration::from_secs(6));
    assert!(!p.accept("one", 2, [2, 0, 1]));
    assert!(!p.command("pad_alive", "one"));
    assert!(p.command("pad_stop", "one"));
    assert!(p.view().is_null());
}
