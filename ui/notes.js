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
          for(const [id,label] of [["cancel","Hủy"],["yes","Gửi"]]){
            const b=document.createElement("button");b.textContent=label;b.onclick=()=>dialog.close(id);dialog.append(b);
          }
          dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue)};document.body.append(dialog);dialog.showModal();
        })
      });
    }
    return window.devShare.send("Ghi chú",[title.value,body.innerText].filter(Boolean).join("\n"));
  }
  CM.bind(panel,()=>{
    const range=getSelection().rangeCount?getSelection().getRangeAt(0).cloneRange():null;
    function apply(action){
      if(range&&body.contains(range.commonAncestorContainer)){
        getSelection().removeAllRanges();getSelection().addRange(range);
      }
      format(action);
    }
    return [active.title||"Ghi chú",[
      ["panel",active.pinned?"Bỏ ghim":"Ghim lên màn hình",()=>$("note-pin").click()],
      ["phone","Gửi ghi chú qua PhoneLink",sendNote],
      ["copy","Nhân bản",()=>{
        save();const n={...active,id:crypto.randomUUID(),title:(active.title||"Ghi chú")+" (copy)",pinned:false};
        notes.unshift(n);select(n);save();
      },!!floating],
      ["settings","Đổi tiêu đề",()=>title.select()],
      ["grid","Danh sách công việc",()=>apply("task"),false,"Ctrl+Shift+Enter"],
      ["logs","Định dạng",[["logs","In đậm",()=>apply("bold"),false,"Ctrl+B"],["logs","In nghiêng",()=>apply("italic"),false,"Ctrl+I"],["logs","Gạch đầu dòng",()=>apply("bullet")]]],
      null,["trash","Xóa ghi chú",()=>$("note-delete").click(),!!floating]
    ]];
  });
  const bridge=window.__TAURI__;
  if(floating){
    document.documentElement.classList.add("floating-note");
    document.title="Ghi chú · WorkSpace";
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
      $("note-saved").textContent="Đã lưu trên máy";
    }catch{$("note-saved").textContent="Không lưu được. Kiểm tra dung lượng.";}
    const option=list.selectedOptions[0];
    if(option)option.textContent=label(active);
  }
  function label(n){return (n.pinned?"★ ":"")+(n.date?n.date+" · ":"")+(n.title.trim()||"Chưa đặt tên");}
  function refresh(){
    list.replaceChildren(...notes.slice().sort((a,b)=>Number(b.pinned)-Number(a.pinned))
      .map(n=>new Option(label(n),n.id)));
    list.value=active.id;
    const hint=active.pinned?"Bỏ ghim":"Ghim trên màn hình";
    $("note-pin").title=hint;
    $("note-pin").setAttribute("aria-label",hint);
    $("note-pin").setAttribute("aria-pressed",active.pinned);
    $("note-corner").classList.toggle("has-pin",notes.some(n=>n.pinned));
  }
  function select(n){
    active=n;
    title.value=n.title;
    $("note-date").value=n.date||"";
    // Restore only the formatting permitted by this editor.
    const template=document.createElement("template");
    template.innerHTML=n.html;
    for(const el of template.content.querySelectorAll("*")){
      if(!["DIV","P","BR","UL","LI","B","I","STRONG","EM","SPAN"].includes(el.tagName)){
        el.replaceWith(el.textContent);continue;
      }
      const task=el.matches("li.task"),done=el.classList.contains("done");
      for(const attr of [...el.attributes])el.removeAttribute(attr.name);
      if(task)el.className=done?"task done":"task";
    }
    body.replaceChildren(template.content);
    refresh();
  }
  function toggle(){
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
    if(!bridge){$("note-saved").textContent="Mở trong WorkSpace để ghim lên màn hình.";return;}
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
      $("note-saved").textContent=String(error);
    }
  }
  $("note-pin").onclick=()=>setPin(!active.pinned);
  $("note-delete").onclick=()=>{
    if(!confirm("Xóa ghi chú “"+label(active)+"”?"))return;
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
  body.onpaste=e=>{
    e.preventDefault();
    document.execCommand("insertText",false,e.clipboardData.getData("text/plain"));
  };
  body.ondrop=e=>e.preventDefault();
  body.oninput=e=>{
    if(e.inputType==="insertParagraph")currentItem()?.classList.remove("done");
    save();
  };
  title.oninput=save;
  $("note-date").onchange=save;
  document.addEventListener("keydown",e=>{
    if(e.isComposing||$("dialog").open||e.target.closest(".xterm"))return;
    const k=e.key.toLowerCase();
    if(e.ctrlKey&&e.altKey&&k==="n"){e.preventDefault();toggle();return;}
    if(panel.hidden||!panel.contains(e.target))return;
    if(k==="escape"){toggle();return;}
    if(!e.ctrlKey)return;
    if(k==="s"){e.preventDefault();save();return;}
    if(!body.contains(e.target))return;
    const action=e.shiftKey?{l:"bullet",enter:"task"}[k]:{b:"bold",i:"italic"}[k];
    if(action){e.preventDefault();format(action);}
  });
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
