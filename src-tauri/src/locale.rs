include!("locale_share.rs");

#[tauri::command]
pub fn set_language(app: tauri::AppHandle, language: String) -> Result<(), String> {
    let id = match language.as_str() {
        "en" => 1,
        "zh" => 2,
        "ja" => 3,
        "vi" => 0,
        _ => return Err("Unsupported language".into()),
    };
    LANGUAGE.store(id, Ordering::Relaxed);
    crate::tray::refresh_language(&app).map_err(|e| e.to_string())
}
