(() => {
  "use strict";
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
    hub:'<circle cx="12" cy="12" r="3"/><circle cx="5" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="12" cy="21" r="2"/><path d="m7 7 3 3m4 0 3-3m-5 8v4"/>',
    support:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2l-2 2v2m0 2v2"/>',
    cron:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    jwt:'<path d="m12 2 9 4v6q0 6-9 10Q3 18 3 12V6zM8 12l3 3 5-6"/>',
    diff:'<path d="M2 4h20v16H2zM12 4v16M5 12h4m6 0h4m-2-2v4"/>',
    toolbox:'<path d="M3 7h18v14H3zM8 7V3h8v4M3 12h18M10 11h4v3h-4z"/>',
    port:'<path d="M2 5h20v14H2zM6 8v4m4-4v4m4-4v4m4-4v4M9 16h6"/>',
    star:'<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z"/>',
    build:'<path d="M13 5a6 6 0 0 0-2 7l-8 7 2 2 8-7a6 6 0 0 0 7-7l-4 4-3-3 4-4a6 6 0 0 0-4 1Z"/>',
    api:'<path d="m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16"/>',
    phone:'<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M10 18h4"/>',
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
  window.ContextMenu.icon=icon;
  if(window.workspaceNoteId)return;
  all("[data-icon]").forEach(e => { e.innerHTML = icon(e.dataset.icon); });

  const themeDefs = [
    ...Appearance.themes,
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
    api:["API Client","api"],
    phonelink:["PhoneLink","phone"],
    aihub:["AI Hub","hub"],
    utilities:["Công cụ","toolbox"],support:["Hỗ trợ","support"],
    doctor:["Doctor","doctor"], settings:["Settings","settings"] };
  const stacks = {
    dotnet:["C#","dotnet"], go:["Go","go"], rust:["Rs","cargo"],
    spring:["SB","java"],java:["J","java"],kotlin:["Kt","java"],flutter:["Fl","flutter"],laravel:["Lv","php"],
    python:["Py","python"],django:["Dj","python"],fastapi:["Fa","python"],flask:["Fk","python"],
    angular:["Ng","node"],vue:["Vue","node"],nuxt:["Nu","node"],nest:["Ns","node"],vite:["Vi","node"],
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
      <button aria-label="Đóng thông báo" title="Đóng">${icon("x")}</button>`;
    const content=box.firstElementChild;
    content.textContent=String(message);
    const timer=setTimeout(()=>box.remove(),5000);
    box.querySelector("button").onclick=()=>{clearTimeout(timer);box.remove();};
    for(const old of [...host.children]){
      if(host.children.length<5)break;
      if(!old.matches(":hover,:focus-within")&&!getSelection().containsNode(old,true))old.remove();
    }
    host.append(box);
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
    background:rawPrefs.background!==false,
    theme:themeDefs.some(x => x[0] === rawPrefs.theme) ? rawPrefs.theme : "graphite",
    root:typeof rawPrefs.root === "string" ? rawPrefs.root : "",
    activeRoot:typeof rawPrefs.activeRoot === "string" ? rawPrefs.activeRoot : "",
    shell:shells.includes(rawPrefs.shell) ? rawPrefs.shell : "PowerShell",
    rate:[1,2,5,10].includes(rawPrefs.rate) ? rawPrefs.rate : 2,
    folded:typeof rawPrefs.folded==="boolean"?rawPrefs.folded:null
  };
  const savePrefs = () => writeLocal(KEY_PREF, prefs);
  const appearance = Appearance.mount($("themes"), prefs.theme, readLocal, writeLocal, refreshTerminalColors);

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
  function requirements(p){
    const cmd=p.runCommand.trim(),base=stacks[p.stack][1];
    if(cmd==="iisexpress"||/^(?:\.venv|venv)[\\/]Scripts[\\/]python\.exe/i.test(cmd))return [];
    const first=cmd.split(/\s/)[0];
    if(["uv","poetry","bun"].includes(first))return [first];
    return ["mvn","gradle","pnpm","npm","yarn"].includes(first)?[base,first]:[base];
  }
  const needed=p=>requirements(p).find(id=>!tools.get(id)?.version)||stacks[p.stack][1];
  const lacks=p=>toolsKnown&&requirements(p).some(id=>!tools.get(id)?.version);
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
      buildCommands:Array.isArray(v.buildCommands)?v.buildCommands.slice(0,4).map(x=>typeof x==="string"?x:""):[],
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

  const demoApi=new Map();
  async function demoCall(cmd, a) {
    await sleep(35);
    switch (cmd) {
      case "phone": return a.action==="ips"?[]:a.action==="scan"?{}:null;
      case "app_info": return {version:"1.1.0 · preview",os:"Windows mẫu"};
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
      case "api_client":
        if(a.input.op==="load")return demoApi.get(a.input.key);
        if(a.input.op==="save"){demoApi.set(a.input.key,JSON.parse(a.input.body));return}
        throw Error("Mở ứng dụng để gửi API.");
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
    build_project:"thực hiện lệnh build",cancel_build:"hủy build",
    phone:"thực hiện thao tác PhoneLink",
    api_client:"thực hiện thao tác API",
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
  const CM=window.ContextMenu;
  CM.error=e=>toast(errorText(e),true);
  const confirmMenu=async(title,details)=>await ask(title,details,[["cancel","Hủy"],["yes","Xác nhận",true]])==="yes";
  async function menuName(title,old=""){
    const input=document.createElement("input");input.value=old;input.maxLength=160;
    if(await ask(title,input,[["cancel","Hủy"],["ok","Lưu",true]],()=>setTimeout(()=>input.select(),0))==="ok")return input.value.trim();
  }
  const navKey="workspace-nav-v1";
  const navPrefs=readLocal(navKey,{})||{};
  const navOrder=()=>[...new Set([...(Array.isArray(navPrefs.order)?navPrefs.order:[]),...Object.keys(pages)])].filter(k=>Object.hasOwn(pages,k));
  const navHidden=new Set((Array.isArray(navPrefs.hidden)?navPrefs.hidden:[]).filter(k=>k!=="projects"));
  function saveNav(){
    navPrefs.hidden=[...navHidden];writeLocal(navKey,navPrefs);paintNav();
  }
  CM.bind($("sidebar"),e=>{
    const key=e.target.closest("[data-page]")?.dataset.page,order=navOrder(),pos=order.indexOf(key);
    const move=delta=>{order.splice(pos,1);order.splice(pos+delta,0,key);navPrefs.order=order;saveNav();};
    return [pages[key]?.[0]||"Điều hướng",[
      ["panel",$("layout").classList.contains("folded")?"Mở rộng":"Thu gọn",()=>$("fold").click()],
      ["grid","Hiện / ẩn mục",order.map(k=>[pages[k][1],(navHidden.has(k)?"Hiện ":"Ẩn ")+pages[k][0],()=>{
        if(navHidden.has(k))navHidden.delete(k);
        else {navHidden.add(k);if(page===k)showPage("projects");}
        saveNav();
      },k==="projects"])],
      ["plus","Di chuyển lên",()=>move(-1),pos<=0],
      ["down","Di chuyển xuống",()=>move(1),pos<0||pos===order.length-1],
      ["restart","Khôi phục menu",()=>{navPrefs.order=[];navHidden.clear();saveNav();}]
    ]];
  });
  function dbMenu(row){
    const live=dbLive.some(x=>x.profile.id===row.id);
    const use=key=>{if(!dbWorking){selectDb(row);$("db-"+key).click();}};
    return [row.name||row.database,[
      ["database",live?"Mở dữ liệu":"Kết nối",()=>use(live?"browse":"connect"),dbWorking],
      ["stop","Ngắt kết nối",()=>disconnectSource(row.id),!live||dbWorking],
      ["doctor","Kiểm tra kết nối",()=>use("test"),dbWorking],
      ["settings","Chỉnh sửa",()=>{selectDb(row);$("db-name").focus();},dbWorking||live],
      ["copy","Nhân bản cấu hình",()=>{selectDb({...row,id:undefined,secret:false,name:row.name+" (copy)"});$("db-name").select();},dbWorking],
      null,["trash","Xóa kết nối",()=>use("delete"),dbWorking||!dbSaved.some(x=>x.id===row.id)]
    ]];
  }
  function groupMenu(group){
    const list=[...projects.values()].filter(p=>p.group===group);
    function rename(name){
      for(const p of list)p.group=name;
      saveProjects();groupOptions();$("group-filter").value=name?"g:"+name:"";paintTable();
    }
    return [group||"Nhóm project",[
      ["grid","Gán project vào nhóm",()=>{selected.clear();$("group-filter").value=group?"g:"+group:"";paintTable();return editGroup();}],
      ["settings","Đổi tên nhóm",async()=>{const n=await menuName("Đổi tên nhóm",group);if(n&&n!==group){if(groupOptions().includes(n))throw Error("Tên nhóm đã tồn tại");rename(n);}},!group],
      null,["play","Chạy nhóm",()=>launchBatch(list),!group||!list.some(p=>!busy(p))],
      ["play","Chạy theo phụ thuộc",()=>smartRun(list),!group||batchBusy],
      ["stop","Dừng nhóm",()=>stopMany(list),!group||!list.some(p=>busy(p))],
      null,["trash","Xóa nhóm",async()=>{if(await confirmMenu("Xóa nhóm "+group+"?","Giữ lại toàn bộ project và mã nguồn."))rename("");},!group]
    ]];
  }
  for(const id of ["group-filter","manage-groups"])CM.bind($(id),()=>groupMenu($("group-filter").value.startsWith("g:")?$("group-filter").value.slice(2):""));
  CM.bind($("logbox"),e=>{
    const line=e.target.closest(".log-line"),rows=[...$("logbox").children].map(r=>r.innerText);
    return ["Log · "+rows.length+" dòng",[
      ["phone","Gửi dòng log qua PhoneLink",()=>dev.send("Log",line.innerText),!line],
      ["phone","Gửi log đã lọc qua PhoneLink",()=>dev.send("Log",rows.join("\n")),!rows.length],
      ["copy","Sao chép dòng",()=>CM.copy(line.innerText),!line],
      ["copy","Sao chép tất cả dòng khớp",()=>$("copy-log").click(),!rows.length],
      ["down","Xuất log đang hiển thị",()=>CM.save("log",rows.join("\n")),!rows.length],
      null,["search","Tìm kiếm",()=>$("log-search").select()],
      ["warn","Chỉ hiện lỗi",()=>{$("level").value="error";$("level").onchange();}],
      ["restart","Bỏ bộ lọc",()=>{$("level").value="all";$("log-search").value="";$("log-search").oninput();$("level").onchange();}],
      ["trash","Xóa log",()=>$("clear-log").click()]
    ]];
  });
  CM.bind($("tools"),e=>{
    const id=e.target.closest(".tool")?.dataset.tool,t=tools.get(id);
    if(!t)return;
    return [t.label,[
      ["down","Hướng dẫn cài",()=>toolHelp(t)],
      ["restart","Kiểm tra lại",checkTools],
      ["down","Cài đặt",()=>e.target.closest(".tool").querySelector("[data-install]").click(),!!t.version||!t.wingetId||installing.has(id)],
      ["down","Cập nhật",async()=>{if(await confirmMenu("Cập nhật công cụ?","winget upgrade · "+t.wingetId))await install(id,true);},!t.version||!t.wingetId||installing.has(id)],
      ["folder","Mở thư mục",()=>call("tool_folder",{id}),!t.version],
      ["copy","Sao chép phiên bản",()=>CM.copy(t.version),!t.version]
    ]];
  });
  let splitId="";
  function termMenu(t,onTab){
    if(!t)return;
    const p=projects.get(t.pi);
    const clone=()=>openTerminal(p,t.shell);
    const others=[...terms.values()].filter(o=>o!==t);
    const close=async list=>{
      if(!await confirmMenu("Đóng "+list.length+" terminal?","Lệnh đang chạy trong các tab sẽ bị ngắt."))return;
      for(const o of list)await closeTerminal(o.id);
    };
    const tabs=[
      ["settings","Đổi tên tab",async()=>{const n=await menuName("Tên terminal",t.name);if(n){t.name=n;paintTermTabs();}}],
      ["copy","Nhân bản terminal",clone,!p],
      ["restart","Khởi động lại",async()=>{if(await confirmMenu("Khởi động lại terminal?",t.name+" · Các lệnh đang chạy sẽ bị ngắt.")){await closeTerminal(t.id);if(!terms.has(t.id))await clone();}},!p],
      null,["trash","Đóng tab",()=>close([t])],["trash","Đóng tab khác",()=>close(others),!others.length],
      ["trash","Đóng tất cả terminal",()=>close([t,...others])]
    ];
    if(onTab)return [t.name,tabs];
    return [t.name,[
      ["copy","Sao chép",()=>terminalClipboard(t,true),!t.term.hasSelection(),"Ctrl+C"],
      ["logs","Dán",()=>terminalClipboard(t,false),t.exited||!t.ready,"Ctrl+V"],
      ["grid","Chọn tất cả",()=>t.term.selectAll()],
      ["restart","Xóa màn hình",()=>t.term.clear()],
      null,["panel",splitId?"Bỏ chia đôi":"Chia đôi terminal",async()=>{
        if(splitId){splitId="";selectTerm(t.id);return;}
        await clone();if(terms.has(t.id)&&currentTerm!==t.id){splitId=t.id;selectTerm(currentTerm);}
      },!p],["terminal","Quản lý tab",tabs],["trash","Dừng terminal",()=>close([t])]
    ]];
  }
  CM.bind($("term-tabs"),e=>termMenu(terms.get(e.target.closest(".term-tab")?.querySelector("[data-term]").dataset.term),true));
  function portMenu(p,port){
    const url=async()=>((await defaultsFor(p)).tls.includes(port)?"https":"http")+"://localhost:"+port;
    return ["Port "+port,[
      ["link","Mở trình duyệt",()=>openPort(p,port,"")],
      ["link","Mở Swagger",()=>openPort(p,port,"/swagger/index.html")],
      ["copy","Sao chép URL",async()=>CM.copy(await url())],
      ["settings","Đổi port",()=>{openInspectorTab(p.id,"process");$("run-port").focus();}],
      ["cpu","PID project · "+(p.met.pid||"—"),()=>CM.copy(p.met.pid),!p.met.pid]
    ]];
  }
  async function confirmGit(p,action,value,label,detail=value){
    if(gitBusy||repoProject()!==p)return;
    if(await confirmMenu(label+"?",p.name+" · HEAD "+(p.git?.branch||"")+"\n"+detail))await changeGit(p,action,value);
  }
  async function branchAt(p,ref){
    const name=await menuName("Tạo nhánh từ "+ref);
    if(name)await changeGit(p,"branch-at",ref+"\n"+name);
  }
  function refMenu(p,ref){
    const {active,name,kind}=ref,full="refs/"+kind+"/"+name;
    return [name,[
      ["git","Checkout",()=>confirmGit(p,kind==="tags"?"detach":kind==="heads"?"switch":"track",kind==="tags"?full:name,"Checkout",name),active||gitBusy],
      ["down","Fetch",()=>changeGit(p,"fetch"),gitBusy],
      ["down","Pull --ff-only",()=>confirmGit(p,"pull","","Pull",name),!active||gitBusy],
      ["link","Push",()=>confirmGit(p,"push",name,"Push nhánh đang chọn",name+" → nhánh cùng tên trên remote"),!active||gitBusy],
      null,["plus","Tạo nhánh từ đây",()=>branchAt(p,full),gitBusy],
      ["git","Merge vào HEAD",()=>confirmGit(p,"merge",full,"Merge vào nhánh hiện tại"),active||gitBusy],
      ["logs","So sánh với HEAD",()=>showDiff(p,"compare",full),active],
      ["copy","Sao chép tên",()=>CM.copy(name)],
      null,["trash","Xóa nhánh local",()=>confirmGit(p,"delete-branch",name,"Xóa nhánh local đã merge"),active||kind!=="heads"||gitBusy]
    ]];
  }
  function commitMenu(p,hash,button,isMerge){
    return [hash.slice(0,12),[
      ["copy","Sao chép mã commit",()=>CM.copy(hash)],
      ["copy","Sao chép nội dung",async()=>CM.copy((await gitCall(p,"message",hash)).trimEnd())],
      ["logs","Xem thay đổi",()=>showDiff(p,"commit",hash,button)],
      ["grid","So sánh với HEAD",()=>showDiff(p,"compare",hash)],
      null,["plus","Tạo nhánh từ đây",()=>branchAt(p,hash),gitBusy],
      ["git","Checkout (detached HEAD)",()=>confirmGit(p,"detach",hash,"Chuyển sang detached HEAD"),gitBusy],
      ["down","Cherry-pick",()=>confirmGit(p,"cherry-pick",hash,"Cherry-pick vào HEAD"),isMerge||gitBusy],
      ["restart","Revert",()=>confirmGit(p,"revert",hash,"Tạo commit đảo ngược"),isMerge||gitBusy,"",true]
    ]];
  }
  function fileMenu(p,file,status){
    const busy=gitBusy||demo;
    return [file,[
      ["logs","Xem diff",()=>showDiff(p,"file-diff",file)],
      ["folder","Mở bằng Notepad",()=>gitCall(p,"open-file",file),status.includes("D")],
      ["copy","Sao chép đường dẫn",()=>CM.copy(file)],
      null,["plus","Stage",()=>changeGit(p,"stage",file),busy||status[1]===" "],
      ["restart","Unstage",()=>changeGit(p,"unstage",file),busy||" ?".includes(status[0])],
      ["trash","Bỏ thay đổi chưa stage",()=>confirmGit(p,"discard",file,"Bỏ thay đổi chưa stage",file+"\nKhông thể hoàn tác nội dung bị mất."),busy||![" M"," D","MM","MD","AM","AD"].includes(status)]
    ]];
  }
  function fileRows(p,entries,action){
    const list=document.createDocumentFragment();
    for(const entry of entries.split("\0").filter(Boolean)){
      const file=entry.slice(3),status=entry.slice(0,2);
      if(action==="staged"&&" ?".includes(status[0]))continue;
      const b=document.createElement("button");b.className="git-file";b.textContent=status+"  "+file;
      b.title="Nhấp để xem diff · Chuột phải để thao tác";
      b.onclick=()=>showDiff(p,"file-diff",file);
      CM.bind(b,()=>fileMenu(p,file,status));list.append(b);
    }
    $("git-diff").prepend(list);
  }
  function paintNav() {
    const missingCount = Array.from(tools.values()).filter(t => !t.version).length;
    $("nav").innerHTML = navOrder().filter(k=>!navHidden.has(k)).map(k => {
      const [label,ic]=pages[k];
      const n = k === "projects" ? projects.size :
        k === "doctor" && toolsKnown ? missingCount : null;
      return `<button class="nav-button ${page===k?"active":""}" data-page="${k}" title="${label}"
        aria-label="${label}" ${page===k?'aria-current="page"':""}>${icon(ic)}
        <span class="nav-label">${label}</span>${n===null?"":`<span class="nav-number">${n}</span>`}</button>`;
    }).join("");
    paintSidebar();
    text("crumb", pages[page][0]); text("sample-label",`Lấy mẫu: ${prefs.rate} s`);
  }
  const narrowSidebar=matchMedia("(max-width:1100px)");
  function paintSidebar(){
    const folded=prefs.folded??narrowSidebar.matches;
    const button=$("fold");
    $("layout").classList.toggle("folded",folded);
    button.setAttribute("aria-expanded",String(!folded));
    button.title=folded?"Mở rộng sidebar":"Thu gọn sidebar";
    button.setAttribute("aria-label",button.title);
  }
  narrowSidebar.addEventListener("change",paintSidebar);
  click("fold",()=>{
    prefs.folded=!$("layout").classList.contains("folded");
    paintSidebar();
    savePrefs();
  });
  const dev=window.devShare=window.PhoneDev.setup({call,ask,toast,portOf,defaultsFor});
  click("inspect-phone",()=>dev.project(getCurrent()));
  const api=window.setupApi({$,call,CM,confirmMenu,toast,esc,ask,act,projects,portOf,defaultsFor});
  const utilities=window.setupUtilities({$,call,CM,confirmMenu,toast,esc,act,projects,clock,levelOf,getCurrent,
    active:()=>page==="utilities"&&!hiddenToTray,openPort,stopMany,
    assign:(p,port)=>{p.override=port;saveProjects();paintTable();paintInspector(false);},
    inspect:p=>{selectProject(p.id);showPage("projects");}
  });
  click("inspect-ai",()=>showPage("aihub",inspectId));
  click("inspect-api",()=>showPage("api",inspectId));
  const phoneLink=window.setupPhoneLink({call,act,toast,confirmMenu,open:()=>showPage("phonelink"),active:()=>page==="phonelink"&&!hiddenToTray});
  const support=Support.init({act,CM,toast});
  const hub=AIHub.init({call,act,ask,toast,projects,esc,demo});
  click("inspect-jwt",()=>{
    showPage("support");support.select("jwt");$("jwt-input").value=$("api-token").value;$("jwt-read").click();
  });
  function showPage(next,projectId) {
    if(page==="support"&&next!=="support")$("jwt-clear").click();
    if (!pages[next]) return;
    if(page==="database"){$("db-password").value=$("db-raw").value="";dbRevision++;}
    page = next;
    Object.keys(pages).forEach(k => { $("page-"+k).hidden = k !== next; });
    paintNav();
    if (next === "projects") { paintTable(); paintInspector(false); projectOptions(); selectTerm(currentTerm);void act(checkBranches)(); }
    if (next === "git") openRepository();
    if (next === "database") openDatabase();
    phoneLink.navigate();
    if (next === "api") act(api.show)(projectId,inspectId);
    if (next === "aihub") act(hub.show)(projectId);
    if (next === "utilities") utilities.show();
    if (next === "doctor") { paintDoctor(); if (!toolsKnown) act(checkTools)(); }
    if (next === "settings") { $("default-root").value = prefs.root; paintSettings(); }
  }
  $("nav").onclick = e => { const b = e.target.closest("[data-page]"); if (b) showPage(b.dataset.page); };
  let dbRevision=0,dbCurrent={},dbSaved=[],dbLive=[],dbFound=[],dbWorking=false;
  const dbTypes={oracle:"Oracle",mysql:"MySQL",mongodb:"MongoDB",postgres:"PostgreSQL",sqlserver:"SQL Server",redis:"Redis"};
  const dbLogo=engine=>"vendor/db-icons/"+(Object.hasOwn(dbTypes,engine)?engine:"postgres")+".svg";
  if(CSS.supports("appearance","base-select")){
    for(const option of $("db-engine").options){
      const img=new Image();img.alt="";img.src=dbLogo(option.value);img.className="db-logo";
      option.prepend(img);
    }
  }
  function dbOptions(){
    const engine=$("db-engine").value,sql=engine==="sqlserver",redis=engine==="redis";
    const mongo=engine==="mongodb",extra=mongo||engine==="oracle"||engine==="mysql";
    $("db-engine-icon").src=dbLogo(engine);
    $("db-mode").parentElement.hidden=extra;
    $("db-source-label").hidden=!mongo;
    const pg=engine==="postgres";
    $("db-pg-all").hidden=!pg;
    $("db-catalog-field").classList.toggle("pg",pg);
    $("db-database").required=!pg;
    $("db-database").placeholder=pg&&$("db-show-all").checked?"DB ban đầu · mặc định postgres":"";
    $("db-ssl").parentElement.hidden=pg;
    $("db-ssl").options[4].hidden=!redis&&!pg;
    const windows=sql&&$("db-auth").value==="windows";
    $("db-auth-label").hidden=!sql;
    $("db-user").required=!redis&&!windows&&!mongo;
    for(const k of ["user","password"])$("db-"+k).parentElement.hidden=windows;
    $("db-port").disabled=sql&&$("db-host").value.includes("\\");
    $("db-port").title=$("db-port").disabled?"Instance tự xác định cổng":"";
    text("db-catalog",engine==="oracle"?"Service Name":redis?"Số DB (0, 1, 2…)":"Database");
    $("db-user").placeholder=redis?"Tùy chọn · ACL username":"Tài khoản database";
    $("db-mode").options[1].textContent=redis?"Redis URL":"URL / JDBC";
    $("db-ssl").options[0].hidden=sql||redis||extra;
    $("db-ssl").options[2].hidden=!sql;
    $("db-hosts").replaceChildren(...(sql?["localhost",".\\SQLEXPRESS","(localdb)\\MSSQLLocalDB","127.0.0.1"]:["127.0.0.1","localhost"]).map(s=>new Option(s,s)));
    text("db-hint",sql?"Nhập localhost hoặc tên instance như .\\SQLEXPRESS. Instance tự chọn cổng. Máy chủ từ xa cần xác minh TLS.":redis?"Dùng rediss:// cho TLS. Nếu cổng thường trên IP nội bộ, chọn Không TLS · Redis IP nội bộ. Chỉ dùng trên mạng tin cậy vì mật khẩu và dữ liệu không được mã hóa khi truyền.":"Máy chủ từ xa yêu cầu TLS. Windows mã hóa thông tin khi bạn bấm Lưu.");
    if(extra)text("db-hint","Mặc định xác minh TLS. Chỉ tắt TLS với localhost."+(mongo?" Dùng auth source admin nếu tài khoản được tạo trên admin.":""));
    $("db-oci").hidden=engine!=="oracle";
    if(pg)text("db-hint",$("db-show-all").checked?"Mở cây database và schema. Có thể nhập một database được cấp quyền để kết nối ban đầu.":"Nhập đúng tên database mà tài khoản được cấp quyền truy cập.");
    if(engine==="oracle")text("db-hint","Cần Oracle Instant Client Basic x64 trong PATH. Dùng Service Name, cổng TCP 1521 trên máy hoặc TCPS có chứng chỉ. SQL tự commit.");
    if(mongo)$("db-user").placeholder="Tùy chọn nếu không xác thực";
    $("db-apply").hidden=engine!=="postgres";
  }
  const dbProject=()=>projects.get($("db-project").value);
  const dbRequest=(action,input={})=>call("db_action",{action,input});
  const dbSession=()=>dbLive.find(x=>x.profile.id===dbCurrent.id);
  const explorer=window.createExplorer({request:dbRequest,ask,esc,live:()=>dbLive,select:selectDb,switchPg,disconnect:disconnectSource});
  async function switchPg(source,database){
    const key=await dbRequest("pg_open",{id:source.parentId||source.id,database});
    await refreshSources();
    return key;
  }
  click("db-browse",()=>explorer.open(dbCurrent.id));
  function dbMessage(message,tone=""){
    text("db-message",message);$("db-message").className="db-result "+tone;
  }
  async function disconnectSource(id){
    const row=dbLive.find(x=>x.profile.id===id)?.profile;
    if(!row||dbWorking)return;
    if(!await confirmMenu("Ngắt kết nối?",row.name+(row.showAll?" · Đóng tất cả database trong kết nối này.":" · Đóng phiên đang mở.")))return;
    selectDb(row);
    $("db-disconnect").click();
  }
  function renderSources(){
    const filter=$("db-search").value.trim().toLowerCase();
    $("db-tree").replaceChildren();
    for(const [label,rows,hint] of [
      ["Đang kết nối",dbLive.map(x=>x.profile).filter(p=>!p.parentId),"Chưa mở phiên nào"],
      ["Đã lưu",dbSaved.filter(p=>!dbLive.some(x=>x.profile.id===p.id)),"Bấm Lưu để đăng nhập nhanh"],
      ["Từ backend",dbFound,"Chọn project và quét cấu hình"]
    ]){
      const heading=document.createElement("h3");
      heading.textContent=label+" · "+rows.length;$("db-tree").append(heading);
      if(!rows.length){const tip=document.createElement("p");tip.textContent=hint;$("db-tree").append(tip);}
      for(const row of rows){
        const addr=dbTypes[row.engine||"postgres"]+" · "+row.host+(row.host.includes("\\")?"":":"+row.port)+" / "+row.database;
        if(!(row.name+" "+addr+" "+row.user).toLowerCase().includes(filter))continue;
        const button=document.createElement("button");
        button.title=row.name+" · "+addr;
        button.classList.toggle("active",row===dbCurrent||!!row.id&&row.id===dbCurrent.id);
        button.innerHTML='<img class="db-logo" alt="" src="'+dbLogo(row.engine)+'"><span>'+esc(row.name)+"<small>"+esc(addr)+"</small></span>";
        if(dbLive.some(x=>x.profile.id===row.id))button.classList.add("db-online");
        button.onclick=()=>{if(!dbWorking)selectDb(row);};
        CM.bind(button,()=>dbMenu(row));
        const line=document.createElement("div");
        line.className="db-source-row";
        line.append(button);
        function quick(label,title,action){
          const b=document.createElement("button");
          b.type="button";b.title=title;b.setAttribute("aria-label",title+" · "+row.name);
          b.textContent=label;b.onclick=()=>{if(!dbWorking)action()};line.append(b);
        }
        if(button.classList.contains("db-online")){
          quick("Mở","Mở dữ liệu",act(()=>explorer.open(row.id)));
          quick("⏻","Ngắt kết nối",()=>disconnectSource(row.id));
        }else if(row.id&&dbSaved.some(p=>p.id===row.id)){
          quick("Kết nối","Kết nối",()=>{selectDb(row);$("db-connect").click()});
        }
        $("db-tree").append(line);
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
    const fields={host:sql?"localhost":"127.0.0.1",port:({oracle:1521,mysql:3306,mongodb:27017})[engine]||(sql?1433:redis?6379:5432),database:sql?"master":redis?"0":"",user:"",name:"",...row};
    for(const key of ["host","port","user","database","name"])$("db-"+key).value=fields[key];
    $("db-source").value=row.authSource||"";
    $("db-show-all").checked=!!row.showAll;
    $("db-password").value=$("db-raw").value="";
    $("db-password").placeholder=row.pgPass!=null?"PgPass · nhập mật khẩu để thay thế":row.secret?"Đã có mật khẩu · nhập để đổi":redis?"Tùy chọn":"Mật khẩu";
    $("db-local").hidden=engine!=="postgres"||!!live||!["localhost","127.0.0.1"].includes(row.host)||row.port===5432;
    $("db-ssl").value=(redis||engine==="postgres")&&row.ssl==="private-plain"?"private-plain":["verify-full","require"].includes(row.ssl)?"verify-full":row.ssl==="disable"?"disable":sql?"trust":redis||(!row.host&&engine==="oracle")?"disable":engine==="postgres"?"prefer":"verify-full";
    $("db-mode").value="fields";$("db-import").hidden=true;
    dbOptions();
    text("db-title",row.name||"Kết nối mới");
    text("db-status",live?"● Đã kết nối":"Chưa kết nối");
    $("db-status").classList.toggle("good",!!live);
    $("db-disconnect").hidden=!live;
    $("db-delete").hidden=!dbSaved.some(x=>x.id===row.id);
    $("db-apply").disabled=!live||!dbProject();
    $("db-connect").hidden=!!live;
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
      selectDb(dbLive.find(x=>!x.profile.parentId)?.profile||dbSaved[0]);
    });
  }
  $("db-search").oninput=renderSources;
  click("db-oci",()=>call("open_external",{target:"https://www.oracle.com/database/technologies/instant-client/winx64-64-downloads.html"}));
  $("db-engine").onchange=()=>selectDb({engine:$("db-engine").value});
  $("db-show-all").onchange=dbOptions;
  $("db-ssl").onchange=dbOptions;
  $("db-auth").onchange=()=>{$("db-password").value="";dbOptions();};
  $("db-host").addEventListener("input",dbOptions);
  $("db-mode").onchange=()=>{
    $("db-raw").value="";$("db-import").hidden=$("db-mode").value==="fields";
    const engine=$("db-engine").value;
    $("db-raw").placeholder=
      ({sqlserver:"sqlserver://user:password@localhost:1433/master",redis:"redis://localhost:6379/0",postgres:"postgresql://user:password@host:5432/db"})[engine];
  };
  click("db-new",()=>{selectDb({engine:$("db-engine").value});$("page-database").scrollTop=0;$("db-name").focus();});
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
      if(profile.engine==="postgres"){
        profile.showAll=$("db-show-all").checked;
        if(!profile.database&&!profile.showAll){
          dbMessage("Nhập tên database hoặc bật Show all.","danger-text");return;
        }
        profile.ssl="prefer";
        if(profile.showAll&&!profile.database)profile.database="postgres";
        if(dbCurrent.pgPass!=null&&!profile.password&&profile.host===dbCurrent.host&&profile.user===dbCurrent.user&&profile.port===dbCurrent.port)profile.pgPass=dbCurrent.pgPass;
      }
      if(profile.engine==="mongodb")profile.authSource=$("db-source").value.trim();
      profile.windows=profile.engine==="sqlserver"&&$("db-auth").value==="windows";
      if(profile.windows){profile.user="";profile.password="";}
      profile.name||=profile.showAll?profile.user+" @ "+profile.host+":"+profile.port:profile.database+" @ "+profile.host;
      const id=dbCurrent.id||"";
      dbMessage(action==="save"?"Đang lưu…":"Đang xác thực "+dbTypes[profile.engine]+"…","starting");
      const confirmPlain=profile.engine==="redis"&&profile.ssl==="private-plain";
      if(confirmPlain){
        const detail=profile.host+":"+profile.port+"\nDữ liệu không được mã hóa bằng TLS. Mật khẩu có thể bị lộ trên đường truyền. Chỉ tiếp tục trên mạng nội bộ tin cậy.";
        if(!await confirmMenu(action==="save"?"Lưu cấu hình không TLS?":"Dùng "+dbTypes[profile.engine]+" không TLS?",detail)){
          dbMessage("Đã hủy thao tác.");return;
        }
      }
      const args={id,profile,confirmPlain,reuse:!!dbCurrent.secret&&!profile.password&&!profile.windows};
      let data;
      try{data=await dbRequest(action,args)}
      catch(e){
        if(profile.engine!=="postgres"||!e.message.includes("PostgreSQL không hỗ trợ TLS")||!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(profile.host))throw e;
        if(!await confirmMenu("Máy chủ nội bộ không hỗ trợ TLS",profile.host+":"+profile.port+" · Tiếp tục trên mạng tin cậy? Dữ liệu và thông tin đăng nhập có thể bị lộ. Áp dụng cho các database mở trong phiên này.")){
          dbMessage("Đã hủy kết nối.");return;
        }
        profile.ssl="private-plain";
        data=await dbRequest(action,{...args,confirmPlain:true});
      }
      if(action==="test"){dbMessage("Kiểm tra thành công · "+data.info+" · Đã đóng phiên thử","good");return;}
      await refreshSources();selectDb(data.profile||data);
      if(action==="connect"){await explorer.forget(data.profile.id);await explorer.open(data.profile.id);}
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
        if(action==="disconnect"||action==="delete"){await explorer.forget(id,action==="delete",dbCurrent);selectDb(dbSaved.find(x=>x.id===id));}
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
    const warning=p.syncFailed?" · Fetch lỗi":"";
    if(p.gitDirty>0)return ["amber","M:"+p.gitDirty+(p.behind>0?" ↓"+p.behind:"")+warning];
    if(p.syncFailed)return ["muted","Fetch lỗi"+(p.behind>0?" ↓"+p.behind:"")];
    if(p.gitDirty!==0 || p.behind==null)return ["muted",p.gitBranch?"Chưa rõ":""];
    return p.behind>0?["danger-text","↓ "+p.behind]:p.synced||demo?["good","Đã cập nhật"]:["muted","Chờ fetch"];
  }
  const branchChecks=new Map(),repoChecked=new Map();
  let checkingGit=false,hiddenToTray=false,lastCheck=0,gitTimer,rerunGit=false;
  const pauseGit=()=>hiddenToTray||disposed||gitBusy||scanning;
  function scheduleGit(delay=1500){
    clearTimeout(gitTimer);
    if(!hiddenToTray&&!disposed&&!demo)gitTimer=setTimeout(act(checkBranches),delay);
  }
  async function checkBranches(force=false){
    if(force===true){repoChecked.clear();lastCheck=0;rerunGit=true;}
    if(checkingGit||disposed||hiddenToTray||demo||!connected)return;
    if(gitBusy||scanning){scheduleGit(3000);return;}
    if(Date.now()-lastCheck<60000)return;
    rerunGit=false;
    checkingGit=true;
    try{
      const current=page==="git"?repoProject():getCurrent();
      const ordered=[...new Set([current,...projects.values()])].filter(p=>p&&!p.pulling);
      if(!ordered.length)return;
      const roots=await call("git_roots",{paths:ordered.map(p=>p.path)});
      const groups=new Map();
      ordered.forEach((p,i)=>{
        const root=roots[i];
        if(!root){p.gitBranch=p.behind=p.gitDirty=null;p.synced=p.syncFailed=false;return;}
        if(!groups.has(root))groups.set(root,[]);
        groups.get(root).push(p);
      });
      let first=true;
      for(const [root,rows] of groups){
        if(Date.now()-(repoChecked.get(root)||0)<60000)continue;
        if(!first)await sleep(650);
        first=false;
        if(pauseGit()||rerunGit)return;
        const g=await call("git_summary",{path:root});
        if(!g){for(const p of rows){p.gitBranch=p.behind=p.gitDirty=null;p.synced=p.syncFailed=false;}continue;}
        const key=JSON.stringify([g.root,g.branch]);
        const prev=branchChecks.get(key);
        for(const p of rows){
          p.behind=g.behind;p.gitDirty=g.dirty;p.gitBranch=g.branch;
          p.synced=prev?.ok&&prev.tip===g.tip;
          p.syncFailed=prev?.ok===false;
        }
        if(pauseGit()||rerunGit)return;
        if(page==="projects")paintTable();
        if(!g.tip)continue;
        let fresh=g,ok=prev?.ok;
        const due=!prev||Date.now()-prev.time>=60000||prev.tip!==g.tip;
        if(due){
          await sleep(350);
          if(pauseGit()||rerunGit)return;
          ok=await call("git_sync",{path:g.root});
          if(pauseGit()||rerunGit)return;
          fresh=await call("git_summary",{path:g.root});
          if(!fresh||fresh.branch!==g.branch||gitBusy)continue;
        }
        const visible=rows.find(p=>p===(page==="git"?repoProject():getCurrent()))||rows[0];
        const changed=fresh.tip!==prev?.tip||fresh.behind!==prev?.behind;
        const notify=ok&&fresh.behind>0&&fresh.tip!==prev?.notified;
        repoChecked.set(root,Date.now());
        branchChecks.set(key,{ok,tip:fresh.tip,behind:fresh.behind,
          time:due?Date.now():prev.time,
          notified:fresh.behind===0?null:notify?fresh.tip:prev?.notified});
        for(const p of rows){
          if(projects.get(p.id)!==p||p.pulling)continue;
          p.synced=ok;p.syncFailed=!ok;p.behind=fresh.behind;p.gitDirty=fresh.dirty;
        }
        if(notify)toast(visible.name+" · "+fresh.branch+" cần pull "+fresh.behind+" commit");
        if(page==="projects"){
          if(changed||prev?.ok!==ok)paintTable();
          if(due&&tab==="git"&&getCurrent()===visible)await refreshGit(visible);
        }else if(page==="git"&&repoProject()===visible&&changed)await loadRepository();
      }
      lastCheck=Date.now();
    }finally{
      checkingGit=false;
      if(rerunGit||gitBusy||scanning)scheduleGit(2000);
      if(!hiddenToTray&&page==="projects")paintTable();
    }
  }
  const extra=window.projectTools({readLocal,writeLocal,ask,toast,call,act,projects,esc,paintTable,demo,active:()=>page==="projects"&&!hiddenToTray?getCurrent():null});
  click("dependency-map",()=>extra.map(viewList(),portOf,p=>openInspectorTab(p.id,"process")));
  click("build-history",()=>extra.history(getCurrent()));
  function viewList() {
    const group=$("group-filter").value;
    const q = $("project-search").value.trim().toLowerCase(), f = $("project-filter").value;
    return Array.from(projects.values()).filter(p =>
      (!group || group===(p.group?"g:"+p.group:"-")) &&
      (!q || `${p.group} ${p.name} ${p.stackLabel} ${p.gitBranch||""} ${p.path}`.toLowerCase().includes(q)) &&
      (f === "all" || p.st === f || (f === "attention" && (p.st === "crashed" || lacks(p))))).sort((a,b)=>Number(!!extra.get(b).pin)-Number(!!extra.get(a).pin)||priority(a)-priority(b));
  }
  const rowButton = (k,label,ic,disabled) =>
    `<button data-do="${k}" class="icon-button" title="${esc(label)}" aria-label="${esc(label)}" ${disabled?"disabled":""}>${icon(ic)}</button>`;
  function fillRow(p) {
    const [color,status]=gitLabel(p);
    return `<td class="check"><input type="checkbox" data-check aria-label="Chọn ${esc(p.name)}" ${selected.has(p.id)?"checked":""}></td>
      <td><button data-do="select" class="name-button"><span class="stack ${p.stack}">${stacks[p.stack][0]}</span>
      <span>${extra.get(p).pin?"★ ":""}${esc(p.name)}<small>${esc(p.stackLabel)}${p.group?' · <span class="project-group">'+esc(p.group)+"</span>":""}${lacks(p)?` · <span class="amber">thiếu ${needed(p)}</span>`:""}</small></span></button></td>
      <td>${badge(p)}${extra.label(p)}${p.external?" <small>Phiên ngoài</small>":""}${p.stopToken?' <small>đang dừng</small>':""}${p.needsBuild&&p.build?.done!==false?'<button data-do="build" class="build-result amber">Cần build</button>':buildBadge(p)}</td>
      <td class="num" data-m="cpu"></td><td class="num" data-m="memMb"></td>
      <td>${p.ports.map(port=>`<button class="link-button good" data-do="port" data-port="${port}">${port}</button>`).join(" ") ||
        `<small data-port="${portOf(p)??""}">${portOf(p)??"—"}</small>`}
        <button class="port-edit" data-do="edit-port" title="Đổi port" aria-label="Đổi port">✎</button></td>
      <td class="${color}" title="${p.syncFailed?"Fetch lỗi, đang xem dữ liệu cục bộ":"So với upstream sau lần fetch gần nhất"}"><button data-do="git" class="branch" title="Git · ${esc(p.gitBranch||"Chưa rõ branch")}">${esc(p.gitBranch||"—")}</button>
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
    paintInspector(changed);if(changed)act(extra.check)(getCurrent());
  }
  function openMenu(p,x,y){
    selectProject(p.id);
    const items=[];
    const item=(name,label,handler,disabled=false)=>items.push([name,label,()=>projects.get(p.id)===p&&handler(),disabled]);
    const separator=()=>items.push(null);
    function inspect(next){
      openInspectorTab(p.id,next);
    }
    const locked=p.commandBusy||!!p.stopToken;
    if(busy(p))item("stop","Dừng project",()=>stopMany([p]),locked);
    else item("play","Chạy project",()=>launchBatch([p]),locked);
    item("restart","Khởi động lại",()=>restart(p),locked||p.external);
    item("settings","Lệnh chạy và port",()=>inspect("process"));
    item("settings","Môi trường & phụ thuộc",()=>extra.configure(p));
    item("star",extra.get(p).pin?"Bỏ ghim":"Ghim lên đầu",()=>extra.pin(p));
    item("logs","Lịch sử & cảnh báo",()=>extra.history(p));
    item("build","Build / Rebuild / Clean",()=>inspect("build"));
    separator();
    item("terminal","Mở terminal mới",()=>{
      inspect("terminal");return openTerminal(p,prefs.shell);
    });
    item("logs","Xem log",()=>inspect("logs"));
    item("git","Nhánh và lịch sử Git",()=>showPage("git"));
    item("phone","PhoneLink · URL, file, build",()=>dev.project(p));
    item("link","Mở localhost",()=>openPort(p),!portOf(p));
    item("api","API Client và Swagger",()=>showPage("api",p.id));
    const route=(p.routes??p.defaults?.routes)?.[0];
    if(route&&portOf(p))item("link","Mở "+route,()=>openPort(p,portOf(p),route));
    separator();
    item("folder","Mở thư mục",()=>call("open_external",{target:p.path}));
    item("copy","Sao chép đường dẫn",async()=>{
      await navigator.clipboard.writeText(p.path);toast("Đã sao chép đường dẫn.");
    });
    item("grid","Gán nhóm",()=>editGroup(p));
    separator();
    item("trash","Gỡ khỏi WorkSpace",()=>removeProjects([p]));
    CM.open({clientX:x,clientY:y},p.name,items);
  }
  CM.bind($("project-rows"),e=>{
    const p=projects.get(e.target.closest("tr")?.dataset.id);
    if(!p)return;
    const port=e.target.closest("[data-port]")?.dataset.port;
    if(port)return portMenu(p,Number(port));
    if(e.target.closest(".project-group"))return groupMenu(p.group);
    openMenu(p,e.clientX,e.clientY);
  });
  $("table-wrap").addEventListener("scroll",()=>CM.close());
  $("project-rows").addEventListener("click",act(async e => {
    const tr = e.target.closest("tr"); if (!tr || e.target.closest("[data-check]")) return;
    const p = projects.get(tr.dataset.id); if (!p) return;
    switch(e.target.closest("button")?.dataset.do) {
      case "run": return launchBatch([p]);
      case "build": return openInspectorTab(p.id,"build");
      case "stop": return stopMany([p]);
      case "menu":{
        const rect=e.target.closest("button").getBoundingClientRect();
        return openMenu(p,rect.left,rect.bottom);
      }
      case "port": return openPort(p,Number(e.target.closest("button").dataset.port));
      case "git":
        openInspectorTab(p.id,"git");return refreshGit(p);
      case "edit-port":
        openInspectorTab(p.id,"process");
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
    const cpu=sum("cpu");
    return {run:running.length,cpu:cpu===null?null:Math.min(100,cpu),ram:sum("memMb"),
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
  function checkIis(p){
    if(p.probing||Date.now()<p.retryAt)return;
    const gen=p.gen;
    p.probing=true;
    call("iis_ready",{id:p.id,pid:p.met.pid}).then(code=>{
      if(p.gen!==gen||p.st!=="starting")return;
      p.httpReady=(code>=200&&code<400)||code===401||code===403;
      if(!p.httpReady&&code!==p.httpError){
        p.httpError=code;
        putLog({id:p.id,line:"[WorkSpace] IIS / trả HTTP "+code+" · Chưa sẵn sàng",stream:"err"});
      }
    }).catch(e=>{
      if(p.gen===gen&&!p.httpError){p.httpError=-1;putLog({id:p.id,line:e.message,stream:"err"})}
    }).finally(()=>{
      if(p.gen!==gen)return;
      p.probing=false;p.retryAt=Date.now()+3000;
      if(p.httpReady)schedulePoll(0);
    });
  }
  function schedulePoll(delay=prefs.rate*1000){
    clearTimeout(pollTimer); if(disposed||hiddenToTray||!connected) return;
    if(polling){pollAgain=true;return;}
    pollTimer=setTimeout(poll,delay);
  }
  async function poll(){
    if(disposed||hiddenToTray||!connected||polling) return;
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
            if(starting&&p.iisPort&&!p.httpReady)checkIis(p);
            const ready=p.iisPort?p.httpReady:listening||(!p.waitForPort&&elapsed(p.startTime)>=2);
            if(p.st!=="running"&&(!starting||ready)){
              p.st="running";p.code=null;structural=true;
              if(starting)dev.event(p,"Đang chạy");
              if(starting)toast(`${p.name}: đã chạy sau ${elapsed(p.startTime)}s · PID ${m.pid}`);
            }
            p.met={pid:m.pid??null,cpu:m.cpu??null,memMb:m.memMb??null,uptimeSec:m.uptimeSec??null};extra.sample(p);extra.monitor(p,portOf);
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
      box.append(line);
      if(!rows.length){
        await ask("Kết quả quét",box,[["ok","Đóng",true]]);
        return;
      }
      const bar=document.createElement("div");
      bar.className="scan-controls";
      list.className="scan-list";
      box.append(bar,list);
      const entries=[];
      for(const p of rows){
        const exists=projects.has(p.id),label=document.createElement("label");
        label.className="scan-item";
        label.innerHTML=`<input type="checkbox" checked><span>
          <b>${esc(p.name)}</b> · ${esc(p.stackLabel)} ${exists?'<b class="good">ĐÃ CÓ</b>':""}
          <small>${esc(p.path)}</small><small>${esc(p.runCommand)} · port ${p.port??"—"}</small>
          <small>${esc(p.gitBranch??"Không có thông tin Git")} · ${p.gitDirty===null?"—":p.gitDirty+" file thay đổi"}</small></span>`;
        const input=label.querySelector("input");
        input.onchange=sync;
        entries.push({p,exists,input,label});
        list.append(label);
      }
      const existing=entries.filter(e=>e.exists);
      const groups=[];
      function group(title,items){
        const label=document.createElement("label"),input=document.createElement("input");
        input.type="checkbox";
        const count=document.createElement("span");
        label.append(input,title,count);bar.append(label);
        groups.push({input,count,items});
        input.onchange=()=>{
          for(const item of items)item.input.checked=input.checked;
          sync();
        };
      }
      group("Tất cả",entries);
      if(existing.length){
        group("Đã có",existing);
        if(existing.length<entries.length){
          const hide=document.createElement("button");
          hide.type="button";hide.textContent="Ẩn đã có";
          hide.onclick=()=>{
            const hidden=!existing[0].label.hidden;
            for(const e of existing)e.label.hidden=hidden;
            hide.textContent=hidden?"Hiện đã có":"Ẩn đã có";
          };
          bar.append(hide);
        }
        const hint=document.createElement("small");
        hint.textContent="Project đã có được chọn sẽ cập nhật thông tin. Bỏ tích để giữ nguyên.";
        bar.append(hint);
      }
      let apply;
      function sync(){
        for(const {input,count,items} of groups){
          const n=items.filter(e=>e.input.checked).length;
          input.checked=n===items.length;
          input.indeterminate=n>0&&n<items.length;
          count.textContent=`(${n}/${items.length})`;
        }
        const updates=existing.filter(e=>e.input.checked).length;
        const additions=entries.filter(e=>!e.exists&&e.input.checked).length;
        apply.disabled=!updates&&!additions;
        apply.textContent=[additions&&`Thêm ${additions}`,updates&&`Cập nhật ${updates}`].filter(Boolean).join(" · ")||"Áp dụng";
      }
      const result=await ask("Kết quả quét",box,[["cancel","Hủy"],["apply","Áp dụng",true]],buttons=>{
        apply=buttons.querySelector('[data-choice="apply"]');sync();
      });
      if(result!=="apply") return;
      const selected=entries.filter(e=>e.input.checked);
      let updated=0;
      for(const {p:row,exists} of selected){
        if(!exists)continue;
        const old=projects.get(row.id);
        if(!old) continue;
        updated++;
        if(old.name===old.path.split(/[\\/]/).pop())old.name=row.name;
        if(!old.previousCommand&&["node","next","react","vite","vue","angular","nuxt","nest"].includes(old.stack)&&["npm run dev","npm start"].includes(old.runCommand))old.runCommand=row.runCommand;
        old.defaults=null;old.behind=null;old.port=row.port;old.stackLabel=row.stackLabel;old.stack=row.stack;
        if(row.runCommand==="iisexpress" && /^dotnet run --project "[^"]+"$/.test(old.runCommand)) old.runCommand=row.runCommand;
        old.gitBranch=row.gitBranch;
        old.gitDirty=row.gitDirty;
      }
      activeRoot=root;
      if(!demo){prefs.activeRoot=root;savePrefs();}
      const added=selected.filter(e=>!e.exists&&!projects.has(e.p.id)).map(e=>e.p);
      if(added.length){
        added.forEach(addProject);
        $("project-search").value="";
        $("group-filter").value="";
        $("project-filter").value="all";
        inspectId=added[0].id;tab="logs";
      }
      saveProjects();
      schedulePoll(0);
      toast(`Đã ${[added.length&&"thêm "+added.length,updated&&"cập nhật "+updated].filter(Boolean).join(", ")} project. Chưa chạy lệnh nào.`);
      groupOptions();projectOptions();paintInspector(true);paintDoctor();void act(checkBranches)(true);
    }finally{scanning=false;scanPath="";paintTable();}
  }
  click("pick",()=>scan(true));click("rescan",()=>scan(false));

  const buildNames=["Build","Rebuild","Clean","Install Packages"];
  let activeBuild=null;
  const buildCommand=(p,index)=>p.buildCommands[index]||(index===3?p.defaults?.install:p.defaults?.build?.[index])||"";
  function buildBadge(p){
    const b=p.build;
    if(!b)return "";
    const detail=b.done?b.result+' · '+b.seconds+'s':'<span data-start="'+b.start+'">('+elapsed(b.start)+'s)</span>';
    return '<button class="build-result '+b.color+'" data-do="build" title="Xem log build">'+b.name+' '+detail+'</button>';
  }
  function paintBuild(p){
    const b=p.build,here=activeBuild===p;
    for(const button of all("[data-build]")){
      const command=buildCommand(p,Number(button.dataset.build));
      button.disabled=!!activeBuild||!command||p.commandBusy||!!p.stopToken||p.st==="starting";
      button.title=command||"Mở Lệnh để cấu hình";
    }
    $("build-config").disabled=here;
    $("build-stop").hidden=!here;
    $("build-stop").disabled=!!b?.stopping;
    const status=$("build-status");
    status.className=b?.color||"";
    status.textContent=b?b.name+" · "+(b.done?b.result+" · "+b.seconds+"s · "+clock(b.end):b.stopping?"Đang hủy":"Đang chạy"):
      activeBuild?"Đang bận · "+activeBuild.name:"Chưa thực hiện";
    if(here){
      const timer=document.createElement("span");
      timer.dataset.start=b.start;status.append(" ",timer);tickStartup();
    }
    const output=$("build-output");
    const follow=output.dataset.job!==b?.token||output.scrollTop+output.clientHeight>=output.scrollHeight-24;
    const content=b?b.lines.join("\n"):buildNames.map((name,i)=>name+"  ·  "+(buildCommand(p,i)||"Chưa cấu hình")).join("\n")+
      "\n\nChỉ chạy lệnh trên project tin cậy. Mở Lệnh để tùy chỉnh.";
    if(output.textContent!==content)output.textContent=content;
    output.dataset.job=b?.token||"";
    if(follow)output.scrollTop=output.scrollHeight;
  }
  click("build-config",async()=>{
    const p=getCurrent();if(!p||activeBuild===p)return;
    const defaults=await defaultsFor(p);
    const box=document.createElement("div");box.className="build-config";
    box.textContent="Chạy trong "+p.path+". Để trống để dùng lệnh mặc định. Chỉ lưu lệnh tin cậy.";
    const inputs=buildNames.map((name,i)=>{
      const label=document.createElement("label"),input=document.createElement("input");
      label.textContent=name;input.value=p.buildCommands[i]||"";
      input.placeholder=(i===3?defaults.install:defaults.build?.[i])||"Chưa có lệnh mặc định";
      label.append(input);box.append(label);return input;
    });
    const result=await ask("Lệnh build · "+p.name,box,[["cancel","Hủy"],["reset","Đặt lại"],["save","Lưu",true]]);
    if(result==="cancel"||projects.get(p.id)!==p)return;
    p.buildCommands=result==="reset"?[]:inputs.map(i=>i.value.trim());
    saveProjects();paintBuild(p);
  });
  click("build-stop",async()=>{
    const b=activeBuild?.build;if(!b||b.stopping)return;
    b.stopping=true;paintBuild(activeBuild);
    try{if(!demo)await call("cancel_build",{token:b.token})}
    catch(e){b.stopping=false;if(!b.done){paintBuild(activeBuild);throw e}}
  });
  for(const button of all("[data-build]"))button.onclick=act(async()=>{
    const p=getCurrent(),index=Number(button.dataset.build),name=buildNames[index];
    if(!p||activeBuild)return;
    let command=buildCommand(p,index);
    if(!command)return;
    const manager=index===3&&/^(npm|yarn|pnpm|bun) install$/.exec(command)?.[1];
    if(manager){
      const box=document.createElement("div");
      box.className="work-form";
      box.innerHTML='<select><option value="install">Install</option>'+(manager==="npm"?'<option value="ci">Clean Install · xóa node_modules</option>':'')+'<option value="add">Thêm package</option><option value="remove">Gỡ package</option><option value="outdated">Kiểm tra phiên bản cũ</option></select><div hidden><input placeholder="@scope/package hoặc package"><input placeholder="Version · tùy chọn"><label><input type="checkbox"> Dev dependency</label></div>';
      const op=box.firstChild,[pkg,ver,devOnly]=box.querySelectorAll("input");
      op.onchange=()=>{box.children[1].hidden=!["add","remove"].includes(op.value);ver.hidden=devOnly.parentElement.hidden=op.value!=="add"};
      const info=document.createElement("pre");info.className="output";
      info.textContent=demo?"Demo · npm install":await call("package_info",{path:p.path});
      box.append(info);
      if(await ask("Package Manager · "+manager,box,[["cancel","Hủy"],["ok","Xem lệnh",true]])!=="ok")return;
      const action=op.value;
      command=manager+" "+(manager==="npm"?({add:"install",remove:"uninstall"}[action]||action):action);
      if(["add","remove"].includes(action)){
        if(!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i.test(pkg.value)||!/^[$A-Za-z0-9~._-]*$/.test(ver.value))throw Error("Kiểm tra tên hoặc version package");
        command+=" "+pkg.value+(action==="add"&&ver.value?"@"+ver.value:"")+(action==="add"&&devOnly.checked?" -D":"");
      }
    }
    if((index!==0||busy(p))&&!await confirmMenu(name+" · "+p.name,
      (index===3?"Cài thư viện có thể thực thi script của project. ":index?"Có thể xóa kết quả build trước đó. ":"")+(busy(p)?"Project đang chạy. Tệp có thể bị khóa hoặc ứng dụng có thể tải lại.":"")+"\n\n"+command))return;
    if(activeBuild||projects.get(p.id)!==p||p.stopToken||p.commandBusy||p.st==="starting")return;
    const b=p.build={token:crypto.randomUUID(),name,start:Date.now(),lines:[],color:"amber"};
    activeBuild=p;stateChanged();
    let timer;
    let chars=0;
    const append=lines=>{
      for(const line of lines){
        b.lines.push(line);chars+=line.length;
        while(b.lines.length>1500||chars>512*1024)chars-=b.lines.shift().length;
      }
      if(!timer)timer=setTimeout(()=>{
        timer=null;
        if(getCurrent()===p&&tab==="build")paintBuild(p);
      },120);
    };
    append([p.path+"> "+command]);
    try{
      let code;
      if(demo){await sleep(900);append(["[Demo] "+command]);code=b.stopping?null:0}
      else{
        const output=new tauri.core.Channel();
        output.onmessage=append;
        code=await call("build_project",{path:p.path,command,token:b.token,output});
      }
      b.result=code===null?"Đã hủy":code===0?"Thành công":"Lỗi";
      b.color=code===null?"amber":code===0?"good":"danger-text";
      append([code===null?"Đã hủy tác vụ.":"Mã thoát · "+code]);
    }catch(e){
      b.result="Lỗi";b.color="danger-text";append([errorText(e)]);
    }finally{
      clearTimeout(timer);
      b.done=true;b.end=Date.now();b.seconds=((b.end-b.start)/1000).toFixed(1);
      activeBuild=null;extra.finish(p,index,b);stateChanged();
      toast(p.name+" · "+name+" · "+b.result+" · "+b.seconds+"s",b.color==="danger-text");
    }
  });

  function inspectView(p){
    if(!logViews.has(p.id)) logViews.set(p.id,{level:"all",q:"",follow:true,top:0});
    return logViews.get(p.id);
  }
  async function defaultsFor(p){
    if(!p.defaults){
      p.defaults=demo?{command:demoRows.find(v=>v.id===p.id)?.runCommand||p.runCommand,
        install:"npm install",build:["demo build","demo rebuild","demo clean"],routes:p.stack==="dotnet"?["/swagger"]:[],sources:[],tls:[]}:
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
  const inspector=$("inspector"),split=$("inspect-split"),fold=$("inspect-fold");
  const layoutKey="workspace-inspector-v1",layout=readLocal(layoutKey,{})||{};
  let heightPct=42,drag=null;
  function setInspectorHeight(value){
    heightPct=Math.min(75,Math.max(20,value));
    inspector.style.setProperty("--inspector-height",heightPct+"%");
    split.setAttribute("aria-valuenow",Math.round(heightPct));
  }
  split.setAttribute("aria-valuemin","20");
  split.setAttribute("aria-valuemax","75");
  setInspectorHeight(Number.isFinite(layout.height)?layout.height:42);
  function saveInspector(){
    writeLocal(layoutKey,{height:heightPct,folded:inspector.classList.contains("folded")});
  }
  function inspectorMode(folded,expanded=false){
    $("page-projects").classList.toggle("expanded",expanded);
    inspector.classList.toggle("folded",folded);
    split.hidden=inspector.hidden||folded||expanded;
    fold.setAttribute("aria-expanded",String(!folded));
    fold.title=folded?"Mở lại Inspector":"Thu gọn Inspector";
    fold.setAttribute("aria-label",fold.title);
    const label=expanded?"Thu nhỏ Inspector":"Phóng to Inspector";
    $("expand").title=label;$("expand").setAttribute("aria-label",label);
  }
  inspectorMode(layout.folded===true);
  click("inspect-fold",()=>{
    inspectorMode(!inspector.classList.contains("folded"));
    saveInspector();
  });
  click("expand",()=>{
    inspectorMode(false,!$("page-projects").classList.contains("expanded"));
    saveInspector();
  });
  function openInspectorTab(id,next){
    selectProject(id);
    if(inspector.classList.contains("folded")){
      inspectorMode(false);saveInspector();
    }
    tab=next;paintInspector(true);
  }
  split.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    const parent=inspector.parentElement,style=getComputedStyle(parent);
    const available=parent.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
    drag={id:e.pointerId,y:e.clientY,height:inspector.getBoundingClientRect().height,available};
    split.setPointerCapture(e.pointerId);
  };
  split.onpointermove=e=>{
    if(drag?.id===e.pointerId)setInspectorHeight(100*(drag.height+drag.y-e.clientY)/drag.available);
  };
  split.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId){drag=null;saveInspector();}
  };
  split.ondblclick=()=>{setInspectorHeight(42);saveInspector()};
  split.onkeydown=e=>{
    const size={ArrowUp:heightPct+3,ArrowDown:heightPct-3,Home:20,End:75}[e.key];
    if(typeof size!=="number")return;
    e.preventDefault();setInspectorHeight(size);saveInspector();
  };
  function paintInspector(force){
    const p=getCurrent();
    if(inspector.hidden!==!p){
      inspector.hidden=!p;
      inspectorMode(inspector.classList.contains("folded"));
    }
    if(!p)return;
    showLinks(p);
    if(!p.defaults&&!p.loadingDefaults){
      p.loadingDefaults=true;
      void act(async()=>{
        try{
          await defaultsFor(p);
          if(getCurrent()===p){
            showLinks(p,document.activeElement!==$("routes"));
            if(tab==="build")paintBuild(p);
          }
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
    for(const name of ["logs","process","git","terminal","build"]) $("inspect-"+name).hidden=name!==tab;
    if(tab==="build")paintBuild(p);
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
    const pending=p=>p.commandBusy||p.stopToken||p.pulling||activeBuild===p;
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
    dev.build(p,msg);
    p.log[(n-1)%1500]={n,msg,ts:finite(z.ts)&&Math.abs(z.ts)<8.64e15?z.ts:Date.now(),
      stream:z.stream==="err"?"err":"out",level:levelOf(msg,z.stream)};
    p.count=Math.min(1500,p.count+1);
    if(page==="utilities"&&!hiddenToTray)utilities.changed();
    if(!hiddenToTray&&!logTimer&&page==="projects"&&tab==="logs"&&p.id===inspectId){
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
    const color=g.dirty>0?"amber":g.behind>0?"danger-text":p.synced&&g.behind===0&&g.dirty===0?"good":"muted";
    const dirty=g.dirty==null?"Chưa rõ thay đổi":g.dirty===0?"Không có thay đổi":g.dirty+" file đang sửa";
    const time=g.fetchedAt?new Date(g.fetchedAt*1000):null;
    const pad=n=>String(n).padStart(2,"0");
    const fetch=time?`fetch lúc ${pad(time.getHours())}:${pad(time.getMinutes())} ${pad(time.getDate())}/${pad(time.getMonth()+1)}`:"Chưa rõ lần fetch";
    const [hash,...message]=(g.lastCommit||"").split(" ");
    return `<div class="git-branch-line ${color}">${icon("git")}
      <strong>${esc(g.branch||"HEAD")} → ${esc(g.upstream||"Chưa có upstream")}</strong>
      <span title="Commit cần pull / commit đi trước">↓${g.behind??"—"} ↑${g.ahead??"—"}</span>
      <span>${dirty}${p.syncFailed?" · Fetch lỗi, đang xem dữ liệu cục bộ":""}</span></div>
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
        CM.bind(button,()=>refMenu(p,ref));
        button.title=kind==="tags"?"Tìm trong lịch sử":"Chuyển sang "+ref.name;
        button.onclick=act(async()=>{
          if(ref.active)return;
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
    text("diff-heading",hash?(action==="commit"?hash.slice(0,10):hash):action==="working"?"Thay đổi trong thư mục":"Đã stage");
    text("git-diff","Đang đọc…");
    try{
      const entries=!demo&&["working","staged"].includes(action)?await gitCall(p,"files"):"";
      const changes=demo&&action==="working"?await gitCall(p,"changes"):"";
      const diff=await gitCall(p,action,hash);
      if(version!==detailVersion)return;
      const output=(changes+"\n"+diff).trimEnd();
      $("git-diff").innerHTML=output.trim()?output.slice(0,400000).split("\n").map(line=>{
        const color=line.startsWith("+")?"good":line.startsWith("-")?"danger-text":line.startsWith("@@")?"accent":"";
        return '<span class="'+color+'">'+esc(line)+'</span>';
      }).join("\n")+(output.length>400000?"\n… Đã rút gọn":""):entries?"Chọn file để xem diff.":"Không có thay đổi.";
      if(entries)fileRows(p,entries,action);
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
      CM.bind(button,()=>commitMenu(p,hash,button,parents.length>1));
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
  window.gitTools({$,call,ask,act,projects,esc,toast,confirmMenu,repoProject,loadRepository,
    locked:async work=>{
      if(gitBusy)throw Error("Đang xử lý Git");
      gitBusy=true;
      try{await work()}finally{gitBusy=false;await loadRepository();scheduleGit(500)}
    }});
  async function changeGit(p,action,value=""){
    if(gitBusy)return toast("Git đang xử lý.");
    gitBusy=true;p.pulling=true;p.gitOutput="Đang chạy Git…";
    const controls=all("[data-git],#pull,#git-project");
    controls.forEach(b=>b.disabled=true);
    try{
      const output=action==="pull"?await call("git_pull",{path:p.path}):await gitCall(p,action,value);
      p.gitOutput=output.trim()||"Thành công";
      if(action==="fetch"||action==="pull"){p.synced=true;p.syncFailed=false;}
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


  async function toolHelp(t){
    const [url,steps,verify]=window.toolGuides[t.id];
    const body=document.createElement("div");
    body.className="tool-guide";
    body.innerHTML='<div>'+esc(steps)+'</div><small>Kiểm tra trong terminal mới</small><code>'+esc(verify)+'</code>'+
      '<p>Nếu PATH thay đổi, hãy thoát hẳn WorkSpace từ khay hệ thống rồi mở lại và chọn Doctor → Kiểm tra lại.</p>'+
      '<small>'+esc(url)+'</small>';
    const choice=await ask("Cài "+t.label,body,[["close","Đóng"],["copy","Sao chép lệnh kiểm tra"],["open","Mở trang chính thức",true]]);
    if(choice==="open")await call("open_external",{target:url});
    if(choice==="copy"){await CM.copy(verify);toast("Đã sao chép lệnh kiểm tra.");}
  }
  function paintDoctor(){
    const list=[...tools.values()], missing=list.filter(t=>!t.version).length;
    text("doctor-summary",toolsKnown?`${list.length-missing}/${list.length} sẵn sàng`:"Chưa kiểm tra");
    $("tools").innerHTML=list.map(t=>{
      const ps=[...projects.values()].filter(p=>t.id==="git"||requirements(p).includes(t.id));
      const logo=({cargo:"rust",dotnet:"dotnetcore",node:"nodejs",mvn:"maven"})[t.id]||t.id;
      return `<div class="tool" data-tool="${esc(t.id)}"><img class="tool-logo" alt="" src="vendor/tool-icons/${esc(logo)}.svg"><div><b>${esc(t.label)}</b>
        <small>${esc(t.version||"Không phát hiện trong PATH")}</small>
        <small>Dùng cho: ${esc(ps.map(p=>p.name).join(", ")||"Chưa có project tương ứng")}</small></div>
        <div class="rhs actions">${t.version?'<span class="badge running"><i class="dot"></i>Sẵn sàng</span>':
          `<button data-guide="${esc(t.id)}">Hướng dẫn cài</button>`+
          (t.wingetId?`<button data-install="${esc(t.id)}" class="amber" ${installing.has(t.id)?"disabled":""}>${icon("down")}${installing.has(t.id)?"Đang cài…":"Cài đặt"}</button>`:"")}</div></div>`;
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
  async function install(id,upgrade=false){
    const t=tools.get(id);
    if(!t)throw Error("Doctor chưa xác định công cụ cần cài.");
    if(installing.has(id))throw Error(`${t.label} đang được cài; đợi kiểm tra lại.`);
    installing.add(id);paintDoctor();
    $("install-panel").hidden=false;text("install-output",`Đang cài ${t.label} (${t.wingetId})…`);
    try{
      const out=await call("install_tool",{id,upgrade});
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
    const guide=e.target.closest("[data-guide]");
    if(guide)return toolHelp(tools.get(guide.dataset.guide));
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
    if(activeBuild===p)return toast("Đợi tác vụ build kết thúc trước khi chạy.",true);
    if(!p||projects.get(p.id)!==p||busy(p)||p.commandBusy||p.stopToken)return;
    p.health=null;p.nextHealth=0;p.startTime=Date.now();p.waitForPort=false;
    Object.assign(p,{iisPort:null,probing:false,retryAt:0,httpReady:false,httpError:null});
    p.commandBusy=true;p.st="starting";p.code=null;p.met=blankMetric();
    const gen=++p.gen;stateChanged();
    try{
      const args={id:p.id,path:p.path,runCommand:p.runCommand,environment:extra.get(p).env||null,port:p.override};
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
        p.iisPort=r.iisPort;
        p.requestedPort=args.port;
        p.met={...blankMetric(),pid:r.pid,uptimeSec:0};extra.record(p,"Run · PID "+r.pid);
      }
    }catch(e){
      if(p.gen===gen){p.st="stopped";p.met=blankMetric();}
      throw e;
    }finally{p.commandBusy=false;stateChanged();schedulePoll(100);}
  }
  function onExit(z){
    const p=projects.get(z?.id);if(!p)return;
    extra.record(p,"Exit · "+z.code);const intentional=!!p.stopToken;
    p.ports=[];p.gen++;p.stopToken=null;p.code=z.code;p.st=intentional||z.code===0?"stopped":"crashed";
    p.met=blankMetric();
    for(const done of [...p.waiters])done(true);
    if(p.st==="crashed")dev.event(p,"Dừng do lỗi");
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
    if(activeBuild===p)return toast("Đợi tác vụ build kết thúc trước khi khởi động lại.",true);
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
          const ids=[...new Set(blocked.map(needed))].filter(id=>tools.get(id)?.wingetId);
          const detail=blocked.map(p=>`${p.name} → ${needed(p)}`).join("\n");
          if(!ids.length){await ask("Thiếu công cụ trong PATH",detail,[["ok","Đóng",true]]);return;}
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
  async function smartRun(list){
    if(batchBusy)return toast("Đang chạy nhóm.");
    batchBusy=true;
    try{await extra.run(list,start,portOf,sleep)}finally{batchBusy=false;paintTable()}
  }
  click("smart-run",()=>smartRun(selectedProjects()));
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
      ${icon("terminal")}<span class="tab-label" title="${esc(t.name)} · ${esc(t.shell)}">${esc(t.name)} · ${esc(t.shell)}${t.exited?" (đã thoát)":""}</span></button>
      <button class="close-tab" data-close="${esc(t.id)}" title="Đóng tab" aria-label="Đóng tab ${esc(t.name)}">×</button></span>`).join("");
    $("empty-term").hidden=!!terms.size;
    const t=terms.get(currentTerm);
    text("term-status",t?`${t.path} · ${t.exited?"Shell đã thoát":t.ready?"PTY đang mở":"Đang mở PTY"}`:"Chưa mở terminal");
    paintNav();
  }
  function selectTerm(id){
    currentTerm=terms.has(id)?id:(terms.keys().next().value||"");
    if(!terms.has(splitId))splitId="";
    if(splitId===currentTerm)splitId="";
    for(const t of terms.values()){
      t.host.hidden=t.id!==currentTerm&&t.id!==splitId;
      t.host.classList.toggle("left-pane",t.id===splitId);
      t.host.classList.toggle("right-pane",!!splitId&&t.id===currentTerm);
    }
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
      if(t.dead||t.exited||!t.ready||t.host.hidden)return;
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
    CM.bind(host,()=>termMenu(t,false));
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


  function trayVisibility(hidden){
    hiddenToTray=hidden;
    if(page==="phonelink")phoneLink.navigate();
    if(hidden){
      clearTimeout(gitTimer);clearTimeout(pollTimer);clearTimeout(startTimer);
      return;
    }
    schedulePoll(0);scheduleGit(2000);
    if(page==="projects"){paintTable();paintInspector(false);tickStartup();}
  }
  $("tray-enabled").onchange=act(async()=>{
    const enabled=$("tray-enabled").checked;
    if(await call("background_mode",{enabled})){
      prefs.background=enabled;savePrefs();
    }
  });
  function paintSettings(){
    $("tray-enabled").checked=prefs.background;
    $("themes").innerHTML=themeDefs.map(([id,label,...colors])=>`<button class="theme-button" data-theme-id="${id}"
      aria-pressed="${prefs.theme===id}"><span class="swatches">${colors.map(c=>`<i style="--sw:${c}"></i>`).join("")}</span>${label}</button>`).join("");
    $("default-shell").value=prefs.shell;$("rate").value=String(prefs.rate);
  }
  $("themes").onclick=e=>{
    const b=e.target.closest("[data-theme-id]");if(!b)return;
    prefs.theme=b.dataset.themeId;
    appearance.select(prefs.theme);
    refreshTerminalColors();
    savePrefs();paintSettings();
  };
  function refreshTerminalColors(){
    const colors=xcolors();
    for(const t of terms.values())t.term.options.theme=colors;
  }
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
    groupOptions();projectOptions();paintTable();paintDoctor();paintSettings();
    if(!demo){
      try{
        if(typeof tauri?.core?.invoke!=="function"||typeof tauri?.event?.listen!=="function")
          throw Error("Thiếu API Tauri 2. Kiểm tra withGlobalTauri và quyền event.");
        const handlers={
          "phone-quick-share":act(phoneLink.quick),
          "workspace-hidden":trayVisibility,
          "project-log":putLog,"project-exit":onExit,
          "term-data":z=>{const t=terms.get(z?.id);if(t&&!t.dead&&typeof z.data==="string")t.term.write(z.data);},
          "term-exit":z=>terminalExit(z?.id)
        };
        for(const [name,fn] of Object.entries(handlers))
          releases.push(await tauri.event.listen(name,event=>fn(event.payload)));
        connected=true;
        void act(phoneLink.quick)();
        $("tray-setting").hidden=!await call("background_mode",{enabled:prefs.background});
      }catch(e){
        for(const off of releases.splice(0))off();
        const b=$("bridge-error");b.hidden=false;b.textContent=`Không kết nối được backend: ${errorText(e)} Không dùng dữ liệu giả.`;
        return;
      }
    }
    paintInspector(true);
    void act(async()=>{
      const info=await call("app_info");text("platform",info.os);
      if(!demo){
        $("updates").hidden=false;
        click("show-license",()=>ask("Giấy phép MIT",info.license,[["ok","Đóng"]]));

        text("update-status","Tự kiểm tra sau khi mở và mỗi 6 giờ.");
        setTimeout(()=>checkUpdate(),5000);
        setInterval(()=>checkUpdate(),6*60*60*1000);
      }
    })();
    schedulePoll(0);
    setTimeout(()=>void act(async()=>{
      if(!hiddenToTray&&!disposed&&!toolsKnown)await checkTools();
      scheduleGit();
    })(),1500);
    window.addEventListener("focus",()=>scheduleGit());
    setInterval(act(checkBranches),5*60*1000);
  }
  let release=null, updateBusy=false, dismissed="";
  function updateControls(busy){
    updateBusy=busy;
    for(const id of ["check-update","install-update","update-now","update-later"])$(id).disabled=busy;
  }
  async function checkUpdate(manual=false){
    if(disposed||hiddenToTray||updateBusy||!connected||demo)return;
    updateControls(true);
    text("update-status","Đang kiểm tra phiên bản…");
    try{
      release=await call("check_update");
      const label=release?"Có WorkSpace "+release.version:"Bạn đang dùng bản mới nhất.";
      text("update-status",label);text("update-title",label);
      $("update-banner").hidden=!release||(!manual&&dismissed===release.version);
      $("install-update").hidden=!release;
    }catch(e){
      text("update-status",errorText(e));
    }finally{updateControls(false);}
  }
  async function installUpdate(){
    if(!release||updateBusy)return;
    const target=release;
    updateControls(true);
    try{
      if(await ask("Cập nhật WorkSpace "+target.version+"?",
        "Lưu ghi chú và bản nháp SQL trước khi tiếp tục. WorkSpace sẽ tải EXE từ GitHub, xác minh chữ ký phát hành và SHA-256 rồi tự mở lại.",
        [["cancel","Hủy"],["yes","Cập nhật và mở lại"]])!=="yes")return;
      const d=$("dialog");
      text("dialog-title","Đang cập nhật WorkSpace "+target.version);
      text("dialog-body","Đang tải và kiểm tra bản phát hành. Vui lòng giữ cửa sổ này mở.");
      $("dialog-actions").replaceChildren();
      d.oncancel=e=>e.preventDefault();
      d.showModal();
      try{await call("install_update",target);}
      catch(e){text("update-status",errorText(e));throw e;}
      finally{d.oncancel=null;d.close();}
    }finally{updateControls(false);}
  }
  click("check-update",()=>checkUpdate(true));
  click("install-update",installUpdate);
  click("update-now",installUpdate);
  click("update-later",()=>{dismissed=release?.version;$("update-banner").hidden=true;});
  window.addEventListener("pagehide",e=>{
    if(e.persisted)return;
    disposed=true;clearTimeout(startTimer);clearTimeout(pollTimer);clearTimeout(logTimer);
    for(const off of releases.splice(0)){try{off();}catch{}}
    // Không dựa vào invoke bất đồng bộ trong unload để bảo đảm kill process.
    for(const t of terms.values()){t.observer?.disconnect();clearTimeout(t.fitTimer);}
  });
  init().catch(e=>toast(`Không khởi tạo được WorkSpace: ${errorText(e)}`,true));
})();
