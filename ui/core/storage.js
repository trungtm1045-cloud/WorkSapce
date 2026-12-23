window.createStorage=(toast)=>{
  function readLocal(key, fallback) {
    try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
    catch { toast(`${wsT("Không đọc được")} ${key}${wsT("; dùng mặc định cho phiên này.")}`, true); return fallback; }
  }
  function writeLocal(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value));persistLocal(key); }
    catch { toast(wsT("Không ghi được lưu trữ cục bộ. Thay đổi chỉ có hiệu lực trong phiên này."), true); }
  }
  return {readLocal,writeLocal};
};

const savedKeys=["workspace-prefs-v1","workspace-projects-v1","workspace-notes-v1","workspace-power-v1"];
let pendingWrites=Promise.resolve();
window.persistLocal=key=>{
 if(!savedKeys.includes(key)||!window.__TAURI__?.core?.invoke)return;
 pendingWrites=pendingWrites.then(async()=>{
  const data=localStorage.getItem(key);
  if(data!=null)await window.__TAURI__.core.invoke("local_data",{action:"write",key,data})
 }).catch(e=>{document.getElementById("note-saved").textContent=String(e);WorkEvents.emit("storage-failed",String(e))})
};
window.restoreLocal=async()=>{
 if(!window.__TAURI__?.core?.invoke||window.workspaceNoteId)return;
 const backup=await window.__TAURI__.core.invoke("local_data",{action:"read"});
 if(!backup||typeof backup!=="object")return;
 let reload=false;
 for(const key of savedKeys){
   const raw=localStorage.getItem(key);
   if(raw===null&&typeof backup[key]==="string"){localStorage.setItem(key,backup[key]);reload=true}
   else if(raw!==null&&raw!==backup[key])persistLocal(key)
 }
 if(reload)location.reload();
 return reload
};
