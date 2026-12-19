use super::*;

#[test]
fn personal_channels_offline() -> Result<()> {
    let _guard = tests::ACCOUNT_TEST.lock().unwrap();
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let db = open(dir)?;
    verify(&db, "A", "trial", &json!({"models":["trial"]}))?;
    db.execute("INSERT INTO room VALUES('p','r',?)", [seal("Room")?])?;
    db.execute("INSERT INTO chat(id,project,room,account,bot,mode,model,title,created) VALUES('src','p','r','A','A','private','trial',?,0)",[seal("trial")?])?;
    for label in ["Dot", "Duet", "Gemini", "Grok", "Muse"] {
        let data = run(dir, json!({"op":"manual","name":label,"request":id()}))?;
        let dest = data["accounts"].as_array().unwrap().last().unwrap();
        assert_eq!(dest["provider"], "external");
        let bot = data["bots"].as_array().unwrap().last().unwrap();
        let mut v = json!({"op":"chat_side_preview","request":id(),"chat":"src","project":"p","room":"r","package":label,"account":dest["id"],"bot":bot["id"],"title":"offline","goal":label,"summary":"summary","checkpoint":"ready","next":"test"});
        v["digest"] = run(dir, v.clone())?["digest"].clone();
        for op in [
            "chat_side_accept",
            "chat_side_copy",
            "chat_side_copied",
            "chat_side_received",
        ] {
            v["op"] = json!(op);
            run(dir, v.clone())?;
        }
        v["op"] = json!("chat_side_result");
        v["result"] = json!("demo");
        v["outcome"] = json!("submitted");
        v["body"] = json!(label);
        run(dir, v.clone())?;
        v["op"] = json!("chat_side_list");
        let list = run(dir, v.clone())?;
        let card = list
            .as_array()
            .unwrap()
            .iter()
            .find(|c| c["id"] == label)
            .unwrap();
        assert!(card["copied"].is_number() && card["received"].is_number());
        assert_eq!(card["via"], "manual");
        assert_eq!(card["results"][0]["summary"], label);
        run(
            dir,
            json!({"op":"disable","account":dest["id"],"request":id()}),
        )?;
        v["op"] = json!("chat_side_copy");
        assert!(run(dir, v).is_err());
        println!("{label}: copy, receipt, inbox, revoke OK (offline)");
    }
    Ok(())
}

#[test]
#[ignore = "Requires built local WorkSpace.exe"]
fn release_stdio_pipe() -> Result<()> {
    use std::io::{BufRead, Write};
    use std::process::Stdio;
    let _guard = tests::ACCOUNT_TEST.lock().unwrap();
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let db = open(dir)?;
    verify(&db, "A", "trial", &json!({"models":["trial"]}))?;
    db.execute("INSERT INTO room VALUES('p','r',?)", [seal("stdio")?])?;
    db.execute("INSERT INTO chat(id,project,room,account,bot,mode,model,title,created) VALUES('src','p','r','A','A','private','trial',?,0)",[seal("trial")?])?;
    let m = run(dir, json!({"op":"manual","name":"test","request":"manual"}))?;
    let mut v = json!({"op":"chat_side_preview","request":"trial","chat":"src","project":"p","room":"r","package":"task","account":m["accounts"][2]["id"],"bot":m["bots"][2]["id"],"title":"t","goal":"sample","summary":"summary","checkpoint":"checkpoint","next":"review"});
    v["digest"] = run(dir, v.clone())?["digest"].clone();
    v["op"] = json!("chat_side_accept");
    run(dir, v.clone())?;
    v["op"] = json!("mcp_start");
    v["session"] = run(dir, v.clone())?["state"]["session"].clone();
    let exe = Path::new(env!("CARGO_MANIFEST_DIR")).join("../dist/1.1.0-Hub/WorkSpace.exe");
    let mut child = crate::hidden_command(exe.to_str().unwrap())
        .env("LOCALAPPDATA", bridge::test_home())
        .arg("--ai-mcp")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .spawn()?;
    let mut input = child.stdin.take().unwrap();
    let mut lines = std::io::BufReader::new(child.stdout.take().unwrap()).lines();
    writeln!(
        input,
        "{}",
        json!({"jsonrpc":"2.0","id":1,"method":"initialize"})
    )?;
    assert!(lines.next().unwrap()?.contains("workspace-hub"));
    writeln!(
        input,
        "{}",
        json!({"jsonrpc":"2.0","method":"notifications/initialized"})
    )?;
    let mut call = |name: &str| -> Result<Value> {
        std::thread::sleep(Duration::from_millis(80));
        writeln!(
            input,
            "{}",
            json!({"jsonrpc":"2.0","id":id(),"method":"tools/call","params":{"name":name,"arguments":{"package":"task","result":"demo","outcome":"submitted","body":"trial"}}})
        )?;
        let msg: Value = serde_json::from_str(&lines.next().ok_or("missing reply")??)?;
        if msg["result"]["isError"] != false {
            return Err("denied".into());
        }
        Ok(serde_json::from_str(
            msg["result"]["content"][0]["text"]
                .as_str()
                .ok_or("missing")?,
        )?)
    };
    let code = call("hub_pair")?["code"].clone();
    assert!(call("hub_read").is_err());
    v["op"] = json!("mcp_approve");
    v["code"] = code;
    run(dir, v.clone())?;
    assert_eq!(call("hub_read")?["goal"], "sample");
    assert_eq!(call("hub_ack")?["received"], true);
    assert_eq!(call("hub_submit")?["saved"], true);
    v["op"] = json!("mcp_revoke");
    run(dir, v)?;
    assert!(call("hub_read").is_err());
    drop(input);
    assert!(child.wait()?.success());
    Ok(())
}
#[test]
fn mcp_real_pipe() -> Result<()> {
    let _guard = tests::ACCOUNT_TEST.lock().unwrap();
    let tmp = tempfile::tempdir()?;
    let dir = tmp.path();
    let db = open(dir)?;
    verify(&db, "A", "trial", &json!({"models":["trial"]}))?;
    db.execute("INSERT INTO room VALUES('p','r',?)", [seal("MCP demo")?])?;
    db.execute("INSERT INTO chat(id,project,room,account,bot,mode,model,title,created) VALUES('src','p','r','A','A','private','trial',?,0)",[seal("trial")?])?;
    let m = run(dir, json!({"op":"manual","name":"test","request":"manual"}))?;
    let mut v = json!({"op":"chat_side_preview","request":"trial","chat":"src","project":"p","room":"r","package":"task","account":m["accounts"][2]["id"],"bot":m["bots"][2]["id"],"title":"t","goal":"sample","summary":"summary","checkpoint":"checkpoint","next":"review"});
    v["digest"] = run(dir, v.clone())?["digest"].clone();
    v["op"] = json!("chat_side_accept");
    run(dir, v.clone())?;
    v["op"] = json!("mcp_start");
    let state = run(dir, v.clone())?;
    let rt = bridge::runtime()?;
    let call = |client, name| {
        std::thread::sleep(Duration::from_millis(45));
        rt.block_on(bridge::exchange(json!({"client":client,"name":name,"args":{"package":"task","result":"sample","body":"ok","outcome":"submitted"}})))
    };
    assert!(call("one", "hub_read").is_err());
    let pair = call("one", "hub_pair")?;
    assert_eq!(pair["room"], "MCP demo");
    assert!(call("one", "hub_read").is_err());
    v["op"] = json!("mcp_approve");
    v["session"] = state["state"]["session"].clone();
    v["code"] = json!("invalid");
    assert!(run(dir, v.clone()).is_err());
    v["code"] = pair["code"].clone();
    run(dir, v.clone())?;
    assert!(call("two", "hub_read").is_err());
    assert_eq!(call("one", "hub_read")?["goal"], "sample");
    assert_eq!(call("one", "hub_ack")?["received"], true);
    assert_eq!(
        db.query_row(
            "SELECT received_via FROM handoff WHERE id='task'",
            [],
            |r| r.get::<_, String>(0)
        )?,
        "MCP"
    );
    assert_eq!(call("one", "hub_submit")?["saved"], true);
    assert!(call("one", "hub_submit").is_err());
    v["op"] = json!("mcp_status");
    assert_eq!(run(dir, v.clone())?["state"]["approved"], true);
    v["op"] = json!("mcp_revoke");
    run(dir, v.clone())?;
    assert!(call("one", "hub_read").is_err());
    v["op"] = json!("mcp_start");
    v["session"] = run(dir, v.clone())?["state"]["session"].clone();
    let code = call("new", "hub_pair")?["code"].clone();
    v["op"] = json!("mcp_approve");
    v["code"] = json!("wrong");
    for _ in 0..5 {
        assert!(run(dir, v.clone()).is_err());
    }
    v["code"] = code;
    assert!(run(dir, v.clone()).is_err());
    assert!(call("new", "hub_read").is_err());
    assert_eq!(
        db.query_row("SELECT count(*) FROM inbox", [], |r| r.get::<_, i64>(0))?,
        1
    );
    Ok(())
}
