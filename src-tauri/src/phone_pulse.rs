// Latest Android snapshot only. Never write notification data to disk.
const PULSE_TTL: u64 = 55;
#[derive(Default)]
struct Pulse {
    at: Option<Instant>,
    battery: Option<u8>,
    charging: bool,
    background: bool,
    sleeping: bool,
    remote: bool,
    standby: bool,
    rtt: Option<u64>,
    interval: u64,
    enabled: bool,
    alerts: Vec<Value>,
    ack: String,
    sent: bool,
}
impl Pulse {
    fn timeout(&self) -> u64 {
        if self.background {
            PULSE_TTL.max(self.interval + 30)
        } else {
            PULSE_TTL
        }
    }
    fn fresh(&self) -> bool {
        self.at
            .is_some_and(|t| t.elapsed().as_secs() < self.timeout())
    }
    fn view(&self) -> Value {
        if !self.fresh() {
            return Value::Null;
        }
        json!({"standby":self.standby,"remote":self.remote,"battery":self.battery,"charging":self.charging,"background":self.background,"sleeping":self.sleeping,"interval":self.interval,"enabled":self.enabled,"alerts":self.alerts})
    }
}
fn presence(d: &Data) -> (&'static str, Option<u64>) {
    let age = d.last_sync.max(d.last).map(|t| t.elapsed().as_secs());
    let state = if d.pulse.fresh() && d.pulse.sleeping {
        "sleeping"
    } else if d.pulse.fresh() || d.last.is_some_and(|t| t.elapsed().as_secs() < 12) {
        "online"
    } else if d
        .retry_until
        .is_some_and(|deadline| deadline > Instant::now())
    {
        "reconnecting"
    } else {
        "offline"
    };
    (state, age)
}
fn clipped(value: &Value, n: usize) -> String {
    value
        .as_str()
        .unwrap_or("")
        .chars()
        .filter(|c| !c.is_control() && !matches!(c,'\u{202a}'..='\u{202e}'|'\u{2066}'..='\u{2069}'))
        .take(n)
        .collect()
}
fn parse_pulse(body: &[u8], allowed: bool) -> Option<Pulse> {
    let v: Value = serde_json::from_slice(body).ok()?;
    if !v.is_object() {
        return None;
    }
    if v.as_object()?.is_empty() {
        return Some(Pulse::default());
    }
    let mut p = Pulse {
        at: Some(Instant::now()),
        battery: v["battery"].as_u64().filter(|x| *x <= 100).map(|x| x as u8),
        charging: v["charging"] == true,
        background: v["background"] == true,
        remote: v["remote"] == true && v["background"] != true,
        standby: v["standby"] == true,
        rtt: v["rtt"].as_u64().filter(|ms| *ms < 60000),
        sleeping: v["background"] == true && v["sleeping"] == true,
        interval: v["interval"].as_u64().unwrap_or(30).clamp(15, 90),
        enabled: allowed && v["enabled"] == true,
        alerts: vec![],
        ack: clipped(&v["replyAck"], 32),
        sent: v["replySent"] == true,
    };
    if p.enabled {
        for item in v["alerts"].as_array().into_iter().flatten() {
            if p.alerts.len() == 30 {
                break;
            }
            let id = clipped(&item["id"], 64);
            let app = clipped(&item["app"], 60);
            if id.is_empty() || app.is_empty() || p.alerts.iter().any(|a| a["id"] == id) {
                continue;
            }
            let mut preview = clipped(&item["preview"], 160);
            if p.sleeping
                || p.standby
                || preview.chars().any(|x| x.is_numeric())
                || [
                    "otp",
                    "password",
                    "mật khẩu",
                    "verification",
                    "xác thực",
                    "security code",
                    "passcode",
                ]
                .iter()
                .any(|x| preview.to_lowercase().contains(x))
            {
                preview.clear()
            }
            let can_reply = item["reply"] == true
                && !preview.is_empty()
                && !p.background
                && !p.standby
                && !p.sleeping;
            p.alerts.push(json!({"reply":can_reply,"id":id,"app":app,"preview":preview,"time":item["time"].as_u64().filter(|n|*n<4102444800000)}));
        }
    }
    Some(p)
}
fn pulse_request(r: &mut BufReader<Wire>, s: &Session, auth: &str, len: u64) -> io::Result<()> {
    if len > 65536 {
        return respond(r.get_mut(), 413, "{}");
    }
    let authorized = |d: &Data| {
        s.active()
            && d.approved
            && auth.len() == 64
            && d.trust.as_ref().is_some_and(|t| t.digest == digest(auth))
    };
    // Read the bounded TLS record before closing so clients receive the denial.
    let valid_at_start = authorized(&s.data.lock().unwrap());
    let mut body = vec![0; len as usize];
    r.read_exact(&mut body)?;
    if !valid_at_start || !authorized(&s.data.lock().unwrap()) {
        return respond(r.get_mut(), 403, "{}");
    }
    match apply_pulse(s, auth, &body, None) {
        Some(reply) => respond(r.get_mut(), 200, &reply.to_string()),
        None => respond(r.get_mut(), 400, "{}"),
    }
}
fn apply_pulse(s: &Session, auth: &str, body: &[u8], socket: Option<&str>) -> Option<Value> {
    let mut d = s.data.lock().unwrap();
    if !s.active() || !d.approved || auth.len() != 64 || socket.is_some_and(|id| id != d.socket) {
        return None;
    }
    let t = d.trust.as_ref()?;
    if t.digest != digest(auth) {
        return None;
    }
    let allowed = t.notifications && !t.ios;
    let can_reply = allowed && t.text;
    let mut p = parse_pulse(body, allowed)?;
    if !can_reply || socket.is_none() {
        for item in &mut p.alerts {
            item["reply"] = json!(false);
        }
    }
    let reply = d.center.deliver(&p, socket);
    for item in &mut p.alerts {
        if d.center
            .used
            .iter()
            .any(|(id, time)| item["id"] == *id && item["time"] == *time)
        {
            item["reply"] = json!(false);
        }
    }
    let power = d.center.battery_event(&p);
    d.stats.record(&p, body.len());
    let fresh = d.pulse.fresh()
        && d.pulse.enabled
        && p.alerts.iter().any(|a| {
            !d.pulse
                .alerts
                .iter()
                .any(|b| a["id"] == b["id"] && a["time"] == b["time"])
        });
    d.last_sync = Some(Instant::now());
    if p.at.is_none() {
        d.last = None;
        d.retry_until = None;
    } else {
        d.retry_until = Some(Instant::now() + Duration::from_secs(p.timeout() + 90));
    }
    d.pulse = p;
    let event = if dev_allowed(&d) {
        d.build_event.clone()
    } else {
        Value::Null
    };
    let signal = d.signal.clone();
    drop(d);
    if let Some(f) = signal {
        if fresh {
            f("alert", 0)
        }
        if let Some((kind, level)) = power {
            f(kind, level)
        }
    }
    Some(json!({"notifications":allowed,"event":event,"reply":reply,"ack":true}))
}
