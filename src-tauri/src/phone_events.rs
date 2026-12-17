use base64::{engine::general_purpose::STANDARD, Engine};
use tungstenite::{
    protocol::{Role, WebSocket, WebSocketConfig},
    Message,
};

#[derive(Default)]
struct LinkStats {
    since: Option<Instant>,
    samples: u64,
    initial: Option<u8>,
    latest: Option<u8>,
    bytes: u64,
    rtt: Option<u64>,
    sockets: u64,
}
impl LinkStats {
    fn record(&mut self, p: &Pulse, size: usize) {
        if p.at.is_none() {
            return;
        }
        self.since.get_or_insert_with(Instant::now);
        self.samples += 1;
        self.bytes += size as u64;
        self.rtt = p.rtt;
        if let Some(level) = p.battery {
            self.initial.get_or_insert(level);
            self.latest = Some(level);
        }
    }
    fn view(&self, ws: bool) -> Value {
        json!({"seconds":self.since.map(|t|t.elapsed().as_secs()),"count":self.samples,
            "bytes":self.bytes,"rtt":self.rtt,"initial":self.initial,"latest":self.latest,
            "stream":ws,"connections":self.sockets})
    }
}

fn socket_key(nonce: &str) -> String {
    STANDARD.encode(sha1::Sha1::digest(
        format!("{nonce}258EAFA5-E914-47DA-95CA-C5AB0DC85B11").as_bytes(),
    ))
}

fn event_stream<'a>(
    mut r: BufReader<Wire>,
    s: &Session,
    h: &dyn Fn(&str) -> &'a str,
    video: bool,
) -> io::Result<()> {
    let nonce = h("sec-websocket-key");
    let auth = h("x-phone");
    if !h("upgrade").eq_ignore_ascii_case("websocket")
        || !h("connection")
            .split(',')
            .any(|x| x.trim().eq_ignore_ascii_case("upgrade"))
        || h("sec-websocket-version") != "13"
        || !h("origin").is_empty()
        || !matches!(STANDARD.decode(nonce),Ok(v) if v.len()==16)
    {
        return respond(r.get_mut(), 400, "{}");
    }
    if video {return video_stream(r,s,auth,nonce);}
    let token = secret();
    {
        let mut d = s.data.lock().unwrap();
        if !s.active()
            || !d.approved
            || auth.len() != 64
            || !d
                .trust
                .as_ref()
                .is_some_and(|t| !t.ios && t.digest == digest(auth))
        {
            drop(d);
            return respond(r.get_mut(), 403, "{}");
        }
        d.socket = token.clone();
        d.stats.sockets += 1;
        d.sleep_request = None;
    }
    let result = (|| -> io::Result<()> {
        let w = r.get_mut();
        write!(w,"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {}\r\n\r\n",socket_key(nonce))?;
        w.flush()?;
        w.sock.set_read_timeout(Some(Duration::from_millis(450)))?;
        w.sock.set_write_timeout(Some(Duration::from_secs(3)))?;
        let config = WebSocketConfig::default()
            .max_message_size(Some(65536))
            .max_frame_size(Some(65536));
        let mut ws = WebSocket::from_raw_socket(WsWire(r), Role::Server, Some(config));
        let mut previous = None;
        let mut deadline = Instant::now() + Duration::from_secs(12);
        while s.active() && Instant::now() < deadline {
            let push = {
                let mut d = s.data.lock().unwrap();
                if d.socket != token || !d.approved {
                    break;
                }
                let request = d.sleep_request.take().is_some_and(|t| {
                    t.elapsed().as_secs() < 5 && d.pulse.fresh() && d.pulse.remote
                });
                let changed = previous.replace(d.revision) != Some(d.revision);
                if request || changed {
                    Some(json!({"changed":changed,"standby":request}).to_string())
                } else {
                    None
                }
            };
            if let Some(text) = push {
                ws.send(Message::Text(text.into()))
                    .map_err(io::Error::other)?;
            }
            match ws.read() {
                Ok(Message::Text(text)) => {
                    let Some(reply) = apply_pulse(s, auth, text.as_bytes(), Some(&token)) else {
                        break;
                    };
                    deadline = Instant::now() + Duration::from_secs(135);
                    ws.send(Message::Text(reply.to_string().into()))
                        .map_err(io::Error::other)?;
                }
                Ok(Message::Ping(_) | Message::Pong(_)) => {
                    ws.flush().map_err(io::Error::other)?;
                }
                Err(tungstenite::Error::Io(e))
                    if matches!(
                        e.kind(),
                        io::ErrorKind::WouldBlock | io::ErrorKind::TimedOut
                    ) =>
                {
                    continue
                }
                _ => break,
            }
        }
        let _ = ws.close(None);
        Ok(())
    })();
    let mut d = s.data.lock().unwrap();
    if d.socket == token {
        d.socket.clear();
        d.center.cancel();
        d.sleep_request = None;
    }
    result
}

struct WsWire(BufReader<Wire>);
impl Read for WsWire {
    fn read(&mut self, b: &mut [u8]) -> io::Result<usize> {
        self.0.read(b)
    }
}
impl Write for WsWire {
    fn write(&mut self, b: &[u8]) -> io::Result<usize> {
        self.0.get_mut().write(b)
    }
    fn flush(&mut self) -> io::Result<()> {
        self.0.get_mut().flush()
    }
}
