// Only opaque, short-lived document IDs cross the wire. No path supplied by the PC.
fn take_media(d: &mut Data, scope: &str) -> Value {
    let cmd = d.media_cmd.take();
    let valid = scope.len() == 32
        && scope.bytes().all(|c| c.is_ascii_hexdigit())
        && d.approved
        && d.trust.as_ref().is_some_and(|t| !t.ios);
    if !valid || d.media_scope != scope {
        d.media_scope = if valid {
            scope.to_owned()
        } else {
            String::new()
        };
    } else if let Some((when, op)) = cmd {
        if when.elapsed() < Duration::from_secs(5) {
            return json!({"scope":scope,"op":op});
        }
    }
    Value::Null
}
fn remember_clip(d: &mut Data, source: &str, text: &str) {
    if text.is_empty() || !d.approved || !d.trust.as_ref().is_some_and(|t| t.text) {
        return;
    }
    let pinned = d
        .clips
        .iter()
        .any(|x| x["text"] == text && x["pinned"] == true);
    d.clips.retain(|x| x["text"] != text);
    d.clips.insert(
        0,
        json!({"source":source,"text":text,"id":secret(),"pinned":pinned}),
    );
    d.clips.sort_by_key(|x| x["pinned"] != true);
    d.clips.truncate(12);
    d.clip_version += 1;
}
fn catalog_post(r: &mut BufReader<Wire>, s: &Session, auth: &str, len: u64) -> io::Result<()> {
    if len > 768 * 1024 {
        return respond(r.get_mut(), 413, "{}");
    }
    let mut buf = vec![0; len as usize];
    r.read_exact(&mut buf)?;
    let Ok(mut page) = serde_json::from_slice::<Value>(&buf) else {
        return respond(r.get_mut(), 400, "{}");
    };
    if !valid_page(&page) {
        return respond(r.get_mut(), 400, "{}");
    }
    let mut d = s.data.lock().unwrap();
    let status = if !s.active()
        || auth != d.key
        || !d.approved
        || !d.trust.as_ref().is_some_and(|t| t.files && !t.ios)
    {
        403
    } else if !page["reply"].is_null()
        && (d.library_cmd["id"] != page["reply"] || d.library_cmd["scope"] != page["scope"])
    {
        409
    } else if !page["preview"].is_null()
        && (d.library_cmd["op"] != "preview"
            || page["reply"].is_null()
            || d.library_cmd["ids"][0] != page["preview"]["id"])
    {
        409
    } else {
        if !page.is_null() {
            page["id"] = json!(secret());
        }
        d.catalog = page;
        d.library_cmd = Value::Null;
        200
    };
    drop(d);
    respond(r.get_mut(), status, "{}")
}
fn valid_page(page: &Value) -> bool {
    if page.is_null() {
        return true;
    }
    let jpeg = |v: &Value| {
        v.as_str().is_some_and(|s| {
            s.len() <= 360000
                && s.starts_with("/9j/")
                && s.bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"+/=".contains(&b))
        })
    };
    (page["trail"].is_null()
        || page["trail"].as_array().is_some_and(|a| {
            !a.is_empty()
                && a.len() <= 33
                && a.iter()
                    .all(|n| n.as_str().is_some_and(|s| s.len() <= 1024))
        }))
        && (page["preview"].is_null() || jpeg(&page["preview"]["jpeg"]))
        && page["title"].as_str().is_some_and(|s| s.len() <= 1024)
        && page["items"].as_array().is_some_and(|a| {
            a.len() <= 24
                && a.iter().all(|x| {
                    x["name"].as_str().is_some_and(|s| s.len() <= 1024)
                        && x["id"].as_str().is_some_and(|s| {
                            s.len() == 32 && s.bytes().all(|b| b.is_ascii_hexdigit())
                        })
                        && x["dir"].is_boolean()
                        && (x["thumb"].is_null()
                            || x["thumb"].as_str().is_some_and(|t| {
                                t.len() <= 16000
                                    && t.starts_with("/9j/")
                                    && t.bytes()
                                        .all(|b| b.is_ascii_alphanumeric() || b"+/=".contains(&b))
                            }))
                })
        })
}
fn browse_command(d: &mut Data, v: &str) -> Result<()> {
    let args: Value = serde_json::from_str(v).map_err(|_| "Yêu cầu không hợp lệ")?;
    if d.catalog.is_null() || args["page"] != d.catalog["id"] {
        return Err("Thư mục đã thay đổi".into());
    }
    let action = args["op"].as_str().ok_or("Thiếu thao tác")?;
    let ids = args["ids"].as_array().ok_or("Thiếu mục")?;
    d.expire_library();
    if !d.library_cmd.is_null() && action != "refresh" {
        return Err("Điện thoại đang xử lý".into());
    }
    if ids.iter().enumerate().any(|(i, v)| ids[..i].contains(v)) {
        return Err("Trùng mục".into());
    }
    let enhanced = d.catalog["browser"] == 2;
    let writable = enhanced && d.catalog["manage"] == true;
    let item = |id: &Value, dir: bool| {
        d.catalog["items"]
            .as_array()
            .is_some_and(|a| a.iter().any(|x| x["id"] == *id && x["dir"] == dir))
    };
    let file = ids.len() == 1 && item(&ids[0], false);
    let name_ok = args["name"].as_str().is_some_and(|n| {
        !n.is_empty()
            && n.len() <= 240
            && n.trim() == n
            && !n.starts_with('.')
            && !n.ends_with('.')
            && !n.contains(['/', '\\', ':', '*', '?', '"', '<', '>', '|'])
            && !n.chars().any(char::is_control)
    });
    let ok = match action {
        "mkdir" => writable && ids.is_empty() && name_ok,
        "rename" => writable && file && name_ok,
        "move" => {
            writable
                && file
                && (if args["target"] == "parent" {
                    d.catalog["up"] == true
                } else {
                    item(&args["target"], true)
                })
        }
        "trash" => writable && file && d.catalog["trash"] != true,
        "query" => {
            enhanced
                && ids.is_empty()
                && args["query"]
                    .as_str()
                    .is_some_and(|q| q.chars().count() <= 100 && !q.chars().any(char::is_control))
                && matches!(
                    args["sort"].as_str(),
                    Some("name" | "recent" | "size" | "type")
                )
                && matches!(
                    args["kind"].as_str(),
                    Some("any" | "image" | "video" | "doc")
                )
        }
        "ancestor" => {
            enhanced
                && ids.is_empty()
                && args["depth"].as_u64().is_some_and(|n| {
                    n < 32
                        && d.catalog["trail"]
                            .as_array()
                            .is_some_and(|a| n + 1 < a.len() as u64)
                })
        }
        "preview" => {
            enhanced
                && ids.len() == 1
                && d.catalog["items"].as_array().is_some_and(|a| {
                    a.iter()
                        .any(|x| x["id"] == ids[0] && x["image"] == true && x["dir"] == false)
                })
        }
        "next" => d.catalog["next"] == true && ids.is_empty(),
        "prev" => d.catalog["prev"] == true && ids.is_empty(),
        "up" => d.catalog["up"] == true && ids.is_empty(),
        "refresh" | "gallery" | "all" => ids.is_empty(),
        "open" | "get" => {
            !ids.is_empty()
                && ids.len() <= 24
                && (action != "open" || ids.len() == 1)
                && ids.iter().all(|id| {
                    d.catalog["items"].as_array().is_some_and(|items| {
                        items
                            .iter()
                            .any(|item| item["id"] == *id && item["dir"] == (action == "open"))
                    })
                })
        }
        _ => false,
    };
    if !ok {
        return Err("Mục không còn khả dụng".into());
    }
    d.library_started = Some(Instant::now());
    d.library_cmd = json!({"id":secret(),"op":action,"ids":ids,"scope":d.catalog["scope"]});
    if matches!(action, "mkdir" | "rename") {
        d.library_cmd["name"] = args["name"].clone();
    }
    if action == "move" {
        d.library_cmd["target"] = args["target"].clone();
    }
    if action == "query" {
        for k in ["query", "sort", "kind"] {
            d.library_cmd[k] = args[k].clone();
        }
    } else if action == "ancestor" {
        d.library_cmd["depth"] = args["depth"].clone();
    }
    d.revision += 1;
    Ok(())
}
fn library_action(s: &Session, action: &str, v: &str) -> Result<Value> {
    let mut d = s.data.lock().unwrap();
    if !s.active() || !d.approved {
        return Err("Phiên đã đóng".into());
    }
    if action == "media" {
        if d.media_scope.is_empty()
            || !matches!(v, "playPause" | "previous" | "next" | "quieter" | "louder")
            || !d.trust.as_ref().is_some_and(|t| !t.ios)
        {
            return Err("Bật điều khiển nhạc trên Android".into());
        }
        if d.media_cmd
            .as_ref()
            .is_some_and(|(t, _)| t.elapsed() < Duration::from_secs(5))
        {
            return Err("Đang chờ điện thoại".into());
        }
        d.media_cmd = Some((Instant::now(), v.to_owned()));
        d.revision += 1;
        return Ok(Value::Null);
    }
    if action == "pin_clip" {
        if !d.trust.as_ref().is_some_and(|t| t.text) {
            return Err("Thiếu quyền văn bản".into());
        }
        let full = d.clips.iter().filter(|x| x["pinned"] == true).count() >= 5;
        let item = d
            .clips
            .iter_mut()
            .find(|x| x["id"] == v)
            .ok_or("Mục đã thay đổi")?;
        let pin = item["pinned"] != true;
        if full && pin {
            return Err("Chỉ ghim tối đa 5 mục".into());
        }
        item["pinned"] = json!(pin);
        d.clips.sort_by_key(|x| x["pinned"] != true);
        d.clip_version += 1;
        return Ok(Value::Null);
    }
    if action == "clips" {
        return Ok(json!(d.clips));
    }
    if action == "forget_clips" {
        d.clips.clear();
        d.clip_version += 1;
        d.outgoing.clear();
        d.incoming.clear();
        d.revision += 1;
        return Ok(Value::Null);
    }
    if !d.trust.as_ref().is_some_and(|t| t.files && !t.ios) {
        return Err("Cần quyền tệp Android".into());
    }
    match action {
        "library" => return Ok(d.catalog.clone()),
        "browse" => browse_command(&mut d, v)?,
        "read_image" => {
            if !d.received.iter().any(|x| x == v)
                || !v.ends_with(".download")
                || v.contains(['/', '\\', ':'])
            {
                return Err("Chỉ đọc ảnh vừa nhận".into());
            }
            drop(d);
            use std::os::windows::fs::MetadataExt;
            let p = s.folder.join(v);
            let m = p.symlink_metadata().map_err(|e| e.to_string())?;
            if !m.is_file() || m.file_attributes() & 0x400 != 0 || m.len() > 12 * 1024 * 1024 {
                return Err("Ảnh tối đa 12 MiB".into());
            }
            let mut b = vec![];
            File::open(p)
                .and_then(|f| f.take(12 * 1024 * 1024 + 1).read_to_end(&mut b))
                .map_err(|e| e.to_string())?;
            if !(b.starts_with(b"\x89PNG\r\n\x1a\n")
                || b.starts_with(&[255, 216, 255])
                || b.starts_with(b"RIFF") && b.get(8..12) == Some(b"WEBP"))
            {
                return Err("Cần ảnh PNG, JPEG hoặc WebP".into());
            }
            return Ok(json!(STANDARD.encode(b)));
        }
        "clip_image" => {
            if v.len() > 16 * 1024 * 1024 {
                return Err("Ảnh tối đa 12 MiB".into());
            }
            let bytes = STANDARD.decode(v).map_err(|_| "Ảnh lỗi")?;
            let size = bytes.len() as u64;
            if !bytes.starts_with(b"\x89PNG\r\n\x1a\n")
                || d.offers.len() >= 50
                || d.offers.iter().map(|x| x.size).sum::<u64>() + size > MAX
            {
                return Err("Ảnh PNG không hợp lệ hoặc hàng đợi đầy".into());
            }
            let mut file = tempfile::tempfile().map_err(|e| e.to_string())?;
            file.write_all(&bytes).map_err(|e| e.to_string())?;
            let hash = sha_hex(Sha256::new().chain_update(&bytes));
            d.offers.push(Offer {
                id: secret(),
                name: "Clipboard.png".into(),
                size,
                hash,
                file,
                offset: 0,
            });
            d.revision += 1;
        }
        _ => return Err("Thao tác không hỗ trợ".into()),
    }
    Ok(Value::Null)
}

#[cfg(test)]
mod library_tests {
    use super::*;
    #[test]
    fn device_profiles_preserve_keys_and_revoke_independently() {
        let tmp = tempfile::tempdir().unwrap();
        let p = tmp.path().join("pair.dpapi");
        let mut first = Trust {
            digest: "a".into(),
            name: "A".into(),
            text: true,
            enabled: true,
            ..Trust::default()
        };
        let id = first.id();
        first.save(&p).unwrap();
        let mut second = Trust {
            digest: "b".into(),
            name: "B".into(),
            files: true,
            ..Trust::default()
        };
        second.keep_previous(Trust::load(&p).unwrap()).unwrap();
        second.save(&p).unwrap();
        assert_eq!(
            profiles_action(&p, "choose_device", &id).unwrap()[0]["name"],
            "A"
        );
        assert!(profiles_action(
            &p,
            "edit_device",
            &json!({"id":id,"name":"test"}).to_string()
        )
        .is_err());
        profiles_action(
            &p,
            "edit_device",
            &json!({"id":id,"name":"Personal","files":true}).to_string(),
        )
        .unwrap();
        first = Trust::load(&p).unwrap().unwrap();
        assert!(!first.enabled && first.files && !first.text);
        assert!(!first.public().to_string().contains("digest"));
        first.forget(&p).unwrap();
        let last = Trust::load(&p).unwrap().unwrap();
        assert_eq!(last.digest, "b");
        assert!(last.others.is_empty());
        last.forget(&p).unwrap();
        assert!(!p.exists());
    }
    #[test]
    fn catalog_requires_android_files_and_current_page() {
        let tmp = tempfile::tempdir().unwrap();
        let s = launch(
            "127.0.0.1",
            tmp.path().into(),
            Some(Trust {
                text: true,
                ..Trust::default()
            }),
        )
        .unwrap();
        let auth = "c".repeat(64);
        let join: Value = serde_json::from_slice(&super::tests::request_test(
            &s,
            "join",
            &s.token,
            &[],
            200,
            &format!("X-Device: {auth}\r\n"),
        ))
        .unwrap();
        let key = join["key"].as_str().unwrap();
        let id = secret();
        let page =
            json!({"title":"DCIM","items":[{"name":"A.jpg","dir":false,"id":id}]}).to_string();
        let post = |body: &str, code| {
            super::tests::request_test(&s, "catalog", key, body.as_bytes(), code, "")
        };
        post(&page, 403);
        s.data.lock().unwrap().approved = true;
        post(&page, 403);
        s.data.lock().unwrap().trust.as_mut().unwrap().files = true;
        post("[]", 400);
        post(&page, 200);
        let current = library_action(&s, "library", "").unwrap();
        let cmd = |op: &str, doc: &str| {
            library_action(
                &s,
                "browse",
                &json!({"op":op,"ids":[doc],"page":current["id"]}).to_string(),
            )
        };
        assert!(cmd("open", &id).is_err());
        assert!(cmd("get", "../a").is_err());
        cmd("get", &id).unwrap();
        assert!(cmd("get", &id).is_err());
        post("null", 200);
        assert!(cmd("get", &id).is_err());
        assert!(library_action(&s, "read_image", "../x.download").is_err());
        assert!(library_action(&s, "clip_image", "aGVsbG8=").is_err());
        s.stop.store(true, Relaxed);
    }
    #[test]
    fn managed_files_are_scoped() {
        let mut d = Data {
            approved: true,
            trust: Some(Trust::default()),
            catalog: json!({"id":"p","browser":2,"manage":true,"items":[{"id":"f","dir":false},{"id":"d","dir":true}]}),
            ..Default::default()
        };
        for (op, id, name, target, ok) in [
            ("rename", "f", "../bad", "", false),
            ("rename", "f", "test", "", true),
            ("trash", "d", "", "", false),
            ("move", "f", "", "parent", false),
            ("move", "f", "", "d", true),
            ("move", "f", "", "other", false),
        ] {
            d.library_cmd = Value::Null;
            assert_eq!(
                browse_command(
                    &mut d,
                    &json!({"op":op,"page":"p","ids":[id],"name":name,"target":target}).to_string()
                )
                .is_ok(),
                ok
            );
        }
        let scope = secret();
        assert!(take_media(&mut d, &scope).is_null());
        d.media_cmd = Some((Instant::now(), "next".into()));
        assert_eq!(take_media(&mut d, &scope)["op"], "next");
        assert!(take_media(&mut d, &scope).is_null());
        d.media_cmd = Some((Instant::now(), "louder".into()));
        assert!(take_media(&mut d, "").is_null());
        assert!(d.media_scope.is_empty());
    }
    #[test]
    fn browse_validates_view_and_scope() {
        let id = secret();
        let mut d = Data {
            catalog: json!({"browser":2,"scope":"s","id":"p","trail":["root","sub"],"items":[{"id":id,"dir":false,"image":true}]}),
            ..Default::default()
        };
        let run = |d: &mut Data, op, ids: Value, depth, q: &str, sort: &str| {
            d.library_cmd = Value::Null;
            browse_command(d,&json!({"page":"p","op":op,"ids":ids,"depth":depth,"query":q,"sort":sort,"kind":"image"}).to_string())
        };
        assert!(run(&mut d, "query", json!([]), 0, "Hồ sơ", "recent").is_ok());
        assert_eq!(d.library_cmd["query"], "Hồ sơ");
        assert!(run(&mut d, "query", json!([]), 0, "", "unknown").is_err());
        assert!(run(&mut d, "query", json!([]), 0, &"a".repeat(101), "size").is_err());
        assert!(run(&mut d, "ancestor", json!([]), 0, "", "").is_ok());
        assert!(run(&mut d, "ancestor", json!([]), 1, "", "").is_err());
        assert!(run(&mut d, "preview", json!([id]), 0, "", "").is_ok());
        assert!(run(&mut d, "preview", json!(["bad"]), 0, "", "").is_err());
        assert!(run(&mut d, "get", json!([id, id]), 0, "", "").is_err());
        assert!(!valid_page(
            &json!({"title":"test","items":[],"preview":{"jpeg":"bad"}})
        ));
    }
    #[test]
    fn clipboard_is_opt_in_bounded_and_deduplicated() {
        let mut d = Data {
            approved: true,
            trust: Some(Trust::default()),
            ..Data::default()
        };
        remember_clip(&mut d, "pc", "hello");
        assert!(d.clips.is_empty());
        d.trust.as_mut().unwrap().text = true;
        for n in 0..16 {
            remember_clip(&mut d, "pc", &n.to_string());
        }
        remember_clip(&mut d, "phone", "14");
        assert_eq!(d.clips.len(), 12);
        assert_eq!(d.clips[0]["source"], "phone");
        assert_eq!(d.clips[1]["text"], "15");
        d.clips[0]["pinned"] = json!(true);
        for n in 20..40 {
            remember_clip(&mut d, "pc", &n.to_string());
        }
        assert_eq!(d.clips[0]["text"], "14");
        remember_clip(&mut d, "pc", "14");
        assert_eq!(d.clips[0]["pinned"], true);
        assert_eq!(d.clips.len(), 12);
    }
}
