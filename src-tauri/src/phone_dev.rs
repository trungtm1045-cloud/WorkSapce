// Actions are bound to one desktop-approved điện thoại session.
fn dev_allowed(d: &Data) -> bool {
    d.approved && d.trust.as_ref().is_some_and(|t| t.text)
}
fn checked_port(ip: &str, port: u16) -> Result<()> {
    let addr = ip
        .parse::<std::net::Ipv4Addr>()
        .map_err(|_| "IPv4 không hợp lệ")?;
    if port == 0 || !addr.is_private() || !addresses().iter().any(|a| a == ip) {
        return Err("Địa chỉ LAN đã thay đổi. Hãy mở lại phiên điện thoại.".into());
    }
    TcpStream::connect_timeout(&std::net::SocketAddr::from((addr,port)),Duration::from_millis(850))
        .map(|_|()).map_err(|_|format!("Không truy cập được {ip}:{port} từ PC. Kiểm tra project đang chạy, địa chỉ lắng nghe LAN, cổng và firewall."))
}
fn dev_update(s: &Session, action: &str, v: &str) -> Result<()> {
    let msg: Value = serde_json::from_str(v).map_err(|_| "Dữ liệu không hợp lệ")?;
    let mut d = s.data.lock().unwrap();
    if !s.active() || !dev_allowed(&d) || msg["session"] != d.dev_session {
        return Err("Phiên điện thoại đã thay đổi hoặc thiếu quyền văn bản.".into());
    }
    let body = msg["text"].as_str().ok_or("Thiếu nội dung")?;
    if body.trim().is_empty() || body.len() > 65536 {
        return Err("Nội dung cần từ 1 đến 65536 byte.".into());
    }
    if action == "dev_event" {
        if body.len() > 256 {
            return Err("Thông báo quá dài".into());
        }
        d.build_event = json!({"id":secret(),"text":body});
    } else {
        d.outgoing = body.to_owned();
        d.source = clipped(&msg["source"], 80);
        d.web = msg["web"] == true
            && (body.starts_with("https://") || body.starts_with("http://"))
            && !body.contains(char::is_whitespace);
    }
    d.revision+=1;
    Ok(())
}
fn dev_files(root: &str, paths: Vec<PathBuf>) -> Result<Vec<PathBuf>> {
    let base = std::fs::canonicalize(root).map_err(|_| "Không tìm thấy project")?;
    let mut selected = vec![];
    for p in paths {
        let file = p.canonicalize().map_err(|e| e.to_string())?;
        let rel = file
            .strip_prefix(&base)
            .map_err(|_| "Chỉ chọn file bên trong project")?;
        if !file.is_file()
            || rel
                .components()
                .any(|x| skip_path(&x.as_os_str().to_string_lossy()))
        {
            return Err("Bỏ qua khóa, chứng chỉ, .env và thư mục nhạy cảm.".into());
        }
        selected.push(file);
    }
    Ok(selected)
}
