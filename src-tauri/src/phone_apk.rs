// Only the APK pinned by this version's signed portable manifest may be offered.
const APK_MAX: u64 = 32 * 1024 * 1024;
struct VerifiedApk {
    bytes: Vec<u8>,
    meta: Value,
}
fn read_release_file(path: &std::path::Path, limit: u64) -> Result<Vec<u8>> {
    let mut bytes = Vec::new();
    File::open(path)
        .and_then(|f| f.take(limit + 1).read_to_end(&mut bytes))
        .map_err(|_| "Thiếu gói phát hành PhoneLink đã ký.")?;
    if bytes.is_empty() || bytes.len() as u64 > limit {
        return Err("Kích thước gói cập nhật không hợp lệ.".into());
    }
    Ok(bytes)
}
fn verified_apk(dir: &std::path::Path, version: &str) -> Result<VerifiedApk> {
    let raw = read_release_file(&dir.join("release.json"), 32768)?;
    let signature = read_release_file(&dir.join("release.sig"), 2048)?;
    ring::signature::UnparsedPublicKey::new(
        &ring::signature::RSA_PKCS1_2048_8192_SHA256,
        include_bytes!("../release-public.der"),
    )
    .verify(&raw, &signature)
    .map_err(|_| "Chữ ký gói PhoneLink không hợp lệ.")?;
    let m: Value = serde_json::from_slice(&raw).map_err(|_| "Gói không hợp lệ")?;
    let a = &m["android"];
    let file = format!("PhoneLink-{version}.apk");
    if m["schema"] != 1
        || m["product"] != "com.modozu.workspace"
        || m["version"] != version
        || a["package"] != "com.modozu.phonelink"
        || a["file"] != file
        || a["versionCode"].as_u64().unwrap_or(0) == 0
        || !a["signer"]
            .as_str()
            .is_some_and(|x| x.len() == 64 && x.bytes().all(|c| c.is_ascii_hexdigit()))
    {
        return Err("Phiên bản APK không khớp WorkSpace.".into());
    }
    let bytes = read_release_file(&dir.join(file), APK_MAX)?;
    let hash = sha_hex(Sha256::new().chain_update(&bytes));
    if a["size"] != bytes.len()
        || !a["sha256"]
            .as_str()
            .is_some_and(|v| v.eq_ignore_ascii_case(&hash))
    {
        return Err("APK sai kích thước hoặc SHA-256.".into());
    }
    let mut meta = a.clone();
    meta["version"] = json!(version);
    Ok(VerifiedApk { bytes, meta })
}
fn local_apk() -> Result<VerifiedApk> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let root = exe.parent().ok_or("Thiếu thư mục gói")?;
    let version = env!("CARGO_PKG_VERSION");
    let personal = root.join("dist").join(format!("{version}-Personal"));
    verified_apk(
        if root.join("release.json").exists() {
            root
        } else {
            &personal
        },
        version,
    )
}
fn apk_allowed(d: &Data) -> bool {
    d.approved && d.trust.as_ref().is_some_and(|t| !t.ios && t.files && t.apk)
}
fn apk_request(w: &mut Wire, s: &Session, auth: &str, path: &str) -> io::Result<()> {
    let allowed = || {
        let d = s.data.lock().unwrap();
        s.active() && !auth.is_empty() && d.key == auth && apk_allowed(&d)
    };
    if !allowed() {
        return respond(w, 403, "{}");
    }
    let Ok(apk) = local_apk() else {
        return respond(w, 404, "{}");
    };
    if !allowed() {
        return respond(w, 403, "{}");
    }
    if path == "/apk-info" {
        return respond(w, 200, &apk.meta.to_string());
    }
    write!(w,"HTTP/1.1 200 OK\r\nContent-Type: application/vnd.android.package-archive\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",apk.bytes.len())?;
    for part in apk.bytes.chunks(65536) {
        if !s.active() {
            break;
        }
        w.write_all(part)?;
    }
    w.flush()
}
fn offer_apk(s: &Session, session: &str) -> Result<()> {
    let apk = local_apk()?;
    let mut file = tempfile::tempfile().map_err(|e| e.to_string())?;
    file.write_all(&apk.bytes)
        .and_then(|_| file.rewind())
        .map_err(|e| e.to_string())?;
    let mut d = s.data.lock().unwrap();
    if !s.active() || !apk_allowed(&d) || session != d.dev_session {
        return Err("Kiểm tra phiên và quyền cập nhật APK.".into());
    }
    let size = apk.bytes.len() as u64;
    let hash = apk.meta["sha256"].as_str().unwrap().to_ascii_lowercase();
    if d.offers.iter().any(|o| o.hash == hash) {
        return Ok(());
    }
    if d.offers.len() >= 50 || size + d.offers.iter().map(|o| o.size).sum::<u64>() > MAX {
        return Err("Hàng đợi đã đầy".into());
    }
    d.offers.push(Offer {
        id: secret(),
        name: apk.meta["file"].as_str().unwrap().into(),
        size,
        hash,
        file,
        offset: 0,
    });
    d.revision += 1;
    Ok(())
}
#[cfg(test)]
#[test]
#[ignore = "requires the signed portable release"]
fn android_package_integrity() {
    let dir = PathBuf::from(std::env::var("WORKSPACE_TEST_PACKAGE").unwrap());
    let version = env!("CARGO_PKG_VERSION");
    let mut apk = verified_apk(&dir, version).unwrap();
    assert!(verified_apk(&dir, "0.0.1").is_err());
    let test = tempfile::tempdir().unwrap();
    for file in ["release.json", "release.sig"] {
        std::fs::copy(dir.join(file), test.path().join(file)).unwrap();
    }
    apk.bytes[0] ^= 1;
    std::fs::write(
        test.path().join(apk.meta["file"].as_str().unwrap()),
        apk.bytes,
    )
    .unwrap();
    assert!(verified_apk(test.path(), version).is_err());
}
