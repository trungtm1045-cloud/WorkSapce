use std::io::{Seek, SeekFrom};
include!("phone_resume.rs");
const PART: u64 = 2 * 1024 * 1024;
struct Offer {
    id: String,
    name: String,
    size: u64,
    hash: String,
    file: File,
    offset: u64,
}
struct PartialFile {
    temp: tempfile::NamedTempFile,
    offset: u64,
    hash: Sha256,
}
struct Receipt {
    id: String,
    name: String,
    total: u64,
    expected: String,
    partial: Option<PartialFile>,
}
fn sha_hex(s: Sha256) -> String {
    s.finalize().iter().map(|x| format!("{x:02x}")).collect()
}
fn offers(d: &Data) -> Vec<Value> {
    d.offers
        .iter()
        .map(|f| json!({"id":f.id,"name":f.name,"size":f.size,"sha":f.hash,"offset":f.offset}))
        .collect()
}
fn unfinished(d: &Data) -> Vec<Value> {
    d.parts.iter().filter(|f|f.partial.is_some()).map(|f|json!({"id":f.id,"name":f.name,"size":f.total,"offset":f.partial.as_ref().unwrap().offset})).collect()
}
fn skip_path(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    ["id_rsa","id_ed25519","id_dsa","id_ecdsa"].iter().any(|prefix| n.starts_with(prefix)) || matches!(
        n.as_str(),
        ".config" | "credentials" | ".aws" | ".docker" | ".azure" | ".kube" | ".gnupg" | "credentials.json"
        | "secret.txt" | "secrets.json" | "id_rsa" | "id_dsa" | "id_ecdsa" | "id_ed25519"
        | ".git" | ".svn" | ".ssh" | "node_modules" | ".phone-signing" | "target"
    ) || n.starts_with(".env")
        || [
            ".ppk", ".kdbx", ".pk8", ".pfx",
            ".pem",
            ".key",
            ".p12",
            ".jks",
            ".dpapi",
            ".keystore",
        ]
        .iter()
        .any(|k| n.ends_with(k))
}
fn archive_dir(
    zip: &mut zip::ZipWriter<File>,
    path: &std::path::Path,
    prefix: &str,
    left: &mut u64,
    count: &mut usize,
    depth: usize,
) -> io::Result<()> {
    use std::os::windows::fs::MetadataExt;
    if depth > 32 {
        return Err(io::Error::other("Thư mục quá sâu"));
    }
    let opts =
        zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Stored);
    for item in std::fs::read_dir(path)? {
        let item = item?;
        let path = item.path();
        let meta = path.symlink_metadata()?;
        let name = item.file_name().to_string_lossy().into_owned();
        if skip_path(&name) || meta.file_attributes() & 0x400 != 0 {
            continue;
        }
        *count += 1;
        if *count > 5000 {
            return Err(io::Error::other("Tối đa 5000 mục"));
        }
        let name = format!("{prefix}{name}");
        if meta.is_dir() {
            zip.add_directory(format!("{name}/"), opts)?;
            archive_dir(zip, &path, &format!("{name}/"), left, count, depth + 1)?;
        } else if meta.is_file() {
            if meta.len() > *left {
                return Err(io::Error::other("Thư mục vượt 512 MiB"));
            }
            zip.start_file(name, opts)?;
            let n = io::copy(&mut File::open(path)?.take(*left + 1), zip)?;
            *left = left
                .checked_sub(n)
                .ok_or_else(|| io::Error::other("Thư mục vượt 512 MiB"))?;
        }
    }
    Ok(())
}
fn prepare(path: PathBuf, limit: u64) -> io::Result<Offer> {
    use std::os::windows::fs::MetadataExt;
    let meta = path.symlink_metadata()?;
    if meta.file_attributes() & 0x400 != 0 {
        return Err(io::Error::other("Không chia sẻ liên kết"));
    }
    let mut name = path
        .file_name()
        .ok_or_else(|| io::Error::other("Không chia sẻ thư mục gốc"))?
        .to_string_lossy()
        .into_owned();
    let mut file = tempfile::tempfile()?;
    if meta.is_dir() {
        let mut zip = zip::ZipWriter::new(file);
        let mut left = limit;
        archive_dir(&mut zip, &path, "", &mut left, &mut 0, 0)?;
        file = zip.finish()?;
        name.push_str(".zip");
    } else if meta.is_file() && meta.len() <= limit {
        io::copy(&mut File::open(&path)?.take(limit + 1), &mut file)?;
    } else {
        return Err(io::Error::other("Tổng hàng đợi tối đa 512 MiB"));
    }
    let size = file.metadata()?.len();
    if size > limit {
        return Err(io::Error::other("Tổng hàng đợi tối đa 512 MiB"));
    }
    file.rewind()?;
    let mut hash = Sha256::new();
    let mut buf = [0; 65536];
    loop {
        let n = file.read(&mut buf)?;
        if n == 0 {
            break;
        }
        hash.update(&buf[..n]);
    }
    file.rewind()?;
    Ok(Offer {
        id: secret(),
        name,
        size,
        hash: sha_hex(hash),
        file,
        offset: 0,
    })
}
fn fits_batch(existing: u64, added: u64) -> bool {
    added <= MAX.saturating_sub(existing)
}
#[test]
fn batch_quota_counts_each_byte_once() {
    let mib = 1024 * 1024;
    assert!(fits_batch(400*mib, 50*mib));
    assert!(fits_batch(400*mib, 112*mib));
    assert!(!fits_batch(400*mib, 112*mib+1));
}
fn enqueue(s: &Session, paths: Vec<PathBuf>) -> Result<()> {
    let (count, mut left) = {
        let d = s.data.lock().unwrap();
        (
            d.offers.len(),
            MAX - d.offers.iter().map(|x| x.size).sum::<u64>(),
        )
    };
    if count + paths.len() > 50 {
        return Err("Tối đa 50 file".into());
    }
    let mut batch = Vec::new();
    for p in paths {
        if !s.active() {
            return Err("Phiên đã đóng".into());
        }
        let f = prepare(p, left).map_err(|e| e.to_string())?;
        left -= f.size;
        batch.push(f)
    }
    let mut d = s.data.lock().unwrap();
    if d.offers.len() + batch.len() > 50 || !fits_batch(d.offers.iter().map(|x| x.size).sum(), batch.iter().map(|x| x.size).sum()) {
        return Err("Hàng đợi đã đầy".into());
    }
    d.offers.extend(batch);
    d.revision += 1;
    Ok(())
}
// The same staging path may be reopened by a new session during reconnect.
static ACTIVE_RECOVERIES: std::sync::LazyLock<Mutex<std::collections::HashSet<String>>> =
    std::sync::LazyLock::new(Mutex::default);

struct RecoveryLease(String);
impl RecoveryLease {
    fn claim(key: &str) -> Option<Self> {
        ACTIVE_RECOVERIES.lock().unwrap().insert(key.to_owned())
            .then(|| Self(key.to_owned()))
    }
}
impl Drop for RecoveryLease {
    fn drop(&mut self) {
        ACTIVE_RECOVERIES.lock().unwrap().remove(&self.0);
    }
}

#[test]
fn independent_recovery_and_cancellation() {
    let first = RecoveryLease::claim("first").unwrap();
    assert!(RecoveryLease::claim("second").is_some());
    assert!(RecoveryLease::claim("first").is_none());
    drop(first);
    assert!(RecoveryLease::claim("first").is_some());
    let mut d=Data::default();
    d.recovering.insert("job".into());
    cancel_part(&mut d,"job");
    assert!(d.canceled.iter().any(|id| id=="job"));
}

fn cancel_part(d: &mut Data, id: &str) {
    if d.recovering.contains(id) && !d.canceled.iter().any(|v| v==id) {
        d.canceled.push(id.to_owned());
    }
    if let Some(i) = d
        .parts
        .iter()
        .position(|x| x.id == id && x.partial.is_some())
    {
        let mut removed = d.parts.remove(i);
        if let Some(p) = removed.partial.as_mut() {
            p.temp.disable_cleanup(false);
        }
        if d.canceled.len() >= 100 {
            d.canceled.remove(0);
        }
        d.canceled.push(id.to_owned());
        d.bytes -= removed.total;
        d.pending -= 1;
    }
}
fn transfer<'a>(
    r: &mut BufReader<Wire>,
    s: &Session,
    path: &str,
    len: u64,
    h: &dyn Fn(&str) -> &'a str,
) -> io::Result<()> {
    let id = h("x-id").to_owned();
    if id.len() != 32 || !id.bytes().all(|c| c.is_ascii_hexdigit()) {
        return respond(r.get_mut(), 400, "{}");
    }
    let offset = h("x-offset").parse::<u64>().unwrap_or(u64::MAX);
    if path == "/pull" {
        use std::os::windows::fs::FileExt;
        let allowed = |d: &Data| s.active() && d.approved && d.key == h("x-phone")
            && d.trust.as_ref().is_some_and(|t| t.files);
        let (file, count) = {
            let d = s.data.lock().unwrap();
            if !allowed(&d) {
                drop(d);
                return respond(r.get_mut(), 403, "{}");
            }
            let Some(f) = d.offers.iter().find(|x| x.id == id && offset <= x.size) else {
                drop(d);
                return respond(r.get_mut(), 404, "{}");
            };
            (f.file.try_clone()?, PART.min(f.size-offset) as usize)
        };
        let mut bytes = vec![0;count];
        let mut read = 0;
        while read < count {
            let n = file.seek_read(&mut bytes[read..], offset+read as u64)?;
            if n == 0 { return Err(io::ErrorKind::UnexpectedEof.into()); }
            read += n;
        }
        {
            let mut d = s.data.lock().unwrap();
            if !allowed(&d) {
                drop(d);
                return respond(r.get_mut(), 403, "{}");
            }
            let Some(f) = d.offers.iter_mut().find(|x| x.id == id) else {
                drop(d);
                return respond(r.get_mut(), 404, "{}");
            };
            f.offset = offset + count as u64;
        }
        let w = r.get_mut();
        write!(w,"HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n",bytes.len())?;
        w.write_all(&bytes)?;
        return w.flush();
    }
    if path == "/cancel" {
        cancel_part(&mut s.data.lock().unwrap(), &id);
        return respond(r.get_mut(), 200, "{}");
    }
    let total = h("x-total").parse::<u64>().unwrap_or(u64::MAX);
    let expected = h("x-sha").to_owned();
    if total > MAX
        || len > PART
        || expected.len() != 64
        || !expected.bytes().all(|x| x.is_ascii_hexdigit())
    {
        return respond(r.get_mut(), 413, "{}");
    }
    let mut chunk = vec![0; len as usize];
    r.read_exact(&mut chunk)?;
    let name: String = percent_encoding::percent_decode_str(h("x-name"))
        .decode_utf8_lossy()
        .chars()
        .take(100)
        .map(|c| {
            if c.is_alphanumeric() || " ._-".contains(c) {
                c
            } else {
                '_'
            }
        })
        .collect();
    let (status, result) = {
        let mut d = s.data.lock().unwrap();
        if !s.active() || h("x-phone") != d.key {
            drop(d);
            return respond(r.get_mut(), 403, "{}");
        }
        if d.canceled.contains(&id) {
            drop(d);
            return respond(r.get_mut(),410,"{}");
        }
        if d.writing.contains(&id) || d.recovering.contains(&id) {
            drop(d);
            return respond(r.get_mut(),503,"{}");
        }
        if path == "/check" && !d.parts.iter().any(|p| p.id == id) {
            if !fits_batch(d.bytes,total) || d.received.len()+d.pending>=50 {
                drop(d);
                return respond(r.get_mut(),413,"{}");
            }
            let mut staged = Data { approved:d.approved, trust:d.trust.clone(), ..Default::default() };
            let Some(key) = resume_key(&staged, &id, &name, total, &expected) else {
                drop(d);
                return respond(r.get_mut(),403,"{}");
            };
            let Some(_lease) = RecoveryLease::claim(&key) else {
                drop(d);
                return respond(r.get_mut(),503,"{}");
            };
            d.recovering.insert(id.clone());
            d.pending += 1;
            d.bytes += total;
            drop(d);
            let target = format!("{}-{name}.download", &key[..20]);
            let prepared = prepare_receipt(&mut staged,&s.folder,&id,&name,total,&expected,
                Some(&key),Some(&target));
            d = s.data.lock().unwrap();
            if !d.recovering.remove(&id) {
                drop(d);
                return respond(r.get_mut(),403,"{}");
            }
            d.pending -= 1;
            d.bytes -= total;
            let error = if d.canceled.contains(&id) {
                if let Some(part) = staged.parts.first_mut().and_then(|p| p.partial.as_mut()) {
                    part.temp.disable_cleanup(false);
                }
                Some(410)
            } else if !s.active() || d.key != h("x-phone") {
                Some(403)
            } else { prepared.err() };
            if let Some(status) = error {
                drop(d);
                return respond(r.get_mut(),status,"{}");
            }
            d.pending += staged.pending;
            d.bytes += staged.bytes;
            d.received.extend(staged.received);
            d.parts.extend(staged.parts);
        }
        if path == "/push" {
            let part = d.parts.iter().find(|e| e.id==id && e.total==total
                && e.name==name && e.expected==expected).and_then(|e|e.partial.as_ref());
            if let Some(part) = part {
                if offset != part.offset || len > total - offset {
                    drop(d);
                    return respond(r.get_mut(),409,"{}");
                }
                let mut file = part.temp.as_file().try_clone()?;
                let mut hash = part.hash.clone();
                d.writing.insert(id.clone());
                drop(d);
                let io_result = (|| -> io::Result<()> {
                    file.seek(SeekFrom::Start(offset))?;
                    file.write_all(&chunk)?;
                    hash.update(&chunk);
                    if offset+len == total { file.sync_all()?; }
                    Ok(())
                })();
                drop(file);
                d = s.data.lock().unwrap();
                d.writing.remove(&id);
                let failure = if d.canceled.contains(&id) { Some(410) }
                    else if !s.active() || d.key!=h("x-phone") { Some(403) }
                    else if io_result.is_err() { Some(507) } else { None };
                if let Some(status) = failure {
                    drop(d);
                    return respond(r.get_mut(),status,"{}");
                }
                let Some(part) = d.parts.iter_mut().find(|e| e.id==id)
                    .and_then(|e| e.partial.as_mut()) else {
                    drop(d);
                    return respond(r.get_mut(),410,"{}");
                };
                part.offset += len;
                part.hash = hash;
            }
        }
        if !d.parts.iter().any(|entry| entry.id == id) {
            drop(d);
            return respond(r.get_mut(),409,"{}");
        }
        match accept_part(
            &mut d,
            &s.folder,
            &id,
            &name,
            total,
            &expected,
            offset,
            &[],
            true,
        ) {
            Ok(n) => (200, json!({"offset":n,"done":n==total}).to_string()),
            Err(e) => (e, "{}".into()),
        }
    };
    respond(r.get_mut(), status, &result)
}
// Validate a previous receipt or stage its prefix. Publication happens only
// after the caller has rechecked the live session and its current quota.
#[allow(clippy::too_many_arguments)]
fn prepare_receipt(
    d: &mut Data,
    folder: &std::path::Path,
    id: &str,
    name: &str,
    total: u64,
    expected: &str,
    key: Option<&str>,
    target: Option<&String>,
) -> std::result::Result<(), u16> {
    std::fs::create_dir_all(folder).map_err(|_| 507u16)?;
    if let Some(file) = target {
        let path = folder.join(file);
        if path.try_exists().map_err(|_| 507u16)? {
            if !path
                .symlink_metadata()
                .is_ok_and(|m| m.is_file() && m.len() == total)
            {
                return Err(409);
            }
            let mut existing = File::open(path).map_err(|_| 507u16)?;
            let (_, hash) =
                hash_prefix(&mut existing, &mut io::sink(), total).map_err(|_| 507u16)?;
            if sha_hex(hash) != expected {
                return Err(409);
            }
            d.received.push(file.clone());
            d.bytes += total;
            d.parts.push(Receipt {
                id: id.into(),
                name: name.into(),
                total,
                expected: expected.into(),
                partial: None,
            });
            return Ok(());
        }
    }
    let partial = stage_upload(folder, key, total)?;
    d.bytes += total;
    d.pending += 1;
    d.parts.push(Receipt {
        id: id.into(),
        name: name.into(),
        total,
        expected: expected.into(),
        partial: Some(partial),
    });
    Ok(())
}
#[allow(clippy::too_many_arguments)]
fn accept_part(
    d: &mut Data,
    folder: &std::path::Path,
    id: &str,
    name: &str,
    total: u64,
    expected: &str,
    offset: u64,
    chunk: &[u8],
    check: bool,
) -> std::result::Result<u64, u16> {
    if total > MAX {
        return Err(413);
    }
    if d.canceled.iter().any(|x| x == id) {
        return Err(410);
    }
    let key = resume_key(d, id, name, total, expected);
    let target = key
        .as_ref()
        .map(|k| format!("{}-{name}.download", &k[..20]));
    let index = if let Some(i) = d.parts.iter().position(|x| x.id == id) {
        i
    } else {
        if !check {
            return Err(409);
        }
        if d.bytes + total > MAX || d.received.len() + d.pending >= 50 {
            return Err(413);
        }
        prepare_receipt(d,folder,id,name,total,expected,key.as_deref(),target.as_ref())?;
        d.parts.len() - 1
    };
    let entry = &mut d.parts[index];
    if entry.total != total || entry.expected != expected || entry.name != name {
        return Err(409);
    }
    let Some(part) = entry.partial.as_mut() else {
        return Ok(total);
    };
    if !check {
        if offset != part.offset || chunk.len() as u64 > total - part.offset {
            return Err(409);
        }
        part.temp
            .seek(SeekFrom::Start(offset))
            .and_then(|_| part.temp.write_all(chunk))
            .map_err(|_| 507u16)?;
        part.hash.update(chunk);
        part.offset += chunk.len() as u64;
    }
    if part.offset != total {
        return Ok(part.offset);
    }
    if sha_hex(part.hash.clone()) != expected {
        cancel_part(d, id);
        return Err(422);
    }
    if !check { part.temp.as_file().sync_all().map_err(|_| 507u16)?; }
    let target = target.unwrap_or_else(|| format!("{}-{}.download", &secret()[..12], name));
    let complete = entry.partial.take().unwrap();
    if let Err(e) = complete.temp.persist_noclobber(folder.join(&target)) {
        entry.partial = Some(PartialFile {
            temp: e.file,
            ..complete
        });
        return Err(507);
    }
    d.pending -= 1;
    d.received.push(target);
    Ok(total)
}
