// This separate test target doesn't touch saved WorkSpace profiles or listen on LAN.
#![allow(dead_code)]
#[path = "../src/locale_share.rs"]
mod locale;
mod database {
    use std::ptr::null_mut;
    include!("../src/secure_store.rs");
}
mod harness {
    include!("../src/phonelink.rs");

    #[test]
    #[ignore = "requires Chrome, Node and loopback"]
    fn phone_in_chrome() {
        use std::process::{Command, Stdio};
        let dir = tempfile::tempdir().unwrap();
        let s = start("127.0.0.1", dir.path().to_owned()).unwrap();
        // Trust only the public key generated for this test in a disposable browser profile.
        let mut node=Command::new("C:/Program Files/nodejs/node.exe")
        .args(["-e","const c=require('node:crypto'),x=new c.X509Certificate(require('node:fs').readFileSync(0));process.stdout.write(c.createHash('sha256').update(x.publicKey.export({type:'spki',format:'der'})).digest('base64'))"])
        .stdin(Stdio::piped()).stdout(Stdio::piped()).spawn().unwrap();
        node.stdin.take().unwrap().write_all(&s.cert).unwrap();
        let spki = String::from_utf8(node.wait_with_output().unwrap().stdout).unwrap();
        assert_eq!(spki.len(), 44);
        let peer = s.clone();
        let approval = thread::spawn(move || {
            let begin = Instant::now();
            // Chrome startup can exceed 15 s while a release build is linking.
            // The parent stops the peer on browser exit. Keep a separate watchdog.
            while begin.elapsed() < Duration::from_secs(90) && peer.active() {
                {
                    let mut d = peer.data.lock().unwrap();
                    if d.peer == "127.0.0.1" && !d.code.is_empty() {
                        d.approved = true;
                        d.outgoing = "PHONE_BROWSER_TEST".to_owned();
                        let p = peer.folder.join("hello.txt");
                        std::fs::write(&p, b"test").unwrap();
                        d.file = Some((File::open(p).unwrap(), "hello.txt".to_string(), 4));
                        return;
                    }
                }
                thread::sleep(Duration::from_millis(5));
            }
        });
        let out = Command::new("C:/Program Files/Google/Chrome/Application/chrome.exe")
            .args([
                "--headless",
                "--no-first-run",
                "--disable-background-networking",
                "--disable-gpu",
                "--window-size=420,720",
                "--virtual-time-budget=12500",
                "--dump-dom",
            ])
            .arg(format!("--ignore-certificate-errors-spki-list={spki}"))
            .arg(format!(
                "--user-data-dir={}",
                dir.path().join("profile").display()
            ))
            .arg(format!("{}/#{}", s.url, s.token))
            .output()
            .unwrap();
        s.stop.store(true, Relaxed);
        approval.join().unwrap();
        assert!(s.data.lock().unwrap().approved, "No browser approval before the test finished");
        let html = String::from_utf8_lossy(&out.stdout);
        assert!(
            html.contains("Tải hello.txt"),
            "Browser didn't load attachment. {:?}",
            html.split("<main")
                .next()
                .unwrap_or("")
                .chars()
                .rev()
                .take(180)
                .collect::<String>()
        );
        assert!(!html.contains(&s.token));
    }

    #[test]
    fn expired_or_revoked_session_never_writes() {
        let dir = tempfile::tempdir().unwrap();
        let mut s = Session {
            persistent: AtomicBool::new(false),
            cert: Vec::new().into(),
            start: Instant::now() - Duration::from_secs(TTL + 1),
            stop: AtomicBool::new(false),
            count: AtomicUsize::new(0),
            url: String::new(),
            qr: String::new(),
            token: secret(),
            fp: String::new(),
            folder: dir.path().to_owned(),
            data: Mutex::new(Data::default()),
        };
        let mut target = Vec::new();
        assert!(!s.active());
        assert!(stream(&mut &b"test"[..], &mut target, 4, &s).is_err());
        assert!(target.is_empty());
        s.start = Instant::now();
        assert!(s.active());
        s.stop.store(true, Relaxed);
        assert!(stream(&mut &b"test"[..], &mut target, 4, &s).is_err());
        assert!(target.is_empty());
    }

    #[test]
    fn uploads_with_identical_names_do_not_overwrite() {
        let dir = tempfile::tempdir().unwrap();
        let s = start("127.0.0.1", dir.path().to_owned()).unwrap();
        let key = secret();
        {
            let mut d = s.data.lock().unwrap();
            d.key = key.clone();
            d.peer = "127.0.0.1".into();
            d.approved = true;
        }
        let mut roots = rustls::RootCertStore::empty();
        roots.add(s.cert.clone()).unwrap();
        let cfg = Arc::new(
            rustls::ClientConfig::builder_with_provider(Arc::new(
                rustls::crypto::ring::default_provider(),
            ))
            .with_safe_default_protocol_versions()
            .unwrap()
            .with_root_certificates(roots)
            .with_no_client_auth(),
        );
        for (host, origin, length, status, body) in [
            ("bad", s.url.as_str(), 3, 403, "bad"),
            (&s.url[8..], "https://wrong.invalid", 3, 403, "bad"),
            (&s.url[8..], s.url.as_str(), MAX + 1, 413, ""),
            (&s.url[8..], s.url.as_str(), 3, 200, "abc"),
            // Same web upload retried after a lost acknowledgement.
            (&s.url[8..], s.url.as_str(), 3, 200, "abc"),
            (&s.url[8..], s.url.as_str(), 3, 200, "xyz"),
        ] {
            let sock = TcpStream::connect(&s.url[8..]).unwrap();
            sock.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
            let client =
                rustls::ClientConnection::new(cfg.clone(), "127.0.0.1".try_into().unwrap())
                    .unwrap();
            let mut w = rustls::StreamOwned::new(client, sock);
            // Send headers and body in one TLS record. Invalid headers are rejected
            // immediately, before the server reads a second record on Windows.
            let upload_id=if body=="abc" {"0123456789abcdef0123456789abcdef"} else {""};
            let request=format!("POST /upload HTTP/1.1\r\nHost: {host}\r\nOrigin: {origin}\r\nX-Phone: {key}\r\nX-Name: a.txt\r\nX-Upload-Id: {upload_id}\r\nContent-Length: {length}\r\n\r\n{body}");
            w.write_all(request.as_bytes()).unwrap();
            w.flush().unwrap();
            let mut line = String::new();
            BufReader::new(w).read_line(&mut line).unwrap();
            assert!(line.starts_with(&format!("HTTP/1.1 {status} ")));
        }
        let files = s.data.lock().unwrap().received.clone();
        assert_eq!(files.len(), 2);
        assert_ne!(files[0], files[1]);
        for (file, text) in files.iter().zip(["abc", "xyz"]) {
            assert_eq!(
                std::fs::read_to_string(dir.path().join(file)).unwrap(),
                text
            );
        }
        s.stop.store(true, Relaxed);
    }

    #[test]
    #[ignore = "uses JDK and org.json for native protocol test"]
    fn java_android_roundtrip() {
        use std::process::{Command, Stdio};
        let dir = tempfile::tempdir().unwrap();
        let src = std::path::Path::new("../mobile/android");
        let java = std::path::Path::new("C:/Program Files/JetBrains/DataGrip 2026.3.0.1/jbr/bin");
        let json = std::path::Path::new("target/phone-sdk/json.jar");
        let peer = std::fs::read_to_string(src.join("Peer.java"))
            .unwrap()
            .replace(
                "InetAddress.getByName(v[0]).isSiteLocalAddress()",
                "v[0].equals(\"127.0.0.1\")",
            );
        let file = dir.path().join("Peer.java");
        std::fs::write(&file, peer).unwrap();
        assert!(Command::new(java.join("javac.exe"))
            .args(["-encoding", "UTF-8", "-cp"])
            .arg(json)
            .arg("-d")
            .arg(dir.path())
            .arg(file)
            .arg(src.join("ProtocolTest.java"))
            .arg(src.join("TouchGate.java"))
            .arg(src.join("LinkPolicy.java"))
            .arg(src.join("EventChannel.java"))
            .arg(src.join("StandbyPolicy.java"))
            .arg(src.join("AvcPolicy.java"))
            .arg(src.join("LibraryPolicy.java"))
            .arg(src.join("Privacy.java"))
            .arg(src.join("Developer.java"))
            .status()
            .unwrap()
            .success());
        let s = launch("127.0.0.1", dir.path().to_owned(), Some(Trust::default())).unwrap();
        let mut child = Command::new(java.join("java.exe"))
            .arg("-cp")
            .arg(format!("{};{}", dir.path().display(), json.display()))
            .arg("com.modozu.phonelink.ProtocolTest")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .spawn()
            .unwrap();
        let mut input = child.stdin.take().unwrap();
        let mut lines = BufReader::new(child.stdout.take().unwrap()).lines();
        writeln!(
            input,
            "PL1|{}|{}|{}",
            &s.url[8..],
            s.fp.replace(':', ""),
            s.token
        )
        .unwrap();
        let code = lines.next().unwrap().unwrap();
        let file = dir.path().join("test.dpapi");
        {
            let mut d = s.data.lock().unwrap();
            assert_eq!(code, d.code);
            let t = d.trust.as_mut().unwrap();
            t.text = true;
            t.save(&file).unwrap();
            d.approved = true;
        }
        let sid = s.view()["session"].clone();
        dev_update(&s,"dev_share",&json!({"session":sid,"text":"https://192.168.1.2:7019/swagger","source":"Project","web":true}).to_string()).unwrap();
        dev_update(
            &s,
            "dev_event",
            &json!({"session":sid,"text":"Test build"}).to_string(),
        )
        .unwrap();
        {
            let mut d=s.data.lock().unwrap();
            d.screen.viewer="mock".into();
            d.screen.video.capable=true;
            d.screen.poll=Some(Instant::now());
        }
        writeln!(input, "approved").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "wss");
        let view=s.view();
        assert_eq!(view["stats"]["stream"],true);
        assert_eq!(view["stats"]["rtt"],27);
        assert_eq!(view["pulse"]["remote"],true);
        {
            let mut d=s.data.lock().unwrap();
            d.sleep_request=Some(Instant::now());
            d.revision+=1;
        }
        writeln!(input,"push").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"standby");
        let view=s.view();
        assert_eq!(view["stats"]["initial"],64);
        assert_eq!(view["stats"]["latest"],63);
        assert_eq!(view["pulse"]["standby"],true);
        assert!(view["stats"]["bytes"].as_u64().unwrap()>2500);
        s.data.lock().unwrap().trust.as_mut().unwrap().notifications=true;
        writeln!(input,"reconnect").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"reply-ready");
        let request=json!({"id":"mock","time":55,"session":sid,"text":"Chào bạn"}).to_string();
        queue_reply(&mut s.data.lock().unwrap(),&request).unwrap();
        writeln!(input,"deliver").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"reply-result");
        assert_eq!(s.view()["replyStatus"],"sent");
        assert_eq!(s.view()["pulse"]["alerts"][0]["reply"],false);
        s.data.lock().unwrap().trust.as_mut().unwrap().notifications=false;
        writeln!(input,"done").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"avc");
        {
            let d=s.data.lock().unwrap();
            assert_eq!(d.screen.video.queue.len(),1);
            assert_eq!(d.screen.video.queue[0].len(),80000);
        }
        writeln!(input,"hd").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"control-hd");
        {
            let mut d=s.data.lock().unwrap();
            assert_eq!(d.screen.epoch,7);
            d.screen.enqueue("[7,2500,4000,7500,5000,170]").unwrap();
        }
        writeln!(input,"tap").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"rotated");
        {
            let mut d=s.data.lock().unwrap();
            assert_eq!(d.screen.epoch,0);
            assert!(d.screen.enqueue("[7,2500,4000,7500,5000,170]").is_err());
            d.screen.video.capable=false;
        }
        writeln!(input,"fallback").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "screen");
        assert_eq!(s.view()["stats"]["connections"],2);
        {
            let d=s.data.lock().unwrap();
            assert!(valid_frame(&d.screen.packet));
            assert_eq!(&d.screen.packet[..12], &[4,0,0,0,80,0,0,0,120,86,52,18]);
        }
        writeln!(input,"control").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"grant");
        {
            let mut d=s.data.lock().unwrap();
            assert_eq!(d.screen.epoch,1);
            d.screen.enqueue("[1,2500,4000,7500,5000,170]").unwrap();
        }
        writeln!(input,"stop").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"pad");
        {
            let mut d=s.data.lock().unwrap();
            let id=d.pad.id.clone();
            assert!(d.pad.command("pad_allow",&id));
            d.screen=Screen{studio:true,viewer:"studio".into(),poll:Some(Instant::now()),..Default::default()};
        }
        writeln!(input,"studio").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "sleep");
        assert_eq!(s.view()["connection"],"sleeping");
        assert_eq!(s.view()["pulse"]["interval"],90);
        assert_eq!(s.view()["online"],true);
        writeln!(input,"wake").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "pulse");
        assert_eq!(s.view()["connection"],"online");
        assert!(s.data.lock().unwrap().screen.packet.is_empty());
        {
            let mut d = s.data.lock().unwrap();
            assert!(d.pulse.alerts.is_empty());
            assert_eq!(d.pulse.battery, Some(78));
            assert!(d.pulse.charging && d.pulse.background);
            let t = d.trust.as_mut().unwrap();
            t.notifications = true;
            t.save(&file).unwrap();
        }
        writeln!(input, "enable").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "visible");
        {
            let d = s.data.lock().unwrap();
            assert_eq!(d.pulse.alerts.len(), 2);
            assert_eq!(d.pulse.alerts[0]["preview"], "Hello");
            assert_eq!(d.pulse.alerts[1]["preview"], "");
        }
        writeln!(input, "clear").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "clear");
        {
            let d = s.data.lock().unwrap();
            assert!(d.pulse.alerts.is_empty());
            assert_eq!(d.pulse.battery, Some(77));
            assert!(!d.pulse.enabled);
        }
        writeln!(input, "done").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "resume");
        assert_eq!(s.data.lock().unwrap().incoming, "Android → PC");
        s.stop.store(true, Relaxed);
        let next = launch(
            "127.0.0.1",
            dir.path().to_owned(),
            Trust::load(&file).unwrap(),
        )
        .unwrap();
        assert_eq!(s.fp, next.fp);
        next.data.lock().unwrap().outgoing = "PC → Android".into();
        writeln!(input, "{}", &next.url[8..]).unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "enable");
        next.data.lock().unwrap().trust.as_mut().unwrap().files = true;
        let sample = (0..12 * 1024 * 1024 + 321)
            .map(|n| (n % 251) as u8)
            .collect::<Vec<_>>();
        let path = dir.path().join("sample.bin");
        std::fs::write(&path, &sample).unwrap();
        enqueue(&next, vec![path]).unwrap();
        writeln!(input, "go").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"catalog");
        assert_eq!(next.view()["mediaEnabled"],true);
        library_action(&next,"media","next").unwrap();
        let mut page=library_action(&next,"library","").unwrap();
        for op in ["query","ancestor","preview"] {
            let ids=if op=="preview"{json!([page["items"][0]["id"]])}else{json!([])};
            let args=json!({"op":op,"ids":ids,"page":page["id"],"query":"Hồ","kind":"image","sort":"size","depth":0}).to_string();
            library_action(&next,"browse",&args).unwrap();
            writeln!(input,"{op}").unwrap();
            assert_eq!(lines.next().unwrap().unwrap(),op);
            page=library_action(&next,"library","").unwrap();
            assert!(library_action(&next,"browse",&args).is_err());
        }
        assert_eq!(page["preview"]["jpeg"],"/9j/");
        assert!(library_action(&next,"media","previous").is_err());
        assert_eq!(page["items"][0]["name"],"Hồ sơ.png");
        library_action(&next,"browse",&json!({"op":"get","ids":[page["items"][0]["id"]],"page":page["id"]}).to_string()).unwrap();
        writeln!(input,"get").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"revoked");
        assert!(next.view()["catalogId"].is_null());
        writeln!(input,"continue").unwrap();
        assert_eq!(lines.next().unwrap().unwrap(),"restart-upload");
        {
            let mut session=next.data.lock().unwrap();
            session.screen.viewer="active".into();
            session.screen.ticket=secret();
            session.pad.id=secret();
            session.stop_interactive();
            assert!(session.screen.ticket.is_empty() && session.pad.id.is_empty());
            assert_eq!(session.offers.len(),1);
        }
        let saved=next.data.lock().unwrap().trust.clone();
        assert_eq!(next.view()["uploads"][0]["offset"],4194304);
        next.stop.store(true,Relaxed);
        for _ in 0..100 {
            if next.data.lock().unwrap().parts.is_empty(){break;}
            thread::sleep(Duration::from_millis(20));
        }
        assert!(next.data.lock().unwrap().parts.is_empty());
        let next=launch("127.0.0.1",dir.path().to_owned(),saved).unwrap();
        assert!(next.view()["uploads"].as_array().unwrap().is_empty());
        enqueue(&next,vec![dir.path().join("sample.bin")]).unwrap();
        writeln!(input, "{}", &next.url[8..]).unwrap();
        assert_eq!(lines.next().unwrap().unwrap(), "OK");
        let received = next.data.lock().unwrap().received.clone();
        assert_eq!(received.len(), 1);
        assert!(std::fs::read(dir.path().join(&received[0])).unwrap() == sample);
        assert!(child.wait().unwrap().success());
        next.stop.store(true, Relaxed);
    }

    #[test]
    #[ignore="run beside a verified signed APK release"]
    fn signed_apk_over_pinned_tls(){
        let folder=tempfile::tempdir().unwrap();
        let s=start("127.0.0.1",folder.path().to_owned()).unwrap();
        let key=secret();
        {
            let mut d=s.data.lock().unwrap();
            d.peer="127.0.0.1".into();
            d.approved=true;
            d.key=key.clone();
            d.trust=Some(Trust{files:true,..Default::default()});
        }
        let fetch=|route,status|tests::request_test(&s,route,&key,&[],status,"");
        fetch("apk-info",403);
        fetch("apk",403);
        s.data.lock().unwrap().trust.as_mut().unwrap().apk=true;
        let info:Value=serde_json::from_slice(&fetch("apk-info",200)).unwrap();
        assert_eq!(info["version"],env!("CARGO_PKG_VERSION"));
        let body=fetch("apk",200);
        assert_eq!(body,local_apk().unwrap().bytes);
        assert_eq!(body.len(),info["size"].as_u64().unwrap() as usize);
        let session=s.data.lock().unwrap().dev_session.clone();
        assert!(offer_apk(&s,"wrong").is_err());
        offer_apk(&s,&session).unwrap();
        offer_apk(&s,&session).unwrap();
        assert_eq!(s.data.lock().unwrap().offers.len(),1);
        s.data.lock().unwrap().trust.as_mut().unwrap().files=false;
        fetch("apk",403);
        s.stop.store(true,Relaxed);
    }

    #[test]
    fn receipts_cancel_corruption_and_limits() {
        let dir = tempfile::tempdir().unwrap();
        let mut d = Data::default();
        let mut step = |id: &str, offset: u64, data: &[u8], check: bool| {
            accept_part(
                &mut d,
                dir.path(),
                id,
                "file",
                3,
                &digest("abc"),
                offset,
                data,
                check,
            )
        };
        assert_eq!(step("a", 0, b"", true), Ok(0));
        assert_eq!(step("a", 1, b"x", false), Err(409));
        assert_eq!(step("a", 0, b"a", false), Ok(1));
        assert_eq!(step("a", 0, b"", true), Ok(1));
        assert_eq!(step("a", 1, b"yz", false), Err(422));
        assert_eq!(step("b", 0, b"", true), Ok(0));
        cancel_part(&mut d, "b");
        assert_eq!(d.bytes, 0);
        assert_eq!(d.pending, 0);
        assert!(d.received.is_empty());
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 0);
        assert_eq!(
            accept_part(
                &mut d,
                dir.path(),
                "b",
                "file",
                3,
                &digest("abc"),
                0,
                b"",
                true
            ),
            Err(410)
        );
        assert_eq!(
            accept_part(&mut d, dir.path(), "c", "file", MAX + 1, "", 0, b"", true),
            Err(413)
        );
        assert_eq!(
            accept_part(
                &mut d,
                dir.path(),
                "d",
                "file",
                0,
                &digest(""),
                0,
                b"",
                true
            ),
            Ok(0)
        );
        assert_eq!(d.received.len(), 1);
        let bad = dir.path().join(&d.received[0]);
        assert_eq!(
            accept_part(&mut d, &bad, "e", "file", 3, &digest("abc"), 0, b"", true),
            Err(507)
        );
        assert_eq!(d.pending, 0);
    }
    #[test]
    fn folder_snapshot_is_stable() {
        let dir = tempfile::tempdir().unwrap();
        std::fs::create_dir(dir.path().join("nested")).unwrap();
        std::fs::write(dir.path().join("nested/info.txt"), "first").unwrap();
        std::fs::write(dir.path().join(".env.test"), "secret").unwrap();
        std::fs::write(dir.path().join("private.pem"), "secret").unwrap();
        let offer = prepare(dir.path().into(), MAX).unwrap();
        std::fs::write(dir.path().join("nested/info.txt"), "changed").unwrap();
        let mut zip = zip::ZipArchive::new(offer.file).unwrap();
        assert_eq!(zip.len(), 2);
        let mut buf = String::new();
        zip.by_name("nested/info.txt")
            .unwrap()
            .read_to_string(&mut buf)
            .unwrap();
        assert_eq!(buf, "first");
        assert!(prepare(dir.path().into(), 2).is_err());
    }

    #[test]
    fn pulse_bounds_and_timeout() {
        assert!(parse_pulse(b"not JSON", true).is_none());
        let mut list = vec![json!({"id":"x","app":"test","preview":"12345"}); 2];
        list.extend(
            (0..45).map(
                |i| json!({"id":i.to_string(),"app":"x".repeat(500),"preview":"y".repeat(600)}),
            ),
        );
        let raw = json!({"battery":101,"enabled":true,"alerts":list}).to_string();
        let mut p = parse_pulse(raw.as_bytes(), true).unwrap();
        assert_eq!(p.battery, None);
        assert_eq!(p.alerts.len(), 30);
        assert_eq!(p.alerts[0]["preview"], "");
        assert_eq!(p.alerts[1]["app"].as_str().unwrap().len(), 60);
        assert_eq!(p.alerts[1]["preview"].as_str().unwrap().len(), 160);
        assert_eq!(p.alerts[1]["id"], "0");
        assert!(p.fresh());
        p.at = Some(Instant::now() - Duration::from_secs(PULSE_TTL));
        assert!(p.view().is_null());
        let blocked = parse_pulse(raw.as_bytes(), false).unwrap();
        assert!(!blocked.enabled && blocked.alerts.is_empty());
    }
    #[test]
    fn old_profile_disables_notifications() {
        let mut old = serde_json::to_value(Trust::default()).unwrap();
        old.as_object_mut().unwrap().remove("notifications");
        assert!(!serde_json::from_value::<Trust>(old).unwrap().notifications);
    }

    #[test]
    fn developer_permission_session_and_size() {
        let dir = tempfile::tempdir().unwrap();
        let s = launch("127.0.0.1", dir.path().to_owned(), Some(Trust::default())).unwrap();
        let sid = s.view()["session"].clone();
        let send = |session: &Value, text: &str| {
            dev_update(
                &s,
                "dev_share",
                &json!({"session":session,"text":text,"web":true}).to_string(),
            )
        };
        assert!(send(&sid, "before").is_err());
        {
            let mut d = s.data.lock().unwrap();
            d.approved = true;
        }
        assert!(send(&sid, "no text permission").is_err());
        s.data.lock().unwrap().trust.as_mut().unwrap().text = true;
        assert!(send(&json!("stale"), "wrong").is_err());
        assert!(send(&sid, &"a".repeat(65537)).is_err());
        send(&sid, "javascript:alert(1)").unwrap();
        assert!(!s.data.lock().unwrap().web);
        send(&sid, "http://192.168.1.10:5173/").unwrap();
        assert!(s.data.lock().unwrap().web);
        s.stop.store(true, Relaxed);
        assert!(send(&sid, "stopped").is_err());
    }
    #[test]
    fn developer_file_scope() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("project");
        std::fs::create_dir(&root).unwrap();
        for name in ["build.apk", "archive.zip", "private.pem", ".env.production"] {
            let path = root.join(name);
            std::fs::write(&path, "data").unwrap();
            assert_eq!(
                dev_files(root.to_str().unwrap(), vec![path]).is_ok(),
                name.ends_with(".apk") || name.ends_with(".zip")
            );
        }
        let path = dir.path().join("other.apk");
        std::fs::write(&path, "test").unwrap();
        assert!(dev_files(root.to_str().unwrap(), vec![path]).is_err());
        assert!(checked_port("127.0.0.1", 8080).is_err());
        assert!(checked_port("192.0.2.1", 443).is_err());
        if let Some(ip) = addresses().first() {
            let listener = TcpListener::bind((ip.as_str(), 0)).unwrap();
            let port = listener.local_addr().unwrap().port();
            checked_port(ip, port).unwrap();
            drop(listener);
            assert!(checked_port(ip, port).is_err());
        }
    }
}
