use super::*;
use std::net::{TcpStream, ToSocketAddrs};
type Stream = std::io::Cursor<Vec<u8>>;
fn take<const N: usize>(s: &mut Stream) -> Result<[u8; N]> {
    let mut b = [0; N];
    s.read_exact(&mut b).map_err(|_| "Thiếu dữ liệu Kafka.")?;
    Ok(b)
}
fn int(s: &mut Stream) -> Result<i32> {
    Ok(i32::from_be_bytes(take(s)?))
}
fn short(s: &mut Stream) -> Result<i16> {
    Ok(i16::from_be_bytes(take(s)?))
}
fn count(s: &mut Stream) -> Result<usize> {
    let n = int(s)?;
    if !(0..=100000).contains(&n) {
        return Err("Số phần tử Kafka không hợp lệ.".into());
    }
    Ok(n as usize)
}
fn string(s: &mut Stream) -> Result<String> {
    let n = short(s)?;
    if n < 0 {
        return Ok(String::new());
    }
    let mut b = vec![0; n as usize];
    s.read_exact(&mut b).map_err(|_| "Dữ liệu Kafka thiếu.")?;
    String::from_utf8(b).map_err(|_| "Chuỗi Kafka không hợp lệ.".into())
}
fn frame(conn: &mut (impl Read + Write), api: i16, version: i16, body: &[u8]) -> Result<Stream> {
    let mut msg = vec![];
    msg.extend(api.to_be_bytes());
    msg.extend(version.to_be_bytes());
    msg.extend(1i32.to_be_bytes());
    msg.extend(b"\x00\x09WorkSpace");
    msg.extend(body);
    let err = "Kafka không trả lời đúng giao thức. Kiểm tra cổng, TLS và SASL.";
    conn.write_all(&(msg.len() as i32).to_be_bytes())
        .and_then(|_| conn.write_all(&msg))
        .and_then(|_| conn.flush())
        .map_err(|_| err)?;
    let mut len = [0; 4];
    conn.read_exact(&mut len).map_err(|_| err)?;
    let len = u32::from_be_bytes(len) as u64;
    if !(4..=LIMIT).contains(&len) {
        return Err("Kích thước phản hồi Kafka ngoài giới hạn 8 MiB.".into());
    }
    let mut buf = vec![0; len as usize];
    conn.read_exact(&mut buf).map_err(|_| err)?;
    let mut stream = Stream::new(buf);
    if int(&mut stream)? != 1 {
        return Err(err.into());
    }
    Ok(stream)
}
fn metadata(mut s: Stream, r: &Request) -> Result<Value> {
    int(&mut s)?;
    let filter = r.query.to_lowercase();
    let mut brokers = vec![];
    for _ in 0..count(&mut s)? {
        let id = int(&mut s)?;
        let host = string(&mut s)?;
        let port = int(&mut s)?;
        let rack = string(&mut s)?;
        brokers.push((id, format!("{host}:{port}"), rack));
    }
    let cluster = string(&mut s)?;
    let controller = int(&mut s)?;
    if r.view == "brokers" {
        return Ok(page(brokers.iter().filter(|(id,host,_)|format!("{id} {host}").to_lowercase().contains(&filter)).map(|(id,host,rack)|row(host,format!("Broker {id}{}",if *id==controller{" · Controller"}else{""}),json!({"id":id,"address":host,"rack":rack,"cluster":cluster,"controller":controller}))).collect(),String::new()));
    }
    let mut rows = vec![];
    for _ in 0..count(&mut s)? {
        let code = short(&mut s)?;
        let topic = string(&mut s)?;
        let internal = take::<1>(&mut s)?[0] != 0;
        if code == 29 {
            return Err("Kafka từ chối quyền DESCRIBE topic.".into());
        }
        if code != 0 {
            return Err(format!("Kafka trả lỗi metadata {code} cho topic {topic}."));
        }
        let n = count(&mut s)?;
        let mut partitions = vec![];
        for _ in 0..n {
            let error = short(&mut s)?;
            let id = int(&mut s)?;
            let leader = int(&mut s)?;
            let mut ids =
                || -> Result<Vec<i32>> { (0..count(&mut s)?).map(|_| int(&mut s)).collect() };
            let replicas = ids()?;
            let isr = ids()?;
            partitions.push(
                json!({"partition":id,"leader":leader,"replicas":replicas,"isr":isr,"error":error}),
            )
        }
        if topic.to_lowercase().contains(&filter) {
            rows.push(row(
                &topic,
                format!("{n} partition{}", if internal { " · Internal" } else { "" }),
                json!({"topic":topic,"internal":internal,"partitions":partitions}),
            ))
        }
    }
    Ok(page(rows, String::new()))
}
fn exchange(mut conn: impl Read + Write, p: &Profile, r: &Request) -> Result<Value> {
    if !p.user.is_empty() {
        let mut reply = frame(&mut conn, 17, 1, b"\x00\x05PLAIN")?;
        if short(&mut reply)? != 0 {
            return Err("Broker không hỗ trợ SASL/PLAIN.".into());
        }
        let auth = format!("\0{}\0{}", p.user, p.secret);
        let mut body = (auth.len() as i32).to_be_bytes().to_vec();
        body.extend(auth.as_bytes());
        if short(&mut frame(&mut conn, 36, 0, &body)?)? != 0 {
            return Err("Kafka từ chối xác thực SASL.".into());
        }
    }
    let mut topics = if p.scope.is_empty() {
        (-1i32).to_be_bytes().to_vec()
    } else {
        if p.scope.len() > 249 {
            return Err("Tên topic quá dài.".into());
        }
        let mut v = 1i32.to_be_bytes().to_vec();
        v.extend((p.scope.len() as i16).to_be_bytes());
        v.extend(p.scope.as_bytes());
        v
    };
    topics.push(0); // Metadata v4, allow_auto_topic_creation = false.
    metadata(frame(&mut conn, 3, 4, &topics)?, r)
}
pub(super) fn list(p: &Profile, r: &Request, url: Url) -> Result<Value> {
    let host = url.host_str().unwrap().trim_matches(['[', ']']);
    let mut addresses = (host, url.port().unwrap())
        .to_socket_addrs()
        .map_err(|_| "Không phân giải được broker.")?;
    let stream = addresses
        .by_ref()
        .take(4)
        .find_map(|addr| TcpStream::connect_timeout(&addr, Duration::from_secs(3)).ok())
        .ok_or("Không mở được kết nối Kafka.")?;
    let limit = Some(Duration::from_secs(10));
    stream
        .set_read_timeout(limit)
        .and_then(|_| stream.set_write_timeout(limit))
        .map_err(|_| "Không đặt được timeout.")?;
    if url.scheme() == "kafkas" {
        let tls = native_tls::TlsConnector::new()
            .map_err(|_| "Không khởi tạo được TLS.")?
            .connect(host, stream)
            .map_err(|_| "Kafka TLS thất bại. Kiểm tra chứng chỉ và tên broker.")?;
        exchange(tls, p, r)
    } else {
        exchange(stream, p, r)
    }
}
