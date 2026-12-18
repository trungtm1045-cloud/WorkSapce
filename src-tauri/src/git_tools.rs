use super::{menu, run_git};
use serde_json::{json, Value};
use std::{fs, path::Path};

fn target(root: &str, name: &str) -> Result<std::path::PathBuf, String> {
    let base = fs::canonicalize(root).map_err(|e| e.to_string())?;
    if name.is_empty()
        || name.contains(['\\', ':', '\0'])
        || name
            .split('/')
            .any(|p| p.is_empty() || p == ".." || p == "." || p.eq_ignore_ascii_case(".git"))
    {
        return Err("Tên file không hợp lệ".into());
    }
    let path = base.join(name);
    if !fs::canonicalize(&path)
        .map_err(|e| e.to_string())?
        .starts_with(&base)
        || !path.is_file()
        || path.is_symlink()
        || path.metadata().is_ok_and(|m| m.len() > 1_000_000)
    {
        return Err("Chỉ mở file văn bản trong repo, tối đa 1 MB".into());
    }
    Ok(path)
}
fn version(root: &str, rev: &str) -> Result<String, String> {
    let size = run_git(root, &["cat-file", "-s", rev])?;
    if size.trim().parse::<u64>().unwrap_or(u64::MAX) > 1_000_000 {
        return Err("File quá lớn".into());
    }
    let out = super::hidden_command("git")
        .args(["-C", root, "cat-file", "blob", rev])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() || out.stdout.contains(&0) {
        return Err("Không đọc được file văn bản".into());
    }
    String::from_utf8(out.stdout).map_err(|_| "File không phải UTF-8".into())
}
#[tauri::command(async)]
pub fn git_tools(
    path: String,
    action: String,
    value: String,
    detail: String,
) -> Result<Value, String> {
    let root = run_git(&path, &["rev-parse", "--show-toplevel"])?;
    let root = root.trim_end();
    let git = |args: &[&str]| run_git(root, args);
    let v = value.as_str();
    let output = match action.as_str() {
        "stash-list" => git(&["stash", "list", "--format=%H%x09%gd%x09%gs"]),
        "stash-save" => git(&["stash", "push", "-u", "-m", v]),
        "stash-show" | "stash-apply" | "stash-drop" | "stash-pop" => {
            let entries = git(&["stash", "list", "--format=%H%x09%gd"])?;
            let id = entries
                .lines()
                .filter_map(|s| s.split_once('\t'))
                .find(|(sha, _)| *sha == v)
                .ok_or("Stash đã thay đổi")?
                .1;
            match action.as_str() {
                "stash-show" => git(&["stash", "show", "-p", "--no-ext-diff", id]),
                "stash-apply" => git(&["stash", "apply", id]),
                "stash-pop" => git(&["stash", "pop", id]),
                _ => git(&["stash", "drop", id]),
            }
        }
        "search" => {
            let options: Value = serde_json::from_str(&detail).map_err(|e| e.to_string())?;
            let mut args = vec![
                "log".to_string(),
                "--all".into(),
                "-n300".into(),
                "--format=%H%x09%as%x09%an%x09%s".into(),
                "-i".into(),
                "--fixed-strings".into(),
            ];
            for k in ["author", "since", "until"] {
                if let Some(x) = options[k].as_str().filter(|s| !s.is_empty()) {
                    args.push(format!("--{k}={x}"))
                }
            }
            if !v.is_empty() {
                if (7..=64).contains(&v.len()) && v.bytes().all(|c| c.is_ascii_hexdigit()) {
                    args.remove(1);
                    args[1] = "-n1".into();
                    args.push(v.into())
                } else {
                    args.push(format!("--grep={v}"))
                }
            }
            args.push("--".into());
            git(&args.iter().map(String::as_str).collect::<Vec<_>>())
        }
        "worktrees" => git(&["worktree", "list", "--porcelain"]),
        "worktree-add" => {
            if v.is_empty() || v.starts_with('-') || v.contains("@{") {
                return Err("Nhánh không hợp lệ".into());
            }
            git(&["check-ref-format", "--branch", v])?;
            let target = Path::new(&detail);
            if !target.is_absolute()
                || target.exists()
                || !target.parent().is_some_and(Path::is_dir)
            {
                return Err("Chọn đường dẫn tuyệt đối tới thư mục mới.".into());
            }
            git(&["worktree", "add", "-b", v, "--", &detail, "HEAD"])
        }
        "worktree-remove" => {
            let list = git(&["worktree", "list", "--porcelain", "-z"])?;
            if !list
                .split("\0\0")
                .skip(1)
                .any(|w| w.split('\0').next() == Some(&format!("worktree {v}")))
            {
                return Err("Không tìm thấy worktree phụ".into());
            }
            if fs::canonicalize(v).ok() == fs::canonicalize(root).ok()
                || !run_git(v, &["status", "--porcelain", "--ignored"])?.is_empty()
            {
                return Err(
                    "Không gỡ worktree hiện tại hoặc có file chưa lưu, kể cả file bị ignore."
                        .into(),
                );
            }
            git(&["worktree", "remove", "--", v])
        }
        "tracked" => git(&["ls-files", "-z"]),
        "blame" => {
            target(root, v)?;
            git(&["--literal-pathspecs", "blame", "--date=short", "--", v])
        }
        "conflicts" => git(&["diff", "--name-only", "--diff-filter=U", "-z"]),
        "resolve" | "conflict" => {
            if !git(&["diff", "--name-only", "--diff-filter=U", "-z"])?
                .split('\0')
                .any(|s| s == v)
            {
                return Err("Conflict đã thay đổi".into());
            }
            let file = target(root, v)?;
            let text = fs::read_to_string(&file).map_err(|e| e.to_string())?;
            let ours = version(root, &format!(":2:{v}"))?;
            let theirs = version(root, &format!(":3:{v}"))?;
            if action == "conflict" {
                return Ok(json!([ours, theirs, text]));
            }
            let data: Value = serde_json::from_str(&detail).map_err(|e| e.to_string())?;
            let merged = data["merged"].as_str().ok_or("Chưa có kết quả")?;
            if data["original"] != text
                || data["ours"] != ours
                || data["theirs"] != theirs
                || merged.len() > 1_000_000
                || merged
                    .lines()
                    .any(|l| l.starts_with("<<<<<<<") || l.starts_with(">>>>>>>") || l == "=======")
            {
                return Err("File đã thay đổi, quá lớn hoặc còn dấu conflict".into());
            }
            use std::io::Write;
            let mut temp = tempfile::NamedTempFile::new_in(file.parent().ok_or("Thiếu thư mục")?)
                .map_err(|e| e.to_string())?;
            temp.write_all(merged.as_bytes())
                .map_err(|e| e.to_string())?;
            temp.persist(file).map_err(|e| e.to_string())?;
            Ok("Đã lưu kết quả. Kiểm tra và Stage để đánh dấu đã giải quyết.".into())
        }
        "changes" => menu::files(root),
        "visual" => {
            let entries = menu::files(root)?;
            let row = entries
                .split('\0')
                .find(|s| s.get(3..) == Some(v))
                .ok_or("File đã thay đổi")?;
            let before = if row.starts_with("??") || row.starts_with('A') {
                String::new()
            } else {
                version(root, &format!("HEAD:{v}"))?
            };
            let after = if row.get(..2).is_some_and(|s| s.contains('D'))
                && !Path::new(root).join(v).exists()
            {
                String::new()
            } else {
                fs::read_to_string(target(root, v)?).map_err(|e| e.to_string())?
            };
            if after.contains('\0') {
                return Err("Không hỗ trợ file nhị phân".into());
            }
            return Ok(json!([before, after]));
        }
        _ => Err("Thao tác Git không hỗ trợ".into()),
    }?;
    Ok(Value::String(output))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn isolated_git_workflows() {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path().join("repo");
        fs::create_dir(&root).unwrap();
        let dir = root.to_str().unwrap();
        let git = |a: &[&str]| run_git(dir, a).unwrap();
        let op = |a: &str, b: &str, c: &str| git_tools(dir.into(), a.into(), b.into(), c.into());
        git(&["init", "-b", "main"]);
        git(&["config", "user.name", "Workspace Test"]);
        git(&["config", "user.email", "local@example.invalid"]);
        git(&["config", "commit.gpgsign", "false"]);
        git(&["config", "core.autocrlf", "false"]);
        let file = root.join("demo.txt");
        let commit = |line: &str| {
            fs::write(&file, line).unwrap();
            git(&["add", "demo.txt"]);
            git(&["commit", "-m", line]);
        };
        commit("base");
        assert!(op("search", "base", "{}")
            .unwrap()
            .as_str()
            .unwrap()
            .contains("base"));
        assert!(op("blame", "demo.txt", "")
            .unwrap()
            .as_str()
            .unwrap()
            .contains("base"));
        assert!(op("blame", "../demo.txt", "").is_err());
        fs::write(&file, "changed").unwrap();
        assert_eq!(
            op("visual", "demo.txt", "").unwrap(),
            json!(["base", "changed"])
        );
        op("stash-save", "save", "").unwrap();
        let list = op("stash-list", "", "").unwrap();
        let hash = list.as_str().unwrap().split('\t').next().unwrap();
        op("stash-show", hash, "").unwrap();
        op("stash-pop", hash, "").unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "changed");
        commit("new");
        let branch = tmp.path().join("secondary");
        let name = branch.to_str().unwrap();
        op("worktree-add", "another", name).unwrap();
        let path = name.replace('\\', "/");
        fs::write(branch.join("local"), "untouched").unwrap();
        assert!(op("worktree-remove", &path, "").is_err());
        fs::remove_file(branch.join("local")).unwrap();
        op("worktree-remove", &path, "").unwrap();
        git(&["switch", "another"]);
        commit("incoming");
        git(&["switch", "main"]);
        commit("current");
        assert!(run_git(dir, &["merge", "another"]).is_err());
        let conflict = op("conflict", "demo.txt", "").unwrap();
        assert!(op("resolve", "demo.txt", "{}").is_err());
        let data = json!({"ours":conflict[0],"theirs":conflict[1],"original":conflict[2],"merged":"checked"});
        op("resolve", "demo.txt", &data.to_string()).unwrap();
        assert_eq!(fs::read_to_string(&file).unwrap(), "checked");
        assert!(!git(&["ls-files", "-u"]).is_empty());
    }
}
