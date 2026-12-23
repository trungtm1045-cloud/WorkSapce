use std::sync::atomic::{AtomicU8, Ordering};
static LANGUAGE: AtomicU8 = AtomicU8::new(1);

pub fn text(vi: &'static str, en: &'static str) -> &'static str {
    let id = LANGUAGE.load(Ordering::Relaxed);
    match id {
        0 => return vi,
        1 => return en,
        _ => {}
    }
    let (zh, ja) = match en {
        "PhoneLink · Revoke away access" => ("PhoneLink · 撤销离开时访问权限", "PhoneLink · 離席中のアクセスを取り消す"),
        "Select pgpass.conf or .pgpass" => ("选择 pgpass.conf 或 .pgpass", "pgpass.conf または .pgpass を選択"),
        "Choose files to send to phone" => ("选择要发送到手机的文件", "スマートフォンに送るファイルを選択"),
        "Select project root folder" => ("选择项目根目录", "プロジェクトのルートフォルダーを選択"),
        "Notes · WorkSpace" => ("笔记 · WorkSpace", "メモ · WorkSpace"),
        "PhoneLink · Phone screen" => ("PhoneLink · 手机屏幕", "PhoneLink · スマートフォン画面"),
        "Send to PhoneLink" => ("发送到 PhoneLink", "PhoneLink に送る"),
        "PhoneLink · Select to preview" => ("PhoneLink · 选择预览", "PhoneLink · プレビューする項目を選択"),
        "Toggle PowerToy" => ("启用 / 停用 PowerToy", "PowerToy のオン・オフ"),
        "Open WorkSpace" => ("打开 WorkSpace", "WorkSpace を開く"),
        "Quit WorkSpace" => ("退出 WorkSpace", "WorkSpace を終了"),
        "Quick Share · QR code" => ("Quick Share · 二维码", "Quick Share · QRコード"),
        "PhoneLink · Send files…" => ("PhoneLink · 发送文件…", "PhoneLink · ファイルを送信…"),
        "PhoneLink · Send folder…" => ("PhoneLink · 发送文件夹…", "PhoneLink · フォルダーを送信…"),
        "WorkSpace · Click to open, right-click to share or quit" => ("WorkSpace · 点击打开，右键分享或退出", "WorkSpace · クリックで開く、右クリックで共有または終了"),
        _ => return en,
    };
    if id == 2 { zh } else { ja }
}

pub fn share_page() -> std::borrow::Cow<'static, str> {
    let page = include_str!("phone.html");
    let lang = match LANGUAGE.load(Ordering::Relaxed) {
        0 => return page.into(),
        2 => "zh",
        3 => "ja",
        _ => "en",
    };
    page.replacen("lang=\"vi\"", &format!("lang=\"{lang}\""), 1).into()
}
