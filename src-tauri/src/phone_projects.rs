// Volatile snapshots only. Android never supplies a project path or command.
use super::*;

#[derive(Default)]
pub(super) struct Share {
    key: String,
    at: Option<Instant>,
    items: Value,
    pending: Option<(Instant, Value)>,
    spent: std::collections::HashSet<String>,
}
impl Share {
    fn fresh(&self, key: &str) -> bool {
        !key.is_empty()
            && self.key == key
            && self
                .at
                .is_some_and(|t| t.elapsed() < Duration::from_secs(6))
    }
    fn pending(&self) -> Value {
        self.pending
            .as_ref()
            .filter(|(t, _)| t.elapsed() < Duration::from_secs(30))
            .map(|(_, v)| v.clone())
            .unwrap_or_default()
    }
    fn permits(&self, id: &str, op: &str) -> bool {
        self.items.as_array().is_some_and(|rows| {
            rows.iter().any(|row| {
                row["id"] == id
                    && row["actions"]
                        .as_array()
                        .is_some_and(|ops| ops.iter().any(|a| a == op))
            })
        })
    }
    fn submit(&mut self, id: &str, op: &str) -> bool {
        if !matches!(op, "start" | "stop" | "restart")
            || !self.pending().is_null()
            || self.spent.contains(id)
            || !self.permits(id, op)
        {
            return false;
        }
        self.spent.insert(id.to_owned());
        self.pending = Some((Instant::now(), json!({"ticket":secret(),"id":id,"op":op})));
        true
    }
}
fn allowed(d: &Data) -> bool {
    d.approved
        && !d.key.is_empty()
        && d.trust
            .as_ref()
            .is_some_and(|t| !t.ios && !t.digest.is_empty())
}
pub(super) fn mobile(d: &Data) -> Value {
    if !allowed(d) || !d.projects.fresh(&d.key) {
        return Value::Null;
    }
    json!({"items":d.projects.items,"pending":d.projects.pending()["id"]})
}
pub(super) fn command(s: &Session, action: &str, arg: &str) -> Value {
    let mut d = s.data.lock().unwrap();
    let v: Value = serde_json::from_str(arg).unwrap_or_default();
    if !s.active() || !allowed(&d) || v["session"] != d.dev_session {
        return json!(false);
    }
    if action == "projects_clear" {
        d.projects = Share::default();
        return json!(true);
    }
    if action == "projects_sync"
        && arg.len() <= 65536
        && v["items"].as_array().is_some_and(|rows| rows.len() <= 12)
    {
        if !d.projects.fresh(&d.key) {
            d.projects = Share {
                key: d.key.clone(),
                ..Default::default()
            }
        }
        d.projects.at = Some(Instant::now());
        d.projects.spent.retain(|id| {
            v["items"]
                .as_array()
                .is_some_and(|items| items.iter().any(|p| p["id"] == *id))
        });
        d.projects.items = v["items"].clone();
        let p = d.projects.pending();
        if !d.projects.permits(
            p["id"].as_str().unwrap_or(""),
            p["op"].as_str().unwrap_or(""),
        ) {
            if let Some((_, old)) = d.projects.pending.take() {
                return json!({"expired":old["id"]});
            }
            return Value::Null;
        }
        return p;
    }
    if action == "projects_decide" && d.projects.fresh(&d.key) {
        let p = d.projects.pending();
        if !p.is_null() && v["ticket"] == p["ticket"] && v["id"] == p["id"] && v["op"] == p["op"] {
            d.projects.pending = None;
            let ok = v["approve"] == true && desktop_open();
            if let Some(t) = d.trust.as_mut() {
                t.log(if ok {
                    "Project · Approved"
                } else {
                    "Project · Denied"
                })
            }
            return json!(ok);
        }
    }
    json!(false)
}
pub(super) fn request(
    r: &mut BufReader<Wire>,
    s: &Session,
    auth: &str,
    ip: &str,
    len: u64,
) -> io::Result<()> {
    let valid = |d: &Data| {
        s.active() && allowed(d) && auth == d.key && ip == d.peer && d.projects.fresh(auth)
    };
    if !(37..=40).contains(&len) || !valid(&s.data.lock().unwrap()) {
        return respond(r.get_mut(), 403, "{}");
    }
    let mut body = vec![0; len as usize];
    r.read_exact(&mut body)?;
    let mut d = s.data.lock().unwrap();
    let ok = valid(&d)
        && std::str::from_utf8(&body)
            .ok()
            .and_then(|b| b.split_once(':'))
            .is_some_and(|(id, op)| id.len() == 32 && d.projects.submit(id, op));
    drop(d);
    respond(r.get_mut(), if ok { 200 } else { 409 }, "{}")
}
#[test]
fn project_action_scope() {
    let mut x = Share {
        items: json!([{"id":"a","actions":["start"]},{"id":"b","actions":[]}]),
        ..Default::default()
    };
    assert!(!x.submit("b", "start") && !x.submit("a", "stop") && !x.submit("a", "shell"));
    assert!(x.submit("a", "start"));
    x.pending = None;
    assert!(!x.submit("a", "start"));
}
