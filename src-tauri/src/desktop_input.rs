//! Inputs are complete gestures, scoped to a PC-approved monitor and a recent video frame.
use super::{Instant, Value};
use windows_sys::Win32::{
    Foundation::{HWND, POINT, RECT},
    Graphics::Gdi::*,
    UI::{Input::KeyboardAndMouse::*, WindowsAndMessaging::*},
};

#[derive(Clone, PartialEq, Eq, serde::Serialize)]
pub(super) struct Display {
    name: String,
    x: i32,
    y: i32,
    w: i32,
    h: i32,
}
unsafe fn display(handle: HMONITOR) -> Option<Display> {
    let mut info: MONITORINFOEXW = std::mem::zeroed();
    info.monitorInfo.cbSize = std::mem::size_of_val(&info) as u32;
    if GetMonitorInfoW(handle, &mut info.monitorInfo) == 0 {
        return None;
    }
    let r = info.monitorInfo.rcMonitor;
    let name = String::from_utf16_lossy(&info.szDevice)
        .trim_end_matches('\0')
        .to_owned();
    Some(Display {
        name,
        x: r.left,
        y: r.top,
        w: r.right - r.left,
        h: r.bottom - r.top,
    })
}
pub(super) fn displays() -> Vec<Display> {
    unsafe extern "system" fn add(h: HMONITOR, _: HDC, _: *mut RECT, p: isize) -> i32 {
        if let Some(d) = display(h) {
            (*(p as *mut Vec<Display>)).push(d)
        }
        1
    }
    let mut out: Vec<Display> = vec![];
    unsafe {
        EnumDisplayMonitors(
            std::ptr::null_mut(),
            std::ptr::null(),
            Some(add),
            &mut out as *mut _ as isize,
        );
    }
    out
}
#[derive(Default)]
pub(super) struct Control {
    pub(super) pending: Option<Instant>,
    pub(super) ticket: String,
    pub(super) target: Option<Display>,
    pub(super) capable: bool,
    pub(super) source: Option<(u32, u32)>,
    serial: u32,
    accepted: u64,
    frames: std::collections::VecDeque<(u32, Instant, isize)>,
}
impl Control {
    pub(super) fn revoke(&mut self) {
        self.pending = None;
        self.ticket.clear();
        self.target = None;
        self.frames.clear();
    }
    pub(super) fn state(&self) -> u8 {
        if self.target.is_some() {
            2
        } else if self.pending.is_some_and(|t| t.elapsed().as_secs() < 30) {
            1
        } else if self.capable && self.source.is_some() {
            0
        } else {
            3
        }
    }
    pub(super) fn choices(&self) -> Vec<Display> {
        let Some((w, h)) = self.source else {
            return vec![];
        };
        displays()
            .into_iter()
            .filter(|d| d.w == w as i32 && d.h == h as i32)
            .collect()
    }
    pub(super) fn grant(&mut self, data: &str) -> bool {
        let Some((ticket, name)) = data.split_once(':') else {
            return false;
        };
        if self.state() != 1 || self.ticket.is_empty() || ticket != self.ticket {
            return false;
        }
        let Some(d) = self.choices().into_iter().find(|d| d.name == name) else {
            return false;
        };
        self.revoke();
        self.target = Some(d);
        true
    }
    pub(super) fn stamp(&mut self, at: Instant) -> [u8; 5] {
        self.serial = self.serial.wrapping_add(1);
        if self.target.is_some() {
            if self.frames.len() >= 120 {
                self.frames.pop_front();
            }
            self.frames
                .push_back((self.serial, at, unsafe { GetForegroundWindow() as isize }));
        }
        let mut header = [0; 5];
        header[0] = self.state();
        header[1..].copy_from_slice(&self.serial.to_be_bytes());
        header
    }
    pub(super) fn apply(&mut self, msg: &Value) -> bool {
        let Some(d) = self.target.as_ref() else {
            return false;
        };
        let seq = msg["seq"].as_u64().unwrap_or(0);
        let Some(&(_, _, focus)) = self.frames.iter().find(|(id, t, _)| {
            Some(*id as u64) == msg["frame"].as_u64() && t.elapsed().as_millis() < 1200
        }) else {
            return false;
        };
        if seq <= self.accepted {
            return false;
        }
        self.accepted = seq;
        if !displays().contains(d) {
            self.revoke();
            return false;
        }
        unsafe { dispatch(d, msg, focus) }
    }
}
fn point(d: &Display, v: &Value) -> Option<(i32, i32)> {
    let x = v[0].as_u64()?;
    let y = v[1].as_u64()?;
    if x > 10000 || y > 10000 {
        return None;
    }
    Some((
        d.x + ((x * (d.w - 1) as u64 + 5000) / 10000) as i32,
        d.y + ((y * (d.h - 1) as u64 + 5000) / 10000) as i32,
    ))
}
unsafe fn external(hwnd: HWND) -> bool {
    let mut pid = 0;
    !hwnd.is_null() && GetWindowThreadProcessId(hwnd, &mut pid) != 0 && pid != std::process::id()
}
fn mouse(flags: u32, x: i32, y: i32, data: i32) -> INPUT {
    INPUT {
        r#type: INPUT_MOUSE,
        Anonymous: INPUT_0 {
            mi: MOUSEINPUT {
                dx: x,
                dy: y,
                mouseData: data as u32,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}
fn key(vk: u16, scan: u16, flags: u32) -> INPUT {
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: vk,
                wScan: scan,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}
fn keyboard(kind: &str, text: &str) -> Option<Vec<INPUT>> {
    let mut events = vec![];
    if kind == "text" {
        if text.is_empty() || text.chars().count() > 512 || text.chars().any(char::is_control) {
            return None;
        }
        for c in text.encode_utf16() {
            events.push(key(0, c, KEYEVENTF_UNICODE));
            events.push(key(0, c, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP));
        }
    } else {
        let (modifier, code) = match text {
            "Enter" => (0, 13),
            "Esc" => (0, 27),
            "Tab" => (0, 9),
            "Backspace" => (0, 8),
            "←" => (0, 37),
            "↑" => (0, 38),
            "→" => (0, 39),
            "↓" => (0, 40),
            "Ctrl+A" => (17, 65),
            "Ctrl+C" => (17, 67),
            "Ctrl+V" => (17, 86),
            "Ctrl+Z" => (17, 90),
            "Ctrl+S" => (17, 83),
            "Shift+Tab" => (16, 9),
            "Alt+Tab" => (18, 9),
            _ => return None,
        };
        let flags = if (37..=40).contains(&code) {
            KEYEVENTF_EXTENDEDKEY
        } else {
            0
        };
        if modifier != 0 {
            events.push(key(modifier, 0, 0))
        }
        events.push(key(code, 0, flags));
        events.push(key(code, 0, flags | KEYEVENTF_KEYUP));
        if modifier != 0 {
            events.push(key(modifier, 0, KEYEVENTF_KEYUP))
        }
    }
    Some(events)
}
unsafe fn dispatch(d: &Display, v: &Value, focus: isize) -> bool {
    if [1, 2, 16, 17, 18, 91, 92]
        .iter()
        .any(|k| GetAsyncKeyState(*k) < 0)
    {
        return false;
    }
    let kind = v["kind"].as_str().unwrap_or("");
    let mut events = vec![];
    if matches!(kind, "key" | "text") {
        let win = GetForegroundWindow();
        if win as isize != focus
            || !external(win)
            || display(MonitorFromWindow(win, 0)).as_ref() != Some(d)
        {
            return false;
        }
        let Some(keys) = keyboard(kind, v["text"].as_str().unwrap_or("")) else {
            return false;
        };
        events = keys;
    } else {
        let Some((x, y)) = point(d, &v["p"]) else {
            return false;
        };
        let ox = GetSystemMetrics(SM_XVIRTUALSCREEN);
        let oy = GetSystemMetrics(SM_YVIRTUALSCREEN);
        let w = GetSystemMetrics(SM_CXVIRTUALSCREEN);
        let h = GetSystemMetrics(SM_CYVIRTUALSCREEN);
        if w <= 0 || h <= 0 {
            return false;
        }
        let mov = |a: i32, b: i32| {
            mouse(
                MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
                (((a - ox) as i64 * 65536 + 32768) / w as i64) as i32,
                (((b - oy) as i64 * 65536 + 32768) / h as i64) as i32,
                0,
            )
        };
        if !external(WindowFromPoint(POINT { x, y })) {
            return false;
        }
        events.push(mov(x, y));
        match kind {
            "move" => {}
            "tap" | "right" | "drag" => {
                let right = kind == "right";
                events.push(mouse(
                    if right {
                        MOUSEEVENTF_RIGHTDOWN
                    } else {
                        MOUSEEVENTF_LEFTDOWN
                    },
                    0,
                    0,
                    0,
                ));
                if kind == "drag" {
                    let Some((a, b)) = point(d, &v["end"]) else {
                        return false;
                    };
                    if !external(WindowFromPoint(POINT { x: a, y: b })) {
                        return false;
                    }
                    for i in 1..=12 {
                        events.push(mov(x + (a - x) * i / 12, y + (b - y) * i / 12));
                    }
                }
                events.push(mouse(
                    if right {
                        MOUSEEVENTF_RIGHTUP
                    } else {
                        MOUSEEVENTF_LEFTUP
                    },
                    0,
                    0,
                    0,
                ));
            }
            "wheel" => {
                let step = v["step"].as_i64().unwrap_or(0);
                if !(-6..=6).contains(&step) || step == 0 {
                    return false;
                }
                events.push(mouse(MOUSEEVENTF_WHEEL, 0, 0, 120 * step as i32));
            }
            _ => return false,
        }
    }
    let size = std::mem::size_of::<INPUT>() as i32;
    let n = SendInput(events.len() as u32, events.as_ptr(), size) as usize;
    if n > 0 && n < events.len() {
        // Never replay a partially accepted gesture. Only release buttons/modifiers.
        // Release only the keys/buttons actually pressed by the accepted prefix.
        let mut release = Vec::new();
        for ev in events.iter().take(n) {
            if ev.r#type == INPUT_KEYBOARD {
                let k = ev.Anonymous.ki;
                if k.dwFlags & KEYEVENTF_KEYUP == 0 {
                    release.push(key(k.wVk, k.wScan, k.dwFlags | KEYEVENTF_KEYUP));
                } else {
                    release.pop();
                }
            } else {
                match ev.Anonymous.mi.dwFlags {
                    MOUSEEVENTF_LEFTDOWN => release.push(mouse(MOUSEEVENTF_LEFTUP, 0, 0, 0)),
                    MOUSEEVENTF_RIGHTDOWN => release.push(mouse(MOUSEEVENTF_RIGHTUP, 0, 0, 0)),
                    MOUSEEVENTF_LEFTUP | MOUSEEVENTF_RIGHTUP => {
                        release.pop();
                    }
                    _ => {}
                }
            }
        }
        if !release.is_empty() {
            release.reverse();
            SendInput(release.len() as u32, release.as_ptr(), size);
        }
    }
    n == events.len()
}
#[test]
fn mapping_and_keys() {
    let d = Display {
        name: "left".into(),
        x: -1920,
        y: -40,
        w: 1920,
        h: 1080,
    };
    assert_eq!(point(&d, &serde_json::json!([0, 0])), Some((-1920, -40)));
    assert_eq!(
        point(&d, &serde_json::json!([10000, 10000])),
        Some((-1, 1039))
    );
    assert_eq!(point(&d, &serde_json::json!([10001, 0])), None);
    assert!(keyboard("text", "Mã phòng ban").is_some());
    assert!(keyboard("text", "abc\n").is_none());
    assert!(keyboard("key", "Ctrl+S").is_some());
    assert!(keyboard("key", "unknown").is_none());
}

#[test]
fn grant_cannot_cross_requests_or_frames() {
    let mut c = Control {
        capable: true,
        source: Some((1920, 1080)),
        pending: Some(Instant::now()),
        ticket: "new".into(),
        ..Default::default()
    };
    assert!(!c.grant("old:display"));
    assert_eq!(c.state(), 1);
    c.target = Some(Display {
        name: "sample".into(),
        x: 0,
        y: 0,
        w: 1920,
        h: 1080,
    });
    c.frames
        .push_back((10, Instant::now() - std::time::Duration::from_secs(2), 0));
    assert!(!c.apply(&serde_json::json!({"frame":10,"seq":1})));
    c.frames.push_back((11, Instant::now(), 0));
    c.accepted = 3;
    assert!(!c.apply(&serde_json::json!({"frame":11,"seq":3})));
    c.revoke();
    assert_eq!(c.state(), 0);
    assert!(c.frames.is_empty() && c.ticket.is_empty());
}
