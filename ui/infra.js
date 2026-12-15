"use strict";
window.setupInfrastructure=({$,call,CM,confirmMenu,toast,esc,icon})=>{
  const tabs=$("infra-tabs"), list=$("infra-rows"), search=$("infra-search"),
    filter=$("infra-filter"), log=$("infra-log"), controls=$("infra-actions");
  const labels={logs:"Xem log",start:"Chạy",stop:"Dừng",restart:"Khởi động lại"};
  const icons={logs:"terminal",start:"play",stop:"stop",restart:"restart"};
  let kind="services",rows=[],context="",selected=null,revision=0,busy=false,reading=null;
  const state=r=>({started:"on",running:"on",stopped:"off",exited:"off",created:"off"})[r.state.toLowerCase()]||"other";
  const name=r=>kind==="compose"?r.project+" / "+r.service+" · "+r.name:r.name;
  const request=(action,key="")=>call("infrastructure",{kind,action,key,context});
  function actions(r){
    const on=state(r)==="on", off=state(r)==="off";
    const keys=["logs"];
    if(off&&!r.disabled)keys.push("start");
    if(on&&r.canStop!==false){
      if(!r.disabled)keys.push("restart");
      keys.push("stop");
    }
    return keys;
  }
  function select(r){
    selected=r;
    controls.replaceChildren();
    $("infra-title").textContent=r?name(r):"Chọn một mục để xem chi tiết";
    log.textContent=r?[r.state,r.detail,r.id].join("\n"):"";
    for(const b of list.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.key===r?.id));
    if(!r)return;
    for(const key of actions(r)){
      const button=document.createElement("button");
      button.innerHTML=icon(icons[key])+labels[key];
      button.disabled=busy;
      button.onclick=()=>run(r,key);
      controls.append(button);
    }
  }
  function render(){
    const q=search.value.trim().toLowerCase();
    const visible=rows.filter(r=>(!filter.value||filter.value===state(r))&&
      (name(r)+" "+r.detail).toLowerCase().includes(q));
    $("infra-count").textContent=visible.length+"/"+rows.length+" · "+visible.filter(r=>state(r)==="on").length+" đang chạy";
    let project="";
    list.innerHTML=visible.map(r=>{
      let group="";
      if(kind==="compose"&&project!==r.project){
        project=r.project;
        group='<h3>'+esc(project)+'</h3>';
      }
      return group+'<button data-key="'+esc(r.id)+'" aria-pressed="'+(r===selected)+'"><strong>'+esc(kind==="compose"?r.service+" · "+r.name:r.name)+'</strong><span>'+esc(r.detail)+'</span><b class="'+state(r)+'">'+esc(r.state)+'</b></button>';
    }).join("")||'<p class="pad">Không có kết quả.</p>';
    if(selected&&!visible.includes(selected))select(null);
  }
  async function refresh(){
    if(busy)return;
    const rev=++revision, previous=selected?.id;
    for(const b of tabs.children)b.setAttribute("aria-pressed",String(b.dataset.kind===kind));
    rows=[];select(null);context="";
    $("infra-time").textContent="";
    $("infra-count").textContent="Đang tải…";
    $("infra-refresh").disabled=search.disabled=filter.disabled=true;
    list.replaceChildren();
    try{
      const result=await request("list");
      if(rev!==revision)return;
      context=result.context;
      rows=result.rows.sort((a,b)=>kind==="compose"?name(a).localeCompare(name(b)):
        Number(state(b)==="on")-Number(state(a)==="on")||a.name.localeCompare(b.name));
      $("infra-time").textContent=context+" · "+new Date().toLocaleTimeString("vi-VN");
      select(rows.find(r=>r.id===previous)||null);
      render();
    }catch(e){
      if(rev!==revision)return;
      $("infra-count").textContent="Chưa kết nối";
      list.innerHTML='<p class="pad">'+esc(e.message)+'</p>';
    }finally{
      if(rev===revision)$("infra-refresh").disabled=search.disabled=filter.disabled=false;
    }
  }
  async function run(r,key){
    if(busy||!rows.includes(r)||(key==="logs"&&reading===r))return;
    select(r);
    if(key==="logs"){
      reading=r;
      const rev=revision;
      log.textContent="Đang đọc log…";
      try{
        const data=await request(key,r.id);
        if(selected!==r||revision!==rev)return;
        log.textContent=data||"Không có log gần đây.";
        log.scrollTop=kind==="services"?0:log.scrollHeight;
      }catch(e){if(selected===r)log.textContent=e.message}
      finally{if(reading===r)reading=null}
      return;
    }
    if(!await confirmMenu(labels[key]+" "+name(r)+"?",context+" · "+r.detail+"\nThao tác này thay đổi trạng thái thực tế của "+(kind==="compose"?"container đã chọn":name(r))+"."))return;
    if(!rows.includes(r)||busy)return;
    busy=true;
    for(const el of [...tabs.children,$("infra-refresh")])el.disabled=true;
    select(r);log.textContent="Đang thực hiện…";
    try{
      await request(key,r.id);
      toast(labels[key]+" · "+name(r));
    }catch(e){toast(e.message,true)}
    finally{
      busy=false;
      for(const el of tabs.children)el.disabled=false;
      await refresh();
    }
  }
  const rowAt=e=>rows.find(r=>r.id===e.target.closest("[data-key]")?.dataset.key);
  list.onclick=e=>{const r=rowAt(e);if(r&&!busy)select(r)};
  CM.bind(list,e=>{
    const r=rowAt(e);
    if(!r||busy)return;
    return [name(r),[...actions(r).map(key=>[icons[key],labels[key],()=>run(r,key)]),
      null,["copy","Sao chép tên",()=>CM.copy(r.name)],["copy","Sao chép chi tiết",()=>CM.copy(r.detail)]]];
  });
  CM.bind(log,()=>["Chi tiết",[
    ["copy","Sao chép",()=>CM.copy(window.getSelection().toString()||log.textContent),!log.textContent],
    ["down","Lưu thành file",()=>CM.save("log",log.textContent),!log.textContent]
  ]]);
  tabs.onclick=e=>{
    const next=e.target.closest("button")?.dataset.kind;
    if(!next||busy||next===kind)return;
    kind=next;selected=null;filter.value=search.value="";refresh();
  };
  search.oninput=filter.onchange=render;
  $("infra-refresh").onclick=refresh;
  return {refresh};
};
