Object.assign(UI,{
 sidebar(button,panel,beforeOpen){
  const slot=button.parentElement;
  const edge=document.createElement("span");
  edge.className="ws-edge-arrow";edge.setAttribute("aria-hidden","true");
  button.append(edge);
  button.classList.add("ws-sidebar");
  button.setAttribute("aria-controls",panel.id);
  function sync(){
   const label=wsT(panel.hidden?"Mở rộng":"Thu gọn");
   if(panel.hidden)button.removeAttribute("title");else button.title=label;
   button.setAttribute("aria-label",label);
   button.setAttribute("aria-expanded",String(!panel.hidden));
  }
  function set(open){
   if(panel.hidden===open){
    panel.hidden=!open;
    if(open)slot.append(button);else panel.before(button);
   }
   sync()
  }
  button.onclick=e=>{
   const open=panel.hidden;
   if(open)beforeOpen?.();
   set(open);
   if(e.detail===0)button.focus({preventScroll:true})
  };
  window.addEventListener("workspace-language",sync);
  sync();return set
 },
 select(el,values,selected){
  el.replaceChildren(...values.map(([key,label])=>new Option(label,key)));el.value=selected;return el
 },
 searchable(input,rows,label=x=>x.textContent){
  const filter=()=>{const q=input.value.trim().toLocaleLowerCase();for(const el of rows())el.hidden=!label(el).toLocaleLowerCase().includes(q)};
  input.addEventListener("input",filter);return filter
 },
 tabs(buttons,active,key=b=>b.dataset.tab){
  for(const button of buttons){const on=key(button)===active;button.classList.toggle("active",on);button.setAttribute("aria-selected",on)}
 },
 split(panel,handle,resize){
  handle.onpointerdown=e=>{if(e.button!==0)return;handle.setPointerCapture(e.pointerId)};
  handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))resize(e,panel.getBoundingClientRect())};
 },
 state(el,message,loading=false){el.setAttribute("aria-busy",String(loading));el.textContent=message;return el},
 confirm:async (ask,title,body)=>await ask(title,body,[["cancel",wsT("Hủy")],["yes",wsT("Đồng ý"),true]])==="yes"
});
UI.datePicker=({$,date,iso,save,updateDate,closeOptions,showOptions,picker})=>{
  let month;
  function choose(value){
    date.value=value;updateDate();save();closeOptions();$("note-calendar").focus();
  }
  function drawMonth(){
    const y=month.getFullYear(),m=month.getMonth(),days=$("note-days"),today=iso(new Date());
    $("month-title").textContent=month.toLocaleDateString(wsT("vi-VN"),{month:"long",year:"numeric"});
    days.replaceChildren();
    for(const text of document.documentElement.lang==="ja"?[..."月火水木金土日"]:document.documentElement.lang==="zh"?[..."一二三四五六日"]:document.documentElement.lang==="en"?["Mo","Tu","We","Th","Fr","Sa","Su"]:["T2","T3","T4","T5","T6","T7","CN"]){
      const el=document.createElement("span");el.textContent=text;days.append(el);
    }
    for(let i=0;i<(month.getDay()+6)%7;i++)days.append(document.createElement("span"));
    for(let d=1;d<=new Date(y,m+1,0).getDate();d++){
      const value=iso(new Date(y,m,d)),btn=document.createElement("button");
      btn.textContent=d;btn.setAttribute("aria-pressed",value===date.value);
      btn.setAttribute("aria-label",value.split("-").reverse().join("/"));
      if(value===today)btn.className="today";
      btn.onclick=()=>choose(value);days.append(btn);
    }
  }
  $("note-calendar").onclick=e=>{
    month=date.value?new Date(date.value+"T12:00:00"):new Date();
    month.setDate(1);drawMonth();showOptions(e.currentTarget,picker);
  };
  for(const [id,delta] of [["month-prev",-1],["month-next",1]]){
    $(id).onclick=()=>{month.setMonth(month.getMonth()+delta);drawMonth();};
  }
  $("note-today").onclick=()=>choose(iso(new Date()));
  $("note-clear").onclick=()=>choose("");
};
