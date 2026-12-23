// Volatile lease for one already paired Android. Never persist signing keys or challenges.
use super::*;
use base64::Engine as _;
use ring::signature::{UnparsedPublicKey, ECDSA_P256_SHA256_ASN1};

#[derive(Default)]
pub(super) struct Lease {
    id: String,
    key: Vec<u8>,
    device: String,
    expires: Option<Instant>,
    armed: bool,
    last: Option<Instant>,
    control: Option<desktop_input::Display>,
    challenge: Option<(Instant, String, String)>,
}
impl Lease {
    fn remaining(&self) -> u64 {
        self.expires
            .map_or(0, |t| t.saturating_duration_since(Instant::now()).as_secs())
    }
    pub(super) fn active(&self) -> bool {
        self.armed
            && self.remaining() > 0
            && self
                .last
                .is_some_and(|t| t.elapsed() < Duration::from_secs(5))
    }
    pub(super) fn info(&self) -> Value {
        if self.id.is_empty() || self.remaining() == 0 {
            return Value::Null;
        }
        json!({"id":self.id,"armed":self.active(),"seconds":self.remaining(),"control":self.control.is_some(),
            "code":fingerprint(&self.key)})
    }
    pub(super) fn mobile(&self) -> Value {
        json!({"armed":self.active(),"seconds":if self.active(){self.remaining()}else{0},"control":self.control.is_some()})
    }
    pub(super) fn drop_control(&mut self) {
        self.control = None;
        self.challenge = None;
    }
    fn challenge(&mut self, auth: &str, quality: u8) -> String {
        let token = format!(
            "PhoneLink-Away-v1|{}|{}|{}|{}",
            self.id,
            secret(),
            if self.control.is_some() {
                "control"
            } else {
                "view"
            },
            quality
        );
        self.challenge = Some((Instant::now(), token.clone(), auth.to_owned()));
        token
    }
    fn verify(&mut self, auth: &str, signature: &[u8]) -> Option<u8> {
        let (time, message, owner) = self.challenge.take()?;
        if !self.active() || auth != owner || time.elapsed() >= Duration::from_secs(40) {
            return None;
        }
        UnparsedPublicKey::new(&ECDSA_P256_SHA256_ASN1, &self.key)
            .verify(message.as_bytes(), signature)
            .ok()?;
        message.rsplit('|').next()?.parse().ok()
    }
}
fn fingerprint(key: &[u8]) -> String {
    Sha256::digest(key)[..5]
        .iter()
        .map(|n| format!("{n:02X}"))
        .collect()
}
fn audit(d: &mut Data, event: &str) {
    if let Some(trust) = d.trust.as_mut() {
        trust.log(event)
    }
    d.revision += 1;
}
pub(super) fn revoke(d: &mut Data) {
    if d.away.armed {
        audit(d, "Remote Desktop · OFF")
    }
    d.away = Lease::default();
    if d.desktop.away {
        d.desktop = DesktopView::default();
    }
}
pub(super) fn sweep(d: &mut Data) {
    if d.away.id.is_empty() {
        return;
    }
    if d.trust.as_ref().map(|t| &t.digest) != Some(&d.away.device)
        || d.away.remaining() == 0
        || !desktop_allowed(d)
        || !desktop_open()
        || d.away.armed && (!d.away.active() || d.away.control.is_some() && !pad_allowed(d))
    {
        revoke(d)
    }
}
pub(super) fn command(s: &Session, action: &str, value: &str) -> Value {
    let mut d = s.data.lock().unwrap();
    sweep(&mut d);
    let arg: Value = serde_json::from_str(value).unwrap_or_default();
    if !s.active() || d.away.id.is_empty() || arg["id"] != d.away.id {
        return json!(false);
    }
    if action == "away_stop" {
        revoke(&mut d);
        return json!(true);
    }
    if action == "away_tick" && d.away.active() {
        d.away.last = Some(Instant::now());
        return json!(true);
    }
    if d.away.armed || d.desktop.valid() || !desktop_allowed(&d) || !desktop_open() {
        return json!(false);
    }
    if action == "away_displays" {
        return json!(desktop_input::displays());
    }
    if action != "away_arm" || arg["code"] != fingerprint(&d.away.key) {
        return json!(false);
    }
    let seconds = match arg["minutes"].as_u64() {
        Some(m @ (15 | 30 | 60)) => m * 60,
        _ => return json!(false),
    };
    if arg["control"] == true {
        if !pad_allowed(&d) {
            return json!(false);
        }
        let Some(display) = desktop_input::displays()
            .into_iter()
            .find(|m| json!(m) == arg["display"])
        else {
            return json!(false);
        };
        d.away.control = Some(display);
    }
    let now = Instant::now();
    d.away.expires = Some(now + Duration::from_secs(seconds));
    d.away.last = Some(now);
    d.away.armed = true;
    let event = if d.away.control.is_some() {
        "Remote Desktop · ON · Control"
    } else {
        "Remote Desktop · ON · View"
    };
    audit(&mut d, event);
    json!(true)
}
pub(super) fn route(d: &mut Data, path: &str, auth: &str, arg: &str) -> (u16, Value) {
    sweep(d);
    let no = (403, json!({}));
    if !desktop_allowed(d) || !desktop_open() {
        return no;
    }
    if path == "/desktop/away/revoke" {
        revoke(d);
        return (200, json!({}));
    }
    if d.desktop.valid() {
        return (409, json!({}));
    }
    let decode = |s: &str| base64::engine::general_purpose::STANDARD.decode(s).ok();
    if path == "/desktop/away/enroll" && !d.away.armed {
        let Some(key) = decode(arg).filter(|v| v.len() == 65 && v[0] == 4) else {
            return no;
        };
        let code = fingerprint(&key);
        d.away = Lease {
            id: secret(),
            key,
            device: d
                .trust
                .as_ref()
                .map(|t| t.digest.clone())
                .unwrap_or_default(),
            expires: Some(Instant::now() + Duration::from_secs(120)),
            ..Default::default()
        };
        return (200, json!({"code":code}));
    }
    if !d.away.active() {
        return no;
    }
    if path == "/desktop/away/challenge" {
        let Some(q) = arg.parse::<u8>().ok().filter(|n| *n <= 5) else {
            return no;
        };
        return (200, json!({"challenge":d.away.challenge(auth,q)}));
    }
    if path != "/desktop/away/open" {
        return no;
    }
    let Some(q) = decode(arg).and_then(|sig| d.away.verify(auth, &sig)) else {
        audit(d, "Remote Desktop · AUTH FAILED");
        return no;
    };
    let mut input = desktop_input::Control::default();
    if let Some(display) = d.away.control.clone() {
        if !pad_allowed(d) || !desktop_input::displays().contains(&display) {
            revoke(d);
            return no;
        }
        input.target = Some(display);
    }
    d.desktop = DesktopView {
        away: true,
        id: secret(),
        requested: Some(Instant::now()),
        quality: q,
        input,
        ..Default::default()
    };
    audit(d, "Remote Desktop · AUTH OK");
    (200, json!({"id":d.desktop.id}))
}

#[test]
fn expired_and_replayed_proof_denied() {
    use ring::{
        rand::SystemRandom,
        signature::{EcdsaKeyPair, KeyPair, ECDSA_P256_SHA256_ASN1_SIGNING},
    };
    let rng = SystemRandom::new();
    let alg = &ECDSA_P256_SHA256_ASN1_SIGNING;
    let pk = EcdsaKeyPair::generate_pkcs8(alg, &rng).unwrap();
    let pair = EcdsaKeyPair::from_pkcs8(alg, pk.as_ref(), &rng).unwrap();
    let mut l = Lease {
        armed: true,
        key: pair.public_key().as_ref().to_vec(),
        last: Some(Instant::now()),
        expires: Some(Instant::now() + Duration::from_secs(30)),
        ..Default::default()
    };
    let sign = |l: &mut Lease| pair.sign(&rng, l.challenge("A", 2).as_bytes()).unwrap();
    let sig = sign(&mut l);
    assert_eq!(l.verify("A", sig.as_ref()), Some(2));
    assert!(l.verify("A", sig.as_ref()).is_none());
    let sig = sign(&mut l);
    assert!(l.verify("B", sig.as_ref()).is_none());
    let sig = sign(&mut l);
    l.challenge.as_mut().unwrap().0 = Instant::now() - Duration::from_secs(41);
    assert!(l.verify("A", sig.as_ref()).is_none());
    let sig = sign(&mut l);
    l.drop_control();
    assert!(l.verify("A", sig.as_ref()).is_none());
    let sig = sign(&mut l);
    l.expires = Some(Instant::now());
    assert!(l.verify("A", sig.as_ref()).is_none());
}
