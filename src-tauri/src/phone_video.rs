// Screen-only WSS. The eight byte prefix contains the AVC marker | PCM length,
// last round trip (u16), access unit type and flags. Optional grant follows PCM.
const VIDEO_LIMIT: usize = 1024 * 1024;
#[derive(Default)]
struct Video {
    capable: bool,
    connected: bool,
    sync: bool,
    queue: std::collections::VecDeque<Vec<u8>>,
}
impl Video {
    fn reset(&mut self) {
        self.queue.clear();
        self.sync = false;
    }
    #[cfg(test)]
    fn push(&mut self, body: &[u8]) -> Option<&'static str> {
        if !self.capable {
            return Some("jpeg");
        }
        self.push_validated(body, video_kind(body)?)
    }
    fn push_validated(&mut self, body: &[u8], kind: u8) -> Option<&'static str> {
        if self.queue.len() >= 3 {
            self.reset();
        }
        if kind == 1 {
            self.sync = true;
        }
        if !self.sync {
            return Some("key");
        }
        self.queue.push_back(body.to_vec());
        Some(if self.queue.len() > 1 { "slow" } else { "ok" })
    }
}
fn video_kind(b: &[u8]) -> Option<u8> {
    if b.len() < 8 || b.len() > VIDEO_LIMIT || b[7] > 3 {
        return None;
    }
    let header = u32::from_le_bytes(b[..4].try_into().ok()?);
    if header >> 31 != 1 {
        return None;
    }
    let pcm = (header & 0x7fff_ffff) as usize;
    if pcm > 16000 || pcm % 2 != 0 {
        return None;
    }
    // Flag 2 adds a u16 grant after PCM, negotiated only by new Android clients.
    let v = b.get(8 + pcm + usize::from(b[7] & 2)..)?;
    if b[6] == 3 {
        return v.is_empty().then_some(3);
    }
    if !v.starts_with(&[0, 0, 1]) && !v.starts_with(&[0, 0, 0, 1]) {
        return None;
    }
    let (mut sps, mut pps, mut idr, mut delta) = (false, false, false, false);
    for (i, w) in v.windows(3).enumerate() {
        if w != [0, 0, 1] {
            continue;
        }
        let nal = *v.get(i + 3)?;
        if nal & 128 != 0 || i + 4 >= v.len() {
            return None;
        }
        match nal & 31 {
            7 if i + 7 <= v.len() => sps = true,
            8 if sps => pps = true,
            5 if pps => idr = true,
            1 => delta = true,
            6 | 9 | 12 => {}
            _ => return None,
        }
    }
    match b[6] {
        1 if idr && !delta => Some(1),
        2 if delta && !idr && !sps => Some(2),
        _ => None,
    }
}
impl Screen {
    fn accept_video(&mut self, bytes: &[u8]) -> Option<(&'static str, Option<[u16; 6]>)> {
        if !self.video.capable {
            self.take_gesture(0);
            return Some(("jpeg", None));
        }
        let kind = video_kind(bytes)?;
        let epoch = if bytes[7] & 2 != 0 {
            let pos = 8 + u16::from_le_bytes([bytes[0], bytes[1]]) as usize;
            u16::from_le_bytes([bytes[pos], bytes[pos + 1]])
        } else {
            0
        };
        if epoch != self.epoch {
            self.video.reset();
            self.take_gesture(0);
        }
        let status = self.video.push_validated(bytes, kind)?;
        let gesture = if status == "key" {
            self.take_gesture(0);
            None
        } else if kind == 3 {
            None
        } else {
            self.take_gesture(epoch)
        };
        Some((status, gesture))
    }
}
fn video_allowed(s: &Session, d: &Data, ticket: &str) -> bool {
    s.active()
        && d.approved
        && d.trust.as_ref().is_some_and(|t| !t.ios && !t.block_screen)
        && !d.screen.expired()
        && !ticket.is_empty()
        && d.screen.ticket == ticket
        && (d.screen.video.connected || d.screen.epoch == 0)
}
fn video_stream(mut r: BufReader<Wire>, s: &Session, ticket: &str, nonce: &str) -> io::Result<()> {
    {
        let mut d = s.data.lock().unwrap();
        if !video_allowed(s, &d, ticket) || !d.screen.video.capable || d.screen.video.connected {
            drop(d);
            return respond(r.get_mut(), 403, "{}");
        }
        d.screen.video.connected = true;
        d.screen.video.reset();
        d.screen.packet.clear();
        d.screen.pending = None;
    }
    let result = (|| -> io::Result<()> {
        let w = r.get_mut();
        write!(w,"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {}\r\n\r\n",socket_key(nonce))?;
        w.flush()?;
        w.sock.set_nodelay(true)?;
        w.sock.set_read_timeout(Some(Duration::from_secs(3)))?;
        w.sock.set_write_timeout(Some(Duration::from_secs(2)))?;
        let conf = WebSocketConfig::default()
            .max_message_size(Some(VIDEO_LIMIT))
            .max_frame_size(Some(VIDEO_LIMIT));
        let mut ws = WebSocket::from_raw_socket(WsWire(r), Role::Server, Some(conf));
        while s.active() {
            let Ok(Message::Binary(bytes)) = ws.read() else {
                break;
            };
            let (status, gesture) = {
                let mut d = s.data.lock().unwrap();
                if !video_allowed(s, &d, ticket) || !d.screen.video.connected {
                    break;
                }
                if bytes.get(7).is_some_and(|b| b & 2 != 0)
                    && d.trust.as_ref().is_some_and(|t| t.block_control)
                {
                    break;
                }
                let Some(status) = d.screen.accept_video(&bytes) else {
                    break;
                };
                d.screen.first_frame_pending = false;
                d.screen.last = Some(Instant::now());
                d.last = d.screen.last;
                status
            };
            ws.send(Message::Text(
                json!({"ack":true,"video":status,"gesture":gesture})
                    .to_string()
                    .into(),
            ))
            .map_err(io::Error::other)?;
            if status == "jpeg" {
                break;
            }
        }
        let _ = ws.close(None);
        Ok(())
    })();
    let mut d = s.data.lock().unwrap();
    if d.screen.ticket == ticket {
        d.screen.take_gesture(0);
        d.screen.video.connected = false;
        d.screen.video.reset();
    }
    result
}
#[cfg(test)]
mod video_tests {
    use super::*;
    fn sample(kind: u8) -> Vec<u8> {
        let mut b = vec![0, 0, 0, 128, 0, 0, kind, 0];
        if kind == 1 {
            b.extend([
                0, 0, 0, 1, 103, 66, 0, 31, 0, 0, 1, 104, 11, 0, 0, 1, 101, 1,
            ])
        }
        if kind == 2 {
            b.extend([0, 0, 1, 65, 1])
        }
        b
    }
    #[test]
    fn hd_control_requires_keyframe_and_matching_grant() {
        let mut s = Screen::default();
        s.video.capable = true;
        let packet = |kind, grant| {
            let mut b = sample(kind);
            b[7] = 2;
            b.splice(8..8, [grant, 0]);
            b
        };
        let g = [3, 100, 200, 100, 200, 60];
        assert_eq!(s.accept_video(&packet(2, 3)), Some(("key", None)));
        assert_eq!(s.epoch, 0);
        assert_eq!(s.accept_video(&packet(1, 3)), Some(("ok", None)));
        s.pending = Some((Instant::now(), g));
        assert_eq!(s.accept_video(&packet(2, 3)), Some(("slow", Some(g))));
        assert_eq!(s.accept_video(&packet(2, 3)), Some(("slow", None)));
        s.pending = Some((Instant::now(), g));
        assert_eq!(s.accept_video(&packet(1, 4)), Some(("ok", None)));
        assert!(s.pending.is_none());
        assert_eq!(s.accept_video(&packet(2, 0)), Some(("key", None)));
        assert_eq!(s.epoch, 0);
    }
    #[test]
    fn bound_video_backlog_and_resync() {
        let mut v = Video {
            capable: true,
            ..Video::default()
        };
        assert_eq!(v.push(&sample(2)), Some("key"));
        assert_eq!(v.push(&sample(1)), Some("ok"));
        assert_eq!(v.push(&sample(2)), Some("slow"));
        assert_eq!(v.push(&sample(3)), Some("slow"));
        assert_eq!(v.push(&sample(2)), Some("key"));
        assert!(v.queue.is_empty());
        assert_eq!(v.push(&sample(1)), Some("ok"));
        v.capable = false;
        assert_eq!(v.push(&sample(2)), Some("jpeg"));
    }
    #[test]
    fn avc_parser_checks_lengths_and_parameter_sets() {
        for kind in 1..=3 {
            assert_eq!(video_kind(&sample(kind)), Some(kind))
        }
        let mut b = sample(1);
        for (i, n) in [
            (0, 1),
            (3, 0),
            (6, 2),
            (6, 3),
            (7, 9),
            (12, 6),
            (19, 6),
            (24, 1),
        ] {
            let mut bad = b.clone();
            bad[i] = n;
            assert_eq!(video_kind(&bad), None, "byte {i}");
        }
        for i in 0..8 {
            assert!(video_kind(&b[..i]).is_none());
        }
        b.resize(VIDEO_LIMIT + 1, 0);
        assert!(video_kind(&b).is_none());
    }
}
