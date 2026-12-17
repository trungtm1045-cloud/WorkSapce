// Resume only a verified paired upload. No raw names, secrets or remote paths in cache keys.
const PART_LIFETIME: u64 = 7 * 24 * 60 * 60;
fn resume_key(d: &Data, id: &str, name: &str, total: u64, sha: &str) -> Option<String> {
    let t = d
        .trust
        .as_ref()
        .filter(|t| d.approved && t.files && !t.digest.is_empty())?;
    Some(digest(&format!("{}|{id}|{total}|{sha}|{name}", t.digest)))
}
fn cache_path(folder: &std::path::Path, key: &str) -> PathBuf {
    folder.join(format!(".phonelink-{key}.part"))
}
fn fresh(meta: &std::fs::Metadata) -> bool {
    meta.modified()
        .ok()
        .and_then(|t| t.elapsed().ok())
        .is_none_or(|age| age.as_secs() < PART_LIFETIME)
}
fn cache_usage(folder: &std::path::Path, skip: &std::path::Path) -> io::Result<(u64, usize)> {
    let (mut used, mut count) = (0u64, 0usize);
    for entry in std::fs::read_dir(folder)? {
        let e = entry?;
        let name = e.file_name();
        let Some(key) = name
            .to_str()
            .and_then(|s| s.strip_prefix(".phonelink-"))
            .and_then(|s| s.strip_suffix(".part"))
        else {
            continue;
        };
        if key.len() != 64
            || !key.bytes().all(|b| b.is_ascii_hexdigit())
            || !e.file_type()?.is_file()
        {
            continue;
        }
        let meta = e.metadata()?;
        if !fresh(&meta) && std::fs::remove_file(e.path()).is_ok() {
            continue;
        }
        if e.path() != skip {
            used = used.saturating_add(meta.len());
            count += 1;
        }
    }
    Ok((used, count))
}
fn hash_prefix(input: &mut File, out: &mut impl Write, limit: u64) -> io::Result<(u64, Sha256)> {
    let mut hash = Sha256::new();
    let mut buf = [0u8; 65536];
    let mut n = 0;
    loop {
        let len = input.read(&mut buf)?;
        if len == 0 {
            break;
        }
        n += len as u64;
        if n > limit {
            return Err(io::Error::other("size"));
        }
        hash.update(&buf[..len]);
        out.write_all(&buf[..len])?;
    }
    Ok((n, hash))
}
fn stage_upload(
    folder: &std::path::Path,
    key: Option<&str>,
    size: u64,
) -> std::result::Result<PartialFile, u16> {
    let mut temp = tempfile::NamedTempFile::new_in(folder).map_err(|_| 507u16)?;
    let Some(key) = key else {
        return Ok(PartialFile {
            temp,
            hash: Sha256::new(),
            offset: 0,
        });
    };
    let path = cache_path(folder, key);
    let (used, count) = cache_usage(folder, &path).map_err(|_| 507u16)?;
    if count >= 50 || used.saturating_add(size) > MAX {
        return Err(413);
    }
    let old = path.try_exists().map_err(|_| 507u16)?;
    let (offset, hash) = if old {
        let meta = path.symlink_metadata().map_err(|_| 507u16)?;
        if !meta.is_file() || meta.len() > size || !fresh(&meta) {
            return Err(409);
        }
        // Copy into a new file before appending. Never write through a pre-existing link.
        let mut input = File::open(&path).map_err(|_| 507u16)?;
        let prefix=hash_prefix(&mut input, &mut temp, size).map_err(|_| 507u16)?;
        if prefix.0 == size {temp.as_file().sync_all().map_err(|_| 507u16)?;}
        prefix
    } else {
        (0, Sha256::new())
    };
    let file = if old {
        temp.persist(&path)
    } else {
        temp.persist_noclobber(&path)
    }
    .map_err(|_| 507u16)?;
    let mut saved = tempfile::TempPath::try_from_path(path).map_err(|_| 507u16)?;
    saved.disable_cleanup(true);
    Ok(PartialFile {
        temp: tempfile::NamedTempFile::from_parts(file, saved),
        hash,
        offset,
    })
}
#[cfg(test)]
mod resume_tests {
    use super::*;
    fn paired(owner: &str) -> Data {
        Data {
            approved: true,
            trust: Some(Trust {
                files: true,
                digest: digest(owner),
                ..Default::default()
            }),
            ..Default::default()
        }
    }
    #[test]
    fn restart_cancel_and_complete() {
        let dir = tempfile::tempdir().unwrap();
        let step = |d: &mut Data, n, bytes: &[u8], check| {
            accept_part(
                d,
                dir.path(),
                "job",
                "a.txt",
                6,
                &digest("abcdef"),
                n,
                bytes,
                check,
            )
        };
        let mut d = paired("one");
        assert_eq!(step(&mut d, 0, b"", true), Ok(0));
        assert_eq!(step(&mut d, 0, b"abc", false), Ok(3));
        drop(d);
        let mut other = paired("two");
        assert_eq!(step(&mut other, 0, b"", true), Ok(0));
        cancel_part(&mut other, "job");
        let mut back = paired("one");
        assert_eq!(step(&mut back, 0, b"", true), Ok(3));
        assert_eq!(step(&mut back, 3, b"def", false), Ok(6));
        assert_eq!(
            std::fs::read(dir.path().join(&back.received[0])).unwrap(),
            b"abcdef"
        );
        drop(back);
        assert_eq!(step(&mut paired("one"), 0, b"", true), Ok(6));
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
    }
    #[test]
    fn corrupted_prefix_never_published() {
        let dir = tempfile::tempdir().unwrap();
        let mut d = paired("one");
        let sha = digest("abcdef");
        let key = resume_key(&d, "job", "file", 6, &sha).unwrap();
        std::fs::write(cache_path(dir.path(), &key), b"xxx").unwrap();
        assert_eq!(
            accept_part(&mut d, dir.path(), "job", "file", 6, &sha, 0, b"", true),
            Ok(3)
        );
        assert_eq!(
            accept_part(&mut d, dir.path(), "job", "file", 6, &sha, 3, b"def", false),
            Err(422)
        );
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 0);
    }
}
