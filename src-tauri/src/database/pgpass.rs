use super::Profile;
use std::{env, fs, path::PathBuf};

fn lookup(text: &str, p: &Profile) -> Option<String> {
    let port = p.port.to_string();
    let keys = [p.host.as_str(), &port, &p.database, &p.user];
    for line in text.trim_start_matches('\u{feff}').lines() {
        if line.starts_with('#') || line.trim().is_empty() {
            continue;
        }
        let mut parts = vec![String::new()];
        let mut chars = line.chars();
        while let Some(c) = chars.next() {
            if c == ':' && parts.len() < 5 {
                parts.push(String::new());
                continue;
            }
            let value = if c == '\\' {
                chars.next().unwrap_or('\\')
            } else {
                c
            };
            parts.last_mut().unwrap().push(value);
        }
        if parts.len() == 5 && keys.iter().zip(&parts).all(|(k, v)| v == "*" || v == *k) {
            return parts.pop();
        }
    }
    None
}

pub(super) fn password(p: &Profile) -> Result<String, String> {
    let Some(file) = &p.pg_pass else {
        return Ok(p.password.clone());
    };
    let path = if file.is_empty() {
        env::var_os("PGPASSFILE")
            .filter(|s| !s.is_empty())
            .map(PathBuf::from)
            .or_else(|| {
                env::var_os("APPDATA").map(|s| PathBuf::from(s).join("postgresql/pgpass.conf"))
            })
            .ok_or("Không tìm được đường dẫn PgPass mặc định.")?
    } else {
        PathBuf::from(file)
    };
    if !path.is_absolute()
        || path.to_string_lossy().starts_with(r"\\")
        || path.to_string_lossy().starts_with("//")
    {
        return Err("Hãy chọn file PgPass cục bộ bằng đường dẫn tuyệt đối.".into());
    }
    if !path
        .metadata()
        .is_ok_and(|m| m.is_file() && m.len() <= 4 * 1024 * 1024)
    {
        return Err("Không tìm thấy file PgPass hoặc file vượt 4 MiB. Kiểm tra PGPASSFILE, %APPDATA%\\postgresql\\pgpass.conf hoặc chọn file.".into());
    }
    let data = fs::read_to_string(path)
        .map_err(|_| "Không đọc được PgPass. Kiểm tra quyền đọc và định dạng UTF-8.")?;
    lookup(&data, p)
        .filter(|s| !s.is_empty() && !s.contains('\0'))
        .ok_or_else(|| {
            format!(
                "PgPass không có mật khẩu khớp {}:{}:{}:{}.",
                p.host, p.port, p.database, p.user
            )
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::{parse, public};
    #[test]
    fn first_match_and_escapes() {
        let p = parse("postgresql://demo@localhost:5432/a").unwrap();
        let data="\u{feff}# comment\r\nlocalhost:5432:b:demo:wrong\r\nlocalhost:5432:a:demo:a\\:b\\\\c\r\n*:*:*:*:fallback";
        assert_eq!(lookup(data, &p).unwrap(), r"a:b\c");
        assert_eq!(lookup("*:*:*:demo:one", &p).unwrap(), "one");
        assert!(lookup("localhost:5433:*:demo:no", &p).is_none());
    }
    #[test]
    fn isolate_files_and_network() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("pgpass.conf");
        fs::write(&path, "*:*:a:demo:sample").unwrap();
        let mut p = parse("postgresql://demo@172.16.0.1:5432/a").unwrap();
        p.pg_pass = Some(path.display().to_string());
        assert_eq!(password(&p).unwrap(), "sample");
        assert!(!public("a", &p).to_string().contains("sample"));
        assert_eq!(p.host_and_ssl().unwrap().1, "verify-full");
        p.ssl = "private-plain".into();
        assert_eq!(p.host_and_ssl().unwrap().1, "disable");
        p.database = "b".into();
        assert!(password(&p).is_err());
        p.host = "203.0.113.1".into();
        assert!(p.validate().is_err());
    }
}
