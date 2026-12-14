(() => {
  "use strict";
  if(window.workspaceNoteId)return;

  const $ = id => document.getElementById(id);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
  const text = (id, value) => {
    const el = $(id), v = String(value ?? "");
    if (el.textContent !== v) el.textContent = v;
  };
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const errorText = e => e instanceof Error ? e.message : String(e ?? "Không rõ nguyên nhân");
  const finite = n => typeof n === "number" && Number.isFinite(n);
  const fmt = (v, digits = 1) => finite(v)
    ? v.toLocaleString("vi-VN", { maximumFractionDigits: digits }) : "—";
  const unit = (n, suffix, digits) => finite(n) ? `${fmt(n, digits)}${suffix}` : "—";
  const uptime = s => !finite(s) ? "—" : [
    Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60
  ].map(v => String(v).padStart(2, "0")).join(":");
  const timeFormat = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });
  const clock = ts => timeFormat.format(new Date(ts));
  const paths = {
    database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
    more:'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    terminal:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m6 9 3 3-3 3m6 0h5"/>',
    doctor:'<path d="M3 3v5a5 5 0 0 0 10 0V3m-10 0h2m6 0h2M8 13v2a5 5 0 0 0 10 0v-3"/><circle cx="18" cy="9" r="3"/>',
    settings:'<path d="M3 6h6m5 0h7M3 12h11m5 0h2M3 18h3m5 0h10"/><circle cx="11.5" cy="6" r="2.5"/><circle cx="16.5" cy="12" r="2.5"/><circle cx="8.5" cy="18" r="2.5"/>',
    panel:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m7-12-3 4 3 4"/>',
    folder:'<path d="M3 8V5h6l3 3h8v3M3 8v12h15l4-10H7z"/>',
    scan:'<path d="M3 8V4h4m10 0h4v4M3 16v4h4m10 0h4v-4M2 12h20"/>',
    play:'<path d="m7 4 13 8-13 8z"/>',stop:'<rect x="5" y="5" width="14" height="14" rx="1"/>',
    restart:'<path d="M3 11a9 9 0 1 1 3 8M3 4v7h7"/>',
    pulse:'<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    cpu:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',
    ram:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10v4m4-4v4m4-4v4m4-4v4M5 18v2m5-2v2m5-2v2"/>',
    warn:'<path d="m12 3 10 17H2zM12 9v4m0 3v.2"/>',
    search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
    logs:'<path d="M4 5h16M4 10h11M4 15h16M4 20h8"/>',
    git:'<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="7" r="2"/><path d="M6 7v10m0-2c8 0 12-2 12-6"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
    trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>',
    link:'<path d="M13 4h7v7m0-7L10 14M10 5H4v15h15v-6"/>',
    down:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    plus:'<path d="M12 4v16M4 12h16"/>',x:'<path d="m5 5 14 14M19 5 5 19"/>',
    pause:'<path d="M8 4v16m8-16v16"/>'
  };
  const icon = k => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[k] || ""}</svg>`;
  all("[data-icon]").forEach(e => { e.innerHTML = icon(e.dataset.icon); });

  const themeDefs = [
    ["graphite","Dark Graphite","#101318","#191e25","#ffad76"],
    ["paper","Light Paper","#f1f3f5","#ffffff","#a54716"],
    ["midnight","Midnight Navy","#101424","#1a2036","#bf9bff"],
    ["forest","Forest","#0f1915","#18281e","#b5e774"],
    ["peach","Sunset Peach","#faf0e9","#fffaf5","#a54318"],
    ["lagoon","Lagoon Aqua","#eaf5f3","#fbfffe","#086e66"],
    ["mono","Mono Contrast","#000000","#292929","#ffffff"]
  ];
  const shells = ["PowerShell","CMD","Git Bash"];
  const pages = { projects:["Projects","grid"], git:["Git","git"],
    database:["Database","database"],
    doctor:["Doctor","doctor"], settings:["Settings","settings"] };
  const stacks = {
    dotnet:["C#","dotnet"], go:["Go","go"], rust:["Rs","cargo"],
    react:["TS","node"], next:["Nx","node"], node:["JS","node"]
  };
  const labels = { running:"Running", starting:"Đang khởi động", stopped:"Stopped", crashed:"Crashed" };
  const tauri = window.__TAURI__;
  // Nếu đang ở WebView nhưng bridge lỗi, báo lỗi; không được tráo bằng dữ liệu demo.
  const inside = Boolean(tauri || window.__TAURI_INTERNALS__ ||
    location.protocol === "tauri:" || location.hostname === "tauri.localhost");
  const demo = !inside;
  let connected = demo;
  const KEY_PREF = "workspace-prefs-v1", KEY_PROJ = "workspace-projects-v1";
  const DEMO_ROOT = "D:\\Dev\\viet-stack";

  function toast(message,bad=false){
    const host=$("toasts"),box=document.createElement("div");
    box.className=bad?"toast error":"toast";
    box.innerHTML=`<div class="toast-text" tabindex="0"></div>
      <button aria-label="Sao chép thông báo" title="Sao chép">${icon("copy")}</button>
      <button aria-label="Đóng thông báo" title="Đóng">${icon("x")}</button>`;
    const content=box.firstElementChild;
    content.textContent=String(message);
    const [copy,close]=box.querySelectorAll("button");
    let timer;
    const pause=()=>clearTimeout(timer);
    function resume(){
      pause();
      timer=setTimeout(()=>{
        if(box.matches(":hover,:focus-within")||getSelection().containsNode(content,true))resume();
        else box.remove();
      },bad?9000:4000);
    }
    copy.onclick=async()=>{
      try{
        await navigator.clipboard.writeText(content.textContent);
        copy.textContent="Đã chép";
        copy.blur();
      }catch{
        getSelection().selectAllChildren(content);
        copy.title="Nhấn Ctrl+C để sao chép";
      }
    };
    close.onclick=()=>{pause();box.remove();};
    box.onpointerenter=pause;box.onpointerleave=resume;
    box.onfocusin=pause;box.onfocusout=resume;
    for(const old of [...host.children]){
      if(host.children.length<5)break;
      if(!old.matches(":hover,:focus-within")&&!getSelection().containsNode(old,true))old.remove();
    }
    host.append(box);resume();
  }
  function readLocal(key, fallback) {
    try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; }
    catch { toast(`Không đọc được ${key}; dùng mặc định cho phiên này.`, true); return fallback; }
  }
  function writeLocal(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { toast("Không ghi được lưu trữ cục bộ. Thay đổi chỉ có hiệu lực trong phiên này.", true); }
  }
  const rawPrefs = readLocal(KEY_PREF, {}) || {};
  const prefs = {
    theme:themeDefs.some(x => x[0] === rawPrefs.theme) ? rawPrefs.theme : "graphite",
    root:typeof rawPrefs.root === "string" ? rawPrefs.root : "",
    activeRoot:typeof rawPrefs.activeRoot === "string" ? rawPrefs.activeRoot : "",
    shell:shells.includes(rawPrefs.shell) ? rawPrefs.shell : "PowerShell",
    rate:[1,2,5,10].includes(rawPrefs.rate) ? rawPrefs.rate : 2,
    folded:rawPrefs.folded === true
  };
  const savePrefs = () => writeLocal(KEY_PREF, prefs);
  document.documentElement.dataset.theme = prefs.theme;

  const projects = new Map(), selected = new Set(), rowRefs = new Map(), terms = new Map();
  const tools = new Map(), installing = new Set(), gitPending = new Map();
  const draftCommands = new Map(), logViews = new Map(), releases = [];
  let page = "projects", inspectId = "", tab = "logs", currentTerm = "";
  let activeRoot = demo ? DEMO_ROOT : prefs.activeRoot || prefs.root;
  let toolsKnown = false, doctorPromise = null, batchBusy = false, scanning = false;
  let pollTimer = 0, polling = false, pollAgain = false, lastMetricError = "";
  let totalCpuHistory = [], totalRamHistory = [], logTimer = 0;
  let logKey = "", logLast = 0, lastScroll = 0, disposed = false;
  const getCurrent = () => projects.get(inspectId);
  const needed = p => stacks[p.stack][1];
  const lacks = p => p.runCommand!=="iisexpress" && toolsKnown && !tools.get(needed(p))?.version;
  const busy = p => p.st === "running" || p.st === "starting";
  const blankMetric = () => ({ pid:null, cpu:null, memMb:null, uptimeSec:null });
  const validPort = n => Number.isInteger(n) && n>0 && n<=65535 ? n : null;
  const portOf = p => p?.ports?.includes(p.override) ? p.override :
    p?.ports?.find(port=>p.defaults?.tls.includes(port)) ?? p?.ports?.[0] ?? validPort(p?.override) ?? validPort(p?.port);
  function badge(p){
    const timer=p.st==="starting"?` <span data-start="${p.startTime}">(${elapsed(p.startTime)}s)</span>`:"";
    return `<span class="badge ${p.st}"><i class="dot"></i>${labels[p.st]}${timer}</span>`;
  }
  const elapsed=start=>Math.max(0,Math.floor((Date.now()-start)/1000));
  let startTimer;
  function tickStartup(){
    clearTimeout(startTimer);
    const timers=all("[data-start]");
    for(const node of timers)node.textContent="("+elapsed(Number(node.dataset.start))+"s)";
    if(timers.length&&!disposed)startTimer=setTimeout(tickStartup,1000);
  }
  function normalize(v) {
    if (!v || typeof v.id !== "string" || !v.id ||
        !Object.hasOwn(stacks, v.stack) ||
        !["name","path","runCommand"].every(k => typeof v[k] === "string" && v[k].length)) return null;
    return {
      id:v.id, name:v.name, path:v.path, stack:v.stack,
      stackLabel:String(v.stackLabel || v.stack), runCommand:v.runCommand,
      previousCommand:typeof v.previousCommand==="string"?v.previousCommand:null,
      previousRoutes:Array.isArray(v.previousRoutes)?v.previousRoutes:null,
      group:typeof v.group==="string"?v.group:"", routes:Array.isArray(v.routes)?v.routes:null,
      port:validPort(v.port), override:validPort(v.override), gitBranch:typeof v.gitBranch === "string" ? v.gitBranch : null,
      gitDirty:finite(v.gitDirty) ? v.gitDirty : null
    };
  }
  function addProject(raw) {
    const v = normalize(raw);
    if (!v || projects.has(v.id)) return;
    projects.set(v.id, { ...v, ports:[], external:false, st:"stopped", gen:0, stopToken:null, waiters:new Set(),
      commandBusy:false, met:blankMetric(), cpuHist:[], ramHist:[], code:null,
      git:null, gitOutput:"", pulling:false, log:new Array(1500), seq:0, count:0 });
    if (!inspectId) inspectId = v.id;
  }
  function saveProjects() {
    // Không bao giờ đưa project mẫu vào danh sách thật.
    if (!demo) writeLocal(KEY_PROJ, Array.from(projects.values(), normalize));
  }
  const demoRows = [
    ["sen-api","dotnet",".NET","dotnet run --project \"Sen.Api.csproj\"",5000,"develop",0],
    ["may-web","react","React / Vite","npm run dev",5173,"feature/cart",2],
    ["ship-gateway","go","Go","go run .",8080,"main",0],
    ["gia-webhook","node","Node.js","npm start",3030,"fix/retry",1],
    ["doi-soat-worker","rust","Rust","cargo run",null,"main",0],
    ["ban-hang-admin","next","Next.js","npm run dev",3000,"develop",0]
  ].map(([name,stack,stackLabel,runCommand,port,gitBranch,gitDirty], i) => ({
    id:`demo-${i}`, name,stack,stackLabel,runCommand,port,gitBranch,gitDirty,path:`${DEMO_ROOT}\\${name}`
  }));
  const sampleTools = [
    ["dotnet",".NET SDK","8.0.405","Microsoft.DotNet.SDK.8"],
    ["node","Node.js LTS","v22.13.1","OpenJS.NodeJS.LTS"],
    ["go","Go","go1.23.5","GoLang.Go"],
    ["cargo","Rust / Cargo",null,"Rustlang.Rustup"],
    ["git","Git","git version 2.45.0","Git.Git"]
  ].map(([id,label,version,wingetId]) => ({id,label,version,wingetId}));
  const demoRuns = new Map();
  let demoPid = 12800;

  async function demoCall(cmd, a) {
    await sleep(35);
    switch (cmd) {
      case "app_info": return {version:"0.1.0 · preview",os:"Windows mẫu"};
      case "pick_folder": return DEMO_ROOT;
      case "scan_root": return demoRows.map(x => ({...x}));
      case "doctor": return sampleTools.map(x => ({...x}));
      case "install_tool": {
        const t = sampleTools.find(x => x.id === a.id);
        if (!t) throw Error("Toolchain không tồn tại.");
        t.version = "Có sẵn trong phiên mẫu";
        return "Mô phỏng hoàn tất. Không tải hoặc cài phần mềm.";
      }
      case "start_project": {
        if (demoRuns.has(a.id)) throw Error("Project này đang chạy rồi");
        const r = {id:a.id,pid:++demoPid,startedAt:Date.now()};
        demoRuns.set(a.id,r);
        putLog({id:a.id,stream:"out",ts:Date.now(),line:`[preview] $ ${a.runCommand}`});
        return r;
      }
      case "stop_project": {
        if (!demoRuns.has(a.id)) throw Error("Project chưa chạy.");
        demoRuns.delete(a.id); setTimeout(() => onExit({id:a.id,code:0}), 90); return;
      }
      case "project_metrics": return a.ids.map(id => {
        const r = demoRuns.get(id);
        return r ? {id,pid:r.pid,ports:Date.now()-r.startedAt>3000&&portOf(projects.get(id))?[portOf(projects.get(id))]:[],cpu:1.6 + Math.sin(Date.now()/3500 + r.pid),
          memMb:72 + r.pid % 107,uptimeSec:Math.floor((Date.now()-r.startedAt)/1000),alive:true}
          : {id,...blankMetric(),alive:false};
      });
      case "git_status": {
        const v = demoRows.find(x => x.path === a.path);
        return {isRepo:!!v,branch:v?.gitBranch ?? null,dirty:v?.gitDirty ?? null,
          ahead:0,behind:0,upstream:"origin/"+v?.gitBranch,repoRoot:v?.path,remoteUrl:"https://example.org/team/"+v?.name+".git",fetchedAt:Date.now()/1000-3600,lastCommit:"a18e7d2 Sửa kiểm tra tồn kho — Demo, 3 days ago"};
      }
      case "git_action":
        if(a.action==="branches")return "refs/heads/main\t*\t\nrefs/remotes/origin/dev\t \t";
        if(a.action==="history")return [
          ["bc","a","HEAD -> main","Hợp nhất nhánh tính năng"],
          ["d","c","feature/api","Thêm kiểm tra kết nối"],
          ["d","b","origin/main","Cập nhật cấu hình"],
          ["","d","tag: v0.1","Khởi tạo dự án"]
        ].map(([parents,id,refs,msg])=>[parents.split("").map(c=>c.repeat(40)).join(" "),id.repeat(40),"2026-12-14","Demo",refs,msg].join("\x1f")).join("\n");
        if(a.action==="changes")return " M app.js";
        if(["working","commit"].includes(a.action))return "-const port = 5000;\n+const port = 5100;";
        if(a.action==="staged")return "";
        throw Error("Mở ứng dụng để thao tác Git.");
      case "git_pull": return "[preview] Already up to date.";
      case "open_external": toast("Bản xem giao diện không mở ứng dụng ngoài."); return;
      case "term_open": {
        const t = terms.get(a.id);
        t.term.write(`WorkSpace preview · ${t.shell}\r\n${t.path}\r\nGõ help hoặc pwd. Không thực thi lệnh hệ thống.\r\n> `);
        return;
      }
      case "term_write": {
        const t = terms.get(a.id);
        if (!t) return;
        for (const c of a.data) {
          if (c === "\r") {
            const cmd = t.input.trim().toLowerCase(); t.input = "";
            const out = cmd === "pwd" ? t.path : cmd === "help" ? "help · pwd · exit" :
              cmd ? "Lệnh không có trong bản xem giao diện." : "";
            t.term.write("\r\n" + (out ? out + "\r\n" : ""));
            if (cmd === "exit") { terminalExit(t.id); break; }
            t.term.write("> ");
          } else if (c === "\x7f" || c === "\b") {
            if (t.input) { t.input = t.input.slice(0,-1); t.term.write("\b \b"); }
          } else if (c >= " " && c !== "\x7f") { t.input += c; t.term.write(c); }
        }
        return;
      }
      case "term_close": terminalExit(a.id); return;
      case "term_resize": return;
      default: throw Error("Không có thao tác mẫu này.");
    }
  }
  const verbs = {
    db_binding:"đọc cấu hình khi Run",db_action:"thực hiện thao tác database",
    pick_folder:"chọn thư mục",scan_root:"quét thư mục",start_project:"chạy project",
    stop_project:"dừng project",project_metrics:"đọc CPU/RAM",git_status:"đọc Git",
    git_pull:"Pull",doctor:"kiểm tra toolchain",install_tool:"cài toolchain",
    term_open:"mở terminal",term_write:"ghi terminal",term_resize:"đổi kích thước terminal",
    term_close:"đóng terminal",open_external:"mở đích",app_info:"đọc thông tin app"
  };
  async function call(cmd, args = {}) {
    try {
      if (demo) return await demoCall(cmd,args);
      if (!connected) throw Error("Kết nối Tauri chưa sẵn sàng.");
      return await tauri.core.invoke(cmd,args);
    } catch (err) {
      throw Error(`Không thể ${verbs[cmd] || cmd}: ${errorText(err)}`);
    }
  }
  function act(fn) {
    return (...args) => Promise.resolve().then(() => fn(...args)).catch(e => toast(errorText(e),true));
  }
  function click(id, fn) { $(id).addEventListener("click", act(fn)); }
  async function pool(items, limit, fn) {
    let n = 0;
    await Promise.all(Array.from({length:Math.min(limit,items.length)}, async () => {
      while (n < items.length) { const v = items[n++]; await fn(v); }
    }));
  }

  // Một dialog tại một thời điểm, kể cả khi nhiều tác vụ bất đồng bộ cùng hỏi.
  let dialogQueue = Promise.resolve();
  function ask(title, body, choices, prepare) {
    const run = () => new Promise((resolve,reject) => {
      const d = $("dialog"), buttons = $("dialog-actions");
      text("dialog-title",title); $("dialog-body").textContent = ""; buttons.replaceChildren();
      if (typeof body === "string") $("dialog-body").textContent = body;
      else $("dialog-body").append(body);
      d.returnValue = "";
      for (const [key,label,primary] of choices) {
        const b = document.createElement("button"); b.type = "button";
        b.dataset.choice = key; b.textContent = label;
        if (primary) b.className = "primary";
        b.onclick = () => d.close(key); buttons.append(b);
      }
      const done = () => resolve(d.returnValue || "cancel");
      try {
        prepare?.(buttons); d.addEventListener("close",done,{once:true}); d.showModal();
      } catch (e) { d.removeEventListener("close",done); reject(e); }
    });
    const pending = dialogQueue.then(run,run);
    dialogQueue = pending.catch(() => {});
    return pending;
  }
  function paintNav() {
    const missingCount = Array.from(tools.values()).filter(t => !t.version).length;
    $("nav").innerHTML = Object.entries(pages).map(([k,[label,ic]]) => {
      const n = k === "projects" ? projects.size :
        k === "doctor" && toolsKnown ? missingCount : null;
      return `<button class="nav-button ${page===k?"active":""}" data-page="${k}" title="${label}"
        aria-label="${label}" ${page===k?'aria-current="page"':""}>${icon(ic)}
        <span class="nav-label">${label}</span>${n===null?"":`<span class="nav-number">${n}</span>`}</button>`;
    }).join("");
    $("layout").classList.toggle("folded",prefs.folded);
    $("fold").setAttribute("aria-expanded",String(!prefs.folded));
    text("crumb", pages[page][0]); text("sample-label",`Lấy mẫu: ${prefs.rate} s`);
  }
  function showPage(next) {
    if (!pages[next]) return;
    if(page==="database"){$("db-password").value=$("db-raw").value="";dbRevision++;}
    page = next;
    Object.keys(pages).forEach(k => { $("page-"+k).hidden = k !== next; });
    paintNav();
    if (next === "projects") { paintTable(); paintInspector(false); projectOptions(); selectTerm(currentTerm);void act(checkBranches)(); }
    if (next === "git") openRepository();
    if (next === "database") openDatabase();
    if (next === "doctor") { paintDoctor(); if (!toolsKnown) act(checkTools)(); }
    if (next === "settings") { $("default-root").value = prefs.root; paintSettings(); }
  }
  $("nav").onclick = e => { const b = e.target.closest("[data-page]"); if (b) showPage(b.dataset.page); };
  let dbRevision=0,dbCurrent={},dbSaved=[],dbLive=[],dbFound=[],dbWorking=false;
  const dbTypes={postgres:"PostgreSQL",sqlserver:"SQL Server",redis:"Redis"};
  function dbOptions(){
    const engine=$("db-engine").value,sql=engine==="sqlserver",redis=engine==="redis";
    const windows=sql&&$("db-auth").value==="windows";
    $("db-auth-label").hidden=!sql;
    $("db-user").required=!redis&&!windows;
    for(const k of ["user","password"])$("db-"+k).parentElement.hidden=windows;
    $("db-port").disabled=sql&&$("db-host").value.includes("\\");
    $("db-port").title=$("db-port").disabled?"Instance tự xác định cổng":"";
    text("db-catalog",redis?"Số DB (0, 1, 2…)":"Database");
    $("db-user").placeholder=redis?"Tùy chọn · ACL username":"Tài khoản database";
    $("db-mode").options[1].textContent=redis?"Redis URL":"URL / JDBC";
    $("db-ssl").options[0].hidden=sql||redis;
    $("db-ssl").options[2].hidden=!sql;
    $("db-hosts").replaceChildren(...(sql?["localhost",".\\SQLEXPRESS","(localdb)\\MSSQLLocalDB","127.0.0.1"]:["127.0.0.1","localhost"]).map(s=>new Option(s,s)));
    text("db-hint",sql?"Nhập localhost hoặc tên instance như .\\SQLEXPRESS. Instance tự chọn cổng. Máy chủ từ xa cần xác minh TLS.":redis?"Để trống tài khoản và mật khẩu nếu Redis local không yêu cầu xác thực. Dùng rediss:// cho TLS.":"Máy chủ từ xa yêu cầu TLS. Windows mã hóa thông tin khi bạn bấm Lưu.");
    $("db-apply").hidden=engine!=="postgres";
  }
  const dbProject=()=>projects.get($("db-project").value);
  const dbRequest=(action,input={})=>call("db_action",{action,input});
  const dbSession=()=>dbLive.find(x=>x.profile.id===dbCurrent.id);
  const explorer=window.createExplorer({request:dbRequest,ask,esc,live:()=>dbLive,select:selectDb});
  click("db-browse",()=>explorer.open(dbCurrent.id));
  function dbMessage(message,tone=""){
    text("db-message",message);$("db-message").className="db-result "+tone;
  }
  function renderSources(){
    const filter=$("db-search").value.trim().toLowerCase();
    $("db-tree").replaceChildren();
    for(const [label,rows,hint] of [
      ["Đang kết nối",dbLive.map(x=>x.profile),"Chưa mở phiên nào"],
      ["Đã lưu",dbSaved,"Bấm Lưu để đăng nhập nhanh"],
      ["Từ backend",dbFound,"Chọn project và quét cấu hình"]
    ]){
      const heading=document.createElement("h3");
      heading.textContent=label+" · "+rows.length;$("db-tree").append(heading);
      if(!rows.length){const tip=document.createElement("p");tip.textContent=hint;$("db-tree").append(tip);}
      for(const row of rows){
        const addr=dbTypes[row.engine||"postgres"]+" · "+row.host+(row.host.includes("\\")?"":":"+row.port)+" / "+row.database;
        if(!(row.name+" "+addr+" "+row.user).toLowerCase().includes(filter))continue;
        const button=document.createElement("button");
        button.classList.toggle("active",row.id===dbCurrent.id);
        button.innerHTML=icon("database")+"<span>"+esc(row.name)+"<small>"+esc(addr)+"</small></span>";
        if(dbLive.some(x=>x.profile.id===row.id))button.querySelector("svg").classList.add("good");
        button.onclick=()=>{if(!dbWorking)selectDb(row);};
        $("db-tree").append(button);
      }
    }
  }
  function selectDb(row={}){
    explorer.close();
    dbCurrent=row;
    const live=dbSession();
    $("db-browse").hidden=!live;
    const engine=row.engine||"postgres",sql=engine==="sqlserver",redis=engine==="redis";
    $("db-engine").value=engine;
    $("db-auth").value=(row.windows??sql)?"windows":"sql";
    const fields={host:sql?"localhost":"127.0.0.1",port:sql?1433:redis?6379:5432,database:sql?"master":redis?"0":"",user:"",name:"",...row};
    for(const key of ["host","port","user","database","name"])$("db-"+key).value=fields[key];
    $("db-password").value=$("db-raw").value="";
    $("db-password").placeholder=row.secret?"Đã có mật khẩu · nhập để đổi":redis?"Tùy chọn":"Mật khẩu";
    $("db-local").hidden=sql||redis||!!live||!["localhost","127.0.0.1"].includes(row.host)||row.port===5432;
    $("db-ssl").value=["verify-full","require"].includes(row.ssl)?"verify-full":row.ssl==="disable"?"disable":sql?"trust":redis?"disable":"prefer";
    $("db-mode").value="fields";$("db-import").hidden=true;
    dbOptions();
    text("db-title",row.name||"Kết nối mới");
    text("db-status",live?"● Đã kết nối":"Chưa kết nối");
    $("db-status").classList.toggle("good",!!live);
    $("db-disconnect").hidden=!live;
    $("db-delete").hidden=!dbSaved.some(x=>x.id===row.id);
    $("db-apply").disabled=!live||!dbProject();
    $("db-connect").disabled=!!live;
    $("db-save").disabled=!!live&&dbSaved.some(x=>x.id===row.id);
    dbMessage(live?live.info:"Kiểm tra thông tin trước khi kết nối.",live?"good":"");
    renderSources();
  }
  async function refreshSources(){
    const data=await dbRequest("list");dbSaved=data.saved;dbLive=data.live;
    renderSources();
  }
  async function bindingNote(){
    const p=dbProject();
    const bound=p&&!demo&&await call("db_binding",{path:p.path,clear:false});
    text("db-run-note",!p?"Chọn project để dùng DATABASE_URL khi Run.":p.name+(bound?" · Đã đặt DATABASE_URL tạm":" · Dùng cấu hình gốc"));
    $("db-clear").hidden=!bound;
  }
  async function databaseTask(fn){
    if(dbWorking)return;
    if(demo){dbMessage("Mở WorkSpace.exe để kết nối.");return;}
    dbWorking=true;const rev=dbRevision;
    $("page-database").inert=true;
    try{await fn();}
    catch(e){dbMessage(errorText(e),"danger-text");}
    finally{
      dbWorking=false;$("page-database").inert=false;
      if(rev!==dbRevision&&page==="database")openDatabase();
    }
  }
  function openDatabase(){
    const list=$("db-project");
    list.replaceChildren(...[...projects.values()].map(p=>new Option(p.name+" · "+p.path,p.id)));
    if(projects.has(inspectId))list.value=inspectId;
    list.hidden=!list.value;$("db-scan").disabled=!list.value;
    dbFound=[];selectDb();
    databaseTask(async()=>{
      await refreshSources();await bindingNote();
      selectDb(dbLive[0]?.profile||dbSaved[0]);
    });
  }
  $("db-search").oninput=renderSources;
  $("db-engine").onchange=()=>selectDb({engine:$("db-engine").value});
  $("db-auth").onchange=()=>{$("db-password").value="";dbOptions();};
  $("db-host").addEventListener("input",dbOptions);
  $("db-mode").onchange=()=>{
    $("db-raw").value="";$("db-import").hidden=$("db-mode").value==="fields";
    const engine=$("db-engine").value;
    $("db-raw").placeholder=$("db-mode").value==="net"?(engine==="redis"?"localhost:6379,password=…,defaultDatabase=0":engine==="sqlserver"?"Server=.\\SQLEXPRESS;Database=App;Integrated Security=True":"Host=…;Database=…;Username=…;Password=…"):
      ({sqlserver:"sqlserver://user:password@localhost:1433/master",redis:"redis://localhost:6379/0",postgres:"postgresql://user:password@host:5432/db"})[engine];
  };
  click("db-new",()=>selectDb({engine:$("db-engine").value}));
  click("db-local",()=>{
    const database=$("db-database").value,user=$("db-user").value;
    selectDb({host:"127.0.0.1",port:5432,user,database,name:database+" · Local 5432"});
    $("db-password").focus();
    dbMessage("Nhập tài khoản và mật khẩu của PostgreSQL trên máy này. File .env giữ nguyên.","amber");
  });
  for(const key of ["host","port","user"]){
    $("db-"+key).addEventListener("input",()=>{
      if(!dbCurrent.secret)return;
      $("db-password").placeholder="Nhập mật khẩu cho tài khoản mới";
      dbMessage("Đã thay đổi đích đăng nhập. Nhập mật khẩu cho máy chủ và tài khoản vừa chọn.","amber");
    });
  }
  const scanBackend=()=>databaseTask(async()=>{
    dbFound=[];selectDb();await bindingNote();
    dbFound=await dbRequest("scan",{path:dbProject().path});
    selectDb(dbFound[0]);dbMessage(dbFound.length?"Tìm thấy "+dbFound.length+" cấu hình. Chọn nguồn bên trái để xem.":"Không tìm thấy cấu hình trong .env hoặc appsettings ở thư mục project.");
  });
  $("db-project").onchange=scanBackend;click("db-scan",scanBackend);
  click("db-parse",()=>databaseTask(async()=>{
    const name=$("db-name").value;
    const [config]=await dbRequest("parse",{raw:$("db-raw").value,engine:$("db-engine").value});
    selectDb({...config,name});
  }));
  $("db-form").onsubmit=e=>{
    e.preventDefault();
    const action=e.submitter?.id==="db-connect"?"connect":e.submitter?.id==="db-save"?"save":"test";
    databaseTask(async()=>{
      if(!$("db-import").hidden)throw Error("Bấm Đọc chuỗi trước.");
      const profile={};
      for(const key of ["name","host","port","database","user","ssl"])profile[key]=$("db-"+key).value.trim();
      profile.port=Number(profile.port);profile.password=$("db-password").value;
      profile.engine=$("db-engine").value;
      profile.windows=profile.engine==="sqlserver"&&$("db-auth").value==="windows";
      if(profile.windows){profile.user="";profile.password="";}
      profile.name||=profile.database+" @ "+profile.host;
      const id=dbCurrent.id||"";
      dbMessage(action==="save"?"Đang lưu…":"Đang xác thực "+dbTypes[profile.engine]+"…","starting");
      const data=await dbRequest(action,{id,profile,reuse:!!dbCurrent.secret&&!profile.password&&!profile.windows});
      if(action==="test"){dbMessage("Kiểm tra thành công · "+data.info+" · Đã đóng phiên thử","good");return;}
      await refreshSources();selectDb(data.profile||data);
      if(action==="connect"){explorer.forget(data.profile.id);await explorer.open(data.profile.id);}
      dbMessage(action==="save"?"Đã lưu bằng Windows DPAPI.":"Đã kết nối · "+data.info,"good");
    });
  };
  for(const action of ["disconnect","delete","clear","apply"]){
    click("db-"+action,async()=>{
      const id=dbCurrent.id,p=dbProject();
      if(action==="delete"&&await ask("Xóa kết nối đã lưu?",dbCurrent.name+" sẽ bị gỡ và đóng phiên. Dữ liệu trên máy chủ được giữ nguyên.",[["cancel","Hủy"],["yes","Xóa",true]])!=="yes")return;
      await databaseTask(async()=>{
        if(action==="clear")await call("db_binding",{path:p.path,clear:true});
        else await dbRequest(action,{id,path:p?.path});
        await refreshSources();await bindingNote();
        if(action==="disconnect"||action==="delete"){explorer.forget(id);selectDb(dbSaved.find(x=>x.id===id));}
        dbMessage(({disconnect:"Đã đóng phiên.",delete:"Đã xóa cấu hình.",apply:"Đã đặt DATABASE_URL cho lần Run tiếp theo trong phiên WorkSpace này.",clear:"Đã khôi phục cấu hình project."})[action],"good");
      });
    });
  }
  function groupOptions(){
    const filter=$("group-filter"),old=filter.value;
    const names=[...new Set([...projects.values()].map(p=>p.group).filter(Boolean))].sort();
    filter.replaceChildren(new Option("Tất cả nhóm",""),new Option("Chưa nhóm","-"),
      ...names.map(name=>new Option(name,"g:"+name)));
    filter.value=old;
    if(filter.selectedIndex<0)filter.selectedIndex=0;
    return names;
  }
  $("group-filter").onchange=()=>{selected.clear();paintTable();};
  async function editGroup(project){
    const box=document.createElement("div");
    box.className="group-editor";
    box.innerHTML='<input placeholder="Tên nhóm hoặc để trống để bỏ nhóm" aria-label="Tên nhóm" maxlength="60" list="names"><datalist id="names"></datalist><input type="search" placeholder="Tìm project hoặc nhóm" aria-label="Tìm project hoặc nhóm"><div class="scan-list"></div>';
    const [name,search]=box.querySelectorAll("input");
    box.querySelector("datalist").append(...groupOptions().map(g=>new Option(g,g)));
    const list=box.querySelector(".scan-list");
    const group=$("group-filter").value;
    const chosen=new Set(project?.id?[project.id]:selected);
    if(project?.id)name.value=project.group;
    if(!chosen.size && group.startsWith("g:")){
      name.value=group.slice(2);
      for(const p of projects.values())if(p.group===name.value)chosen.add(p.id);
    }
    for(const p of projects.values()){
      const label=document.createElement("label");
      const check=document.createElement("input");
      check.type="checkbox";check.checked=chosen.has(p.id);
      check.onchange=()=>check.checked?chosen.add(p.id):chosen.delete(p.id);
      label.append(check,p.name+" · "+(p.group||"Chưa nhóm"));
      label.title=p.path;
      list.append(label);
    }
    search.oninput=()=>{
      for(const item of list.children)item.hidden=!item.textContent.toLowerCase().includes(search.value.toLowerCase());
    };
    if(await ask("Gán nhóm cho project đã chọn",box,[["cancel","Hủy"],["save","Lưu nhóm",true]])!=="save")return;
    if(!chosen.size)return toast("Chọn ít nhất một project.",true);
    for(const id of chosen)if(projects.has(id))projects.get(id).group=name.value.trim();
    selected.clear();saveProjects();groupOptions();$("group-filter").value="";
    paintTable();
  }
  click("manage-groups",editGroup);
  click("assign-group",editGroup);
  const priority=p=>({running:0,starting:1,crashed:2})[p.st]??(lacks(p)?3:4);
  function gitLabel(p){
    if(p.gitDirty>0)return ["amber","M:"+p.gitDirty];
    if(p.gitDirty!==0 || p.behind==null)return ["muted",p.gitBranch?"Chưa rõ":""];
    return p.behind>0?["danger-text","↓ "+p.behind]:["good","Đã cập nhật"];
  }
  let checkingGit=false;
  async function checkBranches(){
    if(checkingGit||disposed||page!=="projects")return;
    checkingGit=true;
    try{
      for(const p of projects.values()){
        if(disposed||page!=="projects")break;
        if(!p.gitBranch || gitPending.has(p.id))continue;
        const g=await call(demo?"git_status":"git_summary",{path:p.path});
        if(!gitPending.has(p.id)){
          p.behind=g?.behind??null;
          p.gitDirty=g?.dirty??null;
          if(g?.branch)p.gitBranch=g.branch;
        }
        await sleep(120);
      }
    }finally{checkingGit=false;paintTable();}
  }
  function viewList() {
    const group=$("group-filter").value;
    const q = $("project-search").value.trim().toLowerCase(), f = $("project-filter").value;
    return Array.from(projects.values()).filter(p =>
      (!group || group===(p.group?"g:"+p.group:"-")) &&
      (!q || `${p.group} ${p.name} ${p.stackLabel} ${p.gitBranch||""} ${p.path}`.toLowerCase().includes(q)) &&
      (f === "all" || p.st === f || (f === "attention" && (p.st === "crashed" || lacks(p))))).sort((a,b)=>priority(a)-priority(b));
  }
  const rowButton = (k,label,ic,disabled) =>
    `<button data-do="${k}" class="icon-button" title="${esc(label)}" aria-label="${esc(label)}" ${disabled?"disabled":""}>${icon(ic)}</button>`;
  function fillRow(p) {
    const [color,status]=gitLabel(p);
    return `<td class="check"><input type="checkbox" data-check aria-label="Chọn ${esc(p.name)}" ${selected.has(p.id)?"checked":""}></td>
      <td><button data-do="select" class="name-button"><span class="stack ${p.stack}">${stacks[p.stack][0]}</span>
      <span>${esc(p.name)}<small>${esc(p.stackLabel)}${p.group?" · "+esc(p.group):""}${lacks(p)?` · <span class="amber">thiếu ${needed(p)}</span>`:""}</small></span></button></td>
      <td>${badge(p)}${p.external?" <small>Phiên ngoài</small>":""}${p.stopToken?' <small>đang dừng</small>':""}</td>
      <td class="num" data-m="cpu"></td><td class="num" data-m="memMb"></td>
      <td>${p.ports.map(port=>`<button class="link-button good" data-do="port" data-port="${port}">${port}</button>`).join(" ") ||
        `<small>${portOf(p)??"—"}</small>`}
        <button class="port-edit" data-do="edit-port" title="Đổi port" aria-label="Đổi port">✎</button></td>
      <td class="${color}" title="Theo upstream cục bộ"><button data-do="git" class="branch" title="Git · ${esc(p.gitBranch||"Chưa rõ branch")}">${esc(p.gitBranch||"—")}</button>
      <small class="${color}">${status}</small></td>
      <td><div class="row-actions">${rowButton(busy(p)?"stop":"run",`${busy(p)?"Stop":"Run"} ${p.name}`,busy(p)?"stop":"play",p.commandBusy||!!p.stopToken)}
      ${rowButton("menu","Tác vụ "+p.name,"more",false)}</div></td>`;
  }
  function paintTable() {
    const list = viewList(), body = $("project-rows");
    const frag = document.createDocumentFragment(); rowRefs.clear();
    for (const p of list) {
      const tr = document.createElement("tr"); tr.dataset.id = p.id;
      tr.classList.toggle("selected",p.id===inspectId); tr.innerHTML = fillRow(p);
      rowRefs.set(p.id,{cpu:tr.querySelector('[data-m="cpu"]'),ram:tr.querySelector('[data-m="memMb"]')});
      frag.append(tr);
    }
    body.replaceChildren(frag); text("visible-count",list.length);
    const empty = $("empty-projects"); empty.hidden = !!list.length; $("table-wrap").hidden = !list.length;
    if (!list.length) empty.innerHTML = projects.size
      ? '<h3>Không khớp bộ lọc</h3><p>Thử tên khác hoặc xóa điều kiện lọc.</p><button data-empty="filter">Xóa bộ lọc</button>'
      : `<h3>Chưa có project được quản lý</h3><p>Quét thư mục rồi chọn project muốn đưa vào bảng.</p><button data-empty="scan" class="primary">${icon("folder")}Chọn thư mục</button>`;
    const checked = list.filter(p => selected.has(p.id)).length;
    $("check-all").checked = !!list.length && checked===list.length;
    $("check-all").indeterminate = checked>0 && checked<list.length;
    $("bulk").hidden = !selected.size; text("selected-count",`${selected.size} đã chọn`);
    text("active-root",activeRoot || "Chưa chọn thư mục gốc");
    const targets=selectedProjects();
    $("run-group").disabled=batchBusy||!targets.some(p=>!busy(p)&&!p.commandBusy&&!p.stopToken);
    $("stop-group").disabled=!targets.some(p=>busy(p)&&!p.stopToken&&!p.commandBusy);
    $("pick").disabled = $("rescan").disabled = scanning;
    if (scanning) text("active-root",`Đang quét · ${scanPath || activeRoot || "chọn thư mục"}`);
    paintMetrics(); paintNav();tickStartup();
  }
  function selectProject(id) {
    if (!projects.has(id)) return;
    const changed = inspectId !== id; inspectId = id;
    $("term-project").value=id;
    if (changed) tab = "logs";
    for (const tr of $("project-rows").rows) tr.classList.toggle("selected",tr.dataset.id===id);
    paintInspector(changed);
  }
  const menu=$("project-menu");
  function hideMenu(){menu.hidden=true;}
  function openMenu(p,x,y){
    selectProject(p.id);
    menu.replaceChildren();
    const heading=document.createElement("strong");
    heading.textContent=p.name;heading.title=p.path;menu.append(heading);
    const item=(name,label,handler,disabled=false)=>{
      const button=document.createElement("button");
      button.type="button";button.disabled=disabled;
      button.setAttribute("role","menuitem");
      button.innerHTML=icon(name)+esc(label);
      button.onclick=act(()=>{
        hideMenu();
        if(projects.get(p.id)!==p)return;
        return handler();
      });
      menu.append(button);
      return button;
    };
    const separator=()=>menu.append(document.createElement("hr"));
    function inspect(next){
      selectProject(p.id);tab=next;paintInspector(true);
    }
    const locked=p.commandBusy||!!p.stopToken;
    if(busy(p))item("stop","Dừng project",()=>stopMany([p]),locked);
    else item("play","Chạy project",()=>launchBatch([p]),locked);
    item("restart","Khởi động lại",()=>restart(p),locked||p.external);
    item("settings","Lệnh chạy và port",()=>inspect("process"));
    separator();
    item("terminal","Mở terminal mới",()=>{
      inspect("terminal");return openTerminal(p,prefs.shell);
    });
    item("logs","Xem log",()=>inspect("logs"));
    item("git","Nhánh và lịch sử Git",()=>showPage("git"));
    item("link","Mở localhost",()=>openPort(p),!portOf(p));
    const route=(p.routes??p.defaults?.routes)?.[0];
    if(route&&portOf(p))item("link","Mở "+route,()=>openPort(p,portOf(p),route));
    separator();
    item("folder","Mở thư mục",()=>call("open_external",{target:p.path}));
    item("copy","Sao chép đường dẫn",async()=>{
      await navigator.clipboard.writeText(p.path);toast("Đã sao chép đường dẫn.");
    });
    item("grid","Gán nhóm",()=>editGroup(p));
    separator();
    item("trash","Gỡ khỏi WorkSpace",()=>removeProjects([p])).className="danger-text";
    menu.hidden=false;
    menu.style.left=Math.max(6,Math.min(x,innerWidth-menu.offsetWidth-6))+"px";
    menu.style.top=Math.max(6,Math.min(y,innerHeight-menu.offsetHeight-6))+"px";
    menu.scrollTop=0;
    menu.focus({preventScroll:true});
  }
  $("project-rows").oncontextmenu=e=>{
    const row=e.target.closest("tr");
    if(!row)return;
    e.preventDefault();
    const p=projects.get(row.dataset.id);
    if(p)openMenu(p,e.clientX,e.clientY);
  };
  menu.onkeydown=e=>{
    if(e.key==="Escape"||e.key==="Tab"){hideMenu();return;}
    if(!["ArrowDown","ArrowUp"].includes(e.key))return;
    e.preventDefault();
    const buttons=all("button:enabled",menu);
    const i=buttons.indexOf(document.activeElement);
    buttons[(i+(e.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length].focus();
  };
  document.addEventListener("pointerdown",e=>{if(!menu.contains(e.target))hideMenu();});
  window.addEventListener("blur",hideMenu);
  window.addEventListener("resize",hideMenu);
  $("table-wrap").addEventListener("scroll",hideMenu);
  $("project-rows").addEventListener("click",act(async e => {
    const tr = e.target.closest("tr"); if (!tr || e.target.closest("[data-check]")) return;
    const p = projects.get(tr.dataset.id); if (!p) return;
    switch(e.target.closest("button")?.dataset.do) {
      case "run": return launchBatch([p]);
      case "stop": return stopMany([p]);
      case "menu":{
        const rect=e.target.closest("button").getBoundingClientRect();
        return openMenu(p,rect.left,rect.bottom);
      }
      case "port": return openPort(p,Number(e.target.closest("button").dataset.port));
      case "git":
        selectProject(p.id);tab="git";paintInspector(true);return refreshGit(p);
      case "edit-port":
        selectProject(p.id);
        tab="process";
        paintInspector(true);
        $("run-port").focus();
        $("run-port").select();
        return;
      default: selectProject(p.id);
    }
  }));
  $("project-rows").onchange = e => {
    if (!e.target.matches("[data-check]")) return;
    const id = e.target.closest("tr").dataset.id;
    if (e.target.checked) selected.add(id); else selected.delete(id);
    paintTable();
  };
  $("check-all").onchange = e => {
    viewList().forEach(p=>e.target.checked?selected.add(p.id):selected.delete(p.id)); paintTable();
  };
  click("clear-selection",()=>{selected.clear();paintTable();});
  $("project-search").oninput = paintTable; $("project-filter").onchange = paintTable;
  click("attention",()=>{ if(page!=="projects")showPage("projects"); $("project-filter").value = $("project-filter").value==="attention"?"all":"attention"; paintTable(); });
  $("empty-projects").onclick = act(e=>{
    const k=e.target.closest("button")?.dataset.empty;
    if(k==="scan") return scan(true);
    if(k==="filter"){ $("project-search").value="";$("project-filter").value="all";paintTable(); }
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="/" && !e.ctrlKey && !e.metaKey && page==="projects" && !$("dialog").open &&
      !e.target.closest("input,textarea,select,[contenteditable=true]")){
      e.preventDefault();$("project-search").focus();
    }
  });

  function pushSample(arr,n) { arr.push(finite(n)?n:null); if(arr.length>40) arr.shift(); }
  function graph(data,color,title) {
    const nums=data.filter(finite);
    if(!nums.length) return '<small>Chưa có mẫu</small>';
    const max=Math.max(...nums,0.01), min=Math.min(...nums,0);
    let d="",pen=false;
    data.forEach((v,i)=>{
      if(!finite(v)){pen=false;return;}
      const x=(i*120/Math.max(1,data.length-1)).toFixed(2),
        y=(29-25*(v-min)/(max-min)).toFixed(2);
      d+=`${pen?"L":"M"}${x} ${y} `;pen=true;
    });
    return `<svg class="spark" viewBox="0 0 120 32" preserveAspectRatio="none" role="img" aria-label="${esc(title)}">
      <title>${esc(title)} · ${nums.length} mẫu · gần nhất ${fmt(nums.at(-1))}</title>
      <path d="M0 30H120" stroke="var(--line)" vector-effect="non-scaling-stroke"/>
      <path d="${d}" stroke="var(--${color})" fill="none" stroke-width="1.7" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function totals(){
    const ps=[...projects.values()], running=ps.filter(p=>p.st==="running");
    const measured=ps.filter(p=>busy(p)&&p.met.pid);
    const sum=k=> !measured.length?0:measured.every(p=>finite(p.met[k]))?
      measured.reduce((s,p)=>s+p.met[k],0):null;
    return {run:running.length,cpu:sum("cpu"),ram:sum("memMb"),
      crash:ps.filter(p=>p.st==="crashed").length,missing:ps.filter(lacks).length,
      attention:ps.filter(p=>p.st==="crashed"||lacks(p)).length};
  }
  function facts(items){
    return items.map(([k,v])=>`<div class="fact"><span>${esc(k)}</span><code>${esc(v??"—")}</code></div>`).join("");
  }
  function paintMetrics(){
    const t=totals();
    text("running-total",`${t.run} / ${projects.size}`);
    text("cpu-total",unit(t.cpu,"%"));text("ram-total",unit(t.ram," MB",0));
    text("attention-total",t.attention);
    text("attention-note",`${t.crash} crash · ${toolsKnown?t.missing:"?"} thiếu công cụ`);
    $("cpu-trend").innerHTML=graph(totalCpuHistory,"good","CPU tổng (%)");
    $("ram-trend").innerHTML=graph(totalRamHistory,"ram","RAM tổng (MB)");
    for(const [id,r] of rowRefs){
      const p=projects.get(id); if(!p) continue;
      const c=unit(p.met.cpu,"%"),m=unit(p.met.memMb," MB",0);
      if(r.cpu.textContent!==c) r.cpu.textContent=c;
      if(r.ram.textContent!==m) r.ram.textContent=m;
    }
    const p=getCurrent();
    if(p && tab==="process" && page==="projects"){
      $("process-values").innerHTML=facts([["PID",p.met.pid], [p.ports.length?"TCP đang nghe":"Port dự kiến",p.ports.join(", ")||portOf(p)],
        ["Uptime",uptime(p.met.uptimeSec)],["CPU",unit(p.met.cpu,"%")],
        ["RAM",unit(p.met.memMb," MB")],["Exit code",p.code]]);
      $("process-cpu").innerHTML=graph(p.cpuHist,"good",p.name+" CPU (%)");
      $("process-ram").innerHTML=graph(p.ramHist,"ram",p.name+" RAM (MB)");
    }
  }
  function schedulePoll(delay=prefs.rate*1000){
    clearTimeout(pollTimer); if(disposed||!connected) return;
    if(polling){pollAgain=true;return;}
    pollTimer=setTimeout(poll,delay);
  }
  async function poll(){
    if(disposed||!connected||polling) return;
    polling=true;
    try {
      const ps=[...projects.values()];
      if(ps.length){
        const gens=new Map(ps.map(p=>[p.id,p.gen]));
        const rows=await call("project_metrics",{ids:ps.map(p=>p.id),paths:Object.fromEntries(ps.map(p=>[p.id,p.path]))});
        let structural=false;
        for(const m of rows){
          const p=projects.get(m.id);
          if(!p||p.gen!==gens.get(p.id)||p.commandBusy||p.stopToken) continue;
          const ports=m.ports??[];
          if(p.external!==!!m.external || ports.join()!==p.ports.join()) structural=true;
          if(p.external&&!m.alive) p.st="stopped";
          p.external=!!m.external;p.startedAt=m.startedAt;
          p.ports=ports;
          if(m.alive){
            const starting=p.st==="starting"&&!m.external;
            const listening=p.requestedPort?ports.includes(p.requestedPort):ports.length>0;
            const ready=listening||(!p.waitForPort&&elapsed(p.startTime)>=2);
            if(p.st!=="running"&&(!starting||ready)){
              p.st="running";p.code=null;structural=true;
              if(starting)toast(`${p.name}: đã chạy sau ${elapsed(p.startTime)}s · PID ${m.pid}`);
            }
            p.met={pid:m.pid??null,cpu:m.cpu??null,memMb:m.memMb??null,uptimeSec:m.uptimeSec??null};
          }else{
            // Chỉ project-exit phân biệt crash, stop và exit code. Không lấy
            // mẫu alive=false để ghi đè một lần start/exit đang đi qua IPC.
            p.met=blankMetric();
          }
          pushSample(p.cpuHist,p.met.cpu);pushSample(p.ramHist,p.met.memMb);
        }
        const t=totals();pushSample(totalCpuHistory,t.cpu);pushSample(totalRamHistory,t.ram);
        if(structural){paintTable();paintInspector(false);} else paintMetrics();
      }
      lastMetricError="";
    }catch(e){
      const err=errorText(e);
      if(err!==lastMetricError){toast(err,true);lastMetricError=err;}
    }finally{
      polling=false;const immediate=pollAgain;pollAgain=false;
      const starting=[...projects.values()].some(p=>p.st==="starting");
      schedulePoll(immediate?60:starting?1000:prefs.rate*1000);
    }
  }

  let scanPath="";
  async function scan(pick){
    if(scanning) return;
    scanning=true;paintTable();
    try{
      const root=pick||!activeRoot?await call("pick_folder"):activeRoot;
      if(!root) return;
      scanPath=root;paintTable();
      const rows=(await call("scan_root",{root})).map(normalize).filter(Boolean);
      const pathKey=path=>path.replaceAll("/","\\").replace(/\\+$/,"").toLowerCase();
      const known=new Map([...projects.values()].map(p=>[pathKey(p.path),p.id]));
      for(const row of rows)row.id=known.get(pathKey(row.path))??row.id;
      const box=document.createElement("div"), list=document.createElement("div");
      const line=document.createElement("p");
      line.textContent=rows.length?`${rows.length} project phát hiện tại ${root}.`:
        `Không tìm thấy project được hỗ trợ tại ${root}. Danh sách đang quản lý không thay đổi.`;
      box.append(line);list.className="scan-list";box.append(list);
      const choices=new Set();
      for(const p of rows){
        const exists=projects.has(p.id),label=document.createElement("label");
        label.className="scan-item";
        label.innerHTML=`<input type="checkbox" ${exists?"disabled":""} checked><span>
          <b>${esc(p.name)}</b> · ${esc(p.stackLabel)} ${exists?'<b class="good">ĐÃ CÓ</b>':""}
          <small>${esc(p.path)}</small><small>${esc(p.runCommand)} · port ${p.port??"—"}</small>
          <small>${esc(p.gitBranch??"Không có thông tin Git")} · ${p.gitDirty===null?"—":p.gitDirty+" file thay đổi"}</small></span>`;
        if(!exists) choices.add(p.id);
        label.querySelector("input").onchange=e=>{
          if(e.target.checked) choices.add(p.id);else choices.delete(p.id);
          const b=$("dialog-actions").querySelector('[data-choice="add"]');
          if(b){b.disabled=!choices.size;b.textContent=`Thêm đã chọn (${choices.size})`;}
        };
        list.append(label);
      }
      const addable=choices.size;
      const result=await ask("Kết quả quét",box,addable?
        [["cancel","Hủy"],["add",`Thêm đã chọn (${choices.size})`,true]]:
        [["ok","Đóng",true]]);
      if(result==="cancel") return;
      for(const row of rows){
        const old=projects.get(row.id);
        if(!old) continue;
        if(old.name===old.path.split(/[\\/]/).pop())old.name=row.name;
        old.defaults=null;old.behind=null;old.port=row.port;
        if(row.runCommand==="iisexpress" && /^dotnet run --project "[^"]+"$/.test(old.runCommand)) old.runCommand=row.runCommand;
        old.gitBranch=row.gitBranch;
        old.gitDirty=row.gitDirty;
      }
      saveProjects();
      schedulePoll(0);
      activeRoot=root;
      if(!demo){prefs.activeRoot=root;savePrefs();}
      const added=rows.filter(p=>choices.has(p.id)&&!projects.has(p.id));
      if(result==="add"){
        added.forEach(addProject);saveProjects();
        if(added.length){
          $("project-search").value="";
          $("group-filter").value="";
          $("project-filter").value="all";
          inspectId=added[0].id;tab="logs";
        }
        toast(`Đã thêm ${added.length} project. Chưa chạy lệnh nào.`);
        schedulePoll(0);
      }
      groupOptions();projectOptions();paintInspector(true);paintDoctor();void act(checkBranches)();
    }finally{scanning=false;scanPath="";paintTable();}
  }
  click("pick",()=>scan(true));click("rescan",()=>scan(false));

  function inspectView(p){
    if(!logViews.has(p.id)) logViews.set(p.id,{level:"all",q:"",follow:true,top:0});
    return logViews.get(p.id);
  }
  async function defaultsFor(p){
    if(!p.defaults){
      p.defaults=demo?{command:demoRows.find(v=>v.id===p.id)?.runCommand||p.runCommand,
        routes:p.stack==="dotnet"?["/swagger"]:[],sources:[],tls:[]}:
        await call("project_defaults",{path:p.path,stack:p.stack});
    }
    return p.defaults;
  }
  function showLinks(p,force=false){
    const field=$("routes");
    const routes=p.routes??p.defaults?.routes??[];
    $("undo-links").hidden=!p.previousRoutes;
    $("undo-command").hidden=!p.previousCommand;
    if(field.dataset.id!==p.id||force){
      field.dataset.id=p.id;
      field.value=routes.join("\n");
    }
    const sources=[...new Set(p.defaults?.sources??[])];
    text("detected",sources.length?"Phát hiện từ "+sources.join(", "):"");
    const quick=$("quick-open");
    quick.hidden=!routes.length||!portOf(p);
    quick.textContent=routes[0]||"";
    quick.title=routes[0]||"";
    $("local-links").replaceChildren(...routes.map(route=>{
      const button=document.createElement("button");
      button.textContent=route;button.disabled=!portOf(p);
      button.onclick=act(()=>openPort(p,portOf(p),route));
      return button;
    }));
  }
  click("quick-open",()=>{
    const p=getCurrent();
    return openPort(p,portOf(p),(p.routes??p.defaults.routes)[0]);
  });
  $("links-form").onsubmit=e=>{
    e.preventDefault();
    const p=getCurrent();
    const routes=$("routes").value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
    if(routes.some(v=>!/^\/(?!\/)[^\\\s]*$/.test(v)))return toast("Nhập đường dẫn bắt đầu bằng /, ví dụ /swagger.",true);
    if(p.routes && p.routes.join("\n")!==routes.join("\n"))p.previousRoutes=p.routes;
    p.routes=[...new Set(routes)];
    saveProjects();showLinks(p,true);toast("Đã lưu đường dẫn.");
  };
  click("undo-links",()=>{
    const p=getCurrent();
    p.routes=p.previousRoutes;p.previousRoutes=null;
    saveProjects();showLinks(p,true);
  });
  click("undo-command",()=>{
    const p=getCurrent();
    p.runCommand=p.previousCommand;p.previousCommand=null;
    draftCommands.delete(p.id);$("run-command").value=p.runCommand;
    saveProjects();paintTable();paintInspector(false);
  });
  click("reset-links",async()=>{
    const p=getCurrent();
    p.defaults=null;
    await defaultsFor(p);
    if(p.routes)p.previousRoutes=p.routes;
    p.routes=null;saveProjects();
    if(getCurrent()===p)showLinks(p,true);
  });
  click("reset-command",async()=>{
    const p=getCurrent();
    const defaults=await defaultsFor(p);
    if(p.runCommand!==defaults.command)p.previousCommand=p.runCommand;
    p.runCommand=defaults.command;draftCommands.delete(p.id);
    saveProjects();paintTable();paintInspector(false);
    if(getCurrent()===p)$("run-command").value=p.runCommand;
    toast("Đã khôi phục lệnh mặc định.");
  });
  click("expand",()=>{
    const expanded=$("page-projects").classList.toggle("expanded");
    const label=expanded?"Thu nhỏ Inspector":"Phóng to Inspector";
    $("expand").title=label;$("expand").setAttribute("aria-label",label);
  });
  function paintInspector(force){
    const p=getCurrent();$("inspector").hidden=!p;
    if(!p){$("page-projects").classList.remove("expanded");return;}
    showLinks(p);
    if(!p.defaults&&!p.loadingDefaults){
      p.loadingDefaults=true;
      void act(async()=>{
        try{
          await defaultsFor(p);
          if(getCurrent()===p)showLinks(p,document.activeElement!==$("routes"));
        }finally{p.loadingDefaults=false;}
      })();
    }
    text("inspect-name",p.name);$("inspect-status").innerHTML=badge(p);
    if(p.st==="starting")tickStartup();
    $("inspect-restart").disabled=p.external||p.commandBusy||!!p.stopToken;
    for(const b of all("[data-tab]")){
      b.classList.toggle("active",b.dataset.tab===tab);
      b.setAttribute("aria-pressed",String(b.dataset.tab===tab));
    }
    for(const name of ["logs","process","git","terminal"]) $("inspect-"+name).hidden=name!==tab;
    if(tab==="logs"){
      const v=inspectView(p);
      $("level").value=v.level;
      if($("log-search").value!==v.q) $("log-search").value=v.q;
      followButton(v);paintLogs(force);
    }
    if(tab==="process"){
      text("process-path",p.path);
      const input=$("run-command");
      if(force||input.dataset.id!==p.id){
        input.dataset.id=p.id;input.value=draftCommands.get(p.id)??p.runCommand;
      }
      const field=$("run-port");
      if(force||field.dataset.id!==p.id){
        field.dataset.id=p.id;
        field.value=p.override??"";
        field.placeholder=String(p.port??"Tự động");
      }
      $("apply-port").hidden=p.external||p.st!=="running";
      $("open-port").disabled=!portOf(p);
      $("remove-project").disabled=p.commandBusy||p.pulling||!!p.stopToken;
      paintMetrics();
    }
    if(tab==="git") paintGit(p);
    if(tab==="terminal"&&force){
      $("term-project").value=p.id;
      const session=[...terms.values()].find(t=>t.pi===p.id&&!t.exited);
      selectTerm(terms.get(currentTerm)?.pi===p.id?currentTerm:session?.id);
    }
  }
  all("[data-tab]").forEach(b=>b.onclick=act(()=>{
    const p=getCurrent();if(!p) return;
    if(tab==="logs") inspectView(p).top=$("logbox").scrollTop;
    tab=b.dataset.tab;paintInspector(true);
    if(tab==="git") return refreshGit(p);
  }));
  $("run-command").oninput=()=>{const p=getCurrent();if(p)draftCommands.set(p.id,$("run-command").value);};
  $("command-form").onsubmit=e=>{
    e.preventDefault();const p=getCurrent(),cmd=$("run-command").value.trim();
    if(!p||!cmd){toast("Lệnh chạy không được để trống.",true);return;}
    if(cmd!==p.runCommand)p.previousCommand=p.runCommand;
    p.runCommand=cmd;draftCommands.delete(p.id);$("run-command").value=cmd;saveProjects();
    paintTable();paintInspector(false);
    toast("Đã lưu lệnh. Lần Run tiếp theo sẽ dùng lệnh này.");
  };
  $("port-form").onsubmit=e=>{
    e.preventDefault();
    void act(savePort)(e.submitter);
  };
  async function savePort(submitter){
    const p=getCurrent();
    if(!p)return;
    const field=$("run-port");
    const port=validPort(field.valueAsNumber);
    const apply=submitter===$("apply-port") && !p.external && p.st==="running";
    if(apply && port && !demo && !p.ports.includes(port) && !await call("port_available",{port})){
      throw Error(`Port ${port} đang được sử dụng. Project vẫn chạy trên cổng cũ.`);
    }
    p.override=port;
    saveProjects();
    paintTable();
    paintInspector(false);
    if(apply && p.st==="running") return restart(p);
    toast("Đã lưu port cho lần chạy tiếp theo.");
  }
  async function openPort(p,port,route){
    if(!p)return;
    const defaults=await defaultsFor(p);
    port??=portOf(p);
    if(!port)throw Error("Project không có port dự kiến hợp lệ.");
    const protocol=defaults.tls.includes(port)?"https":"http";
    route??=p.routes ? (p.routes[0]??"") : defaults.routes.find(r=>/^\/swagger(?:\/|$)/i.test(r))??"";
    if(/^\/swagger\/?$/i.test(route))route="/swagger/index.html";
    return call("open_external",{target:`${protocol}://localhost:${port}${route}`});
  }
  click("open-port",()=>openPort(getCurrent()));
  click("open-folder",()=>{const p=getCurrent();if(p)return call("open_external",{target:p.path});});
  async function removeProjects(items){
    const list=items.filter(p=>p&&projects.get(p.id)===p);
    if(!list.length)return;
    const pending=p=>p.commandBusy||p.stopToken||p.pulling;
    if(list.some(pending))throw Error("Đợi thao tác đang chạy hoàn tất rồi gỡ project.");
    const managed=list.filter(p=>busy(p)&&!p.external);
    const sessions=[...terms.values()].filter(t=>list.some(p=>p.id===t.pi));
    const details=[...list.map(p=>p.name+" · "+p.path),""];
    if(managed.length)details.push("Sẽ dừng "+managed.length+" project đang chạy trong WorkSpace.");
    if(sessions.length)details.push("Sẽ đóng "+sessions.length+" tab terminal của các project này.");
    if(list.some(p=>p.external))details.push("Phiên chạy bên ngoài vẫn tiếp tục.");
    details.push("Chỉ gỡ khỏi danh sách. Mã nguồn trên đĩa được giữ nguyên.");
    const answer=await ask("Gỡ "+list.length+" project khỏi WorkSpace?",details.join("\n"),
      [["cancel","Hủy"],["yes",managed.length?"Dừng và gỡ":"Gỡ khỏi danh sách",true]]);
    if(answer!=="yes")return;
    for(const p of list){
      if(pending(p)||projects.get(p.id)!==p)throw Error("Trạng thái project đã thay đổi. Hãy chọn lại.");
      if(busy(p)&&!p.external){
        if(!managed.includes(p)||!await stop(p))throw Error("Chưa dừng được "+p.name);
      }
    }
    for(const t of sessions)if(!t.dead)await closeTerminal(t.id);
    if(sessions.some(t=>!t.dead)||list.some(p=>pending(p)||(busy(p)&&!p.external))){
      throw Error("Chưa thể gỡ khi project hoặc terminal đang chuyển trạng thái.");
    }
    for(const p of list){
      if(!demo)await call("db_binding",{path:p.path,clear:true});
      projects.delete(p.id);selected.delete(p.id);draftCommands.delete(p.id);logViews.delete(p.id);
    }
    if(!projects.has(inspectId)){
      inspectId=viewList()[0]?.id||projects.keys().next().value||"";
      tab="logs";
    }
    saveProjects();groupOptions();projectOptions();
    paintTable();paintInspector(true);paintDoctor();toast("Đã gỡ "+list.length+" project khỏi danh sách.");
  }
  click("remove-project",()=>removeProjects([getCurrent()]));
  click("remove-selected",()=>removeProjects([...selected].map(id=>projects.get(id))));


  function levelOf(line,stream){
    if(/\b(error|fatal|panic|exception|failed|eaddrinuse)\b|(?:^|\s)ERR(?:!|:|\s)|\[ERR\]/i.test(line))return "error";
    if(/\b(warn(?:ing)?|deprecated|deprecation)\b|\[WRN\]/i.test(line))return "warn";
    if(/\b(info|debug|trace)\b|\[INF\]/i.test(line))return "info";
    return stream==="err"?"error":"info";
  }
  function putLog(z){
    const p=projects.get(z?.id);if(!p)return;
    const msg=String(z.line??""),n=++p.seq;
    p.log[(n-1)%1500]={n,msg,ts:finite(z.ts)&&Math.abs(z.ts)<8.64e15?z.ts:Date.now(),
      stream:z.stream==="err"?"err":"out",level:levelOf(msg,z.stream)};
    p.count=Math.min(1500,p.count+1);
    if(!logTimer&&page==="projects"&&tab==="logs"&&p.id===inspectId){
      logTimer=setTimeout(()=>{logTimer=0;paintLogs(false);},85);
    }
  }
  const logMatch=(z,v)=>(v.level==="all"||z.level===v.level)&&z.msg.toLowerCase().includes(v.q.toLowerCase());
  function logNode(z){
    const div=document.createElement("div");div.className="log-line";div.dataset.n=z.n;
    div.innerHTML=`<time>${clock(z.ts)}</time><span class="lvl-${z.level}">${z.level.toUpperCase()}</span>
      <small>${z.stream}</small><span class="msg"></span>`;
    div.lastElementChild.textContent=z.msg;return div;
  }
  function followButton(v){
    $("follow").innerHTML=icon(v.follow?"pause":"play")+(v.follow?"Đang follow":"Bật follow");
    $("follow").setAttribute("aria-pressed",String(v.follow));
  }
  function paintLogs(force){
    const p=getCurrent();if(!p||page!=="projects"||tab!=="logs")return;
    const v=inspectView(p),box=$("logbox"),key=JSON.stringify([p.id,v.level,v.q]),
      first=p.seq-p.count+1;
    const reset=force||key!==logKey||logLast>p.seq;
    let top=reset?v.top:box.scrollTop;
    if(reset){box.replaceChildren();logLast=first-1;logKey=key;}
    else{
      while(box.firstElementChild && Number(box.firstElementChild.dataset.n)<first){
        top-=box.firstElementChild.getBoundingClientRect().height;
        box.firstElementChild.remove();
      }
    }
    const frag=document.createDocumentFragment();
    for(let n=Math.max(first,logLast+1);n<=p.seq;n++){
      const z=p.log[(n-1)%1500];if(z && logMatch(z,v))frag.append(logNode(z));
    }
    box.append(frag);logLast=p.seq;
    if(v.follow)box.scrollTop=box.scrollHeight;
    else if(reset||top!==box.scrollTop)box.scrollTop=Math.max(0,top);
    lastScroll=box.scrollTop;v.top=lastScroll;
    text("log-count",`${box.childElementCount} dòng khớp / ${p.count} dòng trong bộ đệm`);
  }
  $("logbox").addEventListener("scroll",()=>{
    const p=getCurrent();if(!p||page!=="projects"||tab!=="logs")return;
    const b=$("logbox"),v=inspectView(p),top=b.scrollTop;
    if(top+1<lastScroll && b.scrollHeight-top-b.clientHeight>4){v.follow=false;followButton(v);}
    lastScroll=top;v.top=top;
  },{passive:true});
  $("level").onchange=()=>{const p=getCurrent();if(p){inspectView(p).level=$("level").value;paintLogs(true);}};
  $("log-search").oninput=()=>{const p=getCurrent();if(p){inspectView(p).q=$("log-search").value;paintLogs(true);}};
  click("follow",()=>{const p=getCurrent();if(p){const v=inspectView(p);v.follow=!v.follow;followButton(v);paintLogs(false);}});
  click("copy-log",async()=>{
    const p=getCurrent();if(!p)return;
    const v=inspectView(p),lines=[];
    for(let n=p.seq-p.count+1;n<=p.seq;n++){
      const z=p.log[(n-1)%1500];if(logMatch(z,v))lines.push(`${clock(z.ts)} ${z.level.toUpperCase()} [${z.stream}] ${z.msg}`);
    }
    if(!lines.length)return toast("Không có dòng khớp để copy.");
    const content=lines.join("\n");
    try{await navigator.clipboard.writeText(content);toast(`Đã copy ${lines.length} dòng.`);}
    catch{
      const ta=document.createElement("textarea");ta.readOnly=true;ta.rows=10;ta.style.width="100%";ta.value=content;
      await ask("Nhấn Ctrl+C để sao chép log",ta,[["ok","Đóng"]],()=>setTimeout(()=>{ta.focus();ta.select();},0));
    }
  });
  click("clear-log",async()=>{
    const p=getCurrent();if(!p)return;
    if(await ask("Xóa bộ đệm log?",`Xóa toàn bộ log của ${p.name} trong giao diện. Không xóa file.`,
      [["cancel","Hủy"],["yes","Xóa log",true]])==="yes"){
      p.log=new Array(1500);p.count=0;if(getCurrent()===p)paintLogs(true);
    }
  });
  function gitDetails(p,g){
    if(!g?.isRepo)return g?"Không phải repo hoặc Git chưa sẵn sàng":"Đang đọc Git…";
    const color=g.dirty>0?"amber":g.behind>0?"danger-text":g.behind===0&&g.dirty===0?"good":"muted";
    const dirty=g.dirty==null?"Chưa rõ thay đổi":g.dirty===0?"Không có thay đổi":g.dirty+" file đang sửa";
    const time=g.fetchedAt?new Date(g.fetchedAt*1000):null;
    const pad=n=>String(n).padStart(2,"0");
    const fetch=time?`fetch lúc ${pad(time.getHours())}:${pad(time.getMinutes())} ${pad(time.getDate())}/${pad(time.getMonth()+1)}`:"Chưa rõ lần fetch";
    const [hash,...message]=(g.lastCommit||"").split(" ");
    return `<div class="git-branch-line ${color}">${icon("git")}
      <strong>${esc(g.branch||"HEAD")} → ${esc(g.upstream||"Chưa có upstream")}</strong>
      <span title="Commit cần pull / commit đi trước">↓${g.behind??"—"} ↑${g.ahead??"—"}</span>
      <span>${dirty}</span></div>
      <div class="git-subject">${hash?`<code>${esc(hash)}</code> ${esc(message.join(" "))}`:"Chưa có commit"}</div>
      <div class="git-location"><span>${esc(g.repoRoot||p.path)}</span>
        <span>${esc(g.remoteUrl||"Chưa có remote")}</span>
        <time title="${time?esc(time.toLocaleString("vi-VN")):""}">${fetch}</time></div>`;
  }
  function paintGit(p){
    const g=p.git;
    $("git-values").innerHTML=gitDetails(p,g);
    $("pull").disabled=p.pulling||!g?.isRepo;
    $("pull").innerHTML=icon("down")+(p.pulling?"Đang xử lý…":"Pull --ff-only");
    $("git-output").hidden=!p.gitOutput;text("git-output",p.gitOutput);
  }
  function refreshGit(p){
    if(!p)return Promise.resolve();
    if(gitPending.has(p.id))return gitPending.get(p.id);
    const req=(async()=>{
      const g=await call("git_status",{path:p.path});
      if(projects.get(p.id)!==p)return;
      p.git=g;p.behind=g.behind;p.gitBranch=g.isRepo?g.branch:null;p.gitDirty=g.isRepo?g.dirty:null;
      if(page==="projects"){paintTable();if(getCurrent()===p&&tab==="git")paintGit(p);}
    })().finally(()=>gitPending.delete(p.id));
    gitPending.set(p.id,req);return req;
  }

  click("refresh-git",()=>refreshGit(getCurrent()));
  let repoVersion=0,detailVersion=0;
  const repoProject=()=>projects.get($("git-project").value);
  const gitCall=(p,action,value="")=>call("git_action",{path:p.path,action,value});
  function parseRefs(data){
    return data.split(/\r?\n/).flatMap(line=>{
      const [ref,mark,symbolic]=line.split("\t");
      const match=ref.match(/^refs\/(heads|remotes|tags)\/(.+)$/);
      if(!match||symbolic)return [];
      return [{kind:match[1],name:match[2],active:mark==="*"}];
    });
  }
  function openRepository(){
    const select=$("git-project");
    select.replaceChildren(...[...projects.values()].map(p=>new Option(p.name,p.id)));
    if(inspectId)select.value=inspectId;
    void act(loadRepository)();
  }
  function filterRows(container,query){
    for(const row of $(container).children){
      row.hidden=!row.textContent.toLowerCase().includes(query.trim().toLowerCase());
    }
  }
  $("ref-search").oninput=e=>filterRows("ref-list",e.target.value);
  $("commit-search").oninput=filterHistory;
  $("git-project").onchange=act(loadRepository);
  function paintRefs(p,refs){
    const list=$("ref-list");
    list.replaceChildren();
    for(const [kind,label] of [["heads","Nhánh local"],["remotes","Remote"],["tags","Tags"]]){
      const heading=document.createElement("h3");
      heading.textContent=label;list.append(heading);
      for(const ref of refs.filter(r=>r.kind===kind)){
        const button=document.createElement("button");
        button.innerHTML=icon(kind==="remotes"?"folder":"git")+"<span>"+esc(ref.name)+"</span>"+(ref.active?'<i class="dot good"></i>':"");
        button.classList.toggle("current",ref.active);
        button.disabled=ref.active;
        button.title=kind==="tags"?"Tìm trong lịch sử":"Chuyển sang "+ref.name;
        button.onclick=act(async()=>{
          if(kind==="tags"){
            $("commit-search").value=ref.name;filterHistory();return;
          }
          if(await ask("Chuyển nhánh?",p.name+" → "+ref.name,[["cancel","Hủy"],["ok","Chuyển",true]])==="ok"){
            await changeGit(p,kind==="heads"?"switch":"track",ref.name);
          }
        });
        list.append(button);
      }
    }
    filterRows("ref-list",$("ref-search").value);
  }
  async function showDiff(p,action,hash="",button=null){
    const version=++detailVersion;
    for(const b of all(".history [data-git]"))b.classList.toggle("current",b.dataset.git===action);
    for(const row of $("commit-list").children)row.classList.toggle("current",row===button);
    text("diff-heading",hash?hash.slice(0,10):action==="working"?"Thay đổi trong thư mục":"Đã stage");
    text("git-diff","Đang đọc…");
    try{
      const changes=action==="working"?await gitCall(p,"changes"):"";
      const diff=await gitCall(p,action,hash);
      if(version!==detailVersion)return;
      const output=(changes+"\n"+diff).trimEnd();
      $("git-diff").innerHTML=output.trim()?output.slice(0,400000).split("\n").map(line=>{
        const color=line.startsWith("+")?"good":line.startsWith("-")?"danger-text":line.startsWith("@@")?"accent":"";
        return '<span class="'+color+'">'+esc(line)+'</span>';
      }).join("\n")+(output.length>400000?"\n… Đã rút gọn":""):"Không có thay đổi.";
      $("git-diff").scrollTop=0;
    }catch(e){if(version===detailVersion)text("git-diff",errorText(e));}
  }
  // Each lane carries a pending parent hash until its own row is reached.
  function drawHistory(p,raw){
    const list=$("commit-list");
    const lanes=[];
    const colors=["var(--blue)","var(--good)","var(--ram)","var(--accent)","var(--bad)","var(--warn)"];
    let nextColor=0,maxLanes=1;
    const laneFor=hash=>({hash,color:colors[nextColor++%colors.length]});
    const x=i=>14+i*15;
    for(const line of raw.split(/\r?\n/)){
      const [parentText,hash,date,author,labels,...subject]=line.split("\x1f");
      if(!hash)continue;
      const parents=parentText.split(" ").filter(Boolean);
      const before=lanes.slice();
      let column=lanes.findIndex(l=>l.hash===hash);
      if(column<0){column=lanes.length;lanes.push(laneFor(hash));}
      const current=lanes[column];
      lanes.splice(column,1);
      let insert=column;
      parents.forEach((parent,i)=>{
        if(lanes.some(l=>l.hash===parent))return;
        lanes.splice(insert++,0,i?laneFor(parent):{hash:parent,color:current.color});
      });
      maxLanes=Math.max(maxLanes,column+1,lanes.length);
      const paths=[];
      function edge(from,y,to,end,color){
        const mid=(y+end)/2;
        paths.push(`<path d="M${x(from)} ${y} C${x(from)} ${mid} ${x(to)} ${mid} ${x(to)} ${end}" stroke="${color}"/>`);
      }
      before.forEach((lane,i)=>{
        if(lane===current)edge(i,0,column,18,lane.color);
        else edge(i,0,lanes.indexOf(lane),36,lane.color);
      });
      for(const parent of parents){
        const target=lanes.findIndex(l=>l.hash===parent);
        edge(column,18,target,36,lanes[target].color);
      }
      const button=document.createElement("button");
      const badges=labels.split(", ").filter(Boolean).map(label=>
        `<b class="ref-chip${label.startsWith("HEAD")?" head-ref":""}">${esc(label)}</b>`).join("");
      button.innerHTML=`<svg class="lanes" aria-hidden="true" fill="none" stroke-width="2">
        ${paths.join("")}<circle cx="${x(column)}" cy="18" r="${parents.length>1?5:4}" stroke="${current.color}" fill="${parents.length>1?"var(--panel)":current.color}"/></svg>
        <span>${badges}${esc(subject.join(" "))}</span><small>${esc(author)}</small><small>${esc(date)}</small><code>${esc(hash.slice(0,8))}</code>`;
      button.title=[subject.join(" "),labels,author,date,hash].filter(Boolean).join(" · ");
      button.onclick=()=>showDiff(p,"commit",hash,button);
      list.append(button);
    }
    $("history-scroll").style.setProperty("--graph-width",Math.max(74,x(maxLanes))+"px");
    if(!list.children.length)text("commit-list","Chưa có commit.");
    filterHistory();
  }
  function filterHistory(){
    const query=$("commit-search").value.trim().toLowerCase();
    $("history-scroll").classList.toggle("searching",!!query);
    for(const row of $("commit-list").children)row.hidden=!row.title.toLowerCase().includes(query);
  }
  async function loadRepository(){
    const p=repoProject(),version=++repoVersion;
    detailVersion++;
    for(const id of ["ref-list","commit-list","git-diff","diff-heading"])text(id,"");
    text("repo-status",p?"Đang đọc "+p.path:"Thêm project trong Projects để xem Git.");
    if(!p)return;
    try{
      await refreshGit(p);
      if(version!==repoVersion)return;
      if(!p.git?.isRepo){text("repo-status","Thư mục chưa có Git · "+p.path);return;}
      const refs=parseRefs(await gitCall(p,"branches"));
      const raw=await gitCall(p,"history");
      if(version!==repoVersion)return;
      paintRefs(p,refs);
      const g=p.git;
      $("repo-status").innerHTML=`<strong>${icon("git")}${esc(g.branch||"HEAD")}</strong>
        <span class="${g.dirty?"amber":"good"}">${g.dirty??"—"} thay đổi</span>
        <span title="Ahead / Behind">↑ ${g.ahead??"—"}　↓ ${g.behind??"—"}</span>
        <small>${esc(p.path)}</small>`;
      drawHistory(p,raw);
      await showDiff(p,"working");
    }catch(e){if(version===repoVersion)text("repo-status",errorText(e));}
  }
  let gitBusy=false;
  async function changeGit(p,action,value=""){
    if(gitBusy)return toast("Git đang xử lý.");
    gitBusy=true;p.pulling=true;p.gitOutput="Đang chạy Git…";
    const controls=all("[data-git],#pull,#git-project");
    controls.forEach(b=>b.disabled=true);
    try{
      const output=action==="pull"?await call("git_pull",{path:p.path}):await gitCall(p,action,value);
      p.gitOutput=output.trim()||"Thành công";
      toast(p.name+" · "+action+" thành công");
    }catch(e){p.gitOutput=errorText(e);toast(p.gitOutput,true);}
    finally{
      try{
        await gitPending.get(p.id)?.catch(()=>{});
        await refreshGit(p);saveProjects();
        if(page==="git"&&repoProject()===p)await loadRepository();
      }finally{
        gitBusy=false;p.pulling=false;controls.forEach(b=>b.disabled=false);
        if(getCurrent())paintGit(getCurrent());
      }
    }
  }
  async function gitButton(action){
    const p=page==="git"?repoProject():getCurrent();
    if(!p)return toast("Chọn project trước.");
    if(action==="view")return showPage("git");
    if(action==="reload")return loadRepository();
    if(action==="working"||action==="staged")return showDiff(p,action);
    if(action==="create"||action==="choose"){
      const input=document.createElement(action==="create"?"input":"select");
      const refs=action==="choose"?parseRefs(await gitCall(p,"branches")).filter(r=>!r.active&&r.kind!=="tags"):[];
      if(action==="choose"){
        if(!refs.length)return toast("Chưa có nhánh khác. Hãy Fetch trước.");
        refs.forEach((r,i)=>input.add(new Option((r.kind==="remotes"?"Remote · ":"")+r.name,i)));
      }else input.placeholder="feature/ten-nhanh";
      const label=action==="create"?"Tạo và chuyển sang nhánh mới":"Chuyển nhánh";
      input.setAttribute("aria-label",label);
      if(await ask(label+" · "+p.name,input,[["cancel","Hủy"],["ok","Xác nhận",true]])!=="ok")return;
      const ref=refs[input.value],value=ref?.name??input.value.trim();
      if(!value)return toast("Cần nhập tên nhánh.",true);
      return changeGit(p,ref?(ref.kind==="heads"?"switch":"track"):"create",value);
    }
    return changeGit(p,action);
  }
  all("[data-git]").forEach(b=>b.onclick=act(()=>gitButton(b.dataset.git)));
  click("pull",()=>gitButton("pull"));


  function paintDoctor(){
    const list=[...tools.values()], missing=list.filter(t=>!t.version).length;
    text("doctor-summary",toolsKnown?`${list.length-missing}/${list.length} sẵn sàng`:"Chưa kiểm tra");
    $("tools").innerHTML=list.map(t=>{
      const ps=[...projects.values()].filter(p=>t.id==="git"||needed(p)===t.id);
      return `<div class="tool">${icon(t.id==="git"?"git":"doctor")}<div><b>${esc(t.label)}</b>
        <small>${esc(t.version||"Không phát hiện trong PATH")}</small>
        <small>Dùng cho: ${esc(ps.map(p=>p.name).join(", ")||"Chưa có project tương ứng")}</small></div>
        <div class="rhs">${t.version?'<span class="badge running"><i class="dot"></i>Sẵn sàng</span>':
          `<button data-install="${esc(t.id)}" class="amber" ${installing.has(t.id)?"disabled":""}>${icon("down")}${installing.has(t.id)?"Đang cài…":"Cài đặt"}</button>`}</div></div>`;
    }).join("")||'<div class="empty">Chưa có kết quả kiểm tra công cụ.</div>';
    $("check-tools").disabled=!!doctorPromise;
  }
  function checkTools(){
    if(doctorPromise)return doctorPromise;
    doctorPromise=(async()=>{
      const rows=await call("doctor");tools.clear();
      rows.forEach(t=>tools.set(t.id,t));toolsKnown=true;
      return rows;
    })().finally(()=>{
      doctorPromise=null;paintDoctor();paintTable();paintInspector(false);
    });
    paintDoctor();return doctorPromise;
  }
  async function install(id){
    const t=tools.get(id);
    if(!t)throw Error("Doctor chưa xác định công cụ cần cài.");
    if(installing.has(id))throw Error(`${t.label} đang được cài; đợi kiểm tra lại.`);
    installing.add(id);paintDoctor();
    $("install-panel").hidden=false;text("install-output",`Đang cài ${t.label} (${t.wingetId})…`);
    try{
      const out=await call("install_tool",{id});
      text("install-output",`${t.label}\n${out||"Trình cài không trả nội dung."}`);
      toast(`${t.label}: trình cài đã hoàn tất.`);
    }catch(e){text("install-output",errorText(e));throw e;}
    finally{
      installing.delete(id);
      if(doctorPromise)await doctorPromise.catch(()=>{});
      await checkTools();
    }
    if(!tools.get(id)?.version)throw Error(`Chưa thấy ${t.label} sau khi cài. Có thể cần mở lại WorkSpace để nhận PATH mới.`);
  }
  $("tools").onclick=act(async e=>{
    const b=e.target.closest("[data-install]");if(!b)return;
    const t=tools.get(b.dataset.install);if(!t||t.version)return;
    if(await ask("Cho phép cài toolchain?",`${t.label}\nGói winget: ${t.wingetId}\n\nWorkSpace sẽ yêu cầu winget tải và cài gói này. Windows có thể hỏi quyền riêng.`,
      [["cancel","Hủy"],["yes","Cho phép cài",true]])==="yes")await install(t.id);
  });
  click("check-tools",async()=>{await checkTools();toast("Đã cập nhật trạng thái toolchain.");});

  function stateChanged(){
    paintTable();paintInspector(false);
  }
  async function start(p,fromRestart=false){
    if(!p||projects.get(p.id)!==p||busy(p)||p.commandBusy||p.stopToken)return;
    p.startTime=Date.now();p.waitForPort=false;
    p.commandBusy=true;p.st="starting";p.code=null;p.met=blankMetric();
    const gen=++p.gen;stateChanged();
    try{
      const args={id:p.id,path:p.path,runCommand:p.runCommand,port:p.override};
      let r;
      try{r=await call("start_project",args);}
      catch(e){
        // Chỉ thử lại lỗi trùng id đã biết, sau một exit được xác nhận.
        if(!fromRestart||!errorText(e).includes("đang chạy rồi")||p.gen!==gen)throw e;
        await sleep(140);r=await call("start_project",args);
      }
      // Process cực ngắn có thể exit trước khi Promise start resolve.
      if(p.gen===gen){
        p.waitForPort=r.waitForPort??!!portOf(p);
        p.requestedPort=args.port;
        p.met={...blankMetric(),pid:r.pid,uptimeSec:0};
      }
    }catch(e){
      if(p.gen===gen){p.st="stopped";p.met=blankMetric();}
      throw e;
    }finally{p.commandBusy=false;stateChanged();schedulePoll(100);}
  }
  function onExit(z){
    const p=projects.get(z?.id);if(!p)return;
    const intentional=!!p.stopToken;
    p.ports=[];p.gen++;p.stopToken=null;p.code=z.code;p.st=intentional||z.code===0?"stopped":"crashed";
    p.met=blankMetric();
    for(const done of [...p.waiters])done(true);
    if(p.st==="crashed")toast(`${p.name}: process bị crash (exit code ${z.code}).`,true);
    else if(intentional)toast(`Đã dừng ${p.name}.`);
    putLog({id:p.id,line:`[WorkSpace] Process thoát · code ${z.code}`,
      stream:p.st==="crashed"?"err":"out",ts:Date.now()});
    stateChanged();
  }
  function exitWaiter(p,ms){
    let finish,timer;
    const promise=new Promise(resolve=>{
      finish=ok=>{clearTimeout(timer);p.waiters.delete(finish);resolve(ok);};
      timer=setTimeout(()=>finish(false),ms);p.waiters.add(finish);
    });
    return {promise,cancel:()=>finish(false)};
  }
  async function stop(p){
    if(p.external||!busy(p)||p.commandBusy||p.stopToken)return false;
    const token={};p.stopToken=token;
    // Đăng ký waiter trước invoke để không mất event nếu process thoát ngay.
    const w=exitWaiter(p,4000);stateChanged();
    let stopError=null;
    const request=call("stop_project",{id:p.id}).then(()=>true,e=>{
      stopError=e;w.cancel();return false;
    });
    try{
      // Không đợi vô hạn nếu backend bị kẹt trong taskkill.
      const exited=await w.promise;
      if(!exited){
        if(stopError)throw stopError;
        throw Error(`${p.name}: chưa nhận project-exit sau 4 giây. Không tự chạy lại; kiểm tra PID trước khi thử tiếp.`);
      }
      // Event là tín hiệu xác nhận; vẫn báo lỗi IPC đến muộn nếu có.
      void request.then(ok=>{if(!ok&&stopError)toast(errorText(stopError),true);});
      return true;
    }finally{w.cancel();if(p.stopToken===token)p.stopToken=null;stateChanged();}
  }
  async function stopMany(list){
    const targets=list.filter(p=>busy(p)&&!p.commandBusy&&!p.stopToken)
      .map(p=>({p,pid:p.met.pid,startedAt:p.startedAt,external:p.external,gen:p.gen}));
    if(!targets.length)return toast("Không có process đủ điều kiện dừng.");
    const outside=targets.some(t=>t.external);
    if(outside||targets.length>1){
      const details=targets.map(({p,pid,external})=>p.name+(external?
        " · phiên ngoài · PID "+pid+" · port "+p.ports.join(", "):"")).join("\n");
      if(await ask("Dừng "+targets.length+" project?",details+(outside?
        "\n\nPhiên ngoài sẽ bị buộc dừng theo PID. Thao tác đang xử lý có thể bị mất.":""),
        [["cancel","Hủy"],["yes","Dừng",true]])!=="yes")return;
    }
    await pool(targets,3,async ({p,pid,startedAt,external,gen})=>{
      try{
        if(projects.get(p.id)!==p||p.gen!==gen||p.external!==external||p.met.pid!==pid||
           p.stopToken||p.commandBusy||!busy(p)||(external&&p.startedAt!==startedAt))
          throw Error(p.name+": phiên đã thay đổi, vui lòng kiểm tra lại.");
        if(!external)return await stop(p);
        p.stopToken={};p.gen++;stateChanged();
        try{
          await call("stop_external",{id:p.id,pid,startedAt});
          p.st="stopped";p.met=blankMetric();p.external=false;p.ports=[];
          toast(p.name+": đã dừng PID "+pid);
        }finally{p.gen++;p.stopToken=null;stateChanged();schedulePoll(0);}
      }catch(e){toast(errorText(e),true);}
    });
  }
  async function restart(p){
    if(!p||p.external||p.commandBusy||p.stopToken)return;
    const wasRunning=busy(p);
    if(wasRunning && !await stop(p))return;
    if(!busy(p))await launchBatch([p],wasRunning);
  }
  function groupProjects(){
    const group=$("group-filter").value;
    return [...projects.values()].filter(p=>!group||group===(p.group?"g:"+p.group:"-"));
  }
  function selectedProjects(){
    return groupProjects().filter(p=>selected.has(p.id));
  }
  async function launchBatch(list,fromRestart=false){
    if(batchBusy)return toast("Một yêu cầu Run đang được xử lý.");
    const ps=list.filter(p=>!busy(p)&&!p.commandBusy&&!p.stopToken);
    if(!ps.length)return toast("Không có project cần khởi động.");
    batchBusy=true;paintTable();
    const runList=xs=>pool(xs,3,async p=>{
      try{await start(p,fromRestart);}catch(e){toast(`${p.name}: ${errorText(e)}`,true);}
    });
    try{
      if(!toolsKnown) await checkTools();
      const ready=ps.filter(p=>!lacks(p)),blocked=ps.filter(lacks);
      const runningReady=runList(ready);
      try{
        if(blocked.length){
          const ids=[...new Set(blocked.map(needed))];
          const detail=blocked.map(p=>`${p.name} → ${needed(p)}`).join("\n");
          const answer=await ask("Một số project thiếu toolchain",
            `${ready.length} project đủ điều kiện được chạy ngay.\n\n${detail}\n\n`+
            `“Chạy tất cả” cho phép cài ${ids.map(id=>tools.get(id)?.wingetId||id).join(", ")} bằng winget, kiểm tra lại rồi chạy phần còn thiếu.\n`+
            "“Chạy phần đủ điều kiện” và “Hủy” không cài gì, không dừng project đã khởi động.",
            [["cancel","Hủy"],["ready","Chạy phần đủ điều kiện"],["all","Chạy tất cả",true]]);
          if(answer==="all"){
            for(const id of ids){
              if(!tools.get(id)?.version){
                try{await install(id);}catch(e){toast(errorText(e),true);}
              }
            }
            await runList(blocked.filter(p=>!lacks(p)));
          }
        }
      }finally{await runningReady;}
    }finally{batchBusy=false;paintTable();}
  }
  click("run-group",()=>launchBatch(selectedProjects()));
  click("stop-group",()=>stopMany(selectedProjects()));
  click("inspect-restart",()=>restart(getCurrent()));

  function projectOptions(){
    const sel=$("term-project"),old=sel.value;
    sel.replaceChildren(...[...projects.values()].map(p=>new Option(p.name,p.id)));
    sel.value=projects.has(old)?old:inspectId;
    $("new-term").disabled=!projects.size;
  }
  function xcolors(){
    const cs=getComputedStyle(document.documentElement),v=k=>cs.getPropertyValue("--"+k).trim();
    return {background:v("inset"),foreground:v("text"),cursor:v("accent"),cursorAccent:v("ink"),
      selectionBackground:v("sel"),red:v("bad"),green:v("good"),yellow:v("warn"),
      blue:v("blue"),magenta:v("ram"),cyan:v("blue"),brightBlack:v("mut")};
  }
  function paintTermTabs(){
    $("term-tabs").innerHTML=[...terms.values()].map(t=>`<span class="term-tab">
      <button data-term="${esc(t.id)}" class="${t.id===currentTerm?"active":""}" aria-pressed="${t.id===currentTerm}">
      ${icon("terminal")}${esc(t.name)} · ${esc(t.shell)}${t.exited?" (đã thoát)":""}</button>
      <button class="close-tab" data-close="${esc(t.id)}" title="Đóng tab" aria-label="Đóng tab ${esc(t.name)}">${icon("x")}</button></span>`).join("");
    $("empty-term").hidden=!!terms.size;
    const t=terms.get(currentTerm);
    text("term-status",t?`${t.path} · ${t.exited?"Shell đã thoát":t.ready?"PTY đang mở":"Đang mở PTY"}`:"Chưa mở terminal");
    paintNav();
  }
  function selectTerm(id){
    currentTerm=terms.has(id)?id:(terms.keys().next().value||"");
    for(const t of terms.values())t.host.hidden=t.id!==currentTerm;
    paintTermTabs();
    const active=$("term-tabs").querySelector(".active");
    if(active)active.scrollIntoView({block:"nearest",inline:"nearest"});
    const t=terms.get(currentTerm);
    if(t&&page==="projects"&&tab==="terminal")requestAnimationFrame(()=>{if(!t.dead){queueFit(t);t.term.focus();}});
  }
  // Đo lưới hiện tại của xterm khi nó nhìn thấy được. Không dùng _core
  // hoặc FitAddon; có phép đo font DOM dự phòng nếu bản vendor đổi markup.
  function fitLocal(t){
    if(t.dead||t.host.hidden||page!=="projects"||!t.host.clientWidth)return null;
    const screen=t.host.querySelector(".xterm-screen");
    const rect=screen?.getBoundingClientRect();
    let w=rect?.width/t.term.cols,h=rect?.height/t.term.rows;
    if(!(w>2&&h>5)){
      const probe=document.createElement("span");
      probe.style.cssText="position:absolute;visibility:hidden;white-space:pre;line-height:normal";
      probe.style.fontFamily=t.term.options.fontFamily;
      probe.style.fontSize=t.term.options.fontSize+"px";probe.textContent="MMMMMMMMMM";
      t.host.append(probe);const r=probe.getBoundingClientRect();w=r.width/10;h=r.height;probe.remove();
    }
    if(!(w>0&&h>0))return null;
    const viewport=t.host.querySelector(".xterm-viewport");
    const gutter=viewport?Math.max(0,viewport.offsetWidth-viewport.clientWidth):0;
    const cols=Math.max(2,Math.min(600,Math.floor((t.host.clientWidth-gutter)/w)));
    const rows=Math.max(1,Math.min(300,Math.floor(t.host.clientHeight/h)));
    if(t.term.cols!==cols||t.term.rows!==rows)t.term.resize(cols,rows);
    return {cols,rows};
  }
  async function syncSize(t){
    if(t.sizing||!t.ready||t.dead||t.exited)return;
    t.sizing=true;
    try{
      while(t.desired&&!t.dead&&!t.exited){
        const size=t.desired;t.desired=null;
        if(t.sent===`${size.cols}:${size.rows}`)continue;
        await call("term_resize",{id:t.id,...size});t.sent=`${size.cols}:${size.rows}`;
      }
    }catch(e){if(!t.dead&&!t.exited)toast(errorText(e),true);}
    finally{t.sizing=false;}
  }
  function queueFit(t){
    clearTimeout(t.fitTimer);
    t.fitTimer=setTimeout(()=>{
      if(t.dead||t.exited||t.closing)return;
      const s=fitLocal(t);if(s){t.desired=s;void syncSize(t);}
    },60);
  }
  function disposeTerm(t){
    if(t.dead)return;t.dead=true;clearTimeout(t.fitTimer);
    t.observer?.disconnect();t.dataSub?.dispose();t.term.dispose();t.host.remove();
    terms.delete(t.id);selectTerm(currentTerm);
    if(tab==="process")paintInspector(false);
  }
  function terminalExit(id){
    const t=terms.get(id);if(!t||t.exited)return;
    if(t.closing){disposeTerm(t);return;}
    t.exited=true;t.ready=false;t.term.options.disableStdin=true;
    t.term.write("\r\n[WorkSpace] Shell đã thoát.\r\n");paintTermTabs();
  }
  async function terminalClipboard(t,copy){
    if(!t||t.dead)return toast("Mở một phiên terminal trước.");
    if(copy){
      const selection=t.term.getSelection();
      if(!selection)return toast("Chọn nội dung cần copy.");
      await navigator.clipboard.writeText(selection);
    }else{
      const data=await navigator.clipboard.readText();
      if(t.dead||t.exited||!t.ready||t.id!==currentTerm)return;
      t.term.paste(data);
    }
    t.term.focus();
  }
  async function openTerminal(p,shell){
    if(!p)throw Error("Chọn project trước khi mở terminal.");
    if(typeof window.Terminal!=="function")throw Error("Không nạp được global Terminal. Kiểm tra ui/vendor/xterm.js.");
    $("term-project").value=p.id;$("term-shell").value=shell;
    const id=globalThis.crypto?.randomUUID?.()||`term-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const host=document.createElement("div");host.className="term-host";
    $("term-area").append(host);
    const term=new window.Terminal({cols:80,rows:24,fontFamily:'"Cascadia Mono", Consolas, monospace',
      fontSize:13,lineHeight:1.1,theme:xcolors(),cursorBlink:true,scrollback:1500,disableStdin:true});
    const t={id,name:p.name,pi:p.id,path:p.path,shell,term,host,ready:false,dead:false,
      exited:false,closing:false,input:"",writes:Promise.resolve(),sent:"",desired:null};
    terms.set(id,t);
    try{
      selectTerm(id);term.open(host);
      term.attachCustomKeyEventHandler(e=>{
        const key=e.key.toLowerCase();
        const copy=e.ctrlKey&&key==="c"&&(e.shiftKey||term.hasSelection());
        const paste=e.ctrlKey&&key==="v";
        if(!copy&&!paste)return true;
        // Let Chromium deliver Ctrl+V through xterm's native paste listener.
        if(paste&&!e.shiftKey)return false;
        e.preventDefault();
        if(e.type==="keydown"&&!e.repeat)void act(()=>terminalClipboard(t,copy))();
        return false;
      });
      t.dataSub=term.onData(data=>{
        // Giữ nguyên thứ tự phím/paste; không để nhiều invoke ghi PTY đua nhau.
        t.writes=t.writes.then(async()=>{
          if(t.ready&&!t.dead&&!t.closing&&!t.exited)await call("term_write",{id,data});
        }).catch(e=>{if(!t.dead&&!t.exited)toast(errorText(e),true);});
      });
      const initial=fitLocal(t)||{cols:80,rows:24};
      await call("term_open",{id,cwd:p.path,shell,...initial});
      if(t.dead)return;
      t.ready=!t.exited;t.sent=`${initial.cols}:${initial.rows}`;
      term.options.disableStdin=t.exited;
      t.observer=new ResizeObserver(()=>queueFit(t));t.observer.observe(host);queueFit(t);
      paintTermTabs();if(currentTerm===id&&page==="projects")term.focus();
    }catch(e){disposeTerm(t);throw e;}
  }
  async function closeTerminal(id){
    const t=terms.get(id);if(!t||t.closing)return;
    if(!t.ready&&!t.exited)return toast("PTY đang mở. Đợi mở xong rồi đóng tab.");
    t.closing=true;
    try{
      if(!t.exited)await call("term_close",{id});
      disposeTerm(t);
    }catch(e){
      if(t.dead||t.exited)disposeTerm(t);else throw e;
    }finally{t.closing=false;}
  }
  $("term-tabs").onclick=act(e=>{
    const close=e.target.closest("[data-close]");
    if(close)return closeTerminal(close.dataset.close);
    const b=e.target.closest("[data-term]");if(b)selectTerm(b.dataset.term);
  });
  click("new-term",()=>openTerminal(projects.get($("term-project").value),$("term-shell").value));


  function paintSettings(){
    $("themes").innerHTML=themeDefs.map(([id,label,...colors])=>`<button class="theme-button" data-theme-id="${id}"
      aria-pressed="${prefs.theme===id}"><span class="swatches">${colors.map(c=>`<i style="--sw:${c}"></i>`).join("")}</span>${label}</button>`).join("");
    $("default-shell").value=prefs.shell;$("rate").value=String(prefs.rate);
  }
  $("themes").onclick=e=>{
    const b=e.target.closest("[data-theme-id]");if(!b)return;
    prefs.theme=b.dataset.themeId;document.documentElement.dataset.theme=prefs.theme;
    for(const t of terms.values())t.term.options.theme=xcolors();
    savePrefs();paintSettings();
  };
  $("root-form").onsubmit=e=>{
    e.preventDefault();const value=$("default-root").value.trim();
    if(value&&!/^(?:[a-z]:[\\/]|\\\\[^\\]+\\[^\\]+|\/)/i.test(value)){
      toast("Nhập đường dẫn tuyệt đối, ví dụ D:\\Dev.",true);return;
    }
    prefs.root=value;if(!prefs.activeRoot&&!demo)activeRoot=value;
    savePrefs();paintTable();toast("Đã lưu thư mục mặc định.");
  };
  click("browse-default",async()=>{
    const path=await call("pick_folder");if(!path)return;
    $("default-root").value=path;$("root-form").requestSubmit();
  });
  $("default-shell").onchange=e=>{
    prefs.shell=e.target.value;$("term-shell").value=prefs.shell;savePrefs();
    toast("Đã lưu shell mặc định cho tab mới.");
  };
  $("rate").onchange=e=>{
    prefs.rate=Number(e.target.value);savePrefs();paintNav();schedulePoll(0);
  };

  async function init(){
    for(const id of ["term-shell","default-shell"]){
      $(id).replaceChildren(...shells.map(s=>new Option(s,s)));$(id).value=prefs.shell;
    }
    $("preview-banner").hidden=!demo;
    text("session-label",demo?"Phiên xem giao diện · không truy cập máy":"Phiên WorkSpace cục bộ");
    if(demo){
      demoRows.slice(0,5).forEach(addProject);
      for(const [i,p] of [...projects.values()].entries()){
        if(i<2){
          const r={id:p.id,pid:++demoPid,startedAt:Date.now()-180000};
          demoRuns.set(p.id,r);p.st="running";p.met.pid=r.pid;
          putLog({id:p.id,line:`Listening on http://localhost:${p.port}`,stream:"out",ts:Date.now()-6000});
          putLog({id:p.id,line:"INFO GET /health 200 3ms",stream:"out",ts:Date.now()-2000});
        }else if(i===3){
          p.st="crashed";p.code=1;putLog({id:p.id,line:"Error: listen EADDRINUSE 127.0.0.1:3030",stream:"err",ts:Date.now()});
        }
      }
    }else{
      const saved=readLocal(KEY_PROJ,[]);
      if(Array.isArray(saved)){
        const valid=saved.map(normalize).filter(Boolean);
        const dotnet=valid.filter(p=>p.stack==="dotnet"&&p.runCommand.startsWith("dotnet run --project "));
        let repairs={};
        for(const p of valid.filter(p=>p.stack==="go" && p.runCommand==="go run .")){
          try{
            const {command}=await tauri.core.invoke("project_defaults",{path:p.path,stack:p.stack});
            if(command && command!==p.runCommand) repairs[p.id]={...p,runCommand:command};
          }catch(e){toast("Không kiểm tra được lệnh Go của "+p.name+": "+errorText(e),true);}
        }
        if(dotnet.length){
          try{Object.assign(repairs,await tauri.core.invoke("repair_dotnet",{saved:dotnet}));}
          catch(e){toast("Không kiểm tra được cấu hình .NET: "+errorText(e),true);}
        }
        for(const p of valid){
          const fixed=repairs[p.id];
          if(fixed&&fixed.id!==p.id&&valid.some(other=>other.id===fixed.id))continue;
          addProject(fixed?{...p,...fixed}:p);
        }
        if(Object.keys(repairs).length&&valid.length===saved.length)saveProjects();
      }
    }
    groupOptions();projectOptions();paintTable();paintInspector(true);paintDoctor();paintSettings();
    if(!demo){
      try{
        if(typeof tauri?.core?.invoke!=="function"||typeof tauri?.event?.listen!=="function")
          throw Error("Thiếu API Tauri 2. Kiểm tra withGlobalTauri và quyền event.");
        const handlers={
          "project-log":putLog,"project-exit":onExit,
          "term-data":z=>{const t=terms.get(z?.id);if(t&&!t.dead&&typeof z.data==="string")t.term.write(z.data);},
          "term-exit":z=>terminalExit(z?.id)
        };
        for(const [name,fn] of Object.entries(handlers))
          releases.push(await tauri.event.listen(name,event=>fn(event.payload)));
        connected=true;
      }catch(e){
        for(const off of releases.splice(0))off();
        const b=$("bridge-error");b.hidden=false;b.textContent=`Không kết nối được backend: ${errorText(e)} Không dùng dữ liệu giả.`;
        return;
      }
    }
    void act(async()=>{
      const info=await call("app_info");text("version",`(${info.version.split(" ")[0]})`);text("platform",info.os);
    })();
    schedulePoll(0);
    setTimeout(()=>void act(async()=>{
      if(!disposed&&!toolsKnown)await checkTools();
      await checkBranches();
    })(),800);
    window.addEventListener("focus",act(checkBranches));
  }
  window.addEventListener("pagehide",e=>{
    if(e.persisted)return;
    disposed=true;clearTimeout(startTimer);clearTimeout(pollTimer);clearTimeout(logTimer);
    for(const off of releases.splice(0)){try{off();}catch{}}
    // Không dựa vào invoke bất đồng bộ trong unload để bảo đảm kill process.
    for(const t of terms.values()){t.observer?.disconnect();clearTimeout(t.fitTimer);}
  });
  init().catch(e=>toast(`Không khởi tạo được WorkSpace: ${errorText(e)}`,true));
})();
