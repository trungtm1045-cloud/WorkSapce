//! Only the main window and the pinned note editor can persist these fixed keys.
use rusqlite::{Connection,params,OptionalExtension};
use serde_json::{json,Value};
use tauri::Manager;
use std::path::Path;
const KEYS:[&str;4]=["workspace-prefs-v1","workspace-projects-v1","workspace-notes-v1","workspace-power-v1"];
#[tauri::command(async)]
pub fn local_data(app:tauri::AppHandle,window:tauri::Window,action:String,key:Option<String>,data:Option<String>)->Result<Value,String>{
    if window.label()!="main" && !(window.label().starts_with("note-") && key.as_deref()==Some(KEYS[2]) && action=="write"){return Err("denied".into())}
    let dir=app.path().app_local_data_dir().map_err(|e|e.to_string())?.join("settings");
    run(&dir,&action,key.as_deref(),data).map_err(|e|e.to_string())
}
fn run(dir:&Path,action:&str,key:Option<&str>,data:Option<String>)->Result<Value,Box<dyn std::error::Error>>{
    static GUARD:std::sync::Mutex<()>=std::sync::Mutex::new(());
    let _guard=GUARD.lock().map_err(|_|"storage")?;
    std::fs::create_dir_all(dir)?;
    let path=dir.join("preferences.sqlite");
    let backup=dir.join("previous.sqlite");
    let mut conn=Connection::open(&path)?;
    conn.busy_timeout(std::time::Duration::from_secs(4))?;
    conn.execute_batch("CREATE TABLE IF NOT EXISTS prefs(k TEXT PRIMARY KEY,v BLOB NOT NULL);")?;
    if action=="read"{
        let mut result=json!({});
        for k in KEYS {
            if let Some(mut value)=conn.query_row("SELECT v FROM prefs WHERE k=?",[k],|r|r.get::<_,Vec<u8>>(0)).optional()?{
                result[k]=Value::String(String::from_utf8(crate::database::protect(&mut value,false)?)?);
            }
        }
        return Ok(result)
    }
    let temp=dir.join("previous.tmp");
    if action=="write"{
        let k=key.ok_or("key")?;
        if !KEYS.contains(&k){return Err("key".into())}
        let raw=data.ok_or("data")?;
        let parsed:Value=serde_json::from_str(&raw)?;
        if !matches!(parsed,Value::Object(_)|Value::Array(_)){return Err("data".into())}
        let encrypted=crate::database::protect(&mut raw.into_bytes(),true)?;
        let tx=conn.transaction()?;
        tx.execute("INSERT OR REPLACE INTO prefs VALUES (?,?)",params![k,encrypted])?;
        tx.commit()?;
        if backup.metadata().and_then(|m|m.modified()).ok().and_then(|t|t.elapsed().ok()).map_or(true,|t|t.as_secs()>86400){
            conn.backup("main",&temp,None)?;
            std::fs::rename(&temp,&backup)?;
        }
    }else if action=="clean"{
        if temp.is_file(){std::fs::remove_file(&temp)?;}
    }else if action!="stats"{return Err("action".into())}
    let size=|p:&Path|p.metadata().map(|m|m.len()).unwrap_or(0);
    Ok(json!({"db":size(&path)+size(&backup),"temp":size(&temp)}))
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn roundtrip(){
        let d=tempfile::tempdir().unwrap();
        run(d.path(),"write",Some(KEYS[1]),Some("[]".into())).unwrap();
        assert_eq!(run(d.path(),"read",None,None).unwrap()[KEYS[1]],"[]");
        assert!(d.path().join("previous.sqlite").exists());
        assert!(run(d.path(),"write",Some("unknown"),Some("[]".into())).is_err());
    }
}
