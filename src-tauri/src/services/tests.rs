use super::*;
use std::net::TcpListener;
use std::thread;

fn profile(kind: &str, endpoint: String) -> Profile {
    Profile {
        name: "sample".into(),
        kind: kind.into(),
        endpoint,
        ..Default::default()
    }
}
fn server(code: u16, body: &'static str) -> (String, thread::JoinHandle<String>) {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let url = format!("http://{}", listener.local_addr().unwrap());
    let handle = thread::spawn(move || {
        let (mut stream, _) = listener.accept().unwrap();
        stream
            .set_read_timeout(Some(Duration::from_secs(4)))
            .unwrap();
        let mut data = Vec::new();
        let mut buf = [0; 1024];
        loop {
            let n = stream.read(&mut buf).unwrap();
            if n == 0 {
                break;
            }
            data.extend_from_slice(&buf[..n]);
            let text = String::from_utf8_lossy(&data);
            if let Some((headers, content)) = text.split_once("\r\n\r\n") {
                let length = headers
                    .lines()
                    .find_map(|l| {
                        l.to_lowercase()
                            .strip_prefix("content-length: ")?
                            .parse::<usize>()
                            .ok()
                    })
                    .unwrap_or(0);
                if content.len() >= length {
                    break;
                }
            }
        }
        write!(
            stream,
            "HTTP/1.1 {code} Sample\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        )
        .unwrap();
        String::from_utf8(data).unwrap()
    });
    (url, handle)
}
#[test]
fn endpoints_and_isolation() {
    for url in [
        "http://server.local:8080",
        "http://a:b@localhost:8080",
        "https://host/path",
        "file:///tmp/a",
    ] {
        assert!(validate(&profile("elastic", url.into())).is_err())
    }
    for key in ["../config", "_cluster", "*", "files?x", "foo/bar"] {
        assert!(safe(key).is_err())
    }
    let dir = tempfile::tempdir().unwrap();
    let file = dir.path().join("profiles");
    let mut p = profile("rabbit", "https://localhost:15671".into());
    p.user = "demo".into();
    p.secret = "sample-credential".into();
    operation(
        &file,
        Request {
            op: "save".into(),
            draft: Some(p.clone()),
            ..Default::default()
        },
    )
    .unwrap();
    assert!(!String::from_utf8_lossy(&std::fs::read(&file).unwrap()).contains("sample-credential"));
    let rows = operation(
        &file,
        Request {
            op: "list".into(),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(rows[0]["secret"], "");
    p.endpoint = "https://another.local".into();
    p.secret.clear();
    assert!(operation(
        &file,
        Request {
            op: "save".into(),
            name: p.name.clone(),
            draft: Some(p),
            ..Default::default()
        }
    )
    .is_err());
    operation(
        &file,
        Request {
            op: "remove".into(),
            name: "sample".into(),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(
        operation(
            &file,
            Request {
                op: "list".into(),
                ..Default::default()
            }
        )
        .unwrap(),
        json!([])
    );
}
#[test]
fn rabbit_vhost_and_permissions() {
    let (url, h) = server(
        200,
        r#"{"page_count":2,"items":[{"name":"demo","vhost":"/","messages":1,"consumers":2}]}"#,
    );
    let mut p = profile("rabbit", url);
    p.scope = "/".into();
    let response = query(&p, &Request::default()).unwrap();
    assert_eq!(response["next"], "1");
    assert_eq!(response["items"][0]["name"], "demo");
    assert!(h.join().unwrap().starts_with("GET /api/queues/%2F?"));
    for code in [401, 403, 404] {
        let (url, h) = server(code, "secret body");
        let error = query(&profile("rabbit", url), &Request::default()).unwrap_err();
        assert!(error.contains(&code.to_string()) && !error.contains("secret body"));
        h.join().unwrap();
    }
}
#[test]
fn search_body_is_literal() {
    for kind in ["opensearch", "elastic"] {
        let (url, h) = server(
            200,
            r#"{"hits":{"hits":[{"_index":"orders","_id":"12","_source":{"name":"a"}}]}}"#,
        );
        let request = Request {
            resource: "orders".into(),
            view: "search".into(),
            query: "\"red\"".into(),
            ..Default::default()
        };
        let v = query(&profile(kind, url), &request).unwrap();
        assert_eq!(v["items"][0]["name"], "12");
        let req = h.join().unwrap();
        assert!(req.starts_with("POST /orders/_search "));
        let body: Value = serde_json::from_str(req.split_once("\r\n\r\n").unwrap().1).unwrap();
        assert_eq!(body["query"]["simple_query_string"]["query"], request.query);
    }
}
#[test]
fn minio_listing_with_token() {
    let (url, h) = server(
        200,
        r#"<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>bucket</Name><Contents><Key>a &amp; b</Key><Size>10</Size></Contents><NextContinuationToken>x+/</NextContinuationToken></ListBucketResult>"#,
    );
    let mut p = profile("minio", url);
    p.user = "example".into();
    p.secret = "fixture".into();
    let v = query(
        &p,
        &Request {
            resource: "bucket".into(),
            query: "a /".into(),
            cursor: "ab+/=".into(),
            ..Default::default()
        },
    )
    .unwrap();
    assert_eq!(v["items"][0]["name"], "a & b");
    assert_eq!(v["next"], "x+/");
    let req = h.join().unwrap();
    assert!(req.starts_with(
        "GET /bucket?continuation-token=ab%2B%2F%3D&list-type=2&max-keys=100&prefix=a%20%2F "
    ));
    assert!(req.contains("AWS4-HMAC-SHA256 Credential=example/"));
    assert!(!req.contains("fixture"));
}
#[test]
fn kafka_metadata_only() {
    let listener = TcpListener::bind("127.0.0.1:0").unwrap();
    let mut p = profile(
        "kafka",
        format!("kafka://{}", listener.local_addr().unwrap()),
    );
    p.scope = "log".into();
    let h = thread::spawn(move || {
        let (mut conn, _) = listener.accept().unwrap();
        let mut len = [0; 4];
        conn.read_exact(&mut len).unwrap();
        let mut request = vec![0; u32::from_be_bytes(len) as usize];
        conn.read_exact(&mut request).unwrap();
        assert_eq!(&request[..4], &[0, 3, 0, 4]);
        assert!(request.ends_with(b"\0\x03log\0"));
        let mut reply = vec![];
        for x in [1i32, 0, 0] {
            reply.extend(x.to_be_bytes())
        }
        reply.extend([255, 255]);
        for x in [-1i32, 1] {
            reply.extend(x.to_be_bytes())
        }
        reply.extend(b"\0\0\0\x03log\0");
        reply.extend(1i32.to_be_bytes());
        reply.extend([0, 0]);
        for x in [0i32, 2, 1, 2, 1, 2] {
            reply.extend(x.to_be_bytes())
        }
        conn.write_all(&(reply.len() as u32).to_be_bytes()).unwrap();
        conn.write_all(&reply).unwrap();
    });
    let response = query(&p, &Request::default()).unwrap();
    assert_eq!(response["items"][0]["data"]["partitions"][0]["leader"], 2);
    h.join().unwrap();
}
