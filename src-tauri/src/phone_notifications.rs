// A reply can leave the desktop only on the next authenticated pulse on the same socket.
#[derive(Default)]
struct NotificationState {
    pending: Option<PendingReply>,
    used: std::collections::VecDeque<(String, u64)>,
    result: &'static str,
    battery: Option<(u8, bool)>,
    low: bool,
    full: bool,
}
struct PendingReply {
    ticket: String,
    id: String,
    time: u64,
    text: Option<String>,
    socket: String,
    started: Instant,
}
impl NotificationState {
    fn status(&self) -> &'static str {
        match &self.pending {
            Some(r) if r.started.elapsed().as_secs() >= 15 => {
                if r.text.is_some() {
                    "expired"
                } else {
                    "unknown"
                }
            }
            Some(_) => "pending",
            None => self.result,
        }
    }
    fn cancel(&mut self) {
        if let Some(r) = self.pending.take() {
            self.result = if r.text.is_some() {
                "expired"
            } else {
                "unknown"
            };
        }
    }
    fn battery_event(&mut self, p: &Pulse) -> Option<(&'static str, u8)> {
        let level = p.battery?;
        let previous = self.battery.replace((level, p.charging));
        if p.charging || level >= 23 {
            self.low = false
        }
        if level < 98 || !p.charging {
            self.full = false
        }
        if level <= 20 && !p.charging && !self.low {
            self.low = true;
            return Some(("low", level));
        }
        if level == 100 && p.charging && !self.full {
            self.full = true;
            return Some(("full", level));
        }
        if !p.charging && previous.is_some_and(|(_, c)| c) {
            return Some(("unplug", level));
        }
        None
    }
    fn deliver(&mut self, p: &Pulse, socket: Option<&str>) -> Value {
        let Some(r) = self.pending.as_mut() else {
            return Value::Null;
        };
        if r.started.elapsed().as_secs() >= 15 {
            self.cancel();
            return Value::Null;
        }
        if r.text.is_none() {
            if p.ack == r.ticket {
                self.result = if p.sent { "sent" } else { "rejected" };
                self.pending = None;
            }
            return Value::Null;
        }
        if socket != Some(r.socket.as_str()) || !p.permits_reply(&r.id, r.time) {
            self.cancel();
            return Value::Null;
        }
        if self.used.len() >= 64 {
            self.used.pop_front();
        }
        self.used.push_back((r.id.clone(), r.time));
        json!({"id":r.id,"time":r.time,"text":r.text.take(),"ticket":r.ticket})
    }
}
impl Pulse {
    fn permits_reply(&self, id: &str, time: u64) -> bool {
        self.fresh()
            && self.enabled
            && !self.background
            && !self.sleeping
            && !self.standby
            && time > 0
            && self
                .alerts
                .iter()
                .any(|item| item["reply"] == true && item["id"] == id && item["time"] == time)
    }
}
fn queue_reply(d: &mut Data, input: &str) -> Result<()> {
    let request: Value = serde_json::from_str(input).map_err(|_| "Thiếu thông tin phản hồi")?;
    let id = request["id"].as_str().unwrap_or("");
    let time = request["time"].as_u64().unwrap_or(0);
    let text = request["text"].as_str().unwrap_or("").trim();
    if text.is_empty()
        || text.encode_utf16().count() > 500
        || text.chars().any(|c| c.is_control() && c != '\n')
    {
        return Err("Nhập từ 1 đến 500 ký tự.".into());
    }
    if !d.approved
        || request["session"] != d.dev_session
        || !d
            .trust
            .as_ref()
            .is_some_and(|x| !x.ios && x.notifications && x.text)
        || d.socket.is_empty()
        || !d.pulse.permits_reply(id, time)
    {
        return Err("Thông báo đã thay đổi hoặc điện thoại chưa cho phép trả lời.".into());
    }
    if d.center.status() == "pending" || d.center.used.iter().any(|(k, t)| k == id && *t == time) {
        return Err("Yêu cầu đã được xử lý. Kiểm tra trên điện thoại.".into());
    }
    d.center.pending = Some(PendingReply {
        ticket: secret(),
        id: id.into(),
        time,
        text: Some(text.into()),
        socket: d.socket.clone(),
        started: Instant::now(),
    });
    d.revision += 1;
    Ok(())
}
#[cfg(test)]
mod center_tests {
    use super::*;
    #[test]
    fn battery_edges() {
        let mut center = NotificationState::default();
        let mut change = |level, charging| {
            center.battery_event(&Pulse {
                battery: Some(level),
                charging,
                ..Pulse::default()
            })
        };
        assert_eq!(change(21, false), None);
        assert_eq!(change(20, false), Some(("low", 20)));
        assert_eq!(change(18, false), None);
        assert_eq!(change(21, false), None);
        assert_eq!(change(20, false), None);
        assert_eq!(change(45, true), None);
        assert_eq!(change(100, true), Some(("full", 100)));
        assert_eq!(change(100, true), None);
        assert_eq!(change(99, false), Some(("unplug", 99)));
        assert_eq!(change(98, false), None);
    }
    fn ready() -> Data {
        let pulse=parse_pulse(br#"{"enabled":true,"alerts":[{"id":"a","time":42,"app":"Chat","preview":"Hi","reply":true}]}"#,true).unwrap();
        Data {
            dev_session: "session".into(),
            approved: true,
            trust: Some(Trust {
                notifications: true,
                text: true,
                ..Trust::default()
            }),
            socket: "first".into(),
            pulse,
            ..Data::default()
        }
    }
    const MSG: &str = r#"{"session":"session","id":"a","time":42,"text":"OK"}"#;
    #[test]
    fn single_delivery_requires_receipt() {
        let mut d = ready();
        queue_reply(&mut d, MSG).unwrap();
        assert!(queue_reply(&mut d, MSG).is_err());
        let v = d.center.deliver(&d.pulse, Some("first"));
        assert_eq!(v["text"], "OK");
        assert!(d.center.deliver(&d.pulse, Some("first")).is_null());
        d.pulse.sent = true;
        d.pulse.ack = "wrong".into();
        d.center.deliver(&d.pulse, Some("first"));
        assert_eq!(d.center.status(), "pending");
        d.pulse.ack = v["ticket"].as_str().unwrap().into();
        d.center.deliver(&d.pulse, Some("first"));
        assert_eq!(d.center.status(), "sent");
        assert!(queue_reply(&mut d, MSG).is_err());
    }
    #[test]
    fn stale_or_hidden_reply_blocked() {
        let mut d = ready();
        for bad in [
            MSG.replace("42", "43"),
            MSG.replace("session", "other"),
            MSG.replace("OK", " "),
            MSG.replace("OK", &"a".repeat(501)),
        ] {
            assert!(queue_reply(&mut d, &bad).is_err());
        }
        d.trust.as_mut().unwrap().text = false;
        assert!(queue_reply(&mut d, MSG).is_err());
        for n in 0..6 {
            let mut d = ready();
            queue_reply(&mut d, MSG).unwrap();
            match n {
                0 => d.pulse.alerts.clear(),
                1 => d.pulse.alerts[0]["time"] = json!(43),
                2 => d.pulse.background = true,
                3 => d.pulse.standby = true,
                4 => {
                    d.center.pending.as_mut().unwrap().started =
                        Instant::now() - Duration::from_secs(16)
                }
                _ => d.socket = "second".into(),
            }
            assert!(d.center.deliver(&d.pulse, Some(&d.socket)).is_null());
            assert_eq!(d.center.status(), "expired");
        }
        d.pulse=parse_pulse(br#"{"enabled":true,"alerts":[{"id":"a","time":42,"app":"Chat","preview":"OTP 888","reply":true}]}"#,true).unwrap();
        assert!(!d.pulse.permits_reply("a", 42));
    }
}
