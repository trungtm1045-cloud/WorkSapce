"use strict";
window.CompareEditor=(()=>{
  function blocks(rows){
    const result=[];
    for(let i=0;i<rows.length;){
      if(!rows[i][2]){i++;continue}
      const start=i++;
      while(rows[i]?.[2])i++;
      result.push({start,end:i});
    }
    return result;
  }

  // A gap has no line. Copying a gap deletes a line, copying an empty string preserves a blank line.
  function transfer(rows,source,start,end){
    const lines=[];
    rows.forEach((row,i)=>{
      const line=row[i>=start&&i<end?source:1-source];
      if(line!==undefined)lines.push(line);
    });
    return lines.join("\n");
  }

  function format(value){
    return JSON.stringify(JSON.parse(value,(_,v)=>{
      if(typeof v==="number"&&Number.isInteger(v)&&!Number.isSafeInteger(v))throw Error(wsT("Số lớn, hãy bỏ chuẩn hóa JSON"));
      return v&&typeof v==="object"&&!Array.isArray(v)
        ?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v;
    }),null,2);
  }

  function init({act,CM,toast}){
    const $=id=>document.getElementById("cmp-"+id);
    const root=document.getElementById("helper-cmp"),view=$("view"),fields=[$("a"),$("b")];
    const values=()=>fields.map(f=>f.value);
    let groups=[],rows=[],cursor=-1,undo=[],redo=[],active=false;
    function buttons(){
      $("undo").disabled=!undo.length;$("redo").disabled=!redo.length;
      $("prev").disabled=$("next").disabled=!groups.length;
    }
    function reset(){
      rows=[];groups=[];cursor=-1;active=false;
      view.replaceChildren();$("total").textContent=wsT("Chưa so sánh");buttons();
    }
    function edited(){
      undo=[];redo=[];reset();
    }
    for(const [index,side] of ["a","b"].entries()){
      const field=fields[index];
      const read=async file=>{
        if(!file)return;
        if(file.size>1000000)throw Error(wsT("Tối đa 1 MB mỗi file"));
        field.value=await file.text();edited();
      };
      const file=document.getElementById("file-"+side);
      file.onchange=act(async()=>{try{await read(file.files[0])}finally{file.value=""}});
      field.ondragover=e=>e.preventDefault();
      field.ondrop=e=>{e.preventDefault();act(read)(e.dataTransfer.files[0])};
      field.oninput=edited;
      document.getElementById("copy-"+side).onclick=act(()=>CM.copy(field.value));
    }
    const resize=new ResizeObserver(entries=>{
      for(const {target} of entries){
        const other=fields.find(f=>f!==target);
        if(target.offsetHeight&&other.offsetHeight!==target.offsetHeight)
          other.style.height=target.offsetHeight+"px";
      }
    });
    fields.forEach(f=>resize.observe(f));

    function status(){
      $("total").textContent=(cursor<0?groups.length+wsT(" khối"):wsT("Khối ")+(cursor+1)+"/"+groups.length)+" · "+rows.filter(r=>r[2]).length+wsT(" dòng khác");
      buttons();
    }
    function select(index,jump){
      if(!groups.length)return;
      cursor=(index+groups.length)%groups.length;
      const group=groups[cursor];
      for(const row of view.querySelectorAll(".current"))row.classList.remove("current");
      for(let i=group.start;i<group.end;i++)view.children[i].classList.add("current");
      if(jump){
        const first=view.children[group.start];
        first.scrollIntoView({block:"nearest"});
        view.scrollTop+=first.getBoundingClientRect().top-view.getBoundingClientRect().top-12;
      }
      status();
    }
    function arrows(scope,i){
      const bar=document.createElement("span");
      bar.className="merge-"+scope;
      for(const source of [1,0]){
        const b=document.createElement("button");
        b.textContent=source?"←":"→";
        b.title=scope==="line"&&rows[i][source]===undefined
          ?(source?wsT("Xóa dòng bên trái"):wsT("Xóa dòng bên phải"))
          :(scope==="block"?wsT("Ghép khối"):wsT("Ghép dòng"))+(source?wsT(" từ phải sang trái"):wsT(" từ trái sang phải"));
        b.setAttribute("aria-label",b.title);
        b.dataset.source=source;b.dataset.scope=scope;b.dataset.index=i;
        bar.append(b);
      }
      return bar;
    }
    function render(anchor){
      const top=view.scrollTop;
      reset();
      const [left,right]=values().map(v=>$("json").checked?format(v):v);
      Support.draw(view,left,right,{inline:$("inline").checked,space:$("space").checked,fold:$("case").checked,
        onRows:data=>{rows=data;groups=blocks(data)}});
      active=true;
      groups.forEach(({start,end},k)=>{
        const first=view.children[start],bar=arrows("block",k);
        bar.prepend(wsT("Khối ")+(k+1)+" · "+(end-start)+wsT(" dòng "));
        first.prepend(bar);
        for(let i=start;i<end;i++){
          const row=view.children[i];
          row.dataset.group=k;row.append(arrows("line",i));
        }
      });
      status();
      if(anchor!==undefined){
        view.scrollTop=top;
        const next=groups.findIndex(g=>g.end>anchor);
        select(next<0?groups.length-1:next,false);
      }
    }
    function refresh(anchor){
      try{render(anchor)}
      catch(e){
        if(!$("json").checked)throw e;
        $("json").checked=false;$("note").hidden=true;
        render(anchor);toast(wsT("Đã chuyển sang văn bản để tiếp tục ghép. Kiểm tra lại cú pháp JSON."));
      }
    }
    function merge(source,range){
      if(range&&!active)return;
      const target=1-source,before=fields[target].value;
      const after=range?transfer(rows,source,range.start,range.end):fields[source].value;
      if(before===after)return;
      undo.push({target,before,after,anchor:range?.start??0});
      let size=0;
      for(let i=undo.length-1;i>=0;i--){
        size+=undo[i].before.length+undo[i].after.length;
        if(i<undo.length-1&&(size>8000000||undo.length-i>60)){undo.splice(0,i+1);break}
      }
      redo=[];fields[target].value=after;buttons();refresh(range?.start??0);
    }
    function history(back){
      const entry=(back?undo:redo).pop();if(!entry)return;
      (back?redo:undo).push(entry);
      fields[entry.target].value=back?entry.before:entry.after;buttons();refresh(entry.anchor);
    }
    view.onclick=act(e=>{
      const row=e.target.closest("[data-group]");if(!row)return;
      select(+row.dataset.group,false);
      const b=e.target.closest("button[data-source]");if(!b)return;
      const i=+b.dataset.index;
      merge(+b.dataset.source,b.dataset.scope==="block"?groups[i]:{start:i,end:i+1});
    });
    $("go").onclick=act(()=>render());
    $("left").onclick=act(()=>merge(1));$("right").onclick=act(()=>merge(0));
    $("undo").onclick=act(()=>history(true));$("redo").onclick=act(()=>history(false));
    $("prev").onclick=()=>select(cursor<0?-1:cursor-1,true);
    $("next").onclick=()=>select(cursor+1,true);
    for(const id of ["inline","space","case","json"])$(id).onchange=act(()=>{
      $("note").hidden=!$("json").checked;
      render();
    });
    $("wrap").onchange=()=>{
      root.classList.toggle("nowrap",!$("wrap").checked);
      fields.forEach(f=>f.wrap=$("wrap").checked?"soft":"off");
    };
    $("expand").onclick=()=>{
      const big=root.classList.toggle("expanded");
      $("expand").setAttribute("aria-pressed",big);
      $("expand").textContent=big?wsT("⛶ Thu nhỏ"):wsT("⛶ Phóng to");
      if(big)view.focus();
    };
    $("help").onclick=()=>{
      const box=$("help-text");box.hidden=!box.hidden;
      $("help").setAttribute("aria-expanded",!box.hidden);
    };
    const shortcuts=[
      ["Ctrl+Enter","So sánh","go"],["F7","Khối sau","next"],["Shift+F7","Khối trước","prev"],
      ["Alt+Shift+Left","Ghép khối sang trái",1],["Alt+Shift+Right","Ghép khối sang phải",0],
      ["Ctrl+Alt+Left","Lấy tất cả sang trái","left"],["Ctrl+Alt+Right","Lấy tất cả sang phải","right"],
      ["Ctrl+Z","Hoàn tác ghép","undo"],["Ctrl+Y","Làm lại","redo"],["Alt+Z","Tự xuống dòng","wrap"],
      ["F9","Phóng to / thu nhỏ","expand"],["Escape","Thoát phóng to"],["F1","Phím tắt","help"]
    ];
    function renderShortcuts(){
      $("help-text").replaceChildren();
      for(const [key,source,id] of shortcuts){
        const label=wsT(source);
        const item=document.createElement("span"),kbd=document.createElement("kbd");
        kbd.textContent=key;item.append(kbd," "+label);$("help-text").append(item);
        if(typeof id==="string")$(id).title=label+" · "+key;
      }
    }
    renderShortcuts();
    window.addEventListener("workspace-language",renderShortcuts);
    document.addEventListener("keydown",e=>{
      if(root.hidden||document.getElementById("page-support").hidden||document.querySelector("dialog[open]")||e.isComposing||e.metaKey)return;
      const key=(e.ctrlKey?"Ctrl+":"")+(e.altKey?"Alt+":"")+(e.shiftKey?"Shift+":"")+
        (e.key.length===1?e.key.toUpperCase():e.key.replace(/^Arrow/,""));
      const match=shortcuts.find(s=>s[0]===key);if(!match)return;
      const id=match[2];
      if((id==="undo"||id==="redo")&&$(id).disabled)return;
      if(key==="Escape"&&$("help-text").hidden&&!root.classList.contains("expanded"))return;
      e.preventDefault();
      if(key==="Escape")$($("help-text").hidden?"expand":"help").click();
      else if(typeof id==="number"){
        if(groups.length)act(()=>merge(id,groups[Math.max(0,cursor)]))();
      }else $(id).click();
    });
    reset();
  }
  return {init,blocks,transfer};
})();
