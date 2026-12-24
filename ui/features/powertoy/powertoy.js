"use strict";
(()=>{
  const root=document.getElementById("helper-power");
  if(!root||window.workspaceNoteId)return;
  const translate=value=>window.wsT?.(value)??value;
  const names=["Alt+Tab per monitor","Always On Top","Color Picker","Screen Ruler","Screen Shot","Find My Mouse","Keyboard Manager"];
  const descriptions=[
    "Chuyển cửa sổ trên màn hình chứa chuột. Giữ phím bổ trợ và nhấn phím tắt nhiều lần.",
    "Ghim hoặc bỏ ghim cửa sổ hiện tại.",
    "Nhấp vào điểm cần lấy màu để sao chép mã.",
    "Ctrl + 1–6 · Vùng, hai chiều, ngang, dọc, tròn, elip. U đổi đơn vị.",
    "Kéo chọn vùng, chú thích rồi nhấn Ctrl + C hoặc Ctrl + S.",
    "Nhấp chuột để kết thúc hiệu ứng.",
    "Chọn một phím nguồn rồi đặt phím hoặc tổ hợp thay thế."
  ];
  const defaults=[[9,1],[84,10],[67,12],[82,10],[83,9],[70,12]];
  const storage="workspace-power-v1";
  let cfg={tools:defaults.map(([key,mods])=>({key,mods,on:false})),keyboard:false,rows:[],format:"HEX",mouse:""};
  try{const saved=JSON.parse(localStorage.getItem(storage));if(saved?.tools?.length>=6)cfg=saved;}catch{}
  let settings={unit:"px",cmPerPx:0.02645833,radius:85,stroke:2,shade:65,tint:0,spotShape:"circle",spotFill:"#ffffff",...cfg.visual};
  cfg.visual=settings;
  const labels={8:"Backspace",9:"Tab",13:"Enter",16:"Shift",17:"Ctrl",18:"Alt",19:"Pause",20:"Caps",27:"Esc",32:"Space",33:"PgUp",34:"PgDn",35:"End",36:"Home",37:"←",38:"↑",39:"→",40:"↓",45:"Ins",46:"Del",91:"Win",92:"Win R",93:"Menu",106:"Num *",107:"Num +",109:"Num -",110:"Num .",111:"Num /",144:"Num Lock",145:"Scroll",186:";",187:"=",188:",",189:"-",190:".",191:"/",192:"~",219:"[",220:"\\",221:"]",222:"'"};
  for(let k=48;k<=90;k++)if(k<58||k>=65)labels[k]=String.fromCharCode(k);
  for(let i=0;i<24;i++)labels[112+i]="F"+(i+1);
  for(let i=0;i<10;i++)labels[96+i]="Num "+i;
  const mods=[["Win",8],["Ctrl",2],["Alt",1],["Shift",4]];
  const caption=(k,m)=>mods.filter(([,bit])=>m&bit).map(([n])=>n).concat(labels[k]||"Chọn phím").join(" + ");
  const accent=()=>getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()||"#72c4fa";
  const invoke=config=>window.__TAURI__.core.invoke("powertoy_config",{config});
  const status=document.createElement("small");
  status.role="status";
  let busy=false,lastColor="",editing=false;
  function node(parent,tag,text,cls){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    n.textContent=names.includes(text)?text:translate(text||"");parent.append(n);return n;
  }
  function button(parent,text,click,cls){
    const b=node(parent,"button",text,cls);b.type="button";b.onclick=click;return b;
  }
  function toggle(parent,on,fn,label){
    const b=button(parent,"",()=>{
      fn(!on);
      const problem=conflict();
      if(problem){fn(on);(active>=0?feedback:status).textContent=problem;return;}
      on=!on;
      b.setAttribute("aria-checked",String(on));
      apply(false);
    },"pt-toggle");
    b.setAttribute("role","switch");b.setAttribute("aria-checked",on);b.setAttribute("aria-label",names.includes(label)?label:translate(label));
  }
  function conflict(){
    const seen=new Set();
    for(const t of cfg.tools){
      if(!t)continue;
      const id=caption(t.key,t.mods);
      if(t.on&&seen.has(id))return translate("Trùng phím tắt ")+id;
      if(t.on)seen.add(id);
    }
    const keys=new Set();
    for(const r of cfg.rows){
      if(keys.has(r.key))return translate("Phím ")+labels[r.key]+translate(" đã được gán.");
      if(r.key===r.action&&!r.mods)return translate("Chọn phím thay thế khác phím nguồn.");
      if(cfg.keyboard&&r.on&&cfg.tools.some(t=>t?.on&&t.key===r.key))return translate("Phím ")+labels[r.key]+translate(" đang dùng trong PowerToy.");
      keys.add(r.key);
    }
  }
  let ocrState="";
  window.__TAURI__?.event?.listen("power-ocr",({payload})=>{ocrState=payload;render()});
  let paused=localStorage.getItem("workspace.power.paused")==="1",runtime=false;
  window.__TAURI__?.event?.listen("power-toggle",async()=>{
    if(busy||editing||active>=0)return;
    if(!cfg.tools.some(t=>t?.on)&&!cfg.keyboard){window.powerPage?.("power");return}
    paused=!paused;
    if(await commit())localStorage.setItem("workspace.power.paused",paused?"1":"0");else paused=!paused
  });
  async function commit(rebuild=true,launch=-1){
    if(busy)return;
    const problem=conflict();
    if(problem){status.textContent=problem;return;}
    busy=true;root.inert=true;
    lastColor=accent();
    const tools=cfg.tools.map(t=>t||{on:false}).concat(cfg.keyboard?cfg.rows:[]);
    const enabled=!paused&&tools.some(t=>t?.on);
    status.textContent=translate("Đang áp dụng…");
    try{
      await invoke({...settings,...cfg.extra,captions:names.map(x=>x||""),words:Object.fromEntries(["Không tìm thấy tiến trình giữ file.","Thay bằng","+ Tệp","+ Nội dung thư mục","+ Thư mục","Bỏ chọn","Đổi tên","Đang nhận diện…","Đã sao chép","Sao chép","Clipboard đang bận. Vui lòng sao chép lại.","Không nhận diện được chữ. Hãy chọn vùng rộng hơn hoặc kiểm tra gói OCR Windows.","Cài thêm gói nhận diện văn bản trong Windows Language settings.","Windows OCR không sẵn sàng. Kiểm tra các gói ngôn ngữ.","Làm nét","Gõ để lọc ↑ ↓ Chọn Enter Chèn Esc Đóng","Dừng","Filter (regex)","Thêm mẫu trong cài đặt Quick Snippets.","Install Microsoft PowerToys to pair computers.","MP4 requires ffmpeg.exe on PATH. Choose GIF to use the built-in recorder."].map(x=>[x,translate(x)])),ocrWarning:translate("OCR tiếng Việt không khả dụng. Đang dùng OCR Windows."),launch,enabled,tools,format:cfg.format,accent:lastColor,mouse:cfg.mouse||lastColor,
        pinColor:cfg.pinColor||lastColor,pinWidth:cfg.pinWidth||3});
      runtime=enabled;localStorage.setItem(storage,JSON.stringify(cfg));window.persistLocal?.(storage);
      status.textContent=translate(enabled?"Đang hoạt động · Esc để đóng công cụ":"Các tiện ích đang tắt");
      return true;
    }catch(e){status.textContent=translate("Lỗi PowerToy · ")+String(e);}
    finally{busy=false;root.inert=false;if(rebuild)render();}
  }
  function edit(index,row){
    editing=true;
    const dialog=node(document.body,"dialog",null,"pt-modal");
    const binding={...(row||cfg.tools[index]||{on:true,key:0,action:0,mods:0})};
    const remap=index===6;
    node(dialog,"h3",names[index]);
    const source=remap?button(dialog,"",()=>{field="key";refresh();}):null;
    let field=remap&&!row?"key":remap?"action":"key";
    const target=button(dialog,"",()=>{field=remap?"action":"key";refresh();});
    const modBar=node(dialog,"div",null,"actions");
    const modButtons=mods.map(([n,bit])=>button(modBar,n,()=>{binding.mods^=bit;refresh();}));
    node(dialog,"small","Nhấn phím hoặc chọn trên bàn phím. Có thể chọn Win và Alt ở đây.");
    const keyboard=node(dialog,"div",null,"pt-keys");
    const warning=node(dialog,"small");
    function choose(k,m){
      if(!labels[k])return;
      binding[field]=k;
      if(field==="action"||!remap){
        if(m)binding.mods=m;
      }else field="action";
      refresh();
    }
    const layout=[[27,...Array.from({length:12},(_,i)=>112+i)],[192,49,50,51,52,53,54,55,56,57,48,189,187,8],[9,81,87,69,82,84,89,85,73,79,80,219,221,220],[20,65,83,68,70,71,72,74,75,76,186,222,13],[16,90,88,67,86,66,78,77,188,190,191,38],[17,91,18,32,37,40,39,36,35,33,34,45,46]];
    for(const line of layout){
      const lineBox=node(keyboard,"div");
      for(const k of line)button(lineBox,labels[k],()=>choose(k));
    }
    dialog.onkeydown=e=>{
      if(e.key==="Escape")return;
      e.stopPropagation();e.preventDefault();
      if([16,17,18,91,92].includes(e.keyCode)||e.repeat)return;
      choose(e.keyCode,+e.altKey+2*e.ctrlKey+4*e.shiftKey+8*e.metaKey);
    };
    function refresh(){
      const isSource=remap&&field==="key";
      modBar.hidden=isSource;
      if(source){source.textContent=translate("Từ · ")+caption(binding.key,0);source.classList.toggle("primary",isSource);}
      target.textContent=(remap?"Sang · ":"")+caption(remap?binding.action:binding.key,binding.mods);
      target.classList.toggle("primary",!isSource);
      modButtons.forEach((b,i)=>b.setAttribute("aria-pressed",!!(binding.mods&mods[i][1])));
    }
    const actions=node(dialog,"div",null,"actions");
    button(actions,"Hủy",()=>dialog.close());
    if(!remap)button(actions,"Mặc định",()=>{[binding.key,binding.mods]=defaults[index];refresh();});
    button(actions,"Lưu",()=>{
      if(!binding.key||remap&&!binding.action||!remap&&!binding.mods){warning.textContent=translate("Chọn đủ phím. Phím tắt cần có phím bổ trợ.");return;}
      if(!remap&&[16,17,18,91,92].includes(binding.key)){
        warning.textContent=translate("Chọn phím chính ngoài Ctrl, Alt, Shift và Win.");return;
      }
      const before=structuredClone(cfg);
      if(!remap)cfg.tools[index]=binding;
      else if(row)cfg.rows[cfg.rows.indexOf(row)]=binding;
      else cfg.rows.push(binding);
      const err=conflict();
      if(err){
        if(row)cfg.rows[cfg.rows.indexOf(binding)]=row;
        else if(remap)cfg.rows.pop();
        else cfg.tools[index]=before.tools[index];
        warning.textContent=err;return;
      }
      dialog.close();apply();
    },"primary");
    dialog.onclose=()=>{editing=false;dialog.remove();};
    refresh();dialog.showModal();
  }
  function visualControls(card,i){
    const group=node(card,"div",null,"pt-settings");
    function field(title,tag="input"){
      const label=node(group,"label",title);
      return node(label,tag);
    }
    function options(title,key,values){
      const input=field(title,"select");
      for(const [value,name] of Object.entries(values))input.add(new Option(translate(name),value));
      input.value=settings[key];
      input.onchange=()=>{settings[key]=input.value;apply(false);};
    }
    if(i===3){
      options("Đơn vị","unit",{px:"px",cm:"cm",mm:"mm",in:"inch"});
      const scale=field("1 px = … cm");
      scale.type="number";scale.step="any";scale.min="0.00000001";scale.required=true;
      scale.value=settings.cmPerPx;
      scale.onchange=()=>{
        if(!scale.reportValidity())return;
        settings.cmPerPx=scale.valueAsNumber;apply(false);
      };
      node(card,"small","Mặc định theo 96 DPI. Đo một vật có chiều dài đã biết rồi lấy số cm chia cho số px để hiệu chỉnh.");
      return;
    }
    options("Hình dạng","spotShape",{circle:"Tròn",ellipse:"Elip",square:"Vuông",diamond:"Thoi"});
    const fill=field("Màu bên trong");
    fill.type="color";fill.value=settings.spotFill;
    fill.onchange=()=>{
      settings.spotFill=fill.value;
      if(!settings.tint)settings.tint=25;
      apply();
    };
    function slider(title,key,min,max,suffix){
      const input=field(title);input.type="range";input.min=min;input.max=max;input.value=settings[key];
      const output=node(input.parentNode,"output");
      input.oninput=()=>{output.value=input.value+suffix;};
      input.oninput();
      input.onchange=()=>{settings[key]=input.valueAsNumber;apply(false);};
    }
    slider("Bán kính","radius",20,450," px");
    slider("Độ dày viền","stroke",0,24," px");
    slider("Độ tối xung quanh","shade",0,100,"%");
    slider("Độ đậm màu bên trong","tint",0,100,"%");
  }
  const paths=[
    'M3 4h18v12H3z M8 20h8 M12 16v4 M7 10h10 M9 8l-2 2 2 2 M15 8l2 2-2 2',
    'M15 4.5l-4 4-4 1.5-1.5 1.5 7 7 1.5-1.5 1.5-4 4-4 M9 15l-4.5 4.5 M14.5 4l5.5 5.5',
    'M11 7l6 6 M4 16l11.7-11.7a1 1 0 0 1 1.4 0l2.6 2.6a1 1 0 0 1 0 1.4L8 20H4z',
    'M2 16L16 2l6 6L8 22z M6 12l3 3 M10 8l2 2 M14 4l3 3',
    'M3 9V4h5 M16 4h5v5 M21 15v5h-5 M8 20H3v-5 M8 9h8v6H8z',
    'M19 10a8 8 0 1 0-9 9 M12 12l9 4-4 1-1 4z M12 1v5 M1 12h5',
    'M2 5h20v14H2z M6 9h1m3 0h1m3 0h1m3 0h.2 M6 12h1m3 0h1m3 0h1m3 0h.2 M8 15h8'
  ];
  function glyph(parent,i){
    const span=node(parent,"span","","pt-glyph");
    span.innerHTML=toolSvg(i);
  }
  function toolSvg(i){
    const path=paths[i]??extras[i-7][4];
    return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
  }
  const extras=[
    ["Quick Launcher","Tìm project, ứng dụng, file và terminal.",32,1,"M10 17a7 7 0 1 1 0-14 7 7 0 1 1 0 14M15 15l6 6"],
    null,
    ["Text Extractor","Kéo chọn vùng để nhận diện và copy chữ.",81,12,"M4 8V4h4 M16 4h4v4 M4 16v4h4 M20 16v4h-4 M8 9h8 M12 9v7"],
    ["Crop & Lock","Ghim vùng của cửa sổ tại tâm vùng chọn, kể cả khi bị che.",88,10,"M6 2v16h16 M2 6h16v16"],
    ["Screen Zoom","Phóng to vùng quanh con trỏ chuột.",90,9,"M10 17a7 7 0 1 1 0-14 7 7 0 1 1 0 14 M15 15l6 6 M10 7v6 M7 10h6"],
    ["Screen Annotation","Vẽ và chú thích toàn màn hình.",68,9,"M4 20h4l10.5-10.5a2.828 2.828 0 1 0-4-4L4 16z M13.5 6.5l4 4 M16 19h6 M19 16v6"],
    ["Awake","Giữ máy và màn hình hoạt động theo hẹn giờ.",65,11,"M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 9h2a3 3 0 0 1 0 6h-2 M7 3v2 M12 3v2"],
    ["Mouse Without Borders","Ghép máy qua Microsoft PowerToys.",77,11,"M2 5h8v11H2z M14 5h8v11h-8z M6 16v3h12v-3"],
    null,
    null,
    ["Port Manager","Tra cổng TCP, PID và dừng project.",80,11,"M4 4h16v7H4z M12 11v7 M4 18h16 M7 7h1"],
    ["Smart Paste","Dán text, JSON, SQL, Base64 hoặc URL.",86,11,"M8 5H4v16h16V5h-4 M8 3h8v5H8z M9 12l-3 3 3 3 M15 12l3 3-3 3"],
    ["Quick Snippets","Tìm mẫu theo từ viết tắt và chèn vào ứng dụng.",83,11,"M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 3l-4 18"],
    null,
    ["Environment Manager","Quản lý biến môi trường và PATH của Windows.",69,11,"M3 6h18 M3 12h18 M3 18h18 M7 4v4 M16 10v4 M9 16v4"],
    null,
    ["Log Viewer","Đọc log từ file và project đang chạy.",76,11,"M4 4h16v16H4z M7 8h10 M7 12h10 M7 16h6"],
    ["Bulk Rename","Đổi tên hàng loạt với regex và xem trước.",66,11,"M3 5h12 M3 10h8 M3 15h5 M10 20l2-5 7-7 3 3-7 7z"],
    null,
    ["Screen Recorder","Kéo chọn vùng, ghi GIF hoặc MP4.",82,11,"M2 6h13v12H2z M15 10l7-4v12l-7-4"]
    ,null, // 27 reserved for the launcher file dialog
    ["Screen Curtain","Che vùng đã chọn. Nhấn lại phím tắt hoặc nhấp đúp để đóng.",67,11,"M3 4h18v16H3z M7 8h10v8H7z"],
    ["Mouse Highlighter", "Nhấn phím tắt để bật hoặc tắt vòng sáng khi nhấp trái và phải.", 72, 11,"M3 12h3 M12 3v3 M7.8 7.8l-2.2-2.2 M16.2 7.8l2.2-2.2 M7.8 16.2l-2.2 2.2 M12 12l9 3-4 2-2 4z"],
    ["File Locksmith","Chọn file để xem tên ứng dụng và PID đang giữ file.",76,7,"M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3"]
  ];
  // Preserve stored shortcut indices across retired tools.
  for(const [name,description] of extras.map(x=>x||[])){
    names.push(name);descriptions.push(description);
  }
  defaults.push([0,0],...extras.map(x=>x?.slice(2,4)));
  cfg.tools[6]=null;
  for(let i=7;i<names.length;i++){
    if(!names[i]){cfg.tools[i]=null;continue;}
    const [key,mods]=defaults[i];
    cfg.tools[i]??={key,mods,on:false};
  }
  cfg.extra={minutes:60,zoom:2,frames:8,record:"GIF",snippets:"log=console.log()\nsel=SELECT * FROM ",...cfg.extra};
  for(const k of ["history","target","watch","url","restartId","launchFromSelection"])delete cfg.extra[k];
  // Merge once. A user's shortcut wins and later deletions stay deleted.
  const commonSnippets=[
    "gst=git status -sb","gpl=git pull --ff-only","gbr=git branch -a","glg=git log --oneline -10","gdf=git diff --stat",
    "npi=npm install","npd=npm run dev","npb=npm run build","npt=npm test",
    "dnb=dotnet build","dnr=dotnet run","dnrs=dotnet restore","dnt=dotnet test",
    "dps=docker ps","dlogs=docker compose logs -f","ports=netstat -ano","ipall=ipconfig /all"
  ];
  if(!cfg.extra.snippetDefaults){
    const existing=new Set(cfg.extra.snippets.split("\n").map(line=>line.split("=")[0].trim().toLowerCase()));
    cfg.extra.snippets=[...commonSnippets.filter(line=>!existing.has(line.split("=")[0])),cfg.extra.snippets].filter(Boolean).join("\n");
    cfg.extra.snippetDefaults=1;
  }
  const bar=node(root,"div","","pt-filter actions");
  const grid=node(root,"div","","pt-grid");
  const counter=node(bar,"small");
  let group=0;
  const tabs=["PowerToy","Windows","Developer"].map((title,i)=>button(bar,title,()=>{
    group=i;search.value="";render();
  }));
  const search=node(bar,"input");search.placeholder="Tìm tiện ích…";search.type="search";search.oninput=render;
  root.append(status);
  const modal=node(document.body,"dialog","","pt-options");
  window.powerFiles=()=>commit(false,27);
  modal.setAttribute("aria-labelledby","pt-title");
  const feedback=node(modal,"small");
  let active=-1,backup;
  function count(){
    counter.textContent=(cfg.tools.filter(t=>t?.on).length+Number(cfg.keyboard))+" / "+names.filter(Boolean).length;
  }
  function apply(refresh=true){
    if(active>=0){if(refresh)panel();return;}
    count();return commit(false);
  }
  const summary=node(root,"details",null,"panel pad");
  root.prepend(summary);
  function render(){
    summary.replaceChildren();
    node(summary,"summary","Phím tắt và trạng thái");
    const list=node(summary,"div",null,"pt-shortcuts");
    for(const [i,t] of cfg.tools.entries()){
      if(!t||!names[i])continue;
      const line=node(list,"div",null,"setting");
      node(line,"span",names[i]);node(line,"kbd",caption(t.key,t.mods));
      node(line,"small",runtime&&t.on?"Đang hoạt động":t.on?"Tạm dừng":"Tắt")
    }
    node(summary,"small",!runtime||!cfg.tools[9]?.on?"OCR · Tắt":ocrState==="ocr-windows"?"OCR tiếng Việt không khả dụng. Đang dùng OCR Windows.":ocrState==="ocr-local"?"OCR · vie + eng ✓":"OCR · vie + eng · Nạp khi quét");
    const error=conflict();if(error)node(summary,"p",error);
    if(paused)button(summary,"Tiếp tục",()=>{paused=false;localStorage.removeItem("workspace.power.paused");commit()});

    grid.replaceChildren();search.placeholder=translate("Tìm tiện ích…");
    const q=search.value.trim().toLowerCase();
    tabs.forEach((t,i)=>{t.textContent=translate(["PowerToy","Windows","Developer"][i]);t.setAttribute("aria-pressed",!q&&group===i)});
    names.forEach((name,i)=>{
      if(!name)return;
      const category=i<7||i>=28?0:i<17?1:2;
      const keywords=[name,translate(name),descriptions[i],translate(descriptions[i])].join(" ").toLowerCase();
      if(q?!keywords.includes(q):group!==category)return;
      const tile=node(grid,"section","","pt-card pt-tile");
      const open=button(tile,"",()=>show(i),"pt-open");
      open.setAttribute("aria-haspopup","dialog");open.dataset.index=i;
      const title=node(open,"span","","pt-row");
      glyph(title,i);node(title,"strong",name);
      const t=cfg.tools[i];
      node(open,"small",i===0?"Chuyển cửa sổ trên màn hình có chuột.":i===3?"Đo vùng, đường kính và khoảng cách.":descriptions[i]);
      const bottom=node(open,"span","","pt-bottom");
      if(t)caption(t.key,t.mods).split(" + ").forEach(k=>node(bottom,"kbd",k));
      else node(bottom,"kbd",cfg.rows.length+" "+translate("phím đã gán"));
      node(bottom,"span","›");
      toggle(tile,t?t.on:cfg.keyboard,on=>{if(t)t.on=on;else cfg.keyboard=on;},name);
    });
    if(!grid.children.length)node(grid,"small","Không tìm thấy tiện ích.");
    count();
  }
  function show(i){
    status.textContent="";active=i;backup=structuredClone(cfg);
    panel();modal.showModal();
  }
  async function dismiss(save,run=false){
    if(busy)return;
    const index=active;
    if(save){
      const invalid=modal.querySelector("input:invalid");
      if(invalid){invalid.reportValidity();return;}
      if(run)cfg.tools[index].on=true;
      if(conflict()){feedback.textContent=conflict();return;}
      modal.inert=true;
      const ok=await commit(false,run?index:-1);
      modal.inert=false;
      if(!ok){feedback.textContent=status.textContent;return;}
    }else{cfg=backup;settings=cfg.visual;}
    active=-1;modal.close();render();
    grid.querySelector('[data-index="'+index+'"]')?.focus({preventScroll:true});
  }
  modal.oncancel=e=>{e.preventDefault();dismiss(false);};
  modal.onclick=e=>{
    if(e.target!==modal)return;
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss(false);
  };
  function more(card,i){
    function field(key,title,values){
      const label=node(card,"label",title,"pt-field");
      const el=node(label,values?"select":key==="snippets"?"textarea":"input");
      if(values)for(const v of values)el.add(new Option(v,v));
      if(key==="snippets"){el.rows=10;el.spellcheck=false;}
      el.value=cfg.extra[key];
      el.oninput=()=>{cfg.extra[key]=typeof cfg.extra[key]==="number"?Number(el.value):el.value;};
    }
    if(i===10)node(card,"small","Vùng ghim di chuyển theo cửa sổ gốc. Thu nhỏ cửa sổ gốc sẽ tạm dừng hình ảnh.");
    if(i===11)field("zoom","Mức phóng đại",[2,3,4,6,8,12,16]);
    if(i===13)field("minutes","Thời gian (phút)",[5,15,30,60,120,240,480]);
    if(i===14)node(card,"small","Mở Microsoft PowerToys trên hai máy để bật tính năng và ghép cặp.");
    if(i===17)node(card,"small","Nhấp phải vào cổng của project đang chạy để dừng project.");
    if(i===18||i===19)node(card,"small","Đặt con trỏ trong ô nhập, dùng phím tắt rồi chọn một dòng để chèn. Esc để hủy. Clipboard giữ nguyên.");
    if(i===19){
      field("snippets","Mỗi dòng một mẫu, dạng từ khóa=nội dung");
      const row=node(card,"div","","actions");
      node(row,"span","Từ khóa + Tab");
      toggle(row,!!cfg.extra.expand,value=>cfg.extra.expand=value,"Tab");
    }
    if(i===23){
      cfg.extra.logFile??="";
      field("logFile","Đường dẫn file log · để trống để xem log project");
    }
    if(i===26){
      field("record","Định dạng",["GIF","MP4"]);
      field("frames","Khung hình / giây",[4,8,12,15,20]);
      node(card,"small","MP4 cần FFmpeg trong PATH. Nhấn lại phím tắt để dừng.");
    }
  }
  function panel(){
    modal.replaceChildren();
    const i=active,t=cfg.tools[i];
    const head=node(modal,"header","","actions");
    glyph(head,i);node(head,"h2",names[i]).id="pt-title";
    button(head,"×",()=>dismiss(false)).setAttribute("aria-label","Đóng");
    const card=node(modal,"section","","pt-content pt-card");
    node(card,"small",descriptions[i]);
    const line=node(card,"div","","actions");
    if(t)node(line,"span","Phím tắt");
      if(t)button(line,caption(t.key,t.mods),()=>edit(i), "pt-key");
      if(i===2){
        const label=node(card,"label","Định dạng màu","pt-field");
        const select=node(label,"select");
        for(const f of ["HEX","RGB","HLS"])select.add(new Option(f,f));
        select.value=cfg.format;select.onchange=()=>{cfg.format=select.value;apply();};
      }
      if(i===1||i===5){
        const field=i===1?"pinColor":"mouse";
        const controls=node(card,"div",null,"actions");
        node(controls,"small","Màu viền");
        if(i===1){
          const width=node(controls,"select");
          width.setAttribute("aria-label",translate("Độ dày viền"));
          for(let n=1;n<=10;n++)width.add(new Option(n+" px",n));
          width.value=cfg.pinWidth||3;
          width.onchange=()=>{cfg.pinWidth=Number(width.value);apply(false);};
        }
        const color=node(controls,"input");color.type="color";color.value=cfg[field]||accent();
        color.setAttribute("aria-label",translate(i===1?"Màu viền":"Màu vòng tròn"));
        color.onchange=()=>{cfg[field]=color.value;apply();};
        const reset=button(controls,"Accent",()=>{cfg[field]="";apply();});
        reset.setAttribute("aria-pressed",String(!cfg[field]));
      }
      if(i===3||i===5)visualControls(card,i);
      if(!t){
        button(line,"＋ Gán phím",()=>edit(i));
        for(const row of cfg.rows){
          const entry=node(card,"div",null,"actions");
          button(entry,labels[row.key]+" → "+caption(row.action,row.mods),()=>edit(i,row),"pt-key");
          toggle(entry,row.on,on=>row.on=on,labels[row.key]);
          button(entry,"Xóa",()=>{cfg.rows.splice(cfg.rows.indexOf(row),1);apply();});
        }
      }

    if(i>=7)more(card,i);
    feedback.textContent="";card.append(feedback);
    const foot=node(modal,"footer","","actions");
    button(foot,"Hủy",()=>dismiss(false));
    if(i>=7)button(foot,"Bật và mở",()=>dismiss(true,true));
    button(foot,"Lưu",()=>dismiss(true),"primary");
  }
  window.powerCatalog=()=>names.flatMap((name,i)=>name?[{name,svg:toolSvg(i),description:translate(descriptions[i]),open:()=>show(i)}]:[]);
  render();
  window.addEventListener("workspace-language",()=>{status.textContent="";render();if(runtime&&!editing&&active<0)void commit(false);});
  window.addEventListener("load",()=>{
    if(window.__TAURI__&&localStorage.getItem(storage)&&!paused&&(cfg.tools.some(t=>t?.on)||cfg.keyboard))commit();
    new MutationObserver(()=>{if(!busy&&!editing&&active<0&&lastColor&&accent()!==lastColor)commit();})
      .observe(document.documentElement,{attributes:true,attributeFilter:["style","data-theme","class"]});
  });
})();
