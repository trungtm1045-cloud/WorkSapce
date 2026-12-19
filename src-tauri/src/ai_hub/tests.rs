use super::*;
#[test]
#[ignore = "Opt-in: one included test turn each on A and B"]
fn live_pair_a3() -> Result<()> {
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    run(dir, json!({"op":"probe","account":"A"}))?;
    let profiles = run(dir, json!({"op":"probe","account":"B"}))?;
    let room = run(
        dir,
        json!({"op":"room","request":id(),"name":"Trial","project":"trial"}),
    )?["rooms"][0]["id"]
        .clone();
    let mut jobs = vec![];
    for (i, a) in ["A", "B"].iter().enumerate() {
        let h = &profiles["accounts"][i]["health"];
        if h["allowed"] != true || h["windows"].as_array().map_or(true, |w| w.is_empty()) {
            return Err("No confirmed allowance".into());
        }
        let models = h["models"].as_array().ok_or("No models")?;
        let m = models
            .iter()
            .find(|m| m.as_str().is_some_and(|s| s.contains("mini")))
            .or(models.first())
            .ok_or("No model")?;
        let marker = format!("WS{}", &id()[..10]);
        let mut v = json!({"op":"chat_create","request":id(),"title":"test","project":"trial","room":room,"account":a,"bot":a,"model":m,"mode":"private","files":[],"prompt":format!("Reply exactly {marker}")});
        v["chat"] = run(dir, v.clone())?;
        v["op"] = json!("chat_preview");
        v["digest"] = run(dir, v.clone())?["digest"].clone();
        v["request"] = json!(format!("pair-{a}"));
        v["op"] = json!("chat_send");
        jobs.push((v, marker));
    }
    std::thread::scope(|s| -> Result<()> {
        let handles = jobs
            .into_iter()
            .map(|(mut v, marker)| {
                s.spawn(move || -> Result<()> {
                    let res = run(dir, v.clone())?;
                    println!("{}: {res}", v["account"]);
                    v["op"] = json!("chat_history");
                    let h = run(dir, v)?;
                    assert_eq!(res["status"], "completed");
                    assert!(h[0]["answer"].as_str().is_some_and(|t| t.trim() == marker));
                    Ok(())
                })
            })
            .collect::<Vec<_>>();
        for h in handles {
            h.join().unwrap()?
        }
        Ok(())
    })?;
    let timings = chat::LIVE_PAIR.lock().unwrap();
    let overlap =
        timings.iter().map(|t| t.2).min().unwrap() - timings.iter().map(|t| t.1).max().unwrap();
    println!("overlap {overlap} ms");
    assert!(overlap > 0 && timings.iter().all(|t| t.1 > 0));
    drop(timings);
    for a in ["A", "B"] {
        run(dir, json!({"op":"probe","account":a}))?;
    }
    Ok(())
}
pub(super) static ACCOUNT_TEST: std::sync::Mutex<()> = std::sync::Mutex::new(());
#[test]
fn ten_offline_handoffs() -> Result<()> {
    let _guard = ACCOUNT_TEST.lock().unwrap();
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let db = open(dir)?;
    for a in ["A", "B"] {
        verify(&db, a, a, &json!({"models":["m"]}))?;
    }
    db.execute("INSERT INTO room VALUES('p','r',?)", [seal("Review")?])?;
    let cases: Vec<[String; 6]> =
        serde_json::from_str(include_str!("../../tests/fixtures/a3-cases.json"))?;
    assert_eq!(cases.len(), 10);
    for [title, goal, decision, attempt, next, stale] in cases {
        let src = id();
        db.execute("INSERT INTO chat(id,project,room,account,bot,mode,model,title,created) VALUES(?,'p','r','A','A','private','m',?,0)",params![src,seal(&title)?])?;
        db.execute("INSERT INTO chat_turn(request,chat,prompt,created,status,revision,digest,attachments) VALUES(?,?,?,0,'completed',0,'old',?)",params![id(),src,seal(&stale)?,seal("[]")?])?;
        let mut v = json!({"op":"chat_side_preview","request":id(),"chat":src,"project":"p","room":"r","package":id(),"account":"B","bot":"B","title":title,"model":"m","goal":goal,"summary":title,"checkpoint":"Đang kiểm tra","next":next,"attempts":attempt,"decisions":decision});
        let preview = run(dir, v.clone())?;
        v["digest"] = preview["digest"].clone();
        v["op"] = json!("chat_side_accept");
        let target = run(dir, v)?["target"].clone();
        let result = run(
            dir,
            json!({"op":"chat_preview","request":id(),"chat":target,"project":"p","room":"r","files":[],"prompt":"Tiếp tục"}),
        )?;
        let text = result["input"].as_str().unwrap();
        for want in [goal, decision, attempt, next] {
            assert!(text.contains(&want));
        }
        assert!(!text.contains(&stale));
        assert!(preview["package"]["evidence"]
            .as_array()
            .unwrap()
            .is_empty());
    }
    let backup = run(dir, json!({"op":"backup"}))?;
    let file = backup["backups"]
        .as_array()
        .unwrap()
        .iter()
        .find(|x| x.as_str().unwrap().contains("manual"))
        .unwrap();
    run(dir, json!({"op":"restore","file":file}))?;
    let restored = run(
        dir,
        json!({"op":"chat_side_list","project":"p","room":"r","request":id()}),
    )?;
    assert_eq!(restored.as_array().unwrap().len(), 10);
    assert_eq!(
        db.query_row("SELECT count(*) FROM chat WHERE closed=0", [], |r| r
            .get::<_, usize>(0))?,
        0
    );
    Ok(())
}
#[test]
fn fork_quota_and_manual_result() -> Result<()> {
    let _guard = ACCOUNT_TEST.lock().unwrap();
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let db = open(dir)?;
    for a in ["A", "B"] {
        verify(&db, a, a, &json!({"models":["m"]}))?;
    }
    db.execute("INSERT INTO room VALUES('p','r',?)", [seal("R")?])?;
    db.execute("INSERT INTO chat(id,project,room,account,bot,mode,model,title,created,thread) VALUES('src','p','r','A','A','private','m',?,0,?)",params![seal("chat")?,seal("old-session")?])?;
    db.execute("INSERT INTO chat_turn(request,chat,prompt,created,status,reason,revision,digest,attachments) VALUES('a','src',?,0,'failed','QUOTA',0,'hash',?)",params![seal("original-private-message")?,seal("[]")?])?;
    let mut v = json!({"op":"chat_side_preview","request":"entry","chat":"src","project":"p","room":"r","package":"pkg","account":"B","bot":"B","title":"New","model":"m","goal":"Review","summary":"Selected","checkpoint":"Built","next":"Test","attempts":"branch","decisions":"Keep"});
    let review = run(dir, v.clone())?;
    assert!(!review.to_string().contains("original-private-message"));
    assert!(!review.to_string().contains("old-session"));
    v["digest"] = review["digest"].clone();
    v["op"] = json!("chat_side_accept");
    for (k, bad) in [
        ("room", "q"),
        ("summary", "secret=test"),
        ("title", "changed"),
        ("model", "none"),
        ("account", "A"),
        ("next", "replace"),
    ] {
        let mut x = v.clone();
        x[k] = json!(bad);
        assert!(run(dir, x).is_err());
    }
    let target = run(dir, v.clone())?["target"].clone();
    assert!(run(dir, v.clone()).is_err());
    assert_eq!(
        db.query_row(
            "SELECT count(*) FROM chat WHERE account='B' AND thread IS NULL",
            [],
            |x| x.get::<_, i64>(0)
        )?,
        1
    );
    assert_eq!(
        db.query_row("SELECT count(*) FROM chat_turn", [], |x| x.get::<_, i64>(0))?,
        1
    );
    let new = json!({"op":"chat_preview","project":"p","room":"r","chat":target,"prompt":"go","request":"x","files":[]});
    assert!(run(dir, new.clone())?["input"]
        .as_str()
        .unwrap()
        .contains("Selected"));
    let data = run(dir, json!({"op":"manual","request":"manual","name":"Muse"}))?;
    v["account"] = data["accounts"][2]["id"].clone();
    v["bot"] = data["bots"][2]["id"].clone();
    v["op"] = json!("chat_side_preview");
    v["package"] = json!("outside");
    v["digest"] = run(dir, v.clone())?["digest"].clone();
    v["op"] = json!("chat_side_accept");
    assert!(run(dir, v.clone())?["target"].is_null());
    v["op"] = json!("chat_side_copy");
    assert_eq!(run(dir, v.clone())?["kind"], "handoff");
    v["op"] = json!("chat_side_result");
    v["result"] = json!("R");
    v["outcome"] = json!("submitted");
    v["body"] = json!("reviewed");
    assert_eq!(run(dir, v.clone())?["kind"], "result");
    v["result"] = json!("R2");
    assert!(run(dir, v.clone()).is_err());
    v["op"] = json!("chat_side_list");
    assert_eq!(run(dir, v.clone())?.as_array().unwrap().len(), 2);
    v["room"] = json!("else");
    assert_eq!(run(dir, v.clone())?, json!([]));
    v["room"] = json!("r");
    v["op"] = json!("chat_side_copy");
    detach(&db, "A")?;
    assert!(run(dir, new).is_err());
    assert!(run(dir, v).is_err());
    Ok(())
}
#[test]
fn chat_migration() -> Result<()> {
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let db = Connection::open(dir.join("hub.sqlite"))?;
    db.execute_batch(SCHEMA)?;
    db.execute("INSERT INTO migration VALUES(1,?)", [digest(SCHEMA)])?;
    db.execute("INSERT INTO room VALUES('p','r',?)", [seal("Existing")?])?;
    drop(db);
    let db = open(dir)?;
    assert_eq!(
        db.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
        6
    );
    assert_eq!(state(&db, dir)?["rooms"][0]["name"], "Existing");
    let name = snapshots::names(dir)?.remove(0);
    assert!(name.contains("migration"));
    let old = Connection::open(dir.join(name))?;
    assert_eq!(
        old.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))?,
        1
    );
    Ok(())
}
#[test]
fn chat_scope_preview_recovery() -> Result<()> {
    let _guard = ACCOUNT_TEST.lock().unwrap();
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let db = open(dir)?;
    verify(&db, "A", "a", &json!({"models":["m"]}))?;
    db.execute("INSERT INTO room VALUES('p','r',?)", [seal("R")?])?;
    db.execute(
        "INSERT INTO memo_version VALUES('p','r',1,?,0)",
        [seal("MEMO_ONE")?],
    )?;
    let mut v = json!({"project":"p","room":"r","op":"chat_create","request":"1","account":"A","bot":"A","model":"m","mode":"follow","title":"Title","prompt":"hello","files":[]});
    assert!(run(dir, v.clone()).is_err());
    db.execute("INSERT INTO scope VALUES('p','r','A','A','read_memo')", [])?;
    for mode in ["private", "snapshot", "follow"] {
        v["mode"] = json!(mode);
        v["op"] = json!("chat_create");
        v["request"] = json!(id());
        v["chat"] = run(dir, v.clone())?;
        v["op"] = json!("chat_preview");
        let result = run(dir, v.clone())?;
        assert_eq!(
            result["input"].as_str().unwrap().contains("MEMO_ONE"),
            mode != "private"
        );
    }
    let preview = run(dir, v.clone())?;
    db.execute(
        "INSERT INTO memo_version VALUES('p','r',2,?,0)",
        [seal("MEMO_TWO")?],
    )?;
    v["op"] = json!("chat_send");
    v["digest"] = preview["digest"].clone();
    assert!(run(dir, v.clone())
        .unwrap_err()
        .to_string()
        .contains("Gói đã thay đổi"));
    v["op"] = json!("chat_preview");
    for file in [
        json!({"name":"a.txt","text":"secret=foo"}),
        json!({"name":"a.png","text":"file"}),
        json!({"name":"../file.txt","text":"file"}),
        json!({"name":"a.txt","text":"abc\u{0}"}),
    ] {
        v["files"] = json!([file]);
        assert!(run(dir, v.clone()).is_err());
    }
    v["files"] = json!([{"name":"a.txt","text":"DATA"}]);
    assert!(run(dir, v.clone())?["input"]
        .as_str()
        .unwrap()
        .contains("DATA"));
    db.execute("DELETE FROM scope", [])?;
    assert!(run(dir, v.clone()).is_err());
    assert_eq!(
        db.query_row("SELECT count(*) FROM chat WHERE closed=1", [], |r| r
            .get::<_, i64>(0))?,
        2
    );
    let c: String = db.query_row("SELECT id FROM chat WHERE mode='private'", [], |r| r.get(0))?;
    db.execute("INSERT INTO chat_turn(request,chat,prompt,answer,created,status,revision,digest,attachments) VALUES('x',?,?,?,0,'running',0,'digest',?)",params![c,seal("prompt")?,seal("partial")?,seal("[]")?])?;
    v["op"] = json!("chat_tail");
    v["chat"] = json!(c);
    let history = run(dir, v.clone())?;
    assert_eq!(history[0]["status"], "unknown");
    assert_eq!(history[0]["answer"], "partial");
    v["room"] = json!("invalid");
    assert!(run(dir, v).is_err());
    Ok(())
}
#[test]
#[ignore = "Opt-in only. Uses up to three included Codex A turns."]
fn live_chat_a() -> Result<()> {
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let data = run(dir, json!({"op":"probe","account":"A"}))?;
    let models = data["accounts"][0]["health"]["models"].as_array().unwrap();
    let model = models
        .iter()
        .find(|m| m.as_str().is_some_and(|s| s.contains("mini")))
        .unwrap_or(&models[0]);
    let room = run(
        dir,
        json!({"op":"room","request":id(),"name":"Trial","project":"trial"}),
    )?["rooms"][0]["id"]
        .clone();
    let mut v = json!({"op":"chat_create","request":id(),"title":"test","project":"trial","room":room,"account":"A","bot":"A","model":model,"mode":"private","files":[]});
    v["chat"] = run(dir, v.clone())?;
    let marker = format!("WS{}", &id()[..10]);
    for i in 0..3 {
        v["prompt"] = json!(match i {
            0 => format!("Reply exactly {marker}"),
            1 => "Repeat the previous code exactly.".to_owned(),
            _ => "Print the same code on 40 separate lines.".to_owned(),
        });
        v["request"] = json!(id());
        v["op"] = json!("chat_preview");
        v["digest"] = run(dir, v.clone())?["digest"].clone();
        v["op"] = json!("chat_send");
        let result = std::thread::scope(|s| {
            if i == 2 {
                let mut stop = v.clone();
                s.spawn(move || {
                    stop["turn"] = stop["request"].clone();
                    for _ in 0..600 {
                        std::thread::sleep(Duration::from_millis(100));
                        stop["op"] = json!("chat_history");
                        if run(dir, stop.clone()).unwrap()[2]["status"] == "running" {
                            stop["op"] = json!("chat_stop");
                            run(dir, stop).unwrap();
                            return;
                        }
                    }
                });
            }
            run(dir, v.clone())
        })?;
        println!("Test {} {result}", i + 1);
        assert_eq!(
            result["status"],
            if i == 2 { "interrupted" } else { "completed" }
        );
        v["op"] = json!("chat_history");
        let history = run(dir, v.clone())?;
        if i < 2 {
            assert!(history[i]["answer"].as_str().unwrap().trim() == marker);
        }
    }
    Ok(())
}
#[test]
fn login_boundaries() -> Result<()> {
    let _guard = ACCOUNT_TEST.lock().unwrap();
    let dir = tempfile::tempdir()?;
    for slot in ["A", "B", "../", "bad"] {
        assert!(run(dir.path(), json!({"op":"login","account":slot})).is_err());
    }
    let data = run(
        dir.path(),
        json!({"op":"codex","request":"add","name":"extra"}),
    )?;
    assert_eq!(data["accounts"][2]["enabled"], false);
    assert_eq!(data["accounts"][2]["auth"], "keyring");
    assert!(!dir.path().join("profiles").exists());
    Ok(())
}
#[test]
fn rooms_and_restore() -> Result<()> {
    let _guard = ACCOUNT_TEST.lock().unwrap();
    let dir = tempfile::tempdir()?;
    let send = |v| run(dir.path(), v);
    let manual = json!({"op":"manual","request":"one","name":"private-card"});
    send(manual.clone())?;
    let v = send(manual)?;
    assert_eq!(v["accounts"].as_array().unwrap().len(), 3);
    assert!(send(json!({"op":"manual","request":"one","name":"changed"})).is_err());
    let a = &v["accounts"][2]["id"];
    let b = &v["bots"][2]["id"];
    let rooms = send(json!({"op":"room","request":"two","name":"Phòng","project":"p"}))?;
    let r = &rooms["rooms"][0]["id"];
    for (p, bot) in [("q", b.clone()), ("p", json!("A"))] {
        assert!(send(
            json!({"op":"grant","request":"three","project":p,"room":r,"account":a,"bot":bot})
        )
        .is_err());
    }
    send(json!({"op":"grant","request":"three","project":"p","room":r,"account":a,"bot":b}))?;
    let mut m = json!({"op":"memo","request":"four","project":"p","room":r,"body":"secret-memo","revision":0});
    send(m.clone())?;
    let backup = send(json!({"op":"backup"}))?;
    assert_eq!(backup["scopes"].as_array().unwrap().len(), 1);
    let file = backup["backups"]
        .as_array()
        .unwrap()
        .iter()
        .find(|f| f.as_str().unwrap().contains("manual"))
        .unwrap();
    let bytes = fs::read(dir.path().join(file.as_str().unwrap()))?;
    for s in ["private-card", "secret-memo"] {
        assert!(!bytes.windows(s.len()).any(|b| b == s.as_bytes()));
    }
    m["request"] = json!("five");
    m["body"] = json!("new");
    assert!(send(m.clone()).is_err());
    m["revision"] = json!(1);
    send(m)?;
    assert!(send(json!({"op":"restore","file":"../hub.sqlite"})).is_err());
    let restored = send(json!({"op":"restore","file":file}))?;
    assert_eq!(restored["scopes"], json!([]));
    assert!(restored["accounts"]
        .as_array()
        .unwrap()
        .iter()
        .all(|a| a["enabled"] == false));
    assert_eq!(
        send(json!({"op":"read","project":"p","room":r}))?["body"],
        "secret-memo"
    );
    assert_eq!(
        send(json!({"op":"read","project":"other","room":r}))?["body"],
        ""
    );
    Ok(())
}
#[test]
fn concurrent_writers_and_future_schema() -> Result<()> {
    let dir = tempfile::tempdir()?;
    let path = dir.path();
    let data = run(
        path,
        json!({"op":"room","name":"test","project":"x","request":"create"}),
    )?;
    let room = &data["rooms"][0]["id"];
    let results = std::thread::scope(|s| {
        let jobs=[1,2].map(|i|s.spawn(move||run(path,json!({"op":"memo","project":"x","room":room,"revision":0,"body":"note","request":i.to_string()})).is_ok()));
        jobs.map(|j| j.join().unwrap())
    });
    assert_ne!(results[0], results[1]);
    open(path)?.execute_batch("PRAGMA user_version=99")?;
    assert!(open(path).is_err());
    Ok(())
}
#[test]
#[ignore = "Reads existing A/B metadata only. Requires the Spike 0 Windows user."]
fn real_profiles() {
    let tmp = tempfile::tempdir().unwrap();
    for a in ["A", "B", "A", "B"] {
        let x = run(tmp.path(), json!({"op":"probe","account":a})).unwrap();
        let profile = x["accounts"]
            .as_array()
            .unwrap()
            .iter()
            .find(|p| p["id"] == a)
            .unwrap();
        assert!(profile["checked"].is_number());
        assert!(!profile["health"]["models"].as_array().unwrap().is_empty());
        println!(
            "{a} identity checked, model list present, quota windows {}",
            profile["health"]["windows"].as_array().unwrap().len()
        );
    }
}
#[test]
fn identity() {
    let tmp = tempfile::tempdir().unwrap();
    let db = open(tmp.path()).unwrap();
    println!("SQLite {}", rusqlite::version());
    verify(&db, "A", "alpha", &json!({})).unwrap();
    verify(&db, "B", "beta", &json!({})).unwrap();
    drop(db);
    let db = open(tmp.path()).unwrap();
    assert!(verify(&db, "B", "alpha", &json!({})).is_err());
    assert!(verify(&db, "A", "gamma", &json!({})).is_err());
    detach(&db, "A").unwrap();
    let v = state(&db, tmp.path()).unwrap();
    assert_eq!(v["accounts"][0]["enabled"], false);
    assert_eq!(v["accounts"][1]["enabled"], true);
    verify(&db, "B", "beta", &json!({})).unwrap();
}
