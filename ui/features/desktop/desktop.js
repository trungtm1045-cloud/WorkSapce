// Windows owns the dock configuration. Web preview never registers shortcuts.
window.setupDesktop=({$,call,icon,toast,demo})=>{
  const css=document.createElement("link");
  css.rel="stylesheet";css.href="features/desktop/desktop.css";document.head.append(css);
  const root=$("desk-root"),actions=$("desk-actions");
  let active=new Set(),busy=false,timer;
  const make=(tag,cls,text="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n};
  const glyph=id=>{const node=make("span","desk-glyph");node.innerHTML=icon(id);return node};
  const buttons=new Map();
  function build(){
    root.replaceChildren();actions.replaceChildren();buttons.clear();
    const stop=UI.button(wsT("Đóng tất cả"),()=>send("stop"));stop.id="desk-stop";actions.append(stop);
    const scene=make("div","desk-scene");scene.id="desk-scene";
    scene.append(make("small","",wsT("Mô phỏng")));
    const dock=make("div","desk-dock");
    for(const icons of [["windowsStart"],["star","folder","terminal","git"],["cpu","chevron","time","settings"]]){
      const group=make("div","desk-group");
      for(const id of icons)group.append(id==="time"?make("span","",new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})):glyph(id==="chevron"?"more":id));
      dock.append(group)
    }
    scene.append(dock);root.append(scene);
    const bar=make("div","desk-start");
    for(const [id,title,mark] of [["bar","Floating Taskbar","panel"],["settings",wsT("Cấu hình Desktop"),"settings"]]){
      const button=UI.button("",()=>send(id));button.className="desk-card";button.dataset.module=id;
      button.append(glyph(mark),make("strong","",title),make("span","indicator"));buttons.set(id,button);bar.append(button)
    }
    root.append(bar);
    for(const [shortcut,label] of [["Win + 0","Mở các ứng dụng đã ghim"],["Win + 1–9","Chuyển cửa sổ theo màn hình có chuột"],["Shift + ↔","Kéo cả khối đến vị trí mới"],["Ctrl + Alt + F10","Khôi phục thanh Windows"]]){
      const row=make("div","desk-row");row.append(make("kbd","",shortcut),make("span","",wsT(label)));root.append(row)
    }
    if(demo)root.append(make("small","",wsT("Bản xem trước HTML chỉ mô phỏng các cửa sổ.")));
    refresh()
  }
  function refresh(){
    for(const [id,b] of buttons){b.disabled=busy;b.setAttribute("aria-pressed",active.has(id))}
    $("desk-stop").disabled=busy||!active.size;
  }
  async function send(action){
    if(busy)return;
    busy=true;if(action!=="status")refresh();
    try{
      if(demo){
        if(action==="stop")active.clear();
        else if(active.has(action))active.delete(action);else active.add(action);
      }else{
        const data=await call("desktop_lab",{action,config:{lang:document.documentElement.lang}});
        if(data.error)throw Error(data.error);
        active=new Set(data.active)
      }
    }catch(e){toast(wsT("Không mở được cửa sổ Desktop.")+" "+e.message,true)}
    finally{busy=false;refresh()}
  }
  function navigate(open){
    clearInterval(timer);if(!open)return;
    build();if(!demo){send("status");timer=setInterval(()=>{if(!document.hidden&&active.size)send("status")},2500)}
  }
  return {navigate}
};
