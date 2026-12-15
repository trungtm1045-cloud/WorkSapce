use super::{hidden_command, open_external, run_git, TOOLS};
use std::{
    fs,
    path::{Path, PathBuf},
};

#[tauri::command(async)]
pub(crate) fn save_text(kind: String, content: String) -> Result<(), String> {
    if !matches!(kind.as_str(), "sql" | "csv" | "log" | "json" | "xml" | "tsv") {
        return Err("Định dạng không hợp lệ".into());
    }
    if let Some(file) = rfd::FileDialog::new()
        .add_filter(&kind, &[kind.as_str()])
        .set_file_name(format!("WorkSpace.{kind}"))
        .save_file()
    {
        if !file
            .extension()
            .is_some_and(|s| s.eq_ignore_ascii_case(kind.as_str()))
        {
            return Err(format!("Chọn file .{kind}"));
        }
        fs::write(file, content).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command(async)]
pub(crate) fn tool_folder(id: String) -> Result<(), String> {
    let cmd = TOOLS
        .iter()
        .map(|t| t.0)
        .chain(super::MANUAL_TOOLS.iter().map(|t|t.0))
        .find(|name| *name == id)
        .ok_or("Công cụ không hợp lệ")?;
    let out = hidden_command("where.exe")
        .arg(format!("{cmd}.exe"))
        .output()
        .map_err(|e| e.to_string())?;
    let text = String::from_utf8_lossy(&out.stdout);
    let file = text.lines().next().ok_or("Không tìm thấy trong PATH")?;
    open_external(
        Path::new(file)
            .parent()
            .ok_or("Thiếu thư mục")?
            .display()
            .to_string(),
    )
}

fn root(path: &str) -> Result<String, String> {
    Ok(run_git(path, &["rev-parse", "--show-toplevel"])?
        .lines()
        .next()
        .ok_or("Thiếu repo")?
        .to_owned())
}

pub(super) fn files(path: &str) -> Result<String, String> {
    let dir = root(path)?;
    let out = hidden_command("git")
        .arg("-C")
        .arg(dir)
        .args([
            "--no-optional-locks",
            "status",
            "--porcelain=v1",
            "-z",
            "--no-renames",
            "--untracked-files=all",
        ])
        .output()
        .map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err("Không đọc được danh sách file".into());
    }
    String::from_utf8(out.stdout).map_err(|_| "Tên file không phải UTF-8".into())
}

pub(super) fn file_action(path: &str, action: &str, file: &str) -> Result<String, String> {
    let dir = root(path)?;
    let entries = files(&dir)?;
    let entry = entries
        .split('\0')
        .find(|s| s.get(3..) == Some(file))
        .ok_or("File đã thay đổi, hãy làm mới")?;
    let raw = &entry[..2];
    if action == "open-file" {
        let base = fs::canonicalize(&dir).map_err(|e| e.to_string())?;
        let target = fs::canonicalize(PathBuf::from(&dir).join(file)).map_err(|e| e.to_string())?;
        if !target.starts_with(base) || !target.is_file() {
            return Err("Không mở được file".into());
        }
        hidden_command("notepad.exe")
            .arg(target)
            .spawn()
            .map_err(|e| e.to_string())?;
        return Ok(String::new());
    }
    let git = |args: &[&str]| {
        let mut cmd = vec!["--literal-pathspecs"];
        cmd.extend_from_slice(args);
        cmd.extend(["--", file]);
        run_git(&dir, &cmd)
    };
    match action {
        "stage" => git(&["add"]),
        "unstage" => git(&["restore", "--staged"]),
        "discard" if matches!(&raw[1..], "M" | "D") && !raw.contains('U') => {
            git(&["restore", "--worktree"])
        }
        "file-diff" if raw == "??" => {
            let out = hidden_command("git")
                .arg("-C")
                .arg(dir.as_str())
                .args([
                    "diff",
                    "--no-index",
                    "--no-ext-diff",
                    "--no-textconv",
                    "--",
                    "/dev/null",
                    file,
                ])
                .output()
                .map_err(|e| e.to_string())?;
            if out.status.code() != Some(1) {
                return Err("Không đọc được diff".into());
            }
            Ok(String::from_utf8_lossy(&out.stdout).into_owned())
        }
        "file-diff" => Ok(
            git(&["diff", "--cached", "--no-ext-diff", "--no-textconv"])?
                + &git(&["diff", "--no-ext-diff", "--no-textconv"])?,
        ),
        _ => Err("Không áp dụng được thao tác này".into()),
    }
}

pub(super) fn revision(path: &str, action: &str, value: &str) -> Result<String, String> {
    let (reference, name) = value.split_once('\n').unwrap_or((value, ""));
    let id = run_git(
        path,
        &[
            "rev-parse",
            "--verify",
            "--end-of-options",
            &format!("{reference}^{{commit}}"),
        ],
    )?;
    let id = id.trim();
    if !matches!(id.len(), 40 | 64) || !id.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Commit không hợp lệ".into());
    }
    let git = |args: &[&str]| run_git(path, args);
    match action {
        "compare" => git(&[
            "diff",
            "--no-ext-diff",
            "--no-textconv",
            "--stat",
            "-p",
            "HEAD",
            id,
            "--",
        ]),
        "message" => git(&["log", "-1", "--format=%B", id]),
        "detach" => git(&["switch", "--detach", id]),
        "branch-at" if !name.starts_with('-') && !name.contains("@{") => {
            git(&["check-ref-format", "--branch", name])?;
            git(&["branch", name, id])
        }
        "merge" => git(&["merge", "--no-edit", id]),
        "cherry-pick" => git(&["cherry-pick", id]),
        "revert" => git(&["revert", "--no-edit", id]),
        _ => Err("Thao tác không hợp lệ".into()),
    }
}
