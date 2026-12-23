// The first profile is selected. Older single-device stores deserialize unchanged.
#[derive(serde::Serialize, serde::Deserialize, Clone, Default)]
struct Trust {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    others: Vec<Trust>,
    cert: Vec<u8>,
    key: Vec<u8>,
    digest: String,
    name: String,
    text: bool,
    files: bool,
    #[serde(default)]
    notifications: bool,
    #[serde(default)]
    block_screen: bool,
    #[serde(default)]
    block_control: bool,
    #[serde(default)]
    apk: bool,
    #[serde(default)]
    audit: Vec<(u64, String)>,
    #[serde(default)]
    ios: bool,
    #[serde(default)]
    adapter: String,
    #[serde(default)]
    vpn_endpoint: Option<(String, u16)>,
    ip: String,
    port: u16,
    enabled: bool,
    #[serde(default)]
    auto_lan: Option<bool>,
}
impl Trust {
    fn auto_lan(&self) -> bool {
        self.auto_lan.unwrap_or(self.enabled)
    }
    fn remember_lan_choice(&mut self) {
        self.auto_lan.get_or_insert(self.enabled);
    }
    fn load(path: &std::path::Path) -> Result<Option<Self>> {
        if !path.exists() {
            return Ok(None);
        }
        let mut bytes = std::fs::read(path).map_err(|e| e.to_string())?;
        let data = crate::database::protect(&mut bytes, false)?;
        serde_json::from_slice(&data)
            .map(Some)
            .map_err(|e| e.to_string())
    }
    fn save(&self, path: &std::path::Path) -> Result<()> {
        let dir = path.parent().ok_or("Thiếu thư mục lưu")?;
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        // VPN is a session route. Permission and audit writes must keep the saved LAN endpoint.
        let mut profile = self.clone();
        if self.ip.parse().is_ok_and(overlay) {
            if let Some(lan) = Self::load(path)?.filter(|lan| lan.id() == self.id()) {
                profile.ip = lan.ip;
                profile.adapter = lan.adapter;
                profile.port = lan.port;
            }
        }
        let bytes = crate::database::protect(
            &mut serde_json::to_vec(&profile).map_err(|e| e.to_string())?,
            true,
        )?;
        let mut tmp = tempfile::NamedTempFile::new_in(dir).map_err(|e| e.to_string())?;
        tmp.write_all(&bytes).map_err(|e| e.to_string())?;
        tmp.persist(path).map_err(|e| e.to_string())?;
        Ok(())
    }
    fn log(&mut self, event: &str) {
        let time = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        self.audit.insert(0, (time, event.to_string()));
        self.audit.truncate(20);
    }
    fn privacy(&mut self, args: &Value) -> Result<()> {
        if args["id"] != self.id() {
            return Err("Thiết bị đã đổi".into());
        }
        for k in ["text", "files", "notifications", "screen", "control", "apk"] {
            if !args[k].is_boolean() {
                return Err("Thiếu thông tin quyền".into());
            }
        }
        self.text = args["text"] == true;
        self.files = args["files"] == true;
        self.notifications = !self.ios && args["notifications"] == true;
        self.block_screen = args["screen"] != true;
        self.block_control = self.ios || self.block_screen || args["control"] != true;
        self.apk = !self.ios && self.files && args["apk"] == true;
        self.enabled = false;
        self.log("Đã lưu quyền");
        Ok(())
    }
    fn public(&self) -> Value {
        json!({"screen":!self.block_screen,"control":!self.ios&&!self.block_screen&&!self.block_control,"apk":self.apk&&self.files&&!self.ios,"audit":self.audit,"id":self.id(),"platform":if self.ios{"ios"}else{"android"},"notifications":self.notifications,"name":self.name,"text":self.text,"files":self.files,"ip":self.ip,"vpnEndpoint":self.vpn_endpoint.as_ref().map(|(host,port)|format!("{host}:{port}")),"autoLan":self.auto_lan(),"enabled":self.enabled})
    }
}
fn digest(key: &str) -> String {
    Sha256::digest(key.as_bytes())
        .iter()
        .map(|x| format!("{x:02x}"))
        .collect()
}

impl Trust {
    fn id(&self) -> String {
        digest(&self.digest)[..24].to_string()
    }
    fn profiles(&self) -> Vec<Value> {
        std::iter::once(self)
            .chain(&self.others)
            .map(Trust::public)
            .collect()
    }
    fn select(&mut self, id: &str) -> Result<()> {
        if self.id() == id {
            return Ok(());
        }
        let i = self
            .others
            .iter()
            .position(|x| x.id() == id)
            .ok_or("Không thấy thiết bị")?;
        let mut all = std::mem::take(&mut self.others);
        std::mem::swap(self, &mut all[i]);
        self.others = all;
        self.enabled = false;
        Ok(())
    }
    fn keep_previous(&mut self, previous: Option<Trust>) -> Result<()> {
        if let Some(mut t) = previous {
            let mut all = std::mem::take(&mut t.others);
            t.enabled = false;
            all.insert(0, t);
            all.retain(|x| x.digest != self.digest);
            if all.len() >= 8 {
                return Err("Tối đa 8 thiết bị. Hãy thu hồi thiết bị cũ.".into());
            }
            self.others = all;
        }
        Ok(())
    }
    fn forget(mut self, path: &std::path::Path) -> Result<()> {
        if self.others.is_empty() {
            return std::fs::remove_file(path).map_err(|e| e.to_string());
        }
        let mut next = self.others.remove(0);
        next.enabled = false;
        next.others = self.others;
        next.save(path)
    }
}
fn profiles_action(path: &std::path::Path, action: &str, v: &str) -> Result<Value> {
    let Some(mut t) = Trust::load(path)? else {
        return Ok(json!([]));
    };
    if action == "choose_device" {
        t.select(v)?;
        t.save(path)?;
    }
    if action == "edit_device" {
        let args: Value = serde_json::from_str(v).map_err(|_| "Thiếu thông tin thiết bị")?;
        if args["id"] != t.id() {
            return Err("Thiết bị đã thay đổi".into());
        }
        let name = args["name"].as_str().unwrap_or("").trim();
        if name.is_empty() || name.chars().count() > 48 || name.chars().any(char::is_control) {
            return Err("Nhập tên từ 1 đến 48 ký tự".into());
        }
        if let Some(auto) = args["autoLan"].as_bool() {
            t.auto_lan = Some(auto);
        }
        t.name = name.into();
        t.text = args["text"] == true;
        t.files = args["files"] == true;
        if !t.text && !t.files {
            return Err("Chọn ít nhất một quyền".into());
        }
        t.apk &= t.files;
        t.log("Đã sửa hồ sơ");
        t.save(path)?;
    }
    Ok(json!(t.profiles()))
}

#[test]
fn lan_choice_survives_close_and_vpn() {
    for enabled in [false,true] {
        let mut t=Trust{enabled,..Default::default()};
        t.remember_lan_choice();
        t.enabled=false;
        let saved:Trust=serde_json::from_value(serde_json::to_value(t).unwrap()).unwrap();
        assert_eq!(saved.auto_lan(),enabled);
    }
}
#[test]
fn privacy_does_not_cross_profiles() {
    let mut t = Trust {
        digest: digest("one"),
        files: true,
        text: true,
        enabled: true,
        ..Default::default()
    };
    let other = Trust {
        digest: digest("two"),
        files: true,
        ..Default::default()
    };
    let bad = json!({"id":other.id(),"text":false,"files":false,"apk":true,"screen":false,"control":true,"notifications":false});
    assert!(t.privacy(&bad).is_err());
    assert!(t.files && t.enabled);
    t.others.push(other);
    let mut good = bad;
    good["id"] = json!(t.id());
    t.privacy(&good).unwrap();
    assert!(!t.files && !t.text && !t.apk && !t.enabled && t.block_screen && t.block_control);
    assert!(t.others[0].files && t.others[0].audit.is_empty());
    for _ in 0..25 {
        t.log("test");
    }
    assert_eq!(t.audit.len(), 20);
    let mut data = Data {
        approved: true,
        trust: Some(t),
        ..Default::default()
    };
    assert!(!apk_allowed(&data));
    let t = data.trust.as_mut().unwrap();
    t.files = true;
    t.apk = true;
    assert!(apk_allowed(&data));
    data.trust.as_mut().unwrap().ios = true;
    assert!(!apk_allowed(&data));
}

#[test]
fn vpn_endpoint_survives_lan_and_profile_switch() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("test.dat");
    let mut lan = Trust {
        digest: digest("test-a"),
        ip: "192.168.1.4".into(),
        port: 43100,
        adapter: "Wi-Fi".into(),
        auto_lan: Some(true),
        ..Default::default()
    };
    let other = Trust { digest: digest("test-b"), ..Default::default() };
    let id = lan.id();
    let other_id = other.id();
    lan.others.push(other);
    lan.save(&path).unwrap();
    let mut vpn = lan.clone();
    vpn.ip = "100.64.2.3".into();
    vpn.port = 51998;
    vpn.adapter.clear();
    vpn.vpn_endpoint = Some((vpn.ip.clone(), vpn.port));
    vpn.save(&path).unwrap();
    let mut restored = Trust::load(&path).unwrap().unwrap();
    assert_eq!(restored.ip, lan.ip);
    assert_eq!(restored.port, lan.port);
    assert_eq!(restored.adapter, lan.adapter);
    assert!(restored.auto_lan());
    restored.select(&other_id).unwrap();
    assert!(restored.vpn_endpoint.is_none());
    restored.select(&id).unwrap();
    assert_eq!(restored.public()["vpnEndpoint"], "100.64.2.3:51998");
}
