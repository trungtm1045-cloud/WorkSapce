window.createExplorer=({request,ask,esc,live,select})=>{
  const el=k=>document.getElementById("ex-"+k);
  const page=document.getElementById("page-database");
  const spaces=new Map();
  let space,active,columnRows=[];
  const editor=window.createSqlEditor(el("sql"),execute);
  const expanded=new Set(),collapsed=new Set(),columns=new Map();
  const quote=name=>session.engine==="sqlserver"?"["+name.replaceAll("]","]]")+"]":'"'+name.replaceAll('"','""')+'"';
  let session,redis,items=[],cursor="0",target=null,offset=0,mode="table",token=0,sets=[],elapsed=0;
  const size=()=>Number(el("size").value);
  const message=s=>el("status").textContent=s;
  const label=p=>p.name+" · "+p.host+(p.host.includes("\\")?"":":"+p.port)+" / "+p.database;
  const show=(key,yes)=>el(key).hidden=!yes;
  function close(){
    saveTab();active=space=null;
    el("strip").replaceChildren();
    session=null;token++;page.classList.remove("browsing");
    document.getElementById("explorer").hidden=true;
    el("items").replaceChildren();el("grid").replaceChildren();sets=[];items=[];
  }
  function reset(){
    el("grid").replaceChildren();show("set",false);show("next",false);show("prev",false);
    show("size",false);show("reload",false);message("");sets=[];
  }
  async function fetchData(input,render){
    const seq=++token,start=performance.now();
    const listing=input.op==="catalog";
    if(listing)el("total").textContent="Đang tải…";
    else message("Đang tải…");
    try{
      const data=await request("browse",{...input,id:session.id});
      if(seq!==token)return;
      elapsed=Math.round(performance.now()-start);
      render(data);
    }catch(error){
      if(seq!==token)return;
      if(listing){el("total").textContent=error.message;return;}
      reset();
      const pre=document.createElement("pre");pre.className="ex-error";pre.textContent=error.message;
      el("grid").append(pre);message("Không hoàn tất được yêu cầu.");
    }
  }
  function renderItems(){
    let schema=null;
    const f=el("search").value.toLowerCase();
    const nodes=document.createDocumentFragment();
    let total=0;
    items.forEach((item,i)=>{
      if(!redis&&!item.slice(0,2).join(".").toLowerCase().includes(f))return;
      if(!redis&&schema!==item[0]){
        schema=item[0];const name=schema;
        const h=document.createElement("button");h.className="ex-schema";
        h.textContent=(collapsed.has(name)&&!f?"▸ ":"▾ ")+name;
        h.onclick=()=>{if(collapsed.has(name))collapsed.delete(name);else collapsed.add(name);renderItems();};
        nodes.append(h);
      }
      total++;
      if(!redis&&collapsed.has(schema)&&!f)return;
      const button=document.createElement("button");
      button.dataset.i=i;button.classList.toggle("picked",redis?target===item:sameTable(target,item));
      button.title=redis?String(item):item[0]+"."+item[1];
      if(!redis){
        const toggle=document.createElement("button");toggle.className="ex-toggle";toggle.textContent=expanded.has(i)?"▾":"▸";
        toggle.title="Hiện cột";toggle.onclick=()=>{if(expanded.has(i))expanded.delete(i);else expanded.add(i);renderItems();};
        const line=document.createElement("div");line.className="ex-object";line.append(toggle,button);nodes.append(line);
        button.title+=" · Nhấp đúp để mở dữ liệu · Ctrl + nhấp để chèn vào SQL";
      }else nodes.append(button);
      button.innerHTML="<span>"+(redis?"#":item[2]==="VIEW"?"◇":"▦")+"</span>"+esc(redis?item||"(key trống)":item[1]);
      if(!redis&&expanded.has(i)){
        for(const [name,type] of columns.get(JSON.stringify(item.slice(0,2)))||[]){
          const col=document.createElement("button");col.className="ex-column";
          col.innerHTML=esc(name)+" <small>"+esc(type)+"</small>";
          col.title="Chèn "+name+" vào SQL";col.onclick=()=>insertIdentifier(quote(name));nodes.append(col);
        }
      }
    });
    el("items").replaceChildren(nodes);
    el("total").textContent=total+(redis?" key":" bảng / view");
    show("more",redis&&cursor!=="0");
  }
  function insertIdentifier(name){
    if(mode!=="console")activate(space.lastQuery||newTab());
    editor.insert(name);
  }
  const sameTable=(a,b)=>a&&a[0]===b[0]&&a[1]===b[1];
  function saveTab(){
    if(!active)return;
    if(!active.table)active.snapshot=editor.capture();
    active.top=el("grid").scrollTop;active.left=el("grid").scrollLeft;
    active.index=el("set").selectedIndex;
    active.offset=offset;active.size=size();
  }
  function drawTabs(){
    el("strip").replaceChildren(...space.tabs.map(tab=>{
      const box=document.createElement("div"),button=document.createElement("button"),x=document.createElement("button");
      box.className="ex-tab"+(active===tab?" active":"");
      button.textContent=(tab.pending?"… ":tab.error?"! ":tab.table?"▦ ":"")+tab.name;
      button.title=tab.name;button.setAttribute("aria-pressed",String(active===tab));
      button.onclick=()=>activate(tab);
      x.textContent="×";x.className="ex-close";x.title="Đóng "+tab.name;x.setAttribute("aria-label",x.title);
      x.onclick=()=>removeTab(tab);
      box.onmousedown=e=>{if(e.button===1)e.preventDefault();};
      box.onauxclick=e=>{if(e.button===1)removeTab(tab);};
      box.append(button,x);return box;
    }));
    el("strip").querySelector(".active")?.scrollIntoView({block:"nearest",inline:"nearest"});
  }
  function removeTab(tab){
    const i=space.tabs.indexOf(tab);
    space.tabs.splice(i,1);
    if(space.lastQuery===tab)space.lastQuery=space.tabs.filter(t=>!t.table).pop();
    if(active!==tab)return drawTabs();
    active=null;
    activate(space.tabs[i]||space.tabs[i-1]||newTab());
  }
  function newTab(table=null){
    const tab={table,name:table?table.slice(0,2).join("."):"Query "+(++space.count),offset:0,size:50,index:0};
    space.tabs.push(tab);
    return tab;
  }
  function activate(tab){
    if(active===tab){if(!tab.table)editor.focus();return;}
    saveTab();active=space.active=tab;
    target=tab.table;mode=target?"table":"console";
    offset=tab.offset;el("size").value=tab.size;
    show("editor",!target);
    if(!target){
      space.lastQuery=tab;
      editor.restore(session.engine,tab.snapshot);
      editor.schema(items,columnRows);editor.focus();
    }
    drawTabs();renderItems();paint(tab);
  }
  function paint(tab){
    reset();
    el("title").textContent=tab.table?tab.name:"Kết quả · "+tab.name;
    show("reload",!!tab.table);
    el("run").disabled=!!tab.pending;
    if(tab.pending)return message("Đang tải…");
    if(tab.error){
      const pre=document.createElement("pre");pre.className="ex-error";pre.textContent=tab.error;
      el("grid").append(pre);message("Không hoàn tất được yêu cầu.");
    }else if(tab.data){
      elapsed=tab.elapsed;sqlResult(tab.data,tab.index);
    }else message("Ctrl + Enter để chạy SQL · Nhấp đúp vào bảng để mở dữ liệu.");
    el("grid").scrollTo(tab.left||0,tab.top||0);
  }
  async function runTab(input){
    const tab=active,seq=(tab.seq||0)+1,start=performance.now();
    Object.assign(tab,{seq,pending:true,error:null,data:null});
    drawTabs();paint(tab);
    try{
      const data=await request("browse",{...input,id:session.id});
      if(tab.seq===seq)tab.data=data;
    }catch(error){if(tab.seq===seq)tab.error=error.message||String(error);}
    if(tab.seq!==seq)return;
    Object.assign(tab,{pending:false,elapsed:Math.round(performance.now()-start),index:0,left:0,top:0});
    if(space?.tabs.includes(tab))drawTabs();
    if(tab===active)paint(tab);
  }
  function catalog(more=false){
    if(redis&&!more){items=[];target=null;cursor="0";offset=0;renderItems();reset();el("title").textContent="Giá trị";}
    const term=el("search").value;
    const pattern=term&& !/[*?\[]/.test(term)?"*"+term+"*":term||"*";
    return fetchData(redis?{op:"keys",cursor,pattern}:{op:"catalog"},data=>{
      if(redis){
        cursor=data.cursor;items=[...new Set([...items,...data.keys.filter(k=>typeof k==="string")])];
      }else{
        items=data.sets[0]?.rows||[];
        const current=token;columnRows=[];
        columns.clear();expanded.clear();editor.schema(items,[]);
        request("browse",{op:"columns",id:session.id}).then(result=>{
          if(token!==current)return;
          const rows=result.sets[0]?.rows||[];
          columns.clear();
          for(const [s,t,name,type] of rows){
            const k=JSON.stringify([s,t]);
            if(!columns.has(k))columns.set(k,[]);
            columns.get(k).push([name,type]);
          }
          columnRows=rows;editor.schema(items,rows);renderItems();
        }).catch(()=>{if(token===current)el("total").textContent=("Không lấy được danh sách cột. Gợi ý bảng vẫn hoạt động.");});
      }
      renderItems();
      if(redis)message(items.length?"Chọn "+(redis?"key":"bảng")+" để xem dữ liệu.":cursor!=="0"?"Chưa thấy key ở đợt này. Bấm Tải thêm.":"Không tìm thấy dữ liệu.");
    });
  }
  function grid(columns,rows,base=0){
    const root=el("grid");root.replaceChildren();
    const table=document.createElement("table");
    const head=table.createTHead().insertRow();
    for(const col of ["#",...columns]){
      const th=document.createElement("th");th.textContent=col||"(ẩn danh)";head.append(th);
    }
    const body=table.createTBody();
    rows.forEach((row,i)=>{
      const tr=body.insertRow();tr.insertCell().textContent=base+i+1;
      row.forEach((v,j)=>{
        const cell=tr.insertCell();
        const value=v===null?"NULL":typeof v==="object"?JSON.stringify(v,null,2):String(v);
        cell.textContent=value;cell.classList.toggle("is-null",v===null);
        cell.title="Bấm để xem đầy đủ";
        cell.onclick=()=>{
          const pre=document.createElement("pre");pre.className="ex-detail";pre.textContent=value;
          ask(columns[j]+" · dòng "+(base+i+1),pre,[["close","Đóng",true]]);
        };
      });
    });
    root.append(table);root.scrollTop=root.scrollLeft=0;
    if(!rows.length){const p=document.createElement("p");p.textContent="Không có dòng nào.";root.append(p);}
  }
  function showSet(){
    const data=sets[Number(el("set").value)||0];if(!data)return;
    grid(data.columns,data.rows,mode==="table"?offset:0);
    const n=data.rows.length;
    if(mode==="table"){
      show("size",true);show("prev",true);show("next",true);
      el("prev").disabled=!offset;el("next").disabled=!data.cut||n!==size();
    }
    const count=mode==="table"&&n?("Dòng "+(offset+1)+"–"+(offset+n)):n+" dòng";
    message(count+" · "+elapsed+" ms"+(data.cut?(mode==="console"?" · Kết quả bị giới hạn":" · Có thêm dữ liệu"):""));
  }
  function sqlResult(data,index){
    sets=data.sets||[];
    if(!sets.length){message("Đã chạy · "+Math.max(0,data.affected||0)+" dòng ảnh hưởng · "+elapsed+" ms");return;}
    el("set").replaceChildren(...sets.map((_,i)=>new Option("Kết quả "+(i+1),i)));
    el("set").selectedIndex=Math.max(0,index);
    show("set",sets.length>1);showSet();
  }
  let history=[],valueCursor="0",nextCursor="0";
  function redisResult(data){
    const {kind,ttl,count,value}=data;
    nextCursor=data.cursor;
    el("title").textContent=kind+" · "+(target||"(key trống)");
    const time=ttl==="-1"?"Không hết hạn":"TTL "+ttl+" s";
    message(count+(kind==="string"?" byte":" phần tử")+" · "+time+" · "+elapsed+" ms"+(kind==="string"&&Number(count)>1048576?" · Hiển thị 1 MiB đầu":""));
    if(kind==="string"){
      const pre=document.createElement("pre");
      pre.textContent=typeof value==="string"?value:JSON.stringify(value,null,2);
      el("grid").append(pre);
    }else if(["hash","zset"].includes(kind)){
      const pairs=[];for(let i=0;i<value.length;i+=2)pairs.push(value.slice(i,i+2));
      grid(kind==="hash"?["Field","Value"]:["Member","Score"],pairs);
    }else if(kind==="stream")grid(["ID","Fields"],value);
    else grid(["Value"],value.map(v=>[v]),kind==="list"?Number(valueCursor):0);
    show("next",nextCursor!=="0");show("prev",history.length>0);
    el("next").disabled=el("prev").disabled=false;
  }
  function loadPage(){
    if(target===null)return;
    reset();show("reload",true);
    if(redis){
      el("title").textContent=target;
      return fetchData({op:"value",key:target,cursor:valueCursor},redisResult);
    }
    const [schema,table,kind]=target;
    el("title").textContent=schema+"."+table;
    return runTab({op:"page",schema,table,kind,offset,size:size()});
  }
  async function execute(){
    if(!session||redis||mode!=="console"||el("run").disabled)return;
    const sql=editor.query();
    if(!sql){message("Nhập câu lệnh SQL trước.");return;}
    editor.focus();await runTab({op:"query",sql});
  }
  async function open(id){
    close();session=live().find(x=>x.profile.id===id)?.profile;
    if(!session)return;
    redis=session.engine==="redis";
    page.classList.add("browsing");document.getElementById("explorer").hidden=false;
    el("session").replaceChildren(...live().map(x=>new Option(label(x.profile),x.profile.id)));
    el("session").value=id;el("heading").textContent=redis?"Redis keys":"Database Explorer";
    el("engine").textContent=redis?"Redis":session.engine==="sqlserver"?"SQL Server":"PostgreSQL";
    expanded.clear();collapsed.clear();columns.clear();
    columnRows=[];mode="table";target=null;
    el("search").value="";el("search").placeholder=redis?"Tên key hoặc user:*":"Lọc schema, bảng…";
    show("tabs",!redis);show("find",redis);show("editor",false);
    if(!redis){
      space=spaces.get(id)||{tabs:[],count:0};
      spaces.set(id,space);activate(space.active||newTab());
    }
    await catalog();
  }
  el("session").onchange=()=>open(el("session").value);
  el("back").onclick=()=>select(session);
  el("refresh").onclick=()=>catalog();
  el("filter").onsubmit=e=>{e.preventDefault();if(redis)catalog();else renderItems();};
  el("search").oninput=()=>{if(!redis)renderItems();};
  el("more").onclick=()=>catalog(true);
  el("items").onclick=e=>{
    const b=e.target.closest("button[data-i]");if(!b)return;
    if(e.ctrlKey&&!redis){insertIdentifier(items[Number(b.dataset.i)].slice(0,2).map(quote).join("."));return;}
    if(!redis){
      el("items").querySelector(".picked")?.classList.remove("picked");b.classList.add("picked");
      return;
    }
    target=items[Number(b.dataset.i)];offset=0;history=[];valueCursor="0";
    renderItems();loadPage();
  };
  function openTable(b){
    const item=items[Number(b.dataset.i)];
    const found=space.tabs.find(t=>sameTable(t.table,item));
    activate(found||newTab(item));
    if(!found)loadPage();
  }
  el("items").ondblclick=e=>{
    const b=e.target.closest("button[data-i]");
    if(b&&!redis&&!e.ctrlKey)openTable(b);
  };
  el("items").onkeydown=e=>{
    if(!redis&&e.key==="Enter"&&!e.ctrlKey&&e.target.matches("button[data-i]")){
      e.preventDefault();openTable(e.target);
    }
  };
  el("new").onclick=()=>activate(newTab());
  document.getElementById("explorer").addEventListener("keydown",e=>{
    if(space&&e.ctrlKey&&e.altKey&&e.code==="KeyQ"){e.preventDefault();activate(newTab());}
  });
  el("size").onchange=()=>{offset=0;loadPage();};
  el("reload").onclick=loadPage;
  el("set").onchange=showSet;
  el("prev").onclick=()=>{if(redis)valueCursor=history.pop()||"0";else offset=Math.max(0,offset-size());loadPage();};
  el("next").onclick=()=>{if(redis){history.push(valueCursor);valueCursor=nextCursor;}else offset+=size();loadPage();};
  el("run").onclick=execute;
  el("fold").onclick=()=>document.getElementById("explorer").classList.toggle("fold-tree");
  const divider=el("divider");
  const resize=h=>el("sql").style.height=Math.max(78,Math.min(el("editor").parentElement.clientHeight-254,h))+"px";
  divider.onpointerdown=e=>divider.setPointerCapture(e.pointerId);
  divider.onpointermove=e=>{if(divider.hasPointerCapture(e.pointerId))resize(e.clientY-el("sql").getBoundingClientRect().top);};
  divider.onkeydown=e=>{if(["ArrowUp","ArrowDown"].includes(e.key)){e.preventDefault();resize(el("sql").clientHeight+(e.key==="ArrowUp"?-20:20));}};
  return {open,close,forget:id=>spaces.delete(id)};
};
