window.createExplorer=({request,ask,esc,live,select,switchPg,disconnect})=>{
  const CM=window.ContextMenu;
  const el=k=>document.getElementById("ex-"+k);
  const page=document.getElementById("page-database");
  const spaces=new Map();
  let space,active,columnRows=[];
  const editor=window.createSqlEditor(el("sql"),execute);
  const expanded=new Set(),collapsed=new Set(),columns=new Map();
  const mongo=()=>session?.engine==="mongodb";
  const extra=()=>["mysql","mongodb","oracle"].includes(session?.engine);
  async function indexes(table){
    const owner=session;
    const result=await request("browse",{op:"indexes",id:owner.id,schema:table[0],table:table[1]});
    if(session!==owner)return;
    const set=result.sets[0];
    const content=mongo()?JSON.stringify(set.rows.map(r=>r[0]),null,2):[set.columns,...set.rows].map(row=>row.map(asText).join("    ")).join("\n");
    return details("Index · "+table[1],set.rows.length?content:wsT("Không có index."));
  }
  async function mongoQuery(){
    const tab=active;
    if(!tab?.table||tab.pending)return;
    const box=document.createElement("div");box.className="mongo-fields";
    const inputs={};
    for(const [key,label,hint] of [["filter",wsT("Filter"),'{"status":"active"}'],["projection","Projection",'{"name":1}'],["sort",wsT("Sort"),'{"_id":-1}'],["pipeline","Aggregation",'[{"$group":{"_id":"$status","n":{"$sum":1}}}]']]){
      const area=document.createElement("textarea");
      area.placeholder=hint;area.rows=key==="pipeline"?4:2;area.spellcheck=false;
      area.value=tab.server?.[key]?JSON.stringify(tab.server[key],null,2):"";
      area.setAttribute("aria-label",label);inputs[key]=area;
      box.append(label,area);
    }
    const warn=document.createElement("small");box.append(warn);
    let opts={};
    const validate=()=>{
      try{
        opts={};
        for(const [k,field] of Object.entries(inputs)){
          if(!field.value.trim())continue;
          const v=JSON.parse(field.value);
          if(!v||typeof v!=="object"||Array.isArray(v)!==(k==="pipeline"))throw Error(k+" · "+(k==="pipeline"?wsT("Cần mảng JSON"):wsT("Cần object JSON")));
          opts[k]=v;
        }
        warn.textContent=wsT("Filter → Sort → Projection → Pipeline · Chỉ đọc");return true;
      }catch(e){warn.textContent=e.message;return false;}
    };
    const choice=await ask("MongoDB · "+tab.name,box,[["cancel",wsT("Hủy")],["reset",wsT("Đặt lại")],["ok",wsT("Truy vấn"),true]],buttons=>{
      const check=()=>buttons.lastElementChild.disabled=!validate();
      box.oninput=check;check();
    });
    if(tab!==active||!["ok","reset"].includes(choice))return;
    tab.server=choice==="ok"?opts:{};
    tab.offset=offset=0;await loadPage();
  }
  const quote=name=>session.engine==="mysql"?"`"+name.replaceAll("`","``")+"`":session.engine==="sqlserver"?"["+name.replaceAll("]","]]")+"]":'"'+name.replaceAll('"','""')+'"';
  let session,redis,items=[],cursor="0",target=null,offset=0,mode="table",token=0,sets=[],elapsed=0;
  const size=()=>Number(el("size").value);
  const message=s=>el("status").textContent=s;
  const label=p=>p.name+" · "+p.host+(p.host.includes("\\")?"":":"+p.port)+" / "+p.database;
  const show=(key,yes)=>el(key).hidden=!yes;
  const draftKey=p=>JSON.stringify([p.engine,...(p.engine==="mongodb"?[p.authSource]:[]),p.host.toLowerCase(),p.port,p.database,p.user,p.windows,
    p.id.startsWith("db")?p.id:p.name]);
  let saving=Promise.resolve(),timer,dirty=false;
  function scheduleSave(){
    if(!space||space.readOnly)return;
    dirty=true;clearTimeout(timer);
    timer=setTimeout(flush,300);
  }
  function flush(){
    clearTimeout(timer);
    if(!dirty||!space)return saving;
    dirty=false;
    const key=space.key;
    const data={locked:!!space.locked,remember:!!space.remember,history:space.remember?space.history:[],index:space.tabs.indexOf(active),count:space.count,
      tabs:space.tabs.map(t=>({
        name:t.name,pinned:!!t.pinned,table:t.table,offset:t.server?.links||t.server?.filterColumn||t.server?.sortColumn?0:t.offset,size:t.size,
        sql:t.table||space.mongo?"":t===active?editor.text():t.snapshot?.state.doc.toString()??t.sql??""
      }))};
    saving=saving.then(()=>request("drafts",{key,data})).catch(error=>{
      CM.error(error);
      if(space?.key===key)dirty=true;
    });
    return saving;
  }
  async function restore(profile){
    await saving;
    const key=draftKey(profile),saved={tabs:[],count:0,key};
    try{
      const data=await request("drafts",{key});
      if(data?.tabs?.length){
        saved.count=data.count;
        saved.locked=!!data.locked;saved.remember=!!data.remember;saved.history=data.history||[];
        saved.tabs=data.tabs.map(t=>({...t,index:0}));
        saved.active=saved.tabs[data.index]||saved.tabs[0];
      }
    }catch(error){saved.readOnly=true;saved.locked=true;CM.error(error);}
    return saved;
  }
  el("sql").addEventListener("draftchange",scheduleSave);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)void flush();});
  // Tauri destroys the webview after onCloseRequested unless explicitly prevented.
  // Keep X and tray Quit on the same SQL draft flush path.
  const tauri=window.__TAURI__;
  let quitting=false;
  async function quit(){
    if(quitting)return;
    quitting=true;
    try{
      await flush();
      if(dirty){
        await tauri.core.invoke("restore_workspace");
        if(!confirm(wsT("Chưa lưu được tab SQL. Vẫn đóng ứng dụng?")))return;
      }
      await tauri.core.invoke("quit_workspace");
    }finally{quitting=false;}
  }
  tauri?.event.listen("quit-workspace",()=>quit().catch(CM.error)).catch(CM.error);
  tauri?.window.getCurrentWindow().onCloseRequested(async event=>{
    event.preventDefault();
    try{
      if(await tauri.core.invoke("hide_to_tray")){void flush();return;}
      await quit();
    }catch(error){CM.error(error);}
  }).catch(CM.error);
  function close(){
    void flush();
    saveTab();active=space=null;
    el("strip").replaceChildren();
    session=null;token++;page.classList.remove("browsing");
    document.getElementById("explorer").hidden=true;
    el("items").replaceChildren();reset();items=[];
  }
  function reset(){
    show("cancel",false);show("output",false);show("format",false);
    for(const id of ["copy","export","print"])el(id).onclick=null;
    el("format").onchange=null;
    el("grid").replaceChildren();show("set",false);show("next",false);show("prev",false);
    show("server",false);show("size",false);show("reload",false);message("");sets=[];
  }
  async function fetchData(input,render){
    const seq=++token,start=performance.now();
    const listing=input.op==="catalog";
    if(listing)el("total").textContent=wsT("Đang tải…");
    else message(wsT("Đang tải…"));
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
      el("grid").append(pre);message(wsT("Không hoàn tất được yêu cầu."));
    }
  }
  async function details(title,value){
    const pre=document.createElement("pre");pre.className="ex-detail";pre.textContent=value;
    await ask(title,pre,[["ok",wsT("Đóng"),true]],()=>{document.getElementById("dialog-body").scrollTo(0,0);});
  }
  const asText=v=>v===null?"NULL":typeof v==="object"?JSON.stringify(v):String(v);
  const jsonView=v=>details("JSON",JSON.stringify(typeof v==="string"?JSON.parse(v):v,null,2));
  async function input(title,value=""){
    const field=document.createElement("input");field.value=value;
    if(await ask(title,field,[["cancel",wsT("Hủy")],["ok",wsT("Áp dụng"),true]],()=>setTimeout(()=>field.select(),0))==="ok")return field.value;
  }
  function queryDraft(text){
    const tab=newTab();activate(tab);editor.insert(text);
  }
  const groups=new Map([
    ["COLLECTION","Collections"],["INDEX","Indexes"],["EVENT","Events"],["BASE TABLE","Tables"],["FOREIGN","Foreign Tables"],["VIEW","Views"],
    ["MATERIALIZED VIEW","Materialized Views"],["PROCEDURE","Stored Procedures"],
    ["FUNCTION","Functions"],["TRIGGER","Triggers"],["SEQUENCE","Sequences"],["SYNONYM","Synonyms"]
  ]);
  const closedGroups=new Set(),widthCache=new Map();
  const metadata=item=>["EVENT","INDEX","PROCEDURE","FUNCTION","TRIGGER","SEQUENCE","SYNONYM"].includes(item[2]);
  const order=Array.from(groups.keys());
  const groupKey=item=>JSON.stringify([item[0],item[2]]);
  function describe(item){
    const [,name,kind,,detail]=item;
    if(["FUNCTION","PROCEDURE"].includes(kind)&&session.engine==="postgres")return name+"("+(detail||"")+")";
    return name+(detail?" · "+detail:"");
  }
  async function definition(item){
    const [schema,name,kind,objectId]=item,owner=session;
    const title=kind+" · "+schema+"."+name;
    if(["SEQUENCE","SYNONYM"].includes(kind))return details(title,describe(item));
    const result=await request("browse",{op:"definition",id:owner.id,kind,objectId,schema,ownerTable:item[4]});
    if(session!==owner)return;
    const set=result.sets[0];
    return details(title,(set?.rows[0]?.[0]||wsT("Không có định nghĩa hoặc tài khoản chưa được cấp quyền xem."))+(set?.cut?wsT("\n… Nội dung bị giới hạn."):""));
  }
  function objectMenu(item){
    const name=item.slice(0,2).map(quote).join(".");
    return [item[1],[
      ["logs",wsT("Xem chi tiết"),()=>definition(item)],
      ["plus",wsT("Chèn tên vào SQL"),()=>insertIdentifier(name)],
      ["copy",wsT("Sao chép tên đầy đủ"),()=>CM.copy(name)],
      ["restart",wsT("Làm mới danh sách"),()=>catalog()]
    ]];
  }
  function tableMenu(item,i,b){
    if(mongo())return [item[1],[["grid",wsT("Mở collection"),()=>openTable(b)],["logs","Index",()=>indexes(item)],["copy",wsT("Sao chép tên"),()=>CM.copy(item[1])]]];
    const name=item.slice(0,2).map(quote).join(".");
    const cols=columns.get(JSON.stringify(item.slice(0,2)))||[];
    const list=cols.map(c=>quote(c[0])).join(", ");
    const top=session.engine==="oracle"?"SELECT * FROM "+name+" FETCH FIRST 1000 ROWS ONLY;":session.engine==="sqlserver"?"SELECT TOP (1000) * FROM "+name+";":"SELECT * FROM "+name+" LIMIT 1000;";
    return [item[1],[
      ["grid",wsT("Mở dữ liệu"),()=>openTable(b)],
      ["logs",wsT("SELECT 1000 dòng · bản nháp"),()=>queryDraft(top)],
      ["logs",wsT("COUNT · bản nháp"),()=>queryDraft("SELECT COUNT(*) FROM "+name+";")],
      ["plus",wsT("Tạo SQL"),[
        ["logs",wsT("SELECT các cột"),()=>queryDraft("SELECT "+list+"\nFROM "+name+";"),!list],
        ["plus","INSERT",()=>queryDraft("INSERT INTO "+name+" ("+list+")\nVALUES ("+cols.map(()=>"?").join(", ")+");"),!list||item[2]!=="BASE TABLE"],
        ["settings","UPDATE",()=>queryDraft("UPDATE "+name+"\nSET "+cols.map(c=>quote(c[0])+" = ?").join(",\n    ")+"\nWHERE 1 = 0;"),!list||item[2]!=="BASE TABLE"]
      ]],
      ...(item[2]==="MATERIALIZED VIEW"?[["logs",wsT("Xem định nghĩa"),()=>definition(item)]]:[]),
      ["database",wsT("Xem cấu trúc"),()=>{expanded.add(i);renderItems();return details(name,cols.map(c=>c.join("    ")).join("\n"));},!cols.length],
      ...(extra()?tableTools(item):item[2]==="BASE TABLE"?tableTools(item):[]),
      ["copy",wsT("Sao chép tên bảng"),()=>CM.copy(item[1])],
      ["restart",wsT("Làm mới danh sách"),()=>catalog()]
    ]];
  }
  function columnMenu(item,name,type){
    const table=item.slice(0,2).map(quote).join("."),col=quote(name);
    return [name,[
      ["copy",wsT("Sao chép tên cột"),()=>CM.copy(name)],
      ["copy",wsT("Sao chép kiểu dữ liệu"),()=>CM.copy(type)],
      ["plus",wsT("Chèn vào SQL"),()=>insertIdentifier(col)],
      ["grid","ORDER BY",["ASC","DESC"].map(dir=>["logs",dir,()=>queryDraft("SELECT * FROM "+table+" ORDER BY "+col+" "+dir+";")])],
      ["search",wsT("Lọc theo cột"),async()=>{
        const value=await input(wsT("Giá trị bằng · tạo bản nháp SQL"));
        if(value!==undefined)queryDraft("SELECT * FROM "+table+" WHERE "+col+" = '"+value.replaceAll("'","''")+"';");
      }]
    ]];
  }
  function redisMenu(key){
    const id=session.id;
    const read=async fn=>{
      const data=await request("browse",{id,op:"value",key,cursor:"0"});
      return fn(data);
    };
    return [key||wsT("(key trống)"),[
      ["copy",wsT("Sao chép key"),()=>CM.copy(key)],
      ["copy",wsT("Sao chép giá trị · trang đầu"),()=>read(d=>CM.copy(asText(d.value)))],
      ["logs",wsT("Xem JSON · trang đầu"),()=>read(d=>jsonView(d.value))],
      ["pulse",wsT("Xem TTL"),()=>read(d=>details("TTL",String(d.ttl)==="-1"?wsT("Không hết hạn"):String(d.ttl)==="-2"?wsT("Key không tồn tại"):d.ttl+wsT(" giây")))],
      ["restart",wsT("Tải lại giá trị"),()=>{target=key;history=[];valueCursor="0";renderItems();return loadPage();}]
    ]];
  }
  function tabMenu(tab){
    const others=space.tabs.filter(t=>!t.pinned&&t!==tab);
    const close=async list=>{
      const owner=space;
      if(await ask(wsT("Đóng ")+list.length+" tab?",wsT("Bản nháp sẽ mất. Truy vấn đang chạy không bị hủy."),[["cancel",wsT("Hủy")],["ok",wsT("Đóng"),true]])!=="ok"||owner!==space)return;
      for(const t of list)if(space.tabs.includes(t))removeTab(t);
    };
    return [tab.name,[
      ["settings",wsT("Đổi tên"),async()=>{const name=await input(wsT("Tên tab"),tab.name);if(name?.trim()){tab.name=name.trim();drawTabs();}}],
      ["copy",wsT("Nhân bản"),()=>{
        saveTab();const clone=newTab(tab.table);
        Object.assign(clone,{name:tab.name+" (copy)",snapshot:tab.snapshot,sql:tab.sql,size:tab.size,offset:tab.offset,server:tab.server,fields:tab.fields});
        activate(clone);if(tab.table)return loadPage();
      }],
      ["panel",tab.pinned?wsT("Bỏ ghim"):wsT("Ghim tab"),()=>{
        tab.pinned=!tab.pinned;space.tabs.sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned));drawTabs();
      }],
      null,["x",wsT("Đóng tab"),()=>close([tab]),tab.pinned],
      ["x",wsT("Đóng tab khác"),()=>close(others),!others.length],
      ["trash",wsT("Đóng tất cả tab chưa ghim"),()=>close(space.tabs.filter(t=>!t.pinned)),!others.length&&tab.pinned]
    ]];
  }
  CM.bind(el("sql"),()=>["SQL",[
    ["play",editor.selection()?wsT("Chạy đoạn đã chọn"):wsT("Chạy truy vấn"),execute,el("run").disabled,"Ctrl+Enter"],
    ["settings",wsT("Định dạng SQL"),()=>editor.format(),!editor.text()],
    ["logs",wsT("Bật / tắt chú thích"),()=>editor.comment()],
    null,["copy",wsT("Sao chép"),()=>CM.copy(editor.selection()||editor.text()),!editor.text(),"Ctrl+C"],
    ["plus",wsT("Dán"),async()=>editor.insert(await navigator.clipboard.readText()),false,"Ctrl+V"],
    ["down",wsT("Lưu file SQL"),()=>CM.save("sql",editor.text()),!editor.text()]
  ]]);
  const foldedKeys=new Set();
  let tree=true;
  const tools=window.createDbTools({
    state:()=>({session,active,space,live:live()}),request,ask,quote,details,draft:queryDraft,
    follow:(table,server)=>{
      const tab=newTab(table);tab.server=server;activate(tab);return loadPage();
    },reload:loadPage,save:()=>{scheduleSave();updateLock();}
  });
  function updateTransaction(){
    const pg=session?.engine==="postgres";
    for(const id of ["begin","finish","rollback"]){
      show(id,pg&&(id==="begin"?!space?.tx:!!space?.tx));
      el(id).disabled=!!(space?.locked||space?.tabs?.some(t=>t.pending)||space?.txBusy)
    }
    el("lock").disabled=!!space?.tx||!!space?.txBusy;
    show("stream",pg&&!!active?.table&&!space?.tx);
    el("stream").disabled=!!active?.pending||!!space?.txBusy
  }
  for(const op of ["begin","finish","rollback","stream"])el(op).onclick=async()=>{
    const owner=space,id=session.id,source=active?.table;
    const prompt=op==="stream"?wsT("Xuất tất cả dòng và cột của bảng, bỏ qua bộ lọc. Chỉ mở CSV từ nguồn tin cậy.")+" "+source?.slice(0,2).join("."):wsT("Áp dụng cho tất cả tab SQL của kết nối này.")+" "+session.name;
    if(!await UI.confirm(ask,el(op).textContent,prompt)||space!==owner||session.id!==id||owner.txBusy||owner.tabs.some(t=>t.pending))return;
    owner.txBusy=true;updateTransaction();
    try{
      const result=await request("browse",{id,op:op==="stream"?"export_table":op,schema:source?.[0],table:source?.[1]});
      if(op!=="stream")owner.tx=op==="begin";
      if(op==="stream"&&result&&owner===space)message("CSV · "+result+" B")
    }catch(e){CM.error(e)}finally{owner.txBusy=false;if(owner===space)updateTransaction()}
  }
  function updateLock(){
    updateTransaction();
    if(!space)return;
    el("lock").classList.toggle("active",!!space.locked);
    el("lock").textContent=space.locked?wsT("🔒 Chỉ đọc"):wsT("Bật chỉ đọc");
    el("run").disabled=!!active?.pending||!!space.locked;
  }
  el("lock").onclick=()=>tools.lock().catch(CM.error);
  el("cancel").onclick=async()=>{
    const tab=active;
    if(!tab?.pending)return;
    try{
      await request("cancel",{job:tab.job});
      if(tab===active&&tab.pending)message(wsT("Đã gửi yêu cầu hủy, đang chờ máy chủ…"));
    }catch(e){CM.error(e);}
  };
  function tableTools(table){
    if(extra())return [
      ["logs",wsT("Xem index"),()=>indexes(table),table[2]==="VIEW"],
      ...(!mongo()?[["database",wsT("Xem DDL"),()=>definition([table[0],table[1],table[2]==="VIEW"?"VIEW":"TABLE",table[1]])]]:[])
    ];
    return [
      ["grid",wsT("Sơ đồ quan hệ"),()=>tools.diagram(table)],
      ["logs",wsT("Tạo DDL · bản nháp"),()=>tools.ddl(table)],
      ["database",wsT("So sánh với kết nối khác"),()=>tools.compare(table)]
    ];
  }
  el("tools").onclick=e=>{
    const r=e.currentTarget.getBoundingClientRect();
    if(redis){
      tree=!tree;el("tools").textContent=tree?wsT("Danh sách"):wsT("Cây key");renderItems();return;
    }
    if(extra()){
      CM.open({clientX:r.left,clientY:r.bottom},wsT("Database"),[
        ...(active.table?tableTools(active.table):[]),
        ...(mongo()?[["search",wsT("Truy vấn JSON"),mongoQuery,!active.table]]:[["logs",wsT("Lịch sử SQL"),queryHistory]]),
        ["restart",wsT("Làm mới danh sách"),()=>catalog()]
      ]);return;
    }
    CM.open({clientX:r.left,clientY:r.bottom},wsT("Database"),[
      ["pulse",wsT("Phiên, khóa và truy vấn đang chạy"),tools.monitor],
      ["logs",wsT("Kế hoạch truy vấn ước tính"),()=>{
        const sql=editor.query();
        if(!sql.trim())throw Error(wsT("Nhập SQL trước."));
        return runTab({op:"plan",sql});
      },!!active.table||space.locked||active.pending],
      ...(active.table?.[2]==="BASE TABLE"?tableTools(active.table):[]),
      ["logs",wsT("Lịch sử SQL"),queryHistory]
    ]);
  };
  function keyFolder(item,nodes,seen,button){
    if(!tree)return false;
    const parts=item.split(":");
    let prefix="";
    for(let depth=0;depth<Math.min(parts.length-1,30);depth++){
      prefix+=parts[depth]+":";
      const path=prefix;
      if(!seen.has(path)){
        seen.add(path);
        const folder=document.createElement("button");folder.className="redis-folder";
        folder.style.paddingLeft=(6+depth*13)+"px";
        folder.textContent=(foldedKeys.has(path)?"▸ ":"▾ ")+parts[depth]+":";
        folder.title=path;
        folder.onclick=()=>{if(!foldedKeys.delete(path))foldedKeys.add(path);renderItems();};
        nodes.append(folder);
      }
      if(foldedKeys.has(path))return true;
    }
    button.style.paddingLeft=(6+Math.min(30,parts.length-1)*13)+"px";
    return false;
  }
  let databases=[],pgSchemas=[],dbFolded=false,switching=false;
  const allPg=()=>session?.engine==="postgres"&&session.showAll;
  const rootOf=p=>p.parentId||p.id;
  async function chooseDatabase(name){
    if(switching)return;
    if(name===session.database){dbFolded=!dbFolded;renderItems();return}
    const owner=session;
    switching=true;renderItems();
    try{
      const id=await switchPg(owner,name);
      if(session===owner&&!page.hidden){
        await open(id,databases);
        el("items").querySelector(".ex-db-active")?.scrollIntoView({block:"nearest"});
      }
    }catch(e){CM.error(e)}
    finally{switching=false;if(session===owner||allPg())renderItems()}
  }
  async function refreshDatabases(){
    const owner=session;
    try{
      const entries=await request("pg_databases",{id:rootOf(owner)});
      if(session!==owner)return;
      databases=entries;renderItems();
    }catch(e){if(session===owner)CM.error(e)}
  }
  function needsExpansion(){
    return (allPg()&&dbFolded)||((collapsed.size>0||closedGroups.size>0)&&items.some(item=>collapsed.has(item[0])||closedGroups.has(groupKey(item))));
  }
  function renderItems(){
    const toggleAll=el("toggle-all"),open=!redis&&needsExpansion();
    toggleAll.disabled=switching||(!allPg()&&!items.length);
    toggleAll.title=(open?wsT("Mở tất cả schema và nhóm bảng"):wsT("Thu gọn tất cả"))+(allPg()?" · "+session.database:"");
    toggleAll.setAttribute("aria-label",toggleAll.title);
    toggleAll.innerHTML='<svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M2 9h16v2H2z '+(open?"M5 7l5-5 5 5z M5 13l5 5 5-5z":"M5 2l5 5 5-5z M5 18l5-5 5 5z")+'"/></svg>';
    let schema=null,previousGroup=null;
    const counts=new Map(),seen=new Set();
    const f=el("search").value.toLowerCase();
    const nodes=document.createDocumentFragment();
    let total=0;
    const matches=item=>!f||(allPg()&&session.database.toLowerCase().includes(f))||[item[0]+"."+item[1],item[2],wsT(groups.get(item[2])),item[4]].join(" ").toLowerCase().includes(f);
    if(!redis)for(const item of items)if(matches(item)){
      const k=groupKey(item);counts.set(k,(counts.get(k)||0)+1);
    }
    items.forEach((item,i)=>{
      if(!redis&&!matches(item))return;
      if(!redis&&schema!==item[0]){
        schema=item[0];const name=schema;
        const h=document.createElement("button");h.className="ex-schema";
        h.textContent=(collapsed.has(name)?"▸ ":"▾ ")+name;
        h.onclick=()=>{if(collapsed.has(name))collapsed.delete(name);else collapsed.add(name);renderItems();};
        nodes.append(h);
      }
      total++;
      if(!redis&&collapsed.has(schema))return;
      const button=document.createElement("button");
      if(!redis){
        const key=groupKey(item);
        if(previousGroup!==key){
          previousGroup=key;
          const g=document.createElement("button");g.className="ex-group";
          g.textContent=(closedGroups.has(key)?"▸ ":"▾ ")+(wsT(groups.get(item[2]))||item[2])+" ("+counts.get(key)+")";
          g.onclick=()=>{if(!closedGroups.delete(key))closedGroups.add(key);renderItems();};
          nodes.append(g);
        }
        if(closedGroups.has(key))return;
        if(metadata(item)){
          button.dataset.i=i;button.className="ex-meta";
          button.title=describe(item)+wsT(" · Nhấp đúp để xem chi tiết");
          button.innerHTML="<span>"+({EVENT:"◷",INDEX:"I",FUNCTION:"ƒ",PROCEDURE:"P",TRIGGER:"↯",SEQUENCE:"#",SYNONYM:"↗"})[item[2]]+"</span>"+esc(describe(item));
          CM.bind(button,()=>objectMenu(item));nodes.append(button);return;
        }
      }
      if(redis&&keyFolder(item,nodes,seen,button))return;
      button.dataset.i=i;button.classList.toggle("picked",redis?target===item:sameTable(target,item));
      button.title=redis?String(item):item[0]+"."+item[1];
      CM.bind(button,()=>redis?redisMenu(item):tableMenu(item,i,button));
      if(!redis){
        const toggle=document.createElement("button");toggle.className="ex-toggle";toggle.textContent=expanded.has(i)?"▾":"▸";
        toggle.title=wsT("Hiện cột");toggle.onclick=()=>{if(expanded.has(i))expanded.delete(i);else expanded.add(i);renderItems();};
        const line=document.createElement("div");line.className="ex-object";if(!mongo())line.append(toggle);line.append(button);nodes.append(line);
        button.title+=mongo()?wsT(" · Nhấp đúp để mở document"):wsT(" · Nhấp đúp để mở dữ liệu · Ctrl + nhấp để chèn vào SQL");
      }else nodes.append(button);
      button.innerHTML="<span>"+(redis?"#":item[2].includes("VIEW")?"◇":"▦")+"</span>"+esc(redis?(tree?item.split(":").slice(Math.min(30,item.split(":").length-1)).join(":")||item:item)||wsT("(key trống)"):item[1]);
      if(!redis&&expanded.has(i)){
        for(const [name,type] of columns.get(JSON.stringify(item.slice(0,2)))||[]){
          const col=document.createElement("button");col.className="ex-column";
          col.innerHTML=esc(name)+" <small>"+esc(type)+"</small>";
          CM.bind(col,()=>columnMenu(item,name,type));
          col.title=wsT("Chèn ")+name+wsT(" vào SQL");col.onclick=()=>insertIdentifier(quote(name));nodes.append(col);
        }
      }
    });
    if(allPg()){
      const populated=new Set(items.map(item=>item[0]));
      for(const name of pgSchemas){
        if(populated.has(name)||f&&!name.toLowerCase().includes(f)&&!session.database.toLowerCase().includes(f))continue;
        const entry=document.createElement("button");entry.className="ex-schema";
        entry.textContent=name+wsT(" · Trống");entry.disabled=true;nodes.append(entry);
      }
      const tree=document.createDocumentFragment();
      for(const db of databases){
        const current=db.name===session.database;
        if(f&&!db.name.toLowerCase().includes(f)&&!(current&&total))continue;
        const b=document.createElement("button");
        b.className="ex-db"+(current?" ex-db-active":"");
        b.textContent=(current&&!dbFolded?"▾ ":"▸ ")+db.name+(db.allowed?"":wsT(" · Thiếu CONNECT"));
        b.title=b.textContent;b.disabled=!db.allowed||switching;
        b.onclick=()=>chooseDatabase(db.name);tree.append(b);
        if(current&&!dbFolded){
          const branch=document.createElement("div");branch.className="ex-db-branch";
          branch.append(nodes);
          if(!branch.childNodes.length)branch.textContent=wsT("Không có đối tượng hiển thị.");
          tree.append(branch);
        }
      }
      el("items").replaceChildren(tree);
    }else el("items").replaceChildren(nodes);
    el("total").textContent=(allPg()?databases.length+" database · ":"")+total+(redis?" key":wsT(" đối tượng"));
    show("more",redis&&cursor!=="0");
  }
  function insertIdentifier(name){
    if(mode!=="console")activate(space.lastQuery||newTab());
    editor.insert(name);
  }
  const sameTable=(a,b)=>a&&a[0]===b[0]&&a[1]===b[1];
  function releaseInactive(){
    if(!window.releaseInactiveResults?.())return;
    for(const owner of spaces.values())for(const tab of owner.tabs){
      if(tab!==active&&!tab.pending&&tab.data&&Date.now()-(tab.lastSeen||Date.now())>600000){
        tab.data=null;tab.fields=null;tab.error=wsT("Đã giải phóng kết quả. Chạy lại để tải dữ liệu.")
      }
    }
  }
  setInterval(releaseInactive,60000);
  function saveTab(){
    if(active)active.lastSeen=Date.now();
    if(!active)return;
    if(!active.table&&!mongo())active.snapshot=editor.capture();
    active.top=el("grid").scrollTop;active.left=el("grid").scrollLeft;
    active.index=el("set").selectedIndex;
    active.offset=offset;active.size=size();
  }
  function drawTabs(){
    scheduleSave();
    el("strip").replaceChildren(...space.tabs.map(tab=>{
      const box=document.createElement("div"),button=document.createElement("button"),x=document.createElement("button");
      box.className="ex-tab"+(active===tab?" active":"");
      CM.bind(box,()=>tabMenu(tab));
      button.textContent=(tab.pinned?"★ ":"")+(tab.pending?"… ":tab.error?"! ":tab.table?"▦ ":"")+tab.name;
      button.title=tab.name;button.setAttribute("aria-pressed",String(active===tab));
      button.onclick=()=>activate(tab);
      x.textContent="×";x.className="ex-close";x.title=wsT("Đóng ")+tab.name;x.setAttribute("aria-label",x.title);
      x.disabled=!!tab.pinned;x.onclick=()=>removeTab(tab);
      box.onmousedown=e=>{if(e.button===1)e.preventDefault();};
      box.onauxclick=e=>{if(e.button===1&&!tab.pinned)removeTab(tab);};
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
    const tab={table,name:table?table.slice(0,2).join("."):mongo()?wsT("Collections"):wsT("Query ")+(++space.count),offset:0,size:50,index:0};
    space.tabs.push(tab);
    return tab;
  }
  function activate(tab){
    if(active===tab){if(!tab.table)editor.focus();return;}
    saveTab();active=space.active=tab;
    target=tab.table;mode=target?"table":"console";
    offset=tab.offset;el("size").value=tab.size;
    show("editor",!target&&!mongo());
    if(!target&&!mongo()){
      space.lastQuery=tab;
      editor.restore(session.engine,tab.snapshot,tab.sql);
      editor.schema(items.filter(t=>!metadata(t)),columnRows);editor.focus();
    }
    drawTabs();renderItems();paint(tab);
  }
  function paint(tab){
    reset();
    if(mongo()&&!tab.table){el("title").textContent=wsT("Collections");message(wsT("Nhấp đúp collection để xem document."));return;}
    el("title").textContent=tab.table?tab.name:wsT("Kết quả · ")+tab.name;
    show("reload",!!tab.table);
    if(tab.table){
      const opts=tab.server||{},btn=el("server"),parts=[];
      if(mongo()&&Object.keys(opts).length)parts.push("JSON");
      if(opts.links)parts.push("FK · "+opts.links.map(p=>p[0]).join(", "));
      if(opts.filterColumn)parts.push(opts.filterColumn+" "+opts.operator);
      if(opts.sortColumn)parts.push(opts.sortColumn+(opts.descending?" ↓":" ↑"));
      btn.textContent=parts.length?"Server · "+parts.join(" · "):wsT("Lọc trên server");
      if(mongo())btn.textContent=parts.length?wsT("Truy vấn JSON ●"):wsT("Truy vấn JSON");
      btn.title=btn.textContent;btn.classList.toggle("active",!!parts.length);
      btn.disabled=!!tab.pending;
      show("server",!!tab.fields?.length||!!parts.length);
    }
    show("cancel",!!tab.pending&&!extra());updateLock();
    if(tab.pending)return message(wsT("Đang tải…"));
    if(tab.error){
      const pre=document.createElement("pre");pre.className="ex-error";pre.textContent=tab.error;
      el("grid").append(pre);message(wsT("Không hoàn tất được yêu cầu."));
    }else if(tab.data&&tab.plan){
      const pre=document.createElement("pre"),lines=[];
      for(const set of tab.data.sets||[]){
        for(const row of set.rows){
          const raw=String(row[0]??"");
          if(session.engine==="sqlserver"){
            const xml=new DOMParser().parseFromString(raw,"application/xml");
            for(const op of xml.getElementsByTagNameNS("*","RelOp")){
              let depth=0;
              for(let p=op.parentElement;p;p=p.parentElement)if(p.localName==="RelOp")depth++;
              lines.push("  ".repeat(depth)+op.getAttribute("PhysicalOp")+" · "+op.getAttribute("EstimateRows")+wsT(" dòng · cost ")+op.getAttribute("EstimatedTotalSubtreeCost"));
            }
            lines.push("",raw.replaceAll("><",">\n<"));
          }else lines.push(raw);
        }
        if(set.cut)lines.push(wsT("… Kế hoạch bị giới hạn."));
      }
      pre.textContent=lines.join("\n");el("grid").append(pre);
      message(wsT("Kế hoạch ước tính · kết nối riêng · ")+tab.elapsed+" ms");
    }else if(tab.data){
      elapsed=tab.elapsed;sqlResult(tab.data,tab.index);
    }else message(tab.table?wsT("Tab đã khôi phục · Bấm Tải lại để xem dữ liệu."):wsT("Ctrl + Enter để chạy SQL · Nhấp đúp vào bảng để mở dữ liệu."));
    el("grid").scrollTo(tab.left||0,tab.top||0);
  }
  async function runTab(input){
    if(space.txBusy)return;
    const ownerSession=session.id,owner=space,tab=active,seq=(tab.seq||0)+1,start=performance.now();
    Object.assign(tab,{seq,plan:input.op==="plan",job:crypto.randomUUID(),pending:true,error:null,data:null});
    drawTabs();paint(tab);
    try{
      const data=await request("browse",{...input,job:tab.job,id:session.id});
      if(tab.seq===seq)tab.data=data;
    }catch(error){if(tab.seq===seq)tab.error=error.message||String(error);}
    if(tab.seq!==seq)return;
    Object.assign(tab,{pending:false,elapsed:Math.round(performance.now()-start),index:0,left:0,top:0});
    if(input.op==="page"&&tab.data?.sets?.[0])tab.fields=tab.data.sets[0].columns;
    if(input.op==="query"){
      const entries=owner.history??=[];
      entries.unshift({sql:input.sql,time:new Date().toLocaleString(wsT("vi-VN")),elapsed:tab.elapsed,failed:!!tab.error});
      if(entries.length>50)entries.pop();
      let budget=2000000;
      for(let i=0;i<entries.length;i++)if((budget-=entries[i].sql.length)<0){entries.length=i;break;}
    }
    if(space?.tabs.includes(tab))drawTabs();
    else if(owner.remember&&input.op==="query"&&spaces.get(ownerSession)===owner){
      const data={index:owner.tabs.indexOf(owner.active),count:owner.count,locked:!!owner.locked,remember:true,history:owner.history,
        tabs:owner.tabs.map(t=>({name:t.name,pinned:!!t.pinned,table:t.table,size:t.size,offset:t.server?0:t.offset,sql:t.table?"":t.snapshot?.state.doc.toString()??t.sql??""}))};
      saving=saving.then(()=>request("drafts",{key:owner.key,data})).catch(CM.error);
    }
    if(tab===active)paint(tab);
  }
  function catalog(more=false){
    if(redis&&!more){items=[];target=null;cursor="0";offset=0;renderItems();reset();el("title").textContent=wsT("Giá trị");}
    const term=el("search").value;
    const pattern=term&& !/[*?\[]/.test(term)?"*"+term+"*":term||"*";
    return fetchData(redis?{op:"keys",cursor,pattern}:{op:"catalog"},data=>{
      if(redis){
        cursor=data.cursor;items=[...new Set([...items,...data.keys.filter(k=>typeof k==="string")])].sort();
      }else{
        items=data.sets[0]?.rows||[];
        if(mongo()){renderItems();if(!target)message(wsT("Nhấp đúp collection để xem document."));return;}
        const current=token;columnRows=[];
        columns.clear();expanded.clear();editor.schema(items.filter(t=>!metadata(t)),[]);
        request("browse",{op:"objects",id:session.id}).then(result=>{
          if(token!==current)return;
          const set=result.sets[0];
          const schemas=new Intl.Collator(undefined,{numeric:true});
          items=items.concat(set?.rows||[]).sort((a,b)=>schemas.compare(a[0],b[0])||
            (a[0]===b[0]?0:a[0]<b[0]?-1:1)||order.indexOf(a[2])-order.indexOf(b[2])||schemas.compare(a[1],b[1]));
          expanded.clear();
          editor.schema(items.filter(t=>!metadata(t)),columnRows);renderItems();
          if(set?.cut)message(wsT("Danh sách đối tượng bị giới hạn."));
        }).catch(error=>{if(token===current)CM.error(error);});
        request("browse",{op:"columns",id:session.id}).then(result=>{
          if(token!==current)return;
          const rows=result.sets[0]?.rows||[];
          columns.clear();
          for(const [s,t,name,type] of rows){
            const k=JSON.stringify([s,t]);
            if(!columns.has(k))columns.set(k,[]);
            columns.get(k).push([name,type]);
          }
          columnRows=rows;editor.schema(items.filter(t=>!metadata(t)),rows);renderItems();
        }).catch(()=>{if(token===current)el("total").textContent=(wsT("Không lấy được danh sách cột. Gợi ý bảng vẫn hoạt động."));});
      }
      renderItems();
      if(redis)message(items.length?wsT("Chọn ")+(redis?"key":wsT("bảng"))+wsT(" để xem dữ liệu."):cursor!=="0"?wsT("Chưa thấy key ở đợt này. Bấm Tải thêm."):wsT("Không tìm thấy dữ liệu."));
    });
  }
  function grid(columns,rows,base=0,cut=false){
    const root=el("grid");root.replaceChildren();
    const table=document.createElement("table");
    const head=table.createTHead().insertRow();
    for(const col of ["#",...columns]){
      const th=document.createElement("th");th.textContent=col||wsT("(ẩn danh)");head.append(th);
    }
    const body=table.createTBody();
    root.onscroll=null;
    const key=JSON.stringify([session.id,redis?"redis":active?.table||active?.name,columns]);
    const widths=widthCache.get(key)||[];
    if(widthCache.size>=100)widthCache.delete(widthCache.keys().next().value);
    widthCache.set(key,widths);
    const source=active?.table;
    const actions=!extra()&&source?.[2]==="BASE TABLE"?(row,j)=>[
      ["database",wsT("Mở dòng liên kết · FK"),()=>tools.related(source,columns,row,j)],
      ["settings",wsT("Sửa ô trong database…"),()=>tools.edit(source,columns,row,j),!!space.locked],null
    ]:null;
    root.append(table);root.scrollTop=root.scrollLeft=0;
    window.DbResults.attach(table,columns,rows,cut,{base,ask,input,jsonView,message,widths,actions,server:!mongo()&&!redis&&mode==="table"?serverOptions:null});
    if(!rows.length){const p=document.createElement("p");p.textContent=wsT("Không có dòng nào.");root.append(p);}
  }
  function showSet(){
    const data=sets[Number(el("set").value)||0];if(!data)return;
    grid(data.columns,data.rows,mode==="table"?offset:0,data.cut);
    const n=data.rows.length;
    if(mode==="table"){
      show("size",true);show("prev",true);show("next",true);
      el("prev").disabled=!offset;el("next").disabled=!data.cut||n!==size();
    }
    const count=mode==="table"&&n?(wsT("Dòng ")+(offset+1)+"–"+(offset+n)):n+wsT(" dòng");
    message(count+" · "+elapsed+" ms"+(data.cut?(mode==="console"?wsT(" · Kết quả bị giới hạn"):wsT(" · Có thêm dữ liệu")):""));
  }
  function sqlResult(data,index){
    sets=data.sets||[];
    if(!sets.length){message(wsT("Đã chạy · ")+Math.max(0,data.affected||0)+wsT(" dòng ảnh hưởng · ")+elapsed+" ms");return;}
    el("set").replaceChildren(...sets.map((_,i)=>new Option(wsT("Kết quả ")+(i+1),i)));
    el("set").selectedIndex=Math.max(0,index);
    show("set",sets.length>1);showSet();
  }
  let history=[],valueCursor="0",nextCursor="0";
  // Preserve number literals (including 64-bit IDs), escapes and duplicate keys.
  function formatJson(raw,compact){
    let depth=0,previous="";
    const newline=()=>compact?"":"\n"+"  ".repeat(Math.min(depth,40));
    return raw.replace(/"(?:\\.|[^"\\])*"|\s+|[^\s]/g,token=>{
      if(/^\s/.test(token))return "";
      let prefix="";
      if(token==="}"||token==="]"){
        depth--;
        if(previous!=="{"&&previous!=="[")prefix=newline();
      }else if(["{","[",","].includes(previous))prefix=newline();
      if(token==="{"||token==="[")depth++;
      previous=token;
      return prefix+token+(token===":"&&!compact?" ":"");
    });
  }
  function redisResult(data){
    const {kind,ttl,count,value}=data;
    nextCursor=data.cursor;
    el("title").textContent=kind+" · "+(target||wsT("(key trống)"));
    const time=ttl==="-1"?wsT("Không hết hạn"):"TTL "+ttl+" s";
    message(count+(kind==="string"?" byte":wsT(" phần tử"))+" · "+time+" · "+elapsed+" ms"+(kind==="string"&&Number(count)>1048576?wsT(" · Hiển thị 1 MiB đầu"):""));
    const format=el("format");
    show("format",true);
    format.value="auto";
    format.onchange=()=>{
      const root=el("grid");root.replaceChildren();show("output",false);
      for(const id of ["copy","export","print"])el(id).onclick=null;
      if(kind!=="string"&&format.value==="auto"){
        if(["hash","zset"].includes(kind)){
          const pairs=[];for(let i=0;i<value.length;i+=2)pairs.push(value.slice(i,i+2));
          grid(kind==="hash"?["Field","Value"]:["Member","Score"],pairs);
        }else if(kind==="stream")grid(["ID","Fields"],value);
        else grid(["Value"],value.map(v=>[v]),kind==="list"?Number(valueCursor):0);
        return;
      }
      const raw=typeof value==="string"?value:JSON.stringify(value);
      const pre=document.createElement("pre");
      let result=raw;
      try{
        switch(format.value){
          case "raw":break;
          case "base64":result=new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0)));break;
          case "url":result=decodeURIComponent(raw);break;
          default:
            JSON.parse(raw);
            result=formatJson(raw,format.value==="compact");
        }
      }catch{
        if(format.value!=="auto")result=wsT("Không thể định dạng. Dữ liệu gốc được giữ bên dưới.\n\n")+raw;
      }
      pre.textContent=result;
      CM.bind(pre,()=>redisMenu(target));
      root.append(pre);
    };
    format.onchange();
    show("next",nextCursor!=="0");show("prev",history.length>0);
    el("next").disabled=el("prev").disabled=false;
  }
  async function serverOptions(initial,value){
    const tab=active;
    if(!tab?.table||tab.pending)return;
    const current=tab.server||{};
    const fields=tab.fields||columns.get(JSON.stringify(tab.table.slice(0,2)))?.map(c=>c[0])||[];
    const box=document.createElement("div");box.className="server-form";
    function control(label,options,selected){
      const input=document.createElement(options?"select":"input");
      if(options)for(const [id,text] of options)input.add(new Option(text,id));
      if(selected!==undefined)input.value=selected;
      input.setAttribute("aria-label",label);box.append(label,input);return input;
    }
    const list=fields.map(c=>[c,c]);
    const field=control(wsT("Cột lọc"),[["",wsT("Không lọc")],...list],initial??current.filterColumn);
    const ops=control(wsT("Điều kiện"),[["contains",wsT("Chứa")],...["=","<>",">",">=","<","<="].map(op=>[op,op]),["null","IS NULL"],["notnull","IS NOT NULL"]],initial?(value===null?"null":"="):current.operator);
    const val=control(wsT("Giá trị"),null,initial?(value==null?"":asText(value)):current.value||"");
    const sort=control(wsT("Sắp xếp"),[["",wsT("Mặc định")],...list],current.sortColumn??initial);
    const dir=control(wsT("Thứ tự"),[["asc",wsT("Tăng dần")],["desc",wsT("Giảm dần")]],current.descending?"desc":"asc");
    function sync(){
      ops.disabled=!field.value;val.disabled=!field.value||["null","notnull"].includes(ops.value);
      dir.disabled=!sort.value;
    }
    field.onchange=ops.onchange=sort.onchange=sync;sync();
    const hint=document.createElement("small");
    hint.textContent=wsT("Áp dụng cho toàn bộ bảng hoặc view trước khi chia trang. Thay đổi sẽ tải lại từ trang đầu.");
    box.append(hint);
    const choice=await ask(wsT("Lọc và sắp xếp trên server"),box,[["cancel",wsT("Hủy")],["reset",wsT("Đặt lại")],["ok",wsT("Áp dụng"),true]]);
    if(tab!==active||!["ok","reset"].includes(choice))return;
    const options={};
    if(choice==="ok"){
      if(current.links)options.links=current.links;
      if(field.value)Object.assign(options,{filterColumn:field.value,operator:ops.value,value:val.disabled?"":val.value});
      if(sort.value)Object.assign(options,{sortColumn:sort.value,descending:dir.value==="desc"});
    }
    tab.server=options;offset=tab.offset=0;
    await loadPage();
  }
  el("server").onclick=()=>(mongo()?mongoQuery():serverOptions()).catch(CM.error);
  async function queryHistory(){
    const owner=space,entries=owner.history||[];
    const box=document.createElement("div");box.className="query-history";
    const search=document.createElement("input"),list=document.createElement("div");
    search.placeholder=wsT("Tìm trong lịch sử SQL của kết nối…");
    const remember=document.createElement("input"),label=document.createElement("label");
    remember.type="checkbox";remember.checked=!!owner.remember;remember.style.width="auto";
    remember.onchange=()=>{owner.remember=remember.checked;scheduleSave();};
    label.append(remember,wsT(" Lưu lịch sử mã hóa trên máy khi thoát (SQL có thể chứa dữ liệu nhạy cảm)"));
    box.append(search,label,wsT("Tối đa 50 lệnh gần nhất. Chọn để mở bản nháp."),list);
    let chosen;
    function render(){
      list.replaceChildren();
      for(const entry of entries){
        if(!entry.sql.toLowerCase().includes(search.value.toLowerCase()))continue;
        const button=document.createElement("button"),meta=document.createElement("small");
        meta.textContent=entry.time+" · "+entry.elapsed+" ms · "+(entry.failed?wsT("Lỗi"):wsT("Thành công"));
        button.append(meta,entry.sql.slice(0,300)+(entry.sql.length>300?"…":""));
        button.onclick=()=>{chosen=entry.sql;box.closest("dialog").close("open");};
        list.append(button);
      }
      if(!list.childElementCount)list.textContent=wsT("Không có truy vấn phù hợp.");
    }
    search.oninput=render;render();
    const choice=await ask(wsT("Lịch sử SQL"),box,[["clear",wsT("Xóa lịch sử")],["cancel",wsT("Đóng"),true]]);
    box.replaceChildren();
    if(owner!==space)return;
    if(choice==="clear"){owner.history=[];scheduleSave();}
    if(choice==="open"&&chosen)queryDraft(chosen);
  }
  el("history").onclick=()=>queryHistory().catch(CM.error);
  function loadPage(){
    if(target===null)return;
    reset();show("reload",true);
    if(redis){
      el("title").textContent=target;
      return fetchData({op:"value",key:target,cursor:valueCursor},redisResult);
    }
    const [schema,table,kind]=target;
    el("title").textContent=schema+"."+table;
    return runTab({...active.server,op:"page",schema,table,kind,offset,size:size()});
  }
  async function execute(){
    if(!session||redis||mongo()||mode!=="console"||el("run").disabled)return;
    const sql=editor.query();
    if(!sql){message(wsT("Nhập câu lệnh SQL trước."));return;}
    editor.focus();await runTab({op:"query",sql,limit:Number(el("limit").value)});
  }
  async function open(id,known=null){
    close();session=live().find(x=>x.profile.id===id)?.profile;
    if(!session)return;
    const env=localStorage.getItem("db.env."+rootOf(session))||"";
    el("engine").dataset.env=env;
    dbFolded=allPg()&&!known;pgSchemas=[];
    databases=allPg()?(known||[{name:session.database,allowed:true}]):[];
    if(allPg()&&!known)void refreshDatabases();
    redis=session.engine==="redis";foldedKeys.clear();show("lock",!redis&&!mongo());show("new",!mongo());el("tools").textContent=redis?(tree?wsT("Danh sách"):wsT("Cây key")):wsT("Công cụ ▾");
    page.classList.add("browsing");document.getElementById("explorer").hidden=false;
    el("session").replaceChildren(...live().filter(x=>!x.profile.parentId||x.profile.id===id).map(x=>new Option(label(x.profile),x.profile.id)));
    el("session").value=id;el("disconnect").title=wsT("Ngắt toàn bộ kết nối ")+(live().find(x=>x.profile.id===rootOf(session))?.profile.name||session.name);el("heading").textContent=redis?"Redis keys":wsT("Database Explorer");
    el("engine").textContent=extra()?({oracle:"Oracle",mongodb:"MongoDB",mysql:"MySQL"})[session.engine]:redis?"Redis":session.engine==="sqlserver"?"SQL Server":"PostgreSQL";
    if(env)el("engine").textContent+=" · "+env;
    updateTransaction();
    expanded.clear();collapsed.clear();closedGroups.clear();columns.clear();
    columnRows=[];mode="table";target=null;
    el("search").value="";el("search").placeholder=redis?wsT("Tên key hoặc user:*"):mongo()?wsT("Tìm collection…"):wsT("Tìm schema, bảng, hàm…");
    if(allPg())el("search").placeholder=wsT("Tìm database, schema, bảng…");
    reset();show("tabs",!redis);show("find",redis);show("editor",false);show("tree-actions",!redis);
    if(!redis){
      const profile=session;
      const restored=spaces.get(id)||await restore(profile);
      if(session!==profile)return;
      await request("browse",{op:"lock",id,enabled:!!restored.locked});
      if(session!==profile)return;
      space=restored;space.mongo=mongo();
      spaces.set(id,space);activate(space.active||newTab());
    }
    if(allPg()){
      const owner=session;
      request("pg_schemas",{id}).then(names=>{if(session===owner){pgSchemas=names;renderItems()}}).catch(CM.error);
    }
    await catalog();
  }
  el("session").onchange=()=>open(el("session").value);
  el("add").onclick=()=>document.getElementById("db-new").click();
  el("disconnect").onclick=()=>disconnect(rootOf(session));
  el("back").onclick=()=>select(live().find(x=>x.profile.id===rootOf(session))?.profile||session);
  el("refresh").onclick=()=>{if(allPg())void refreshDatabases();return catalog()};
  function expandAll(open){
    expanded.clear();collapsed.clear();closedGroups.clear();
    dbFolded=allPg()&&!open;
    if(!open&&!allPg())items.forEach(item=>collapsed.add(item[0]));
    renderItems();
    if(allPg())el("items").querySelector(".ex-db-active")?.scrollIntoView({block:"start"});
    else el("items").scrollTop=0;
  }
  el("toggle-all").onclick=()=>expandAll(needsExpansion());
  el("filter").onsubmit=e=>{e.preventDefault();if(redis)catalog();else renderItems();};
  el("search").oninput=()=>{if(!redis){if(allPg())dbFolded=false;collapsed.clear();closedGroups.clear();renderItems();}};
  el("more").onclick=()=>catalog(true);
  el("items").onclick=e=>{
    const b=e.target.closest("button[data-i]");if(!b)return;
    if(e.ctrlKey&&!redis&&!mongo()){insertIdentifier(items[Number(b.dataset.i)].slice(0,2).map(quote).join("."));return;}
    if(!redis){
      el("items").querySelector(".picked")?.classList.remove("picked");b.classList.add("picked");
      return;
    }
    target=items[Number(b.dataset.i)];offset=0;history=[];valueCursor="0";
    renderItems();loadPage();
  };
  function openTable(b){
    const item=items[Number(b.dataset.i)];
    if(metadata(item))return definition(item).catch(CM.error);
    const found=space.tabs.find(t=>!t.server?.links&&sameTable(t.table,item));
    if(mongo()&&!found&&!active.table){
      active.table=item.slice(0,3);active.name=item[1];target=active.table;mode="table";offset=0;drawTabs();
    }else activate(found||newTab(item.slice(0,3)));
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
    if(space&&!mongo()&&e.ctrlKey&&e.altKey&&e.code==="KeyQ"){e.preventDefault();activate(newTab());}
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
  async function forget(id,deleted=false,profile){
    if(session?.id===id)close();
    spaces.delete(id);
    await saving;
    if(deleted&&profile?.engine!=="redis")await request("drafts",{key:draftKey(profile),data:null});
  }
  return {open,close,forget};
};
