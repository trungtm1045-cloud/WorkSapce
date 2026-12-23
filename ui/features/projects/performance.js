window.setupPerformance=({prefs,savePrefs,refresh,ask,toast,demo,call})=>{
 const $=id=>document.getElementById(id);
 const options=["mode","fetchMinutes","parallel","trayEco","motion","lazy","releaseTabs"];
 const apply=()=>document.documentElement.classList.toggle("reduce-motion",prefs.motion);
 for(const id of options){
  const el=$("perf-"+id),check=el.type==="checkbox";
  if(check)el.checked=prefs[id];else el.value=prefs[id];
  el.onchange=()=>{prefs[id]=check?el.checked:id==="mode"?el.value:Number(el.value);savePrefs();apply();refresh(id)}
 }
 apply();
 const auto=$("studio-auto-models");
 auto.checked=localStorage.getItem("studio.autoModels")==="1";
 auto.onchange=()=>localStorage.setItem("studio.autoModels",auto.checked?"1":"0");
 const keys=()=>Object.keys(localStorage).filter(k=>k.startsWith("studio.models.v1."));
 async function stats(){
  const size=keys().reduce((n,key)=>n+new Blob([localStorage.getItem(key)]).size,0);
  $("cache-size").textContent=(size/1024).toFixed(1)+" KiB";
  if(!demo)try{
    const v=await call("local_data",{action:"stats"});
    $("db-size").textContent=(v.db/1024).toFixed(1)+" KiB";
    $("temp-size").textContent=(v.temp/1024).toFixed(1)+" KiB";
  }catch(e){toast(e.message,true)}
 }
 $("perf-clean").onclick=async()=>{
  if(!await UI.confirm(ask,wsT("Dọn dẹp"),wsT("Xóa cache model và file tạm đã hoàn tất. Giữ nguyên lịch sử, bản sao lưu và ghi chú.")))return;
  try{if(!demo)await call("local_data",{action:"clean"});keys().forEach(k=>localStorage.removeItem(k));await stats()}catch(e){toast(e.message,true)}
 };
 return stats
};