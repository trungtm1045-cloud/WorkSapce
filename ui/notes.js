(() => {
  "use strict";
  const $=id=>document.getElementById(id);
  const panel=$("notes"),body=$("note-body"),title=$("note-title"),list=$("note-list");
  const key="workspace-notes-v1";
  const floating=window.workspaceNoteId;
  const CM=window.ContextMenu;
  if(floating)CM.error=e=>$("note-saved").textContent=String(e);
  function sendNote(){
    if(!window.devShare){
      window.devShare=window.PhoneDev.setup({
        call:(cmd,args)=>window.__TAURI__.core.invoke(cmd,args),
        toast:t=>$("note-saved").textContent=t,
        ask:(heading,box)=>new Promise(resolve=>{
          const dialog=document.createElement("dialog"),caption=document.createElement("strong");caption.textContent=heading;
          dialog.append(caption,box);
          for(const [id,label] of [["cancel",wsT("Hủy")],["yes",wsT("Gửi")]]){
            const b=document.createElement("button");b.textContent=label;b.onclick=()=>dialog.close(id);dialog.append(b);
          }
          dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue)};document.body.append(dialog);dialog.showModal();
        })
      });
    }
    return window.devShare.send(wsT("Ghi chú"),[title.value,body.innerText].filter(Boolean).join("\n"));
  }
  CM.bind(panel,()=>{
    const range=getSelection().rangeCount?getSelection().getRangeAt(0).cloneRange():null;
    function apply(action){
      if(range&&body.contains(range.commonAncestorContainer)){
        getSelection().removeAllRanges();getSelection().addRange(range);
      }
      format(action);
    }
    return [active.title||wsT("Ghi chú"),[
      ["panel",active.pinned?wsT("Bỏ ghim"):wsT("Ghim lên màn hình"),()=>$("note-pin").click()],
      ["phone",wsT("Gửi ghi chú qua PhoneLink"),sendNote],
      ["copy",wsT("Nhân bản"),()=>{
        save();const n={...active,id:crypto.randomUUID(),title:(active.title||wsT("Ghi chú"))+" (copy)",pinned:false};
        notes.unshift(n);select(n);save();
      },!!floating],
      ["settings",wsT("Đổi tiêu đề"),()=>title.select()],
      ["grid",wsT("Danh sách công việc"),()=>apply("task"),false,"Ctrl+Shift+Enter"],
      ["logs",wsT("Định dạng"),[["logs",wsT("In đậm"),()=>apply("bold"),false,"Ctrl+B"],["logs",wsT("In nghiêng"),()=>apply("italic"),false,"Ctrl+I"],["logs",wsT("Gạch đầu dòng"),()=>apply("bullet")]]],
      null,["trash",wsT("Xóa ghi chú"),()=>$("note-delete").click(),!!floating]
    ]];
  });
  const bridge=window.__TAURI__;
  if(floating){
    document.documentElement.classList.add("floating-note");
    document.title=wsT("Ghi chú · WorkSpace");
    try{document.documentElement.dataset.theme=JSON.parse(localStorage.getItem("workspace-prefs-v1"))?.theme||"graphite";}catch{}
  }
  const create=()=>({id:crypto.randomUUID(),title:"",html:"",pinned:false});
  let notes=[];
  try{notes=JSON.parse(localStorage.getItem(key))||[];}catch{}
  if(!Array.isArray(notes)||!notes.length)notes=[create()];
  let active=notes.find(n=>n.id===floating)||notes.find(n=>n.pinned)||notes[0];
  function readLatest(){
    const stored=JSON.parse(localStorage.getItem(key)||"[]");
    return Array.isArray(stored)?stored:[];
  }
  function save(){
    active.date=$("note-date").value;
    active.title=title.value;
    active.html=body.innerHTML;
    try{
      const others=readLatest().filter(n=>n.id!==active.id);
      const index=Math.max(0,notes.findIndex(n=>n.id===active.id));
      others.splice(index,0,active);
      notes=others;
      localStorage.setItem(key,JSON.stringify(notes));
      $("note-saved").textContent=wsT("Đã lưu trên máy");
    }catch{$("note-saved").textContent=wsT("Không lưu được. Kiểm tra dung lượng.");}
    const option=list.selectedOptions[0];
    if(option)option.textContent=label(active);
  }
  function label(n){return (n.pinned?"★ ":"")+(n.date?n.date+" · ":"")+(n.title.trim()||wsT("Chưa đặt tên"));}
  function refresh(){
    list.replaceChildren(...notes.slice().sort((a,b)=>Number(b.pinned)-Number(a.pinned))
      .map(n=>new Option(label(n),n.id)));
    list.value=active.id;
    const hint=active.pinned?wsT("Bỏ ghim"):wsT("Ghim trên màn hình");
    $("note-pin").title=hint;
    $("note-pin").setAttribute("aria-label",hint);
    $("note-pin").setAttribute("aria-pressed",active.pinned);
    $("note-corner").classList.toggle("has-pin",notes.some(n=>n.pinned));
  }
  function select(n){
    closeConfirm();closeOptions();
    active=n;
    title.value=n.title;
    $("note-date").value=n.date||"";
    updateDate();
    body.replaceChildren(cleanContent(n.html));
    refresh();
  }
  function toggle(){
    closeConfirm();closeOptions();
    if(floating){setPin(false);return;}
    panel.hidden=!panel.hidden;
    if(!panel.hidden)body.focus();
  }
  for(const id of ["note-corner","note-close"])$(id).onclick=toggle;
  $("note-help").onclick=()=>{$("note-shortcuts").hidden=!$("note-shortcuts").hidden;};
  $("note-new").onclick=()=>{
    const note=create();notes.unshift(note);select(note);save();title.focus();
  };
  async function setPin(open){
    if(!bridge){$("note-saved").textContent=wsT("Mở trong WorkSpace để ghim lên màn hình.");return;}
    const note=active;
    const old=note.pinned;
    note.pinned=open;
    save();refresh();
    try{
      await bridge.core.invoke("note_window",{id:note.id,open});
      if(open&&!floating&&active===note)panel.hidden=true;
    }catch(error){
      note.pinned=old;
      if(active===note){save();refresh();}
      $("note-saved").textContent=wsError(error);
    }
  }
  $("note-pin").onclick=()=>setPin(!active.pinned);
  const popup=$("note-confirm"),remove=$("note-delete");
  function closeConfirm(){
    popup.hidden=true;
    remove.setAttribute("aria-expanded","false");
  }
  remove.onclick=()=>{
    if(!popup.hidden)return closeConfirm();
    popup.style.setProperty("--confirm-top", (remove.offsetTop+remove.offsetHeight+6)+"px");
    popup.hidden=false;
    remove.setAttribute("aria-expanded","true");
    $("note-cancel").focus({preventScroll:true});
  };
  $("note-cancel").onclick=()=>{closeConfirm();remove.focus();};
  function dismiss(e){
    if(!popup.hidden&&!popup.contains(e.target)&&!remove.contains(e.target))closeConfirm();
  }
  document.addEventListener("pointerdown",dismiss,true);
  document.addEventListener("focusin",dismiss);
  window.addEventListener("blur",closeConfirm);
  $("note-remove").onclick=()=>{
    if(popup.hidden)return;
    closeConfirm();
    if(active.pinned)void setPin(false);
    notes=readLatest().filter(n=>n.id!==active.id);
    localStorage.setItem(key,JSON.stringify(notes));
    if(!notes.length)notes.push(create());
    select(notes.find(n=>n.pinned)||notes[0]);save();
  };
  list.onchange=()=>select(notes.find(n=>n.id===list.value));
  const currentItem=()=>{
    const node=getSelection().anchorNode;
    if(!node||!body.contains(node))return null;
    return (node.nodeType===1?node:node.parentElement)?.closest("li");
  };
  function format(command){
    body.focus();
    if(command==="task"||command==="bullet"){
      const task=command==="task";
      const item=currentItem();
      if(!item||(!task&&!item.classList.contains("task")))document.execCommand("insertUnorderedList");
      const range=getSelection().rangeCount?getSelection().getRangeAt(0):null;
      for(const li of body.querySelectorAll("li")){
        if(!range?.intersectsNode(li))continue;
        li.className=task&&!li.classList.contains("task")?"task":"";
      }
    }else document.execCommand(command);
    save();
  }
  $("note-tools").onmousedown=e=>e.preventDefault();
  $("note-tools").onclick=e=>{
    const action=e.target.closest("button")?.dataset.format;
    if(action)format(action);
  };
  body.onclick=e=>{
    const li=e.target.closest("li.task");
    if(li&&e.clientX<li.getBoundingClientRect().left+19){
      li.classList.toggle("done");save();
    }
  };
  // Rebuild inert markup using only the editor's own formatting vocabulary.
  function cleanContent(html){
    const template=document.createElement("template");
    template.innerHTML=html;
    for(const el of template.content.querySelectorAll("*")){
      if(el.namespaceURI!=="http://www.w3.org/1999/xhtml"||
          el.matches("script,style,template,iframe,object,embed,link,meta,noscript")){
        el.remove();continue;
      }
      const task=el.matches("li.task"),done=el.classList.contains("done");
      const bold=/^(bold|[6-9]00)$/.test(el.style.fontWeight);
      const italic=el.style.fontStyle==="italic";
      for(const attr of [...el.attributes])el.removeAttributeNode(attr);
      if(task)el.className=done?"task done":"task";
      if(bold||italic){
        for(const tag of [bold&&"b",italic&&"i"].filter(Boolean)){
          const wrap=document.createElement(tag);
          wrap.append(...el.childNodes);el.append(wrap);
        }
      }
      if(!el.matches("div,p,br,ul,ol,li,b,i,strong,em,span"))el.replaceWith(...el.childNodes);
    }
    return template.content;
  }
  body.oncopy=e=>{
    const selection=getSelection();
    if(!e.clipboardData||!selection.rangeCount||selection.isCollapsed)return;
    const range=selection.getRangeAt(0);
    if(!body.contains(range.commonAncestorContainer))return;
    const box=document.createElement("div");
    let fragment=range.cloneContents();
    // A partial selection inside a bold word or list item omits its ancestors.
    let parent=range.commonAncestorContainer;
    if(parent.nodeType===Node.TEXT_NODE)parent=parent.parentElement;
    for(;parent!==body;parent=parent.parentElement){
      if(!parent.matches("b,i,strong,em,span,ul,ol,li"))continue;
      const wrapper=parent.cloneNode(false);
      wrapper.append(fragment);fragment=wrapper;
    }
    box.append(fragment);
    if(body.classList.contains("hide-done")){
      for(const item of box.querySelectorAll("li.task.done"))item.remove();
    }
    e.clipboardData.setData("text/plain",selection.toString());
    e.clipboardData.setData("text/html",box.innerHTML);
    e.preventDefault();
  };
  body.onpaste=e=>{
    if(!e.clipboardData)return;
    e.preventDefault();
    const html=e.clipboardData.getData("text/html");
    if(html){
      const box=document.createElement("div");
      box.append(cleanContent(html));
      if((box.textContent||box.querySelector("br"))&&document.execCommand("insertHTML",false,box.innerHTML)){
        save();return;
      }
    }
    document.execCommand("insertText",false,e.clipboardData.getData("text/plain"));
  };
  body.ondrop=e=>e.preventDefault();
  body.oninput=e=>{
    if(e.inputType==="insertParagraph")currentItem()?.classList.remove("done");
    save();
  };
  title.oninput=save;
  const date=$("note-date"),picker=$("note-picker"),settings=$("note-settings");
  const hideDone=$("note-hide-done"),font=$("note-font"),opacity=$("note-opacity"),hover=$("note-hover");
  const prefPrefix="workspace.note.";
  for(const size of [12,13,14,15,16,18,20,22,24])font.add(new Option(size+" px",size));
  let over=false,dragging=false,requested=100,applied=100,sending=false;
  async function updateOpacity(){
    $("note-percent").value=opacity.value+"%";
    if(!floating||!bridge)return;
    requested=hover.checked&&over&&!dragging?100:Number(opacity.value);
    if(sending)return;
    sending=true;
    try{
      while(applied!==requested){
        const percent=requested;
        await bridge.core.invoke("note_opacity",{percent});
        applied=percent;
      }
    }catch(e){
      $("note-saved").textContent=wsT("Không đổi được độ hiển thị: ")+wsError(e);
    }finally{sending=false;}
  }
  function applyPreferences(){
    hideDone.checked=localStorage.getItem(prefPrefix+hideDone.id)==="true";
    hover.checked=localStorage.getItem(prefPrefix+hover.id)==="true";
    font.value=localStorage.getItem(prefPrefix+font.id)||"13";
    const legacy=Number(localStorage.getItem(prefPrefix+"note-transparency"));
    opacity.value=localStorage.getItem(prefPrefix+opacity.id)||(legacy?Math.max(30,legacy):100);
    if(!font.value)font.value="13";
    body.classList.toggle("hide-done",hideDone.checked);
    body.style.fontSize=font.value+"px";
    updateOpacity();
  }
  for(const control of [hideDone,font,hover,opacity]){
    control.addEventListener(control===opacity?"input":"change",()=>{
      localStorage.setItem(prefPrefix+control.id,control.type==="checkbox"?String(control.checked):control.value);
      applyPreferences();
    });
  }
  if(floating){
    panel.addEventListener("pointerenter",()=>{over=true;updateOpacity();});
    panel.addEventListener("pointerleave",()=>{over=false;updateOpacity();});
    opacity.addEventListener("pointerdown",()=>{dragging=true;updateOpacity();});
    const finish=()=>{dragging=false;updateOpacity();};
    window.addEventListener("pointerup",finish);
    window.addEventListener("pointercancel",finish);
    window.addEventListener("blur",()=>{over=false;finish();});
    window.addEventListener("focus",()=>{over=panel.matches(":hover");updateOpacity();});
  }
  window.addEventListener("storage",e=>{
    if(!e.key||e.key.startsWith(prefPrefix+"note-"))applyPreferences();
  });
  applyPreferences();
  let month,trigger;
  const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
  function updateDate(){
    $("note-date-text").textContent=date.value?date.value.split("-").reverse().join("/"):wsT("Chọn ngày");
  }
  function closeOptions(){
    settings.hidden=picker.hidden=true;
    trigger?.setAttribute("aria-expanded","false");
    trigger=null;
  }
  function showOptions(button,box){
    const wasOpen=!box.hidden;
    closeOptions();closeConfirm();
    if(wasOpen)return;
    trigger=button;
    trigger.setAttribute("aria-expanded","true");
    box.hidden=false;
    box.style.top=Math.max(panel.scrollTop+8,Math.min(button.offsetTop+button.offsetHeight+5,
      panel.scrollTop+panel.clientHeight-box.offsetHeight-8))+"px";
    box.querySelector('[aria-pressed=true],select,.today')?.focus({preventScroll:true});
  }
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
  $("spell-control").onclick=e=>showOptions(e.currentTarget,settings);
  document.addEventListener("pointerdown",e=>{
    if(trigger&&![trigger,settings,picker].some(el=>el.contains(e.target)))closeOptions();
  },true);
  document.addEventListener("keydown",e=>{
    if(e.isComposing||$("dialog").open||e.target.closest(".xterm"))return;
    const k=e.key.toLowerCase();
    if(e.ctrlKey&&e.altKey&&k==="n"){e.preventDefault();toggle();return;}
    if(panel.hidden||!panel.contains(e.target))return;
    if(k==="escape"){if(trigger){e.preventDefault();trigger.focus();closeOptions();return;}if(!popup.hidden){e.preventDefault();$("note-cancel").click();}else toggle();return;}
    if(!e.ctrlKey)return;
    if(k==="s"){e.preventDefault();save();return;}
    if(!body.contains(e.target))return;
    const action=e.shiftKey?{l:"bullet",enter:"task"}[k]:{b:"bold",i:"italic"}[k];
    if(action){e.preventDefault();format(action);}
  });
  window.addEventListener("workspace-language",()=>{refresh();updateDate();if(!picker.hidden)drawMonth();if(floating)document.title=wsT("Ghi chú · WorkSpace");});
  select(active);
  panel.hidden=!floating;
  window.addEventListener("storage",event=>{
    if(event.key!==key||!event.newValue)return;
    const incoming=readLatest();
    if(!incoming.length)return;
    const next=incoming.find(n=>n.id===active.id);
    notes=incoming;
    if(!next&&floating)return;
    if(!next||next.html!==active.html||next.title!==active.title||next.date!==active.date){
      select(next||notes[0]);
    }else{
      active=next;refresh();
    }
  });
  if(!floating&&bridge){
    bridge.event.listen("note-closed",({payload:id})=>{
      const latest=readLatest();
      const note=latest.find(n=>n.id===id);
      if(!note)return;
      note.pinned=false;
      localStorage.setItem(key,JSON.stringify(latest));
      notes=latest;
      if(active.id===id)select(note);
      else refresh();
    }).then(async()=>{
      for(const n of notes.filter(n=>n.pinned)){
        try{await bridge.core.invoke("note_window",{id:n.id,open:true});}
        catch(error){$("note-saved").textContent=String(error);}
      }
    });
  }
})();
