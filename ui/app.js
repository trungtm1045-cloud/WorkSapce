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
  const errorText = e => e instanceof Error ? e.message : String(e ?? wsT("Không rõ nguyên nhân"));
  const finite = n => typeof n === "number" && Number.isFinite(n);
  const fmt = (v, digits = 1) => finite(v)
    ? v.toLocaleString(wsT("vi-VN"), { maximumFractionDigits: digits }) : "—";
  const unit = (n, suffix, digits) => finite(n) ? `${fmt(n, digits)}${suffix}` : "—";
  const uptime = s => !finite(s) ? "—" : [
    Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60
  ].map(v => String(v).padStart(2, "0")).join(":");
  const timeFormats = new Map(["vi-VN","en-US","zh-CN","ja-JP"].map(lang=>[lang,new Intl.DateTimeFormat(lang, {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  })]));
  const clock = ts => timeFormats.get(wsT("vi-VN")).format(new Date(ts));
  const paths = {
    windowsStart:'<path fill="#00ADEF" stroke="none" transform="scale(.75)" d="M30 15H17q-1 0-1-1V3.3q0-.85.8-1l13-2.3Q31 0 31 1v13q0 1-1 1ZM13 15H1q-1 0-1-1V6q0-.85.8-1l12-2Q14 3 14 4v10q0 1-1 1ZM30 32l-13.2-2.3q-.8-.15-.8-1V18q0-1 1-1h13q1 0 1 1v13q0 1-1 1ZM13 29 .8 27Q0 26.85 0 26v-8q0-1 1-1h12q1 0 1 1v10q0 1-1 1Z"/>',
    desktop:'<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10M5 14h14"/>',
    support:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2l-2 2v2m0 2v2"/>',
    cron:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    powertoy:'<rect x="2.5" y="2.5" width="19" height="19" rx="1.5" stroke-width="1.6"/><path stroke="none" fill="currentColor" fill-rule="evenodd" d="M5 5h14v7H5zM6.6 6.5v4h1.7v-4zm3.1 0v4h1.7v-4zm3 0v4h1.7v-4zm3 0v4h1.7v-4zM5.5 15h3v3h-3zm5 0h3v3h-3zm5 0h3v3h-3z"/>',
    jwt:'<path d="m12 2 9 4v6q0 6-9 10Q3 18 3 12V6zM8 12l3 3 5-6"/>',
    diff:'<path d="M2 4h20v16H2zM12 4v16M5 12h4m6 0h4m-2-2v4"/>',
    toolbox:'<path d="M3 7h18v14H3zM8 7V3h8v4M3 12h18M10 11h4v3h-4z"/>',
    port:'<path d="M2 5h20v14H2zM6 8v4m4-4v4m4-4v4m4-4v4M9 16h6"/>',
    star:'<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z"/>',
    brainai: '<path d="M8.5 13c.907 0 1.733.345 2.355.911"/><path d="M10 20.663c-.455.216-.963.337-1.5.337-1.933 0-3.5-1.567-3.5-3.5v-1.8"/><path d="M20.67 11.013c-.559-1.19-1.768-2.013-3.17-2.013h-.5"/><path d="M19 9.3v-2.8a3.5 3.5 0 0 0-7 0"/><path d="M6.5 16a3.5 3.5 0 0 1 0-7h.5"/><path d="M5 9.3v-2.8c0-1.933 1.567-3.5 3.5-3.5s3.5 1.567 3.5 3.5v6.028"/><path d="M14 21v-4a2 2 0 1 1 4 0v4"/><path d="M14 19h4"/><path d="M21 15v6"/>',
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
  const pageSources = { projects:["Projects","grid"], git:["Git","git"],
    database:["Database","database"],
    api:["API","api"],
    phonelink:["PhoneLink","phone"],
    desktop:["Desktop","desktop"],
    utilities:["Công cụ","toolbox"],support:["Hỗ trợ","support"],
    studio:["AI Studio","brainai"],doctor:["Doctor","doctor"], settings:["Settings","settings"] };
  const pages={};
  function translatePages(){
    for(const [id,[name,icon]] of Object.entries(pageSources))pages[id]=[wsT(name),icon];
  }
  translatePages();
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

  const toast=createToast($,icon);
  const {readLocal,writeLocal}=createStorage(toast);
  const rawPrefs = readLocal(KEY_PREF, {}) || {};
  const prefs = {
    background:rawPrefs.background!==false,
    theme:themeDefs.some(x => x[0] === rawPrefs.theme) ? rawPrefs.theme : "graphite",
    root:typeof rawPrefs.root === "string" ? rawPrefs.root : "",
    activeRoot:typeof rawPrefs.activeRoot === "string" ? rawPrefs.activeRoot : "",
    shell:shells.includes(rawPrefs.shell) ? rawPrefs.shell : "PowerShell",
    rate:[1,2,5,10].includes(rawPrefs.rate) ? rawPrefs.rate : 0,
    mode:["eco","fast"].includes(rawPrefs.mode)?rawPrefs.mode:"balanced",
    fetchMinutes:[0,1,5,10,15,30].includes(rawPrefs.fetchMinutes)?rawPrefs.fetchMinutes:5,
    parallel:[1,2,3,4,6].includes(rawPrefs.parallel)?rawPrefs.parallel:3,
    trayEco:rawPrefs.trayEco!==false,motion:!!rawPrefs.motion,lazy:rawPrefs.lazy!==false,releaseTabs:rawPrefs.releaseTabs!==false,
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
    if(p.st==="starting"&&p.iisFailed)return '<span class="badge crashed"><i class="dot"></i>'+wsT("Lỗi khởi động")+(p.httpError>0?" · HTTP "+p.httpError:"")+'</span>';
    const timer=p.st==="starting"?` <span data-start="${p.startTime}">(${elapsed(p.startTime)}s)</span>`:"";
    return `<span class="badge ${p.st}"><i class="dot"></i>${wsT(labels[p.st])}${timer}</span>`;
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
    const groups=[...new Set((Array.isArray(v.groups)?v.groups:[v.group])
      .filter(g=>typeof g==="string").map(g=>g.trim()).filter(Boolean))];
    return {
      id:v.id, name:v.name, path:v.path, stack:v.stack,
      buildCommands:Array.isArray(v.buildCommands)?v.buildCommands.slice(0,4).map(x=>typeof x==="string"?x:""):[],
      stackLabel:String(v.stackLabel || v.stack), runCommand:v.runCommand,
      previousCommand:typeof v.previousCommand==="string"?v.previousCommand:null,
      previousRoutes:Array.isArray(v.previousRoutes)?v.previousRoutes:null,
      groups, group:groups[0]||"", alwaysVisible:v.alwaysVisible===true, routes:Array.isArray(v.routes)?v.routes:null,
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
      case "app_info": return {version:"1.2.2 · preview",os:wsT("Windows mẫu")};
      case "pick_folder": return DEMO_ROOT;
      case "scan_root": return demoRows.map(x => ({...x}));
      case "doctor": return sampleTools.map(x => ({...x}));
      case "install_tool": {
        const t = sampleTools.find(x => x.id === a.id);
        if (!t) throw Error(wsT("Toolchain không tồn tại."));
        t.version = wsT("Có sẵn trong phiên mẫu");
        return wsT("Mô phỏng hoàn tất. Không tải hoặc cài phần mềm.");
      }
      case "start_project": {
        if (demoRuns.has(a.id)) throw Error(wsT("Project này đang chạy rồi"));
        const r = {id:a.id,pid:++demoPid,startedAt:Date.now()};
        demoRuns.set(a.id,r);
        putLog({id:a.id,stream:"out",ts:Date.now(),line:`[preview] $ ${a.runCommand}`});
        return r;
      }
      case "stop_project": {
        if (!demoRuns.has(a.id)) throw Error(wsT("Project chưa chạy."));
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
        if(a.input.url?.startsWith("https://demo.invalid/")&&["spec","send"].includes(a.input.op))
          return window.apiSample(a.input);
        throw Error(wsT("Mở ứng dụng để gửi API."));
      case "git_status": {
        const v = demoRows.find(x => x.path === a.path);
        return {isRepo:!!v,branch:v?.gitBranch ?? null,dirty:v?.gitDirty ?? null,
          ahead:0,behind:0,upstream:"origin/"+v?.gitBranch,repoRoot:v?.path,remoteUrl:"https://example.org/team/"+v?.name+".git",fetchedAt:Date.now()/1000-3600,lastCommit:wsT("a18e7d2 Sửa kiểm tra tồn kho — Demo, 3 days ago")};
      }
      case "git_action":
        if(a.action==="branches")return "refs/heads/main\t*\t\nrefs/remotes/origin/dev\t \t";
        if(a.action==="history")return [
          ["bc","a","HEAD -> main",wsT("Hợp nhất nhánh tính năng")],
          ["d","c","feature/api",wsT("Thêm kiểm tra kết nối")],
          ["d","b","origin/main",wsT("Cập nhật cấu hình")],
          ["","d","tag: v0.1",wsT("Khởi tạo dự án")]
        ].map(([parents,id,refs,msg])=>[parents.split("").map(c=>c.repeat(40)).join(" "),id.repeat(40),"2026-12-14","Demo",refs,msg].join("\x1f")).join("\n");
        if(a.action==="changes")return " M app.js";
        if(["working","commit"].includes(a.action))return "-const port = 5000;\n+const port = 5100;";
        if(a.action==="staged")return "";
        throw Error(wsT("Mở ứng dụng để thao tác Git."));
      case "git_pull": return "[preview] Already up to date.";
      case "open_external": toast(wsT("Bản xem giao diện không mở ứng dụng ngoài.")); return;
      case "term_open": {
        const t = terms.get(a.id);
        t.term.write(`WorkSpace preview · ${t.shell}\r\n${t.path}\r\n${wsT("Gõ help hoặc pwd. Không thực thi lệnh hệ thống.")}\r\n> `);
        return;
      }
      case "term_write": {
        const t = terms.get(a.id);
        if (!t) return;
        for (const c of a.data) {
          if (c === "\r") {
            const cmd = t.input.trim().toLowerCase(); t.input = "";
            const out = cmd === "pwd" ? t.path : cmd === "help" ? "help · pwd · exit" :
              cmd ? wsT("Lệnh không có trong bản xem giao diện.") : "";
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
      default: throw Error(wsT("Không có thao tác mẫu này."));
    }
  }
  const verbs = () => ({
    build_project:wsT("thực hiện lệnh build"),cancel_build:wsT("hủy build"),
    phone:wsT("thực hiện thao tác PhoneLink"),
    api_client:wsT("thực hiện thao tác API"),
    db_binding:wsT("đọc cấu hình khi Run"),db_action:wsT("thực hiện thao tác database"),
    pick_folder:wsT("chọn thư mục"),scan_root:wsT("quét thư mục"),start_project:wsT("chạy project"),
    stop_project:wsT("dừng project"),project_metrics:wsT("đọc CPU/RAM"),git_status:wsT("đọc Git"),
    git_pull:"Pull",doctor:wsT("kiểm tra toolchain"),install_tool:wsT("cài toolchain"),
    term_open:wsT("mở terminal"),term_write:wsT("ghi terminal"),term_resize:wsT("đổi kích thước terminal"),
    term_close:wsT("đóng terminal"),open_external:wsT("mở đích"),app_info:wsT("đọc thông tin app")
  });
  const call=createIPC(demo,demoCall,tauri,verbs,errorText,()=>connected);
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
  const ask=createModal($,text);
  const CM=window.ContextMenu;
  CM.error=e=>toast(errorText(e),true);
  const confirmMenu=async(title,details)=>await ask(title,details,[["cancel",wsT("Hủy")],["yes",wsT("Xác nhận"),true]])==="yes";
  async function menuName(title,old=""){
    const input=document.createElement("input");input.value=old;input.maxLength=160;
    if(await ask(title,input,[["cancel",wsT("Hủy")],["ok",wsT("Lưu"),true]],()=>setTimeout(()=>input.select(),0))==="ok")return input.value.trim();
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
    return [pages[key]?.[0]||wsT("Điều hướng"),[
      ...(navPrefs.style==="top"?[]:[["panel",$("layout").classList.contains("folded")?wsT("Mở rộng"):wsT("Thu gọn"),()=>$("fold").click()]]),
      ["grid",wsT("Hiện / ẩn mục"),order.map(k=>[pages[k][1],(navHidden.has(k)?wsT("Hiện "):wsT("Ẩn "))+pages[k][0],()=>{
        if(navHidden.has(k))navHidden.delete(k);
        else {navHidden.add(k);if(page===k)showPage("projects");}
        saveNav();
      },k==="projects"])],
      ["plus",wsT("Di chuyển lên"),()=>move(-1),pos<=0],
      ["down",wsT("Di chuyển xuống"),()=>move(1),pos<0||pos===order.length-1],
      ["restart",wsT("Khôi phục menu"),()=>{navPrefs.order=[];navHidden.clear();saveNav();}]
    ]];
  });
  function dbMenu(row){
    const live=dbLive.some(x=>x.profile.id===row.id);
    const use=key=>{if(!dbWorking){selectDb(row);$("db-"+key).click();}};
    return [row.name||row.database,[
      ["database",live?wsT("Mở dữ liệu"):wsT("Kết nối"),()=>use(live?"browse":"connect"),dbWorking],
      ["stop",wsT("Ngắt kết nối"),()=>disconnectSource(row.id),!live||dbWorking],
      ["doctor",wsT("Kiểm tra kết nối"),()=>use("test"),dbWorking],
      ["settings",wsT("Chỉnh sửa"),()=>{selectDb(row);$("db-name").focus();},dbWorking||live],
      ["copy",wsT("Nhân bản cấu hình"),()=>{selectDb({...row,id:undefined,secret:false,name:row.name+" (copy)"});$("db-name").select();},dbWorking],
      null,["trash",wsT("Xóa kết nối"),()=>use("delete"),dbWorking||!dbSaved.some(x=>x.id===row.id)]
    ]];
  }
  function groupMenu(group){
    const list=[...projects.values()].filter(p=>p.groups.includes(group));
    function rename(name){
      for(const p of list)p.groups=p.groups.map(g=>g===group?name:g).filter(Boolean);
      selected.clear();
      saveProjects();groupOptions();$("group-filter").value=name?"g:"+name:"";paintTable();
    }
    return [group||wsT("Nhóm project"),[
      ["grid",wsT("Gán project vào nhóm"),()=>{selected.clear();$("group-filter").value=group?"g:"+group:"";paintTable();return editGroup(null,group);}],
      ["settings",wsT("Đổi tên nhóm"),async()=>{const n=await menuName(wsT("Đổi tên nhóm"),group);if(n&&n!==group){if(groupOptions().includes(n))throw Error(wsT("Tên nhóm đã tồn tại"));rename(n);}},!group],
      null,["play",wsT("Chạy nhóm"),()=>launchBatch(list),!group||!list.some(p=>!busy(p))],
      ["play",wsT("Chạy theo phụ thuộc"),()=>smartRun(list),!group||batchBusy],
      ["restart",wsT("Khởi động lại nhóm"),()=>restartGroup(list),!group||batchBusy||!list.length],
      ["stop",wsT("Dừng nhóm"),()=>stopMany(list),!group||!list.some(p=>busy(p))],
      null,["trash",wsT("Xóa nhóm"),async()=>{if(await confirmMenu(wsT("Xóa nhóm ")+group+"?",wsT("Giữ lại toàn bộ project và mã nguồn.")))rename("");},!group]
    ]];
  }
  for(const id of ["group-filter","manage-groups"])CM.bind($(id),()=>groupMenu($("group-filter").value.startsWith("g:")?$("group-filter").value.slice(2):""));
  CM.bind($("logbox"),e=>{
    const line=e.target.closest(".log-line"),rows=[...$("logbox").children].map(r=>r.innerText);
    return ["Log · "+rows.length+wsT(" dòng"),[
      ["phone",wsT("Gửi dòng log qua PhoneLink"),()=>dev.send("Log",line.innerText),!line],
      ["phone",wsT("Gửi log đã lọc qua PhoneLink"),()=>dev.send("Log",rows.join("\n")),!rows.length],
      ["copy",wsT("Sao chép dòng"),()=>CM.copy(line.innerText),!line],
      ["copy",wsT("Sao chép tất cả dòng khớp"),()=>$("copy-log").click(),!rows.length],
      ["down",wsT("Xuất log đang hiển thị"),()=>CM.save("log",rows.join("\n")),!rows.length],
      null,["search",wsT("Tìm kiếm"),()=>$("log-search").select()],
      ["warn",wsT("Chỉ hiện lỗi"),()=>{$("level").value="error";$("level").onchange();}],
      ["restart",wsT("Bỏ bộ lọc"),()=>{$("level").value="all";$("log-search").value="";$("log-search").oninput();$("level").onchange();}],
      ["trash",wsT("Xóa log"),()=>$("clear-log").click()]
    ]];
  });
  CM.bind($("tools"),e=>{
    const id=e.target.closest(".tool")?.dataset.tool,t=tools.get(id);
    if(!t)return;
    return [t.label,[
      ["down",wsT("Hướng dẫn cài"),()=>toolHelp(t)],
      ["restart",wsT("Kiểm tra lại"),checkTools],
      ["down",wsT("Cài đặt"),()=>e.target.closest(".tool").querySelector("[data-install]").click(),!!t.version||!t.wingetId||installing.has(id)],
      ["down",wsT("Cập nhật"),async()=>{if(await confirmMenu(wsT("Cập nhật công cụ?"),"winget upgrade · "+t.wingetId))await install(id,true);},!t.version||!t.wingetId||installing.has(id)],
      ["folder",wsT("Mở thư mục"),()=>call("tool_folder",{id}),!t.version],
      ["copy",wsT("Sao chép phiên bản"),()=>CM.copy(t.version),!t.version]
    ]];
  });
  let splitId="";
  function termMenu(t,onTab){
    if(!t)return;
    const p=projects.get(t.pi);
    const clone=()=>openTerminal(p,t.shell);
    const others=[...terms.values()].filter(o=>o!==t);
    const close=async list=>{
      if(!await confirmMenu(wsT("Đóng ")+list.length+" terminal?",wsT("Lệnh đang chạy trong các tab sẽ bị ngắt.")))return;
      for(const o of list)await closeTerminal(o.id);
    };
    const tabs=[
      ["settings",wsT("Đổi tên tab"),async()=>{const n=await menuName(wsT("Tên terminal"),t.name);if(n){t.name=n;paintTermTabs();}}],
      ["copy",wsT("Nhân bản terminal"),clone,!p],
      ["restart",wsT("Khởi động lại"),async()=>{if(await confirmMenu(wsT("Khởi động lại terminal?"),t.name+wsT(" · Các lệnh đang chạy sẽ bị ngắt."))){await closeTerminal(t.id);if(!terms.has(t.id))await clone();}},!p],
      null,["trash",wsT("Đóng tab"),()=>close([t])],["trash",wsT("Đóng tab khác"),()=>close(others),!others.length],
      ["trash",wsT("Đóng tất cả terminal"),()=>close([t,...others])]
    ];
    if(onTab)return [t.name,tabs];
    return [t.name,[
      ["copy",wsT("Sao chép"),()=>terminalClipboard(t,true),!t.term.hasSelection(),"Ctrl+C"],
      ["logs",wsT("Dán"),()=>terminalClipboard(t,false),t.exited||!t.ready,"Ctrl+V"],
      ["grid",wsT("Chọn tất cả"),()=>t.term.selectAll()],
      ["restart",wsT("Xóa màn hình"),()=>t.term.clear()],
      null,["panel",splitId?wsT("Bỏ chia đôi"):wsT("Chia đôi terminal"),async()=>{
        if(splitId){splitId="";selectTerm(t.id);return;}
        await clone();if(terms.has(t.id)&&currentTerm!==t.id){splitId=t.id;selectTerm(currentTerm);}
      },!p],["terminal",wsT("Quản lý tab"),tabs],["trash",wsT("Dừng terminal"),()=>close([t])]
    ]];
  }
  CM.bind($("term-tabs"),e=>termMenu(terms.get(e.target.closest(".term-tab")?.querySelector("[data-term]").dataset.term),true));
  function portMenu(p,port){
    const url=async()=>((await defaultsFor(p)).tls.includes(port)?"https":"http")+"://localhost:"+port;
    return ["Port "+port,[
      ["link",wsT("Mở trình duyệt"),()=>openPort(p,port,"")],
      ["link",wsT("Mở Swagger"),()=>openPort(p,port,"/swagger/index.html")],
      ["copy",wsT("Sao chép URL"),async()=>CM.copy(await url())],
      ["settings",wsT("Đổi port"),()=>{openInspectorTab(p.id,"process");$("run-port").focus();}],
      ["cpu","PID project · "+(p.met.pid||"—"),()=>CM.copy(p.met.pid),!p.met.pid]
    ]];
  }
  async function confirmGit(p,action,value,label,detail=value){
    if(gitBusy||repoProject()!==p)return;
    if(await confirmMenu(label+"?",p.name+" · HEAD "+(p.git?.branch||"")+"\n"+detail))await changeGit(p,action,value);
  }
  async function branchAt(p,ref){
    const name=await menuName(wsT("Tạo nhánh từ ")+ref);
    if(name)await changeGit(p,"branch-at",ref+"\n"+name);
  }
  function refMenu(p,ref){
    const {active,name,kind}=ref,full="refs/"+kind+"/"+name;
    return [name,[
      ["git","Checkout",()=>confirmGit(p,kind==="tags"?"detach":kind==="heads"?"switch":"track",kind==="tags"?full:name,"Checkout",name),active||gitBusy],
      ["down","Fetch",()=>changeGit(p,"fetch"),gitBusy],
      ["down","Pull --ff-only",()=>confirmGit(p,"pull","","Pull",name),!active||gitBusy],
      ["link","Push",()=>confirmGit(p,"push",name,wsT("Push nhánh đang chọn"),name+wsT(" → nhánh cùng tên trên remote")),!active||gitBusy],
      null,["plus",wsT("Tạo nhánh từ đây"),()=>branchAt(p,full),gitBusy],
      ["git",wsT("Merge vào HEAD"),()=>confirmGit(p,"merge",full,wsT("Merge vào nhánh hiện tại")),active||gitBusy],
      ["logs",wsT("So sánh với HEAD"),()=>showDiff(p,"compare",full),active],
      ["copy",wsT("Sao chép tên"),()=>CM.copy(name)],
      null,["trash",wsT("Xóa nhánh local"),()=>confirmGit(p,"delete-branch",name,wsT("Xóa nhánh local đã merge")),active||kind!=="heads"||gitBusy]
    ]];
  }
  function commitMenu(p,hash,button,isMerge){
    return [hash.slice(0,12),[
      ["copy",wsT("Sao chép mã commit"),()=>CM.copy(hash)],
      ["copy",wsT("Sao chép nội dung"),async()=>CM.copy((await gitCall(p,"message",hash)).trimEnd())],
      ["logs",wsT("Xem thay đổi"),()=>showDiff(p,"commit",hash,button)],
      ["grid",wsT("So sánh với HEAD"),()=>showDiff(p,"compare",hash)],
      null,["plus",wsT("Tạo nhánh từ đây"),()=>branchAt(p,hash),gitBusy],
      ["git","Checkout (detached HEAD)",()=>confirmGit(p,"detach",hash,wsT("Chuyển sang detached HEAD")),gitBusy],
      ["down","Cherry-pick",()=>confirmGit(p,"cherry-pick",hash,wsT("Cherry-pick vào HEAD")),isMerge||gitBusy],
      ["restart","Revert",()=>confirmGit(p,"revert",hash,wsT("Tạo commit đảo ngược")),isMerge||gitBusy,"",true]
    ]];
  }
  function fileMenu(p,file,status){
    const busy=gitBusy||demo;
    return [file,[
      ["logs",wsT("Xem diff"),()=>showDiff(p,"file-diff",file)],
      ["folder",wsT("Mở bằng Notepad"),()=>gitCall(p,"open-file",file),status.includes("D")],
      ["copy",wsT("Sao chép đường dẫn"),()=>CM.copy(file)],
      null,["plus","Stage",()=>changeGit(p,"stage",file),busy||status[1]===" "],
      ["restart","Unstage",()=>changeGit(p,"unstage",file),busy||" ?".includes(status[0])],
      ["trash",wsT("Bỏ thay đổi chưa stage"),()=>confirmGit(p,"discard",file,wsT("Bỏ thay đổi chưa stage"),file+wsT("\nKhông thể hoàn tác nội dung bị mất.")),busy||![" M"," D","MM","MD","AM","AD"].includes(status)]
    ]];
  }
  function fileRows(p,entries,action){
    const list=document.createDocumentFragment();
    for(const entry of entries.split("\0").filter(Boolean)){
      const file=entry.slice(3),status=entry.slice(0,2);
      if(action==="staged"&&" ?".includes(status[0]))continue;
      const b=document.createElement("button");b.className="git-file";b.textContent=status+"  "+file;
      b.title=wsT("Nhấp để xem diff · Chuột phải để thao tác");
      b.onclick=()=>showDiff(p,"file-diff",file);
      CM.bind(b,()=>fileMenu(p,file,status));list.append(b);
    }
    $("git-diff").prepend(list);
  }
  const navStyle=$("nav-style");
  navStyle.value=["rail","top"].includes(navPrefs.style)?navPrefs.style:"classic";
  navStyle.addEventListener("change",()=>{
    navPrefs.style=navStyle.value;
    if(navStyle.value==="rail")navPrefs.railFolded=false;
    if(navStyle.value==="classic"){prefs.folded=false;savePrefs();}
    saveNav();
  });
  function paintNav() {
    const missingCount = Array.from(tools.values()).filter(t => !t.version).length;
    $("nav").innerHTML = navOrder().filter(k=>!navHidden.has(k)).map(k => {
      const [label,ic]=pages[k];
      const n = k === "projects" ? projects.size :
        k === "doctor" && toolsKnown ? missingCount : null;
      return `<button class="nav-button ${page===k?"active":""}" data-page="${k}" title="${label}"
        aria-label="${label}" ${page===k?'aria-current="page"':""}>${icon(ic)}
        <span class="nav-label">${label}</span><span class="nav-short" aria-hidden="true">${({database:"DB",api:"API",phonelink:"PhoneLink"})[k]||label}</span>${n===null?"":`<span class="nav-number">${n}</span>`}</button>`;
    }).join("");
    paintSidebar();
    text("crumb", pages[page][0]); text("sample-label",`${wsT("Lấy mẫu:")} ${prefs.rate?prefs.rate+" s":wsT("Tự động")}`);
  }
  const narrowSidebar=matchMedia("(max-width:1100px)");
  const header=document.querySelector("main>.topbar"),main=header.parentElement;
  const metricsMenu=$("metrics-menu"),metricsToggle=$("metrics-toggle");
  let pinnedMetrics=false;
  function showMetrics(open,pinned=false){
    pinnedMetrics=pinned;
    metricsToggle.setAttribute("aria-expanded",String(open));
  }
  metricsMenu.addEventListener("pointerenter",e=>{
    if(navStyle.value==="top"&&e.pointerType==="mouse"&&!pinnedMetrics)showMetrics(true);
  });
  metricsMenu.addEventListener("pointerleave",()=>{if(!pinnedMetrics&&!metricsMenu.matches(":focus-within"))showMetrics(false)});
  metricsToggle.onclick=()=>showMetrics(!pinnedMetrics,!pinnedMetrics);
  document.addEventListener("pointerdown",e=>{if(!metricsMenu.contains(e.target))showMetrics(false)});
  metricsMenu.addEventListener("focusout",e=>{if(!metricsMenu.contains(e.relatedTarget))showMetrics(false)});
  metricsMenu.addEventListener("keydown",e=>{if(e.key==="Escape"){metricsToggle.focus();showMetrics(false)}});
  $("attention").addEventListener("click",()=>showMetrics(false));
  function paintSidebar(){
    const style=navStyle.value;
    if($("layout").dataset.nav!==style){
      showMetrics(false);
      $("layout").dataset.nav=style;
      if(style==="top")main.before(header);
      else if(header.parentElement!==main)main.prepend(header);
    }
    const folded=style==="rail"?!!navPrefs.railFolded:style==="classic"&&(prefs.folded??narrowSidebar.matches);
    fitTopMenu();
    const button=$("fold");
    $("layout").classList.toggle("folded",folded);
    button.setAttribute("aria-expanded",String(!folded));
    button.title=folded?wsT("Mở rộng sidebar"):wsT("Thu gọn sidebar");
    button.setAttribute("aria-label",button.title);
  }
  function fitTopMenu(){
    const nav=$("nav");
    nav.classList.remove("icons-only");
    if(navStyle.value==="top" && nav.clientWidth && nav.scrollWidth>nav.clientWidth){
      nav.classList.add("icons-only");
    }
  }
  new ResizeObserver(fitTopMenu).observe($("nav"));
  document.fonts.ready.then(fitTopMenu);
  narrowSidebar.addEventListener("change",paintSidebar);
  click("fold",()=>{
    if(navStyle.value==="rail"){
      navPrefs.railFolded=!navPrefs.railFolded;
      saveNav();
      return;
    }
    prefs.folded=!$("layout").classList.contains("folded");
    paintSidebar();
    savePrefs();
  });
  const dev=window.devShare=window.PhoneDev.setup({call,ask,toast,portOf,defaultsFor});
  click("inspect-phone",()=>dev.project(getCurrent()));
  let api;const setupapi=()=>api??=window.setupApi({$,call,CM,confirmMenu,toast,esc,ask,act,projects,portOf,defaultsFor,demo});
  let utilities;const setuputilities=()=>utilities??=window.setupUtilities({$,call,CM,confirmMenu,toast,esc,act,projects,clock,levelOf,getCurrent,
    active:()=>page==="utilities"&&!hiddenToTray,openPort,stopMany,
    assign:(p,port)=>{p.override=port;saveProjects();paintTable();paintInspector(false);},
    inspect:p=>{selectProject(p.id);showPage("projects");}
  });
  click("inspect-api",()=>showPage("api",inspectId));
  const phoneLink=window.setupPhoneLink({projectApi:{projects,start,stop,refreshGit,locked:p=>batchBusy||activeBuild===p||p.commandBusy||p.stopToken,environment:p=>extra.get(p)?.env},call,act,toast,confirmMenu,open:()=>showPage("phonelink"),active:()=>page==="phonelink"&&!inTray});
  let support;const setupsupport=()=>support??=Support.init({act,CM,toast,call,ask,projects,icon});
  click("inspect-jwt",async()=>{
    if(await showPage("support")===false)return;support.select("jwt");$("jwt-input").value=$("api-token").value;$("jwt-read").click();
  });
  let studioChat;const setupstudioChat=()=>studioChat??=window.setupStudioChat({call,demo,act,projects});
  window.powerPage=powerPage;
  async function powerPage(target){
    if(target==="power"){if(await showPage("support")!==false)support.select("power");return}
    if(target==="ports"||target==="logs"){
      if(await showPage("utilities")===false)return;document.querySelector('[data-ut="'+target+'"]').click();return;
    }
    if(target!=="launcher"||document.querySelector("dialog[open]"))return;
    const dialog=document.createElement("dialog"),query=document.createElement("input"),results=document.createElement("div");
    dialog.className="pt-launch";query.placeholder="Quick Launcher";
    dialog.append(query,results);document.body.append(dialog);
    const commands=Object.entries(pages).map(([id,[title]])=>[wsT(title)+" · "+id,()=>showPage(id)]);
    for(const [key,name] of Object.entries({smart:"Smart Input",calc:"Quick Calculator",json:"JSON Editor",class:"JSON to Class",time:"Timestamp Converter",image:"Image Resizer",clean:"Project Cleaner"})){
      commands.push([name,async()=>{if(await showPage("support")!==false)support.open(key)}])
    }
    commands.push(["Windows · Apps & files",()=>window.powerFiles()],
      ["Port Manager",()=>powerPage("ports")],["Log Viewer",()=>powerPage("logs")],
      ["PowerToy",async()=>{if(await showPage("support")===false)return;support.select("power");}]);
    for(const p of projects.values()){
      commands.push(["Run · "+p.name,()=>start(p)],["Restart · "+p.name,()=>restart(p)],
        ["Folder · "+p.name,()=>call("open_external",{target:p.path})],
        ["Terminal · "+p.name,()=>{showPage("projects");return openTerminal(p,$("term-shell").value);}]);
    }
    let index=0;
    function paint(){
      results.replaceChildren();
      if(window.ToolConvert&&/^[\d.+*/%()^ -]+$/.test(query.value.trim()))try{
        const answer=ToolConvert.calc(query.value),b=UI.button("= "+answer,act(async()=>{await CM.copy(answer);dialog.close()}));results.append(b)
      }catch{}
      const tokens=query.value.toLowerCase().trim().split(/\s+/);
      for(const [name,run] of commands.filter(([n])=>tokens.every(t=>n.toLowerCase().includes(t))).slice(0,10)){
        const b=document.createElement("button");b.textContent=name;
        b.onclick=()=>{dialog.close();act(run)();};results.append(b);
      }
      index=0;results.firstChild?.classList.add("selected");
    }
    query.oninput=paint;void loadFeature("calc").then(paint).catch(CM.error);
    query.onkeydown=e=>{
      const rows=results.children;if(!rows.length)return;
      if(e.key==="Enter")rows[index].click();
      if(["ArrowDown","ArrowUp"].includes(e.key)){
        e.preventDefault();rows[index].classList.remove("selected");
        index=(index+(e.key==="ArrowDown"?1:-1)+rows.length)%rows.length;
        rows[index].classList.add("selected");
      }
    };
    dialog.onclose=()=>dialog.remove();paint();dialog.showModal();query.focus();
  }
  let desktopLab;
  const setupDesktop=()=>desktopLab??=window.setupDesktop({$,call,icon,toast,readLocal,writeLocal,demo});
  let navSeq=0;
  async function ensureFeature(next){
    await loadFeature(next);
    ({desktop:setupDesktop,api:setupapi,database:setupexplorer,utilities:setuputilities,studio:setupstudioChat,support:setupsupport})[next]?.()
  }
  async function showPage(next,projectId) {
    const seq=++navSeq;
    if(["desktop","studio","database","utilities","support","api"].includes(next)){
      try{await ensureFeature(next)}catch(e){toast(errorText(e),true);return false}
      if(seq!==navSeq)return false
    }
    if(page==="support"&&next!=="support")$("jwt-clear").click();
    if (!pages[next]) return;
    if(page==="database"){$("db-password").value=$("db-raw").value="";dbRevision++;}
    page = next;
    desktopLab?.navigate(next==="desktop");
    if(connected&&next==="projects"){rediscover=true;schedulePoll(0)}
    Object.keys(pages).forEach(k => { $("page-"+k).hidden = k !== next; });
    paintNav();
    if (next === "projects") { paintTable(); paintInspector(false); projectOptions(); selectTerm(currentTerm);void act(checkBranches)(); }
    if (next === "git") openRepository();
    if (next === "database") openDatabase();
    phoneLink.navigate();
    if (next === "api") act(api.show)(projectId,inspectId);
    if (next === "utilities") utilities.show();
    studioChat?.navigate(next==="studio");
    if (next === "doctor") { paintDoctor(); if (!toolsKnown) act(checkTools)(); }
    if (next === "settings") {
      void perfStats();
      $("default-root").value = prefs.root;
      paintSettings();
      if(!demo&&!$("startup-setting").hidden)void syncStartup(null);
    }
  }
  if(demo&&location.protocol==="file:"&&/^#studio-preview(?:\/|$)/.test(location.hash))setTimeout(()=>showPage("studio"),0);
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
    $("db-database").placeholder=pg&&$("db-show-all").checked?wsT("DB ban đầu · mặc định postgres"):"";
    $("db-ssl").parentElement.hidden=pg;
    $("db-ssl").options[4].hidden=!redis&&!pg;
    const windows=sql&&$("db-auth").value==="windows";
    $("db-auth-label").hidden=!sql;
    $("db-user").required=!redis&&!windows&&!mongo;
    for(const k of ["user","password"])$("db-"+k).parentElement.hidden=windows;
    $("db-port").disabled=sql&&$("db-host").value.includes("\\");
    $("db-port").title=$("db-port").disabled?wsT("Instance tự xác định cổng"):"";
    text("db-catalog",engine==="oracle"?wsT("Service Name"):redis?wsT("Số DB (0, 1, 2…)"):wsT("Database"));
    $("db-user").placeholder=redis?wsT("Tùy chọn · ACL username"):wsT("Tài khoản database");
    $("db-mode").options[1].textContent=redis?"Redis URL":"URL / JDBC";
    $("db-ssl").options[0].hidden=sql||redis||extra;
    $("db-ssl").options[2].hidden=!sql;
    $("db-hosts").replaceChildren(...(sql?["localhost",".\\SQLEXPRESS","(localdb)\\MSSQLLocalDB","127.0.0.1"]:["127.0.0.1","localhost"]).map(s=>new Option(s,s)));
    text("db-hint",sql?wsT("Nhập localhost hoặc tên instance như .\\SQLEXPRESS. Instance tự chọn cổng. Máy chủ từ xa cần xác minh TLS."):redis?wsT("Dùng rediss:// cho TLS. Nếu cổng thường trên IP nội bộ, chọn Không TLS · Redis IP nội bộ. Chỉ dùng trên mạng tin cậy vì mật khẩu và dữ liệu không được mã hóa khi truyền."):wsT("Máy chủ từ xa yêu cầu TLS. Windows mã hóa thông tin khi bạn bấm Lưu."));
    if(extra)text("db-hint",wsT("Mặc định xác minh TLS. Chỉ tắt TLS với localhost.")+(mongo?wsT(" Dùng auth source admin nếu tài khoản được tạo trên admin."):""));
    $("db-oci").hidden=engine!=="oracle";
    if(pg)text("db-hint",$("db-show-all").checked?wsT("Mở cây database và schema. Có thể nhập một database được cấp quyền để kết nối ban đầu."):wsT("Nhập đúng tên database mà tài khoản được cấp quyền truy cập."));
    if(engine==="oracle")text("db-hint",wsT("Cần Oracle Instant Client Basic x64 trong PATH. Dùng Service Name, cổng TCP 1521 trên máy hoặc TCPS có chứng chỉ. SQL tự commit."));
    if(mongo)$("db-user").placeholder=wsT("Tùy chọn nếu không xác thực");
    $("db-apply").hidden=engine!=="postgres";
  }
  window.releaseInactiveResults=()=>prefs.releaseTabs;
  $("db-env").onchange=()=>{
    if(dbCurrent.id){localStorage.setItem("db.env."+(dbCurrent.parentId||dbCurrent.id),$("db-env").value);renderSources()}
  };
  const dbProject=()=>projects.get($("db-project").value);
  const dbRequest=(action,input={})=>call("db_action",{action,input});
  const dbSession=()=>dbLive.find(x=>x.profile.id===dbCurrent.id);
  let explorer;const setupexplorer=()=>explorer??=window.createExplorer({request:dbRequest,ask,esc,live:()=>dbLive,select:selectDb,switchPg,disconnect:disconnectSource});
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
    if(!await confirmMenu(wsT("Ngắt kết nối?"),row.name+(row.showAll?wsT(" · Đóng tất cả database trong kết nối này."):wsT(" · Đóng phiên đang mở."))))return;
    selectDb(row);
    $("db-disconnect").click();
  }
  function renderSources(){
    const filter=$("db-search").value.trim().toLowerCase();
    $("db-tree").replaceChildren();
    for(const [label,rows,hint] of [
      [wsT("Đang kết nối"),dbLive.map(x=>x.profile).filter(p=>!p.parentId),wsT("Chưa mở phiên nào")],
      [wsT("Đã lưu"),dbSaved.filter(p=>!dbLive.some(x=>x.profile.id===p.id)),wsT("Bấm Lưu để đăng nhập nhanh")],
      [wsT("Từ backend"),dbFound,wsT("Chọn project và quét cấu hình")]
    ]){
      const heading=document.createElement("h3");
      heading.textContent=label+" · "+rows.length;$("db-tree").append(heading);
      if(!rows.length){const tip=document.createElement("p");tip.textContent=hint;$("db-tree").append(tip);}
      for(const row of rows){
        const addr=dbTypes[row.engine||"postgres"]+" · "+row.host+(row.host.includes("\\")?"":":"+row.port)+" / "+row.database;
        if(!(row.name+" "+addr+" "+row.user).toLowerCase().includes(filter))continue;
        const button=document.createElement("button");
        button.dataset.env=localStorage.getItem("db.env."+(row.parentId||row.id))||"";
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
          quick(wsT("Mở"),wsT("Mở dữ liệu"),act(()=>explorer.open(row.id)));
          quick("⏻",wsT("Ngắt kết nối"),()=>disconnectSource(row.id));
        }else if(row.id&&dbSaved.some(p=>p.id===row.id)){
          quick(wsT("Kết nối"),wsT("Kết nối"),()=>{selectDb(row);$("db-connect").click()});
        }
        $("db-tree").append(line);
      }
    }
  }
  function selectDb(row={}){
    explorer.close();
    dbCurrent=row;
    $("db-env").value=localStorage.getItem("db.env."+(row.parentId||row.id))||"";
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
    $("db-password").placeholder=row.pgPass!=null?wsT("PgPass · nhập mật khẩu để thay thế"):row.secret?wsT("Đã có mật khẩu · nhập để đổi"):redis?wsT("Tùy chọn"):wsT("Mật khẩu");
    $("db-local").hidden=engine!=="postgres"||!!live||!["localhost","127.0.0.1"].includes(row.host)||row.port===5432;
    $("db-ssl").value=(redis||engine==="postgres")&&row.ssl==="private-plain"?"private-plain":["verify-full","require"].includes(row.ssl)?"verify-full":row.ssl==="disable"?"disable":sql?"trust":redis||(!row.host&&engine==="oracle")?"disable":engine==="postgres"?"prefer":"verify-full";
    $("db-mode").value="fields";$("db-import").hidden=true;
    dbOptions();
    text("db-title",row.name||wsT("Kết nối mới"));
    text("db-status",live?wsT("● Đã kết nối"):wsT("Chưa kết nối"));
    $("db-status").classList.toggle("good",!!live);
    $("db-disconnect").hidden=!live;
    $("db-delete").hidden=!dbSaved.some(x=>x.id===row.id);
    $("db-apply").disabled=!live||!dbProject();
    $("db-connect").hidden=!!live;
    $("db-connect").disabled=!!live;
    $("db-save").disabled=!!live&&dbSaved.some(x=>x.id===row.id);
    dbMessage(live?live.info:wsT("Kiểm tra thông tin trước khi kết nối."),live?"good":"");
    renderSources();
  }
  async function refreshSources(){
    const data=await dbRequest("list");dbSaved=data.saved;dbLive=data.live;
    renderSources();
  }
  async function bindingNote(){
    const p=dbProject();
    const bound=p&&!demo&&await call("db_binding",{path:p.path,clear:false});
    text("db-run-note",!p?wsT("Chọn project để dùng DATABASE_URL khi Run."):p.name+(bound?wsT(" · Đã đặt DATABASE_URL tạm"):wsT(" · Dùng cấu hình gốc")));
    $("db-clear").hidden=!bound;
  }
  async function databaseTask(fn){
    if(dbWorking)return;
    if(demo){dbMessage(wsT("Mở WorkSpace.exe để kết nối."));return;}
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
    dbMessage(wsT("Nhập tài khoản và mật khẩu của PostgreSQL trên máy này. File .env giữ nguyên."),"amber");
  });
  for(const key of ["host","port","user"]){
    $("db-"+key).addEventListener("input",()=>{
      if(!dbCurrent.secret)return;
      $("db-password").placeholder=wsT("Nhập mật khẩu cho tài khoản mới");
      dbMessage(wsT("Đã thay đổi đích đăng nhập. Nhập mật khẩu cho máy chủ và tài khoản vừa chọn."),"amber");
    });
  }
  const scanBackend=()=>databaseTask(async()=>{
    dbFound=[];selectDb();await bindingNote();
    dbFound=await dbRequest("scan",{path:dbProject().path});
    selectDb(dbFound[0]);dbMessage(dbFound.length?wsT("Tìm thấy ")+dbFound.length+wsT(" cấu hình. Chọn nguồn bên trái để xem."):wsT("Không tìm thấy cấu hình trong .env hoặc appsettings ở thư mục project."));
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
      if(!$("db-import").hidden)throw Error(wsT("Bấm Đọc chuỗi trước."));
      const profile={};
      for(const key of ["name","host","port","database","user","ssl"])profile[key]=$("db-"+key).value.trim();
      profile.port=Number(profile.port);profile.password=$("db-password").value;
      profile.engine=$("db-engine").value;
      if(profile.engine==="postgres"){
        profile.showAll=$("db-show-all").checked;
        if(!profile.database&&!profile.showAll){
          dbMessage(wsT("Nhập tên database hoặc bật Show all."),"danger-text");return;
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
      dbMessage(action==="save"?wsT("Đang lưu…"):wsT("Đang xác thực ")+dbTypes[profile.engine]+"…","starting");
      const confirmPlain=profile.engine==="redis"&&profile.ssl==="private-plain";
      if(confirmPlain){
        const detail=profile.host+":"+profile.port+wsT("\nDữ liệu không được mã hóa bằng TLS. Mật khẩu có thể bị lộ trên đường truyền. Chỉ tiếp tục trên mạng nội bộ tin cậy.");
        if(!await confirmMenu(action==="save"?wsT("Lưu cấu hình không TLS?"):wsT("Dùng ")+dbTypes[profile.engine]+wsT(" không TLS?"),detail)){
          dbMessage(wsT("Đã hủy thao tác."));return;
        }
      }
      const args={id,profile,confirmPlain,reuse:!!dbCurrent.secret&&!profile.password&&!profile.windows};
      let data;
      try{data=await dbRequest(action,args)}
      catch(e){
        if(profile.engine!=="postgres"||!e.message.includes(wsT("PostgreSQL không hỗ trợ TLS"))||!/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(profile.host))throw e;
        if(!await confirmMenu(wsT("Máy chủ nội bộ không hỗ trợ TLS"),profile.host+":"+profile.port+wsT(" · Tiếp tục trên mạng tin cậy? Dữ liệu và thông tin đăng nhập có thể bị lộ. Áp dụng cho các database mở trong phiên này."))){
          dbMessage(wsT("Đã hủy kết nối."));return;
        }
        profile.ssl="private-plain";
        data=await dbRequest(action,{...args,confirmPlain:true});
      }
      if(action==="test"){dbMessage(wsT("Kiểm tra thành công · ")+data.info+wsT(" · Đã đóng phiên thử"),"good");return;}
      await refreshSources();selectDb(data.profile||data);
      if(data?.profile?.id&&$("db-env").value)localStorage.setItem("db.env."+data.profile.id,$("db-env").value);
      if(action==="connect"){await explorer.forget(data.profile.id);await explorer.open(data.profile.id);}
      dbMessage(action==="save"?wsT("Đã lưu bằng Windows DPAPI."):wsT("Đã kết nối · ")+data.info,"good");
    });
  };
  for(const action of ["disconnect","delete","clear","apply"]){
    click("db-"+action,async()=>{
      const id=dbCurrent.id,p=dbProject();
      if(action==="delete"&&await ask(wsT("Xóa kết nối đã lưu?"),dbCurrent.name+wsT(" sẽ bị gỡ và đóng phiên. Dữ liệu trên máy chủ được giữ nguyên."),[["cancel",wsT("Hủy")],["yes",wsT("Xóa"),true]])!=="yes")return;
      await databaseTask(async()=>{
        if(action==="clear")await call("db_binding",{path:p.path,clear:true});
        else await dbRequest(action,{id,path:p?.path});
        await refreshSources();await bindingNote();
        if(action==="disconnect"||action==="delete"){await explorer.forget(id,action==="delete",dbCurrent);selectDb(dbSaved.find(x=>x.id===id));}
        dbMessage(({disconnect:wsT("Đã đóng phiên."),delete:wsT("Đã xóa cấu hình."),apply:wsT("Đã đặt DATABASE_URL cho lần Run tiếp theo trong phiên WorkSpace này."),clear:wsT("Đã khôi phục cấu hình project.")})[action],"good");
      });
    });
  }
  function groupOptions(){
    const filter=$("group-filter"),old=filter.value;
    const names=[...new Set([...projects.values()].flatMap(p=>p.groups))].sort();
    filter.replaceChildren(new Option(wsT("Tất cả nhóm"),""),new Option(wsT("Chưa nhóm"),"-"),
      ...names.map(name=>new Option(name,"g:"+name)));
    filter.value=old;
    if(filter.selectedIndex<0)filter.selectedIndex=0;
    return names;
  }
  $("group-filter").onchange=()=>{selected.clear();paintTable();};
  function belongsToFilter(p,filter){
    if(!filter)return true;
    return filter==="-"?!p.groups.length:p.groups.includes(filter.slice(2));
  }
  function visibleInGroup(p,filter){
    return p.alwaysVisible||belongsToFilter(p,filter);
  }
  async function editGroup(project,assign=""){
    const filter=$("group-filter").value;
    const chosen=new Set(project?.id?[project.id]:selected);
    if(!chosen.size&&filter.startsWith("g:")){
      for(const p of projects.values())if(belongsToFilter(p,filter))chosen.add(p.id);
    }
    const box=document.createElement("div");
    box.className="group-editor";
    box.innerHTML=`<section><strong class="group-count"></strong>
      <input type="search" placeholder="${esc(wsT("Tìm project hoặc nhóm"))}" aria-label="${esc(wsT("Tìm project hoặc nhóm"))}">
      <div class="group-projects"></div></section>
      <section><strong>${esc(wsT("Nhóm project"))}</strong>
      <div class="group-new"><input type="text" maxlength="60" placeholder="${esc(wsT("Tên nhóm mới"))}" aria-label="${esc(wsT("Tên nhóm mới"))}">
      <button type="button">${esc(wsT("Thêm"))}</button></div>
      <div class="group-choices"></div>
      <label class="group-always"><input type="checkbox">${esc(wsT("Luôn hiện khi lọc nhóm"))}</label>
      <small>${esc(wsT("Chỉ thay đổi hiển thị. Lệnh chạy, dừng và khởi động lại nhóm chỉ áp dụng cho thành viên."))}</small></section>`;
    const find=q=>box.querySelector(q);
    const list=find(".group-projects"),choices=find(".group-choices"),search=find("[type=search]");
    const name=find("[type=text]"),always=find(".group-always input");
    const checks=new Map(),edits=new Map();
    if(assign)edits.set(assign,true);
    let save,visibility;
    function sync(){
      const rows=[...chosen].map(id=>projects.get(id)).filter(Boolean);
      find(".group-count").textContent=wsT("Projects")+" · "+rows.length+" "+wsT("đã chọn");
      if(save)save.disabled=!rows.length;
      function state(check,count,override){
        check.indeterminate=override===undefined&&count>0&&count<rows.length;
        check.checked=override??(count>0&&count===rows.length);
      }
      const totals=new Map();
      for(const p of rows)for(const g of p.groups)totals.set(g,(totals.get(g)||0)+1);
      for(const [g,check] of checks)state(check,totals.get(g)||0,edits.get(g));
      state(always,rows.filter(p=>p.alwaysVisible).length,visibility);
    }
    function addChoice(g){
      const label=document.createElement("label"),check=document.createElement("input");
      check.type="checkbox";check.value=g;
      check.onchange=()=>edits.set(g,check.checked);
      label.append(check,g);choices.append(label);checks.set(g,check);
    }
    function addName(){
      const g=name.value.trim();
      if(!g)return;
      if(!checks.has(g))addChoice(g);
      edits.set(g,true);name.value="";sync();
      checks.get(g).scrollIntoView({block:"nearest"});
    }
    find(".group-new button").onclick=()=>{addName();name.focus();};
    name.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();addName();}};
    always.onchange=()=>{visibility=always.checked;};
    for(const g of groupOptions())addChoice(g);
    for(const p of projects.values()){
      const label=document.createElement("label"),check=document.createElement("input");
      check.type="checkbox";check.checked=chosen.has(p.id);check.value=p.id;
      check.onchange=()=>{if(check.checked)chosen.add(p.id);else chosen.delete(p.id);sync();};
      const content=document.createElement("span"),info=document.createElement("small");
      info.textContent=[p.groups.join(", ")||wsT("Chưa nhóm"),p.alwaysVisible?wsT("Luôn hiện khi lọc nhóm"):""].filter(Boolean).join(" · ");
      content.append(p.name,info);label.append(check,content);label.title=p.path;list.append(label);
    }
    search.oninput=()=>{
      const q=search.value.trim().toLowerCase();
      for(const item of list.children)item.hidden=!(item.textContent+" "+item.title).toLowerCase().includes(q);
    };
    if(await ask(wsT("Gán nhóm cho project đã chọn"),box,[["cancel",wsT("Hủy")],["save",wsT("Lưu nhóm"),true]],buttons=>{
      save=buttons.querySelector('[data-choice="save"]');sync();
    })!=="save")return;
    addName();
    for(const id of chosen){
      const p=projects.get(id);if(!p)continue;
      const groups=new Set(p.groups);
      for(const [g,on] of edits)if(on)groups.add(g);else groups.delete(g);
      p.groups=[...groups];
      if(visibility!==undefined)p.alwaysVisible=visibility;
    }
    selected.clear();saveProjects();groupOptions();paintTable();
  }
  click("manage-groups",editGroup);
  click("assign-group",editGroup);
  const priority=p=>({running:0,starting:1,crashed:2})[p.st]??(lacks(p)?3:4);
  function gitLabel(p){
    const warning=p.syncFailed?wsT(" · Fetch lỗi"):"";
    if(p.gitDirty>0)return ["amber","M:"+p.gitDirty+(p.behind>0?" ↓"+p.behind:"")+warning];
    if(p.syncFailed)return ["muted",wsT("Fetch lỗi")+(p.behind>0?" ↓"+p.behind:"")];
    if(p.gitDirty!==0 || p.behind==null)return ["muted",p.gitBranch?wsT("Chưa rõ"):""];
    return p.behind>0?["danger-text","↓ "+p.behind]:p.synced||demo?["good",wsT("Đã cập nhật")]:["muted",wsT("Chờ fetch")];
  }
  const branchChecks=new Map(),repoChecked=new Map();
  let inTray=false,checkingGit=false,hiddenToTray=false,lastCheck=0,gitTimer,rerunGit=false;
  const gitRoots=new Map(),retryRemote=new Map();
  function paintGitRows(rows){
    if(page!=="projects")return;
    if($("project-search").value.trim()){
      const shown=viewList();
      if(shown.length!==rowRefs.size||shown.some(p=>!rowRefs.has(p.id))){paintTable();return}
    }
    for(const p of rows){
      const cell=rowRefs.get(p.id)?.cpu.closest("tr").querySelector(".branch")?.closest("td");
      if(!cell)continue;
      const [color,status]=gitLabel(p),b=cell.querySelector("button"),detail=cell.querySelector("small");
      const signature=JSON.stringify([color,status,p.syncFailed,p.gitBranch,document.documentElement.lang]);
      if(cell.dataset.state===signature)continue;cell.dataset.state=signature;
      cell.className=detail.className=color;
      cell.title=p.syncFailed?wsT("Fetch lỗi, đang xem dữ liệu cục bộ"):wsT("So với upstream sau lần fetch gần nhất");
      b.title="Git · "+(p.gitBranch||wsT("Chưa rõ branch"));b.textContent=p.gitBranch||"—";
      detail.innerHTML=status;
    }
  }
  const pauseGit=()=>hiddenToTray||disposed||gitBusy||scanning;
  function scheduleGit(delay=1500){
    clearTimeout(gitTimer);
    if(!hiddenToTray&&!disposed&&!demo)gitTimer=setTimeout(act(checkBranches),delay);
  }
  async function checkBranches(force=false){
    if(force===true){gitRoots.clear();retryRemote.clear();repoChecked.clear();lastCheck=0;rerunGit=true;}
    if(checkingGit||disposed||hiddenToTray||demo||!connected)return;
    if(gitBusy||scanning){scheduleGit(3000);return;}
    if(Date.now()-lastCheck<60000)return;
    rerunGit=false;
    checkingGit=true;
    try{
      const current=page==="git"?repoProject():getCurrent();
      const ordered=[...new Set([current,...[...projects.values()].filter(busy),...projects.values()])].filter(p=>p&&!p.pulling);
      if(!ordered.length)return;
      const missing=ordered.filter(p=>(gitRoots.get(p.path)?.until||0)<=Date.now());
      if(missing.length){
        const found=await call("git_roots",{paths:missing.map(p=>p.path)});
        missing.forEach((p,i)=>gitRoots.set(p.path,{root:found[i],until:Date.now()+(found[i]?300000:60000)}))
      }
      const roots=ordered.map(p=>gitRoots.get(p.path)?.root);
      const groups=new Map();
      ordered.forEach((p,i)=>{
        const root=roots[i];
        if(!root){p.gitBranch=p.behind=p.gitDirty=null;p.synced=p.syncFailed=false;paintGitRows([p]);return;}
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
        if(!g){for(const p of rows)gitRoots.delete(p.path);for(const p of rows){p.gitBranch=p.behind=p.gitDirty=null;p.synced=p.syncFailed=false;}paintGitRows(rows);continue;}
        const key=JSON.stringify([g.root,g.branch]);
        const prev=branchChecks.get(key);
        for(const p of rows){
          p.behind=g.behind;p.gitDirty=g.dirty;p.gitBranch=g.branch;
          p.synced=prev?.ok&&prev.tip===g.tip;
          p.syncFailed=prev?.ok===false;
        }
        if(pauseGit()||rerunGit)return;
        paintGitRows(rows);
        if(!g.tip){repoChecked.set(root,Date.now());continue}
        let fresh=g,ok=prev?.ok;
        const retry=retryRemote.get(root);
        const due=force===true||prefs.fetchMinutes>0&&navigator.onLine!==false&&(!retry||retry.until<Date.now())&&(!prev||Date.now()-prev.time>=prefs.fetchMinutes*60000);
        if(due){
          await sleep(350);
          if(pauseGit()||rerunGit)return;
          ok=await call("git_sync",{path:g.root}).catch(()=>false);
          if(ok)retryRemote.delete(root);
          else {const ms=Math.min(1800000,(retry?.ms||30000)*2);retryRemote.set(root,{until:Date.now()+ms,ms})}
          if(pauseGit()||rerunGit)return;
          fresh=await call("git_summary",{path:g.root});
          if(!fresh||fresh.branch!==g.branch||gitBusy)continue;
        }
        const visible=rows.find(p=>p===(page==="git"?repoProject():getCurrent()))||rows[0];
        const changed=fresh.tip!==prev?.tip||fresh.behind!==prev?.behind;
        const notify=ok&&fresh.behind>0&&fresh.tip!==prev?.notified;
        repoChecked.set(root,Date.now());
        branchChecks.set(key,{ok,tip:fresh.tip,behind:fresh.behind,
          time:due?Date.now():prev?.time||0,
          notified:fresh.behind===0?null:notify?fresh.tip:prev?.notified});
        for(const p of rows){
          if(projects.get(p.id)!==p||p.pulling)continue;
          p.synced=ok;p.syncFailed=ok===false;p.behind=fresh.behind;p.gitDirty=fresh.dirty;
        }
        if(notify)toast(visible.name+" · "+fresh.branch+wsT(" cần pull ")+fresh.behind+" commit");
        if(page==="projects"){
          if(due||changed||prev?.ok!==ok)paintGitRows(rows);
          if(due&&tab==="git"&&getCurrent()===visible)await refreshGit(visible);
        }else if(page==="git"&&repoProject()===visible&&changed)await loadRepository();
      }
      lastCheck=Date.now();
    }finally{
      checkingGit=false;
      if(rerunGit||gitBusy||scanning)scheduleGit(2000);

    }
  }
  const extra=window.projectTools({readLocal,writeLocal,ask,toast,call,act,projects,esc,paintTable,demo,active:()=>page==="projects"&&!hiddenToTray?getCurrent():null});
  click("dependency-map",()=>extra.map(viewList(),portOf,p=>openInspectorTab(p.id,"process")));
  click("build-history",()=>extra.history(getCurrent()));
  function viewList() {
    const group=$("group-filter").value;
    const q = $("project-search").value.trim().toLowerCase(), f = $("project-filter").value;
    return Array.from(projects.values()).filter(p =>
      visibleInGroup(p,group) &&
      (!q || `${p.groups.join(" ")} ${p.name} ${p.stackLabel} ${p.gitBranch||""} ${p.path}`.toLowerCase().includes(q)) &&
      (f === "all" || p.st === f || (f === "attention" && (p.st === "crashed" || (p.st==="starting"&&p.iisFailed) || lacks(p))))).sort((a,b)=>Number(!!extra.get(b).pin)-Number(!!extra.get(a).pin)||priority(a)-priority(b));
  }
  const rowButton = (k,label,ic,disabled) =>
    `<button data-do="${k}" class="icon-button" title="${esc(label)}" aria-label="${esc(label)}" ${disabled?"disabled":""}>${icon(ic)}</button>`;
  function fillRow(p) {
    const [color,status]=gitLabel(p);
    return `<td class="check"><input type="checkbox" data-check aria-label="${wsT("Chọn")} ${esc(p.name)}" ${selected.has(p.id)?"checked":""}></td>
      <td><button data-do="select" class="name-button"><span class="stack ${p.stack}">${stacks[p.stack][0]}</span>
      <span>${extra.get(p).pin?"★ ":""}${esc(p.name)}<small title="${esc([p.stackLabel,...p.groups].join(" · "))}">${esc(p.stackLabel)}${p.alwaysVisible?'<span class="group-global" title="'+esc(wsT("Luôn hiện khi lọc nhóm"))+'"> · '+esc(wsT("Luôn hiện"))+'</span>':""}${p.groups.map(g=>' · <span class="project-group" data-group="'+esc(g)+'" title="'+esc(p.groups.join(", "))+'">'+esc(g)+'</span>').join("")}${lacks(p)?` · <span class="amber">${wsT("thiếu")} ${needed(p)}</span>`:""}</small></span></button></td>
      <td>${badge(p)}${extra.label(p)}${p.external?` <small>${wsT("Phiên ngoài")}</small>`:""}${p.stopToken?` <small>${wsT("đang dừng")}</small>`:""}${p.needsBuild&&p.build?.done!==false?`<button data-do="build" class="build-result amber">${wsT("Cần build")}</button>`:buildBadge(p)}</td>
      <td class="num" data-m="cpu"></td><td class="num" data-m="memMb"></td>
      <td>${p.ports.map(port=>`<button class="link-button good" data-do="port" data-port="${port}">${port}</button>`).join(" ") ||
        `<small data-port="${portOf(p)??""}">${portOf(p)??"—"}</small>`}
        <button class="port-edit" data-do="edit-port" title="${wsT("Đổi port")}" aria-label="${wsT("Đổi port")}">✎</button></td>
      <td class="${color}" title="${p.syncFailed?wsT("Fetch lỗi, đang xem dữ liệu cục bộ"):wsT("So với upstream sau lần fetch gần nhất")}"><button data-do="git" class="branch" title="Git · ${esc(p.gitBranch||wsT("Chưa rõ branch"))}">${esc(p.gitBranch||"—")}</button>
      <small class="${color}">${status}</small></td>
      <td><div class="row-actions">${rowButton(busy(p)?"stop":"run",`${busy(p)?wsT("Stop"):wsT("Run")} ${p.name}`,busy(p)?"stop":"play",p.commandBusy||!!p.stopToken)}
      ${rowButton("menu",wsT("Tác vụ ")+p.name,"more",false)}</div></td>`;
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
      ? `<h3>${wsT("Không khớp bộ lọc")}</h3><p>${wsT("Thử tên khác hoặc xóa điều kiện lọc.")}</p><button data-empty="filter">${wsT("Xóa bộ lọc")}</button>`
      : `<h3>${wsT("Chưa có project được quản lý")}</h3><p>${wsT("Quét thư mục rồi chọn project muốn đưa vào bảng.")}</p><button data-empty="scan" class="primary">${icon("folder")}${wsT("Chọn thư mục")}</button>`;
    const checked = list.filter(p => selected.has(p.id)).length;
    $("check-all").checked = !!list.length && checked===list.length;
    $("check-all").indeterminate = checked>0 && checked<list.length;
    $("bulk").hidden = !selected.size; text("selected-count",selected.size+" "+wsT("đã chọn")+(selected.size>checked?" · "+(selected.size-checked)+" "+wsT("đang ẩn"):""));
    text("active-root",activeRoot || wsT("Chưa chọn thư mục gốc"));
    const targets=selectedProjects();
    $("run-group").disabled=batchBusy||!targets.some(p=>!busy(p)&&!p.commandBusy&&!p.stopToken);
    $("restart-group").disabled=batchBusy||!targets.length;
    $("restart-filter").hidden=!$("group-filter").value.startsWith("g:");
    $("restart-filter").disabled=batchBusy;
    $("stop-group").disabled=!targets.some(p=>busy(p)&&!p.stopToken&&!p.commandBusy);
    $("pick").disabled = $("rescan").disabled = scanning;
    if (scanning) text("active-root",`${wsT("Đang quét ·")} ${scanPath || activeRoot || wsT("chọn thư mục")}`);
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
    if(busy(p))item("stop",wsT("Dừng project"),()=>stopMany([p]),locked);
    else item("play",wsT("Chạy project"),()=>launchBatch([p]),locked);
    item("restart",wsT("Khởi động lại"),()=>restart(p),locked||batchBusy||activeBuild===p);
    if(isIis(p))item("restart","Rebuild & Restart",()=>rebuildRestart(p),locked||batchBusy||!!activeBuild);
    item("settings",wsT("Lệnh chạy và port"),()=>inspect("process"));
    item("settings",wsT("Môi trường & phụ thuộc"),()=>extra.configure(p));
    item("star",extra.get(p).pin?wsT("Bỏ ghim"):wsT("Ghim lên đầu"),()=>extra.pin(p));
    item("logs",wsT("Lịch sử & cảnh báo"),()=>extra.history(p));
    item("build","Build / Rebuild / Clean",()=>inspect("build"));
    separator();
    item("terminal",wsT("Mở terminal mới"),()=>{
      inspect("terminal");return openTerminal(p,prefs.shell);
    });
    item("logs",wsT("Xem log"),()=>inspect("logs"));
    item("git",wsT("Nhánh và lịch sử Git"),()=>showPage("git"));
    item("phone","PhoneLink · URL, file, build",()=>dev.project(p));
    item("link",wsT("Mở localhost"),()=>openPort(p),!portOf(p));
    item("api",wsT("API và Swagger"),()=>showPage("api",p.id));
    const route=(p.routes??p.defaults?.routes)?.[0];
    if(route&&portOf(p))item("link",wsT("Mở ")+route,()=>openPort(p,portOf(p),route));
    separator();
    item("folder",wsT("Mở thư mục"),()=>call("open_external",{target:p.path}));
    item("copy",wsT("Sao chép đường dẫn"),async()=>{
      await navigator.clipboard.writeText(p.path);toast(wsT("Đã sao chép đường dẫn."));
    });
    item("grid",wsT("Gán nhóm"),()=>editGroup(p));
    separator();
    item("trash",wsT("Gỡ khỏi WorkSpace"),()=>removeProjects([p]));
    CM.open({clientX:x,clientY:y},p.name,items);
  }
  CM.bind($("project-rows"),e=>{
    const p=projects.get(e.target.closest("tr")?.dataset.id);
    if(!p)return;
    const port=e.target.closest("[data-port]")?.dataset.port;
    if(port)return portMenu(p,Number(port));
    const tag=e.target.closest(".project-group");
    if(tag)return groupMenu(tag.dataset.group);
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
    if(k==="filter"){ $("group-filter").value="";selected.clear();$("project-search").value="";$("project-filter").value="all";paintTable(); }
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
    if(!nums.length) return `<small>${wsT("Chưa có mẫu")}</small>`;
    const max=Math.max(...nums,0.01), min=Math.min(...nums,0);
    let d="",pen=false;
    data.forEach((v,i)=>{
      if(!finite(v)){pen=false;return;}
      const x=(i*120/Math.max(1,data.length-1)).toFixed(2),
        y=(29-25*(v-min)/(max-min)).toFixed(2);
      d+=`${pen?"L":"M"}${x} ${y} `;pen=true;
    });
    return `<svg class="spark" viewBox="0 0 120 32" preserveAspectRatio="none" role="img" aria-label="${esc(title)}">
      <title>${esc(title)} · ${nums.length} ${wsT("mẫu · gần nhất")} ${fmt(nums.at(-1))}</title>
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
    text("nav-running",t.run);
    text("nav-cpu",$("cpu-total").textContent);
    text("nav-ram",$("ram-total").textContent);
    text("nav-attention",t.attention);
    $("nav-alert").hidden=!t.attention;
    text("attention-note",`${t.crash} crash · ${toolsKnown?t.missing:"?"} ${wsT("thiếu công cụ")}`);
    $("cpu-trend").innerHTML=graph(totalCpuHistory,"good",wsT("CPU tổng (%)"));
    $("ram-trend").innerHTML=graph(totalRamHistory,"ram",wsT("RAM tổng (MB)"));
    for(const [id,r] of rowRefs){
      const p=projects.get(id); if(!p) continue;
      const c=unit(p.met.cpu,"%"),m=unit(p.met.memMb," MB",0);
      if(r.cpu.textContent!==c) r.cpu.textContent=c;
      if(r.ram.textContent!==m) r.ram.textContent=m;
    }
    const p=getCurrent();
    if(p && tab==="process" && page==="projects"){
      $("process-values").innerHTML=facts([["PID",p.met.pid], [p.ports.length?wsT("TCP đang nghe"):wsT("Port dự kiến"),p.ports.join(", ")||portOf(p)],
        [wsT("Uptime"),uptime(p.met.uptimeSec)],["CPU",unit(p.met.cpu,"%")],
        ["RAM",unit(p.met.memMb," MB")],[wsT("Exit code"),p.code]]);
      $("process-cpu").innerHTML=graph(p.cpuHist,"good",p.name+" CPU (%)");
      $("process-ram").innerHTML=graph(p.ramHist,"ram",p.name+" RAM (MB)");
    }
  }
  function isIis(p){return p.runCommand.trim().toLowerCase()==="iisexpress"||!!p.iisPort||p.defaults?.command==="iisexpress"}
  function iisAlert(p,message){
    const gen=p.gen;
    putLog({id:p.id,line:"[WorkSpace] "+message,stream:"err"});
    toast(p.name+" · "+message,true,{label:"Rebuild & Restart",run:act(()=>p.gen===gen&&projects.get(p.id)===p&&rebuildRestart(p))});
  }
  function checkIis(p){
    if(!p.iisWarned&&!p.iisFailed&&elapsed(p.startTime)>=60){
      p.iisWarned=true;iisAlert(p,wsT("IIS chưa sẵn sàng sau 60 giây. Kiểm tra Logs."));
    }
    if(p.probing||Date.now()<p.retryAt)return;
    const gen=p.gen;
    p.probing=true;
    call("iis_ready",{id:p.id,pid:p.met.pid}).then(result=>{
      if(p.gen!==gen||p.st!=="starting")return;
      const [code,detail]=Array.isArray(result)?result:[result,""];
      p.httpReady=(code>=200&&code<400)||code===401||code===403;
      p.iisErrors=code>=500?p.iisErrors+1:0;
      const reason="IIS / · HTTP "+code+(detail?" · "+detail:"");
      if(p.iisErrors>=3&&!p.iisFailed){
        p.httpError=code;p.iisFailed=true;iisAlert(p,wsT("Lỗi khởi động")+" · "+reason);stateChanged();
      }
      if(!p.httpReady&&code!==p.httpError){
        p.httpError=code;
        putLog({id:p.id,line:"[WorkSpace] "+reason+wsT(" · Chưa sẵn sàng"),stream:"err"});
      }
    }).catch(e=>{
      if(p.gen!==gen)return;
      p.iisErrors=0;
      if(!p.httpError){p.httpError=-1;putLog({id:p.id,line:e.message,stream:"err"})}
    }).finally(()=>{
      if(p.gen!==gen)return;
      p.probing=false;p.retryAt=Date.now()+(p.iisFailed?30000:p.iisWarned?10000:3000);
      if(p.httpReady)schedulePoll(0);
    });
  }
  function schedulePoll(delay=prefs.rate*1000){
    clearTimeout(pollTimer); if(disposed||hiddenToTray||!connected) return;
    if(polling){pollAgain=true;return;}
    pollTimer=setTimeout(poll,delay);
  }
  let rediscover=true,lastStartingDiscovery=0;
  async function poll(){
    if(disposed||hiddenToTray||!connected||polling) return;
    polling=true;
    try {
      const ps=[...projects.values()];
      if(ps.length){
        const gens=new Map(ps.map(p=>[p.id,p.gen]));
        const discover=rediscover||(Date.now()-lastStartingDiscovery>3000&&ps.some(p=>p.st==="starting"&&!p.ports.length));
        if(discover)lastStartingDiscovery=Date.now();
        rediscover=false;
        const rows=await call("project_metrics",{discover,ids:ps.map(p=>p.id),paths:Object.fromEntries(ps.map(p=>[p.id,p.path]))});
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
              p.st="running";p.iisFailed=false;p.code=null;structural=true;
              if(starting)dev.event(p,wsT("Đang chạy"));
              if(starting)toast(`${p.name}${wsT(": đã chạy sau")} ${elapsed(p.startTime)}s · PID ${m.pid}`);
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
      schedulePoll(immediate?60:WorkScheduler.delay({...prefs,page,projects:[...projects.values()]}));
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
      const scanned=await call("scan_root",{root});
      const packages=new Map(scanned.filter(r=>r.missingPackages?.length&&r.install).map(r=>[r.path,r]));
      const rows=scanned.map(normalize).filter(Boolean);
      const pathKey=path=>path.replaceAll("/","\\").replace(/\\+$/,"").toLowerCase();
      const known=new Map([...projects.values()].map(p=>[pathKey(p.path),p.id]));
      for(const row of rows)row.id=known.get(pathKey(row.path))??row.id;
      const box=document.createElement("div"), list=document.createElement("div");
      const line=document.createElement("p");
      line.textContent=rows.length?`${rows.length} ${wsT("project phát hiện tại")} ${root}.`:
        `${wsT("Không tìm thấy project được hỗ trợ tại")} ${root}${wsT(". Danh sách đang quản lý không thay đổi.")}`;
      box.append(line);
      if(!rows.length){
        await ask(wsT("Kết quả quét"),box,[["ok",wsT("Đóng"),true]]);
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
          <b>${esc(p.name)}</b> · ${esc(p.stackLabel)} ${exists?`<b class="good">${wsT("ĐÃ CÓ")}</b>`:""}
          <small>${esc(p.path)}</small><small>${esc(p.runCommand)} · port ${p.port??"—"}</small>
          <small>${esc(p.gitBranch??wsT("Không có thông tin Git"))} · ${p.gitDirty===null?"—":p.gitDirty+wsT(" file thay đổi")}</small></span>`;
        if(!exists&&packages.has(p.path)){
          const hint=document.createElement("small");hint.className="amber";
          hint.textContent=wsT("Thiếu thư viện")+" · "+packages.get(p.path).missingPackages.length;
          label.lastElementChild.append(hint);
        }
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
      group(wsT("Tất cả"),entries);
      if(existing.length){
        group(wsT("Đã có"),existing);
        if(existing.length<entries.length){
          const hide=document.createElement("button");
          hide.type="button";hide.textContent=wsT("Ẩn đã có");
          hide.onclick=()=>{
            const hidden=!existing[0].label.hidden;
            for(const e of existing)e.label.hidden=hidden;
            hide.textContent=hidden?wsT("Hiện đã có"):wsT("Ẩn đã có");
          };
          bar.append(hide);
        }
        const hint=document.createElement("small");
        hint.textContent=wsT("Project đã có được chọn sẽ cập nhật thông tin. Bỏ tích để giữ nguyên.");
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
        apply.textContent=[additions&&`${wsT("Thêm")} ${additions}`,updates&&`${wsT("Cập nhật")} ${updates}`].filter(Boolean).join(" · ")||wsT("Áp dụng");
      }
      const result=await ask(wsT("Kết quả quét"),box,[["cancel",wsT("Hủy")],["apply",wsT("Áp dụng"),true]],buttons=>{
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
      toast(`${wsT("Đã")} ${[added.length&&wsT("thêm ")+added.length,updated&&wsT("cập nhật ")+updated].filter(Boolean).join(", ")} ${wsT("project. Chưa chạy lệnh nào.")}`);
      groupOptions();projectOptions();paintInspector(true);paintDoctor();void act(checkBranches)(true);
      await offerInstalls(added.map(p=>projects.get(p.id)).filter(p=>p&&packages.has(p.path)),packages);
    }finally{scanning=false;scanPath="";paintTable();}
  }
  click("pick",()=>scan(true));click("rescan",()=>scan(false));

  async function offerInstalls(list,packages){
    if(!list.length)return;
    const box=document.createElement("div"),checks=[];
    box.textContent=wsT("Cài thư viện có thể thực thi script của project. ");
    for(const p of list){
      const row=packages.get(p.path),label=document.createElement("label"),input=document.createElement("input");
      input.type="checkbox";input.checked=true;label.className="scan-item";
      const desc=document.createElement("span");
      desc.textContent=p.name+" · "+row.install;
      for(const value of [p.path,row.missingPackages.slice(0,8).join(", ")+(row.missingPackages.length>8?" …":"")]){
        const small=document.createElement("small");small.textContent=value;desc.append(small)
      }
      label.append(input,desc);box.append(label);checks.push({p,input,row})
    }
    if(await ask(wsT("Thiếu thư viện"),box,[["cancel",wsT("Bỏ qua")],["install","Install Packages",true]])!=="install")return;
    for(const {p,input,row} of checks){
      if(!input.checked||projects.get(p.id)!==p||p.path!==row.path)continue;
      if(activeBuild||busy(p)||p.commandBusy||p.stopToken){toast(p.name+" · "+wsT("Bỏ qua project bận hoặc thiếu công cụ"),true);continue}
      openInspectorTab(p.id,"build");
      await executeBuild(p,3,row.install);
      if(p.build?.cancelRequested)break;
    }
  }

  const buildNames=()=>["Build","Rebuild","Clean","Install Packages"];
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
      button.title=command||wsT("Mở Lệnh để cấu hình");
    }
    $("build-config").disabled=here;
    $("build-stop").hidden=!here;
    $("build-stop").disabled=!!b?.stopping;
    const status=$("build-status");
    status.className=b?.color||"";
    status.textContent=b?b.name+" · "+(b.done?b.result+" · "+b.seconds+"s · "+clock(b.end):b.stopping?wsT("Đang hủy"):wsT("Đang chạy")):
      activeBuild?wsT("Đang bận · ")+activeBuild.name:wsT("Chưa thực hiện");
    if(here){
      const timer=document.createElement("span");
      timer.dataset.start=b.stopping?b.stopStart:b.start;status.append(" ",timer);tickStartup();
    }
    const output=$("build-output");
    const follow=output.dataset.job!==b?.token||output.scrollTop+output.clientHeight>=output.scrollHeight-24;
    const content=b?b.lines.join("\n"):buildNames().map((name,i)=>wsT(name)+"  ·  "+(buildCommand(p,i)||wsT("Chưa cấu hình"))).join("\n")+
      wsT("\n\nChỉ chạy lệnh trên project tin cậy. Mở Lệnh để tùy chỉnh.");
    if(output.textContent!==content)output.textContent=content;
    output.dataset.job=b?.token||"";
    if(follow)output.scrollTop=output.scrollHeight;
  }
  click("build-config",async()=>{
    const p=getCurrent();if(!p||activeBuild===p)return;
    const defaults=await defaultsFor(p);
    const box=document.createElement("div");box.className="build-config";
    box.textContent=wsT("Chạy trong ")+p.path+wsT(". Để trống để dùng lệnh mặc định. Chỉ lưu lệnh tin cậy.");
    const inputs=buildNames().map((name,i)=>{
      const label=document.createElement("label"),input=document.createElement("input");
      label.textContent=name;input.value=p.buildCommands[i]||"";
      input.placeholder=(i===3?defaults.install:defaults.build?.[i])||wsT("Chưa có lệnh mặc định");
      label.append(input);box.append(label);return input;
    });
    const result=await ask(wsT("Lệnh build · ")+p.name,box,[["cancel",wsT("Hủy")],["reset",wsT("Đặt lại")],["save",wsT("Lưu"),true]]);
    if(result==="cancel"||projects.get(p.id)!==p)return;
    p.buildCommands=result==="reset"?[]:inputs.map(i=>i.value.trim());
    saveProjects();paintBuild(p);
  });
  click("build-stop",async()=>{
    const p=activeBuild,b=p?.build;if(!b||b.stopping||b.done)return;
    b.stopping=b.cancelRequested=true;
    b.stopStart=Date.now();
    paintBuild(p);
    if(demo)return;
    const stop=()=>call("cancel_build",{token:b.token});
    try{
      // A lost acknowledgement must not block the independent five-second check.
      stop().then(pending=>{if(pending===false)b.confirmStopped?.()},()=>{});
      extra.record(p,b.name+" · "+wsT("Đang hủy")+" · "+elapsed(b.start)+"s");
      await sleep(5000);
      if(b.done)return;
      // Repeating the same token can only stop this job, never its successor.
      const pending=await Promise.race([stop(),sleep(1500).then(()=>true)]);
      if(b.done)return;
      if(pending===false){b.confirmStopped();return}
      throw Error(wsT("Chưa xác nhận được việc dừng build. Hãy thử hủy lại."));
    }catch(e){
      if(b.done)return;
      b.stopping=false;
      if(getCurrent()===p)paintBuild(p);
      throw e;
    }
  });
  for(const button of all("[data-build]"))button.onclick=act(async()=>{
    const p=getCurrent(),index=Number(button.dataset.build),name=wsT(buildNames()[index]);
    if(!p||activeBuild)return;
    let command=buildCommand(p,index);
    if(!command)return;
    const manager=index===3&&/^(npm|yarn|pnpm|bun) install$/.exec(command)?.[1];
    if(manager){
      const box=document.createElement("div");
      box.className="work-form";
      box.innerHTML='<select><option value="install">Install</option>'+(manager==="npm"?`<option value="ci">${wsT("Clean Install · xóa node_modules")}</option>`:'')+`<option value="add">${wsT("Thêm package")}</option><option value="remove">${wsT("Gỡ package")}</option><option value="outdated">${wsT("Kiểm tra phiên bản cũ")}</option></select><div hidden><input placeholder="${wsT("@scope/package hoặc package")}"><input placeholder="${wsT("Version · tùy chọn")}"><label><input type="checkbox"> Dev dependency</label></div>`;
      const op=box.firstChild,[pkg,ver,devOnly]=box.querySelectorAll("input");
      op.onchange=()=>{box.children[1].hidden=!["add","remove"].includes(op.value);ver.hidden=devOnly.parentElement.hidden=op.value!=="add"};
      const info=document.createElement("pre");info.className="output";
      info.textContent=demo?"Demo · npm install":await call("package_info",{path:p.path});
      box.append(info);
      if(await ask("Package Manager · "+manager,box,[["cancel",wsT("Hủy")],["ok",wsT("Xem lệnh"),true]])!=="ok")return;
      const action=op.value;
      command=manager+" "+(manager==="npm"?({add:"install",remove:"uninstall"}[action]||action):action);
      if(["add","remove"].includes(action)){
        if(!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/i.test(pkg.value)||!/^[$A-Za-z0-9~._-]*$/.test(ver.value))throw Error(wsT("Kiểm tra tên hoặc version package"));
        command+=" "+pkg.value+(action==="add"&&ver.value?"@"+ver.value:"")+(action==="add"&&devOnly.checked?" -D":"");
      }
    }
    if((index!==0||busy(p))&&!await confirmMenu(name+" · "+p.name,
      (index===3?wsT("Cài thư viện có thể thực thi script của project. "):index?wsT("Có thể xóa kết quả build trước đó. "):"")+(busy(p)?wsT("Project đang chạy. Tệp có thể bị khóa hoặc ứng dụng có thể tải lại."):"")+"\n\n"+command))return;
    return executeBuild(p,index,command);
  });
  async function executeBuild(p,index,command){
    if(!command||activeBuild||projects.get(p.id)!==p||p.stopToken||p.commandBusy||p.st==="starting")return false;
    const name=wsT(buildNames()[index]);
    const b=p.build={token:crypto.randomUUID(),name,start:Date.now(),lines:[],color:"amber"};
    activeBuild=p;stateChanged();
    let timer;
    let chars=0;
    const append=lines=>{
      if(b.done)return;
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
        const stopped=new Promise(resolve=>{b.confirmStopped=()=>resolve(null)});
        extra.record(p,name+" · "+wsT("Đang chạy"));
        code=await Promise.race([call("build_project",{path:p.path,command,token:b.token,output}),stopped]);
      }
      b.success=code===0&&!b.cancelRequested;
      b.result=code===null?wsT("Đã hủy"):code===0?wsT("Thành công"):wsT("Lỗi");
      b.color=code===null?"amber":code===0?"good":"danger-text";
      append([code===null?wsT("Đã hủy tác vụ."):wsT("Mã thoát · ")+code]);
    }catch(e){
      b.result=wsT("Lỗi");b.color="danger-text";append([errorText(e)]);
    }finally{
      clearTimeout(timer);
      b.done=true;b.end=Date.now();b.seconds=((b.end-b.start)/1000).toFixed(1);
      activeBuild=null;delete b.confirmStopped;
      try{extra.finish(p,index,b)}finally{stateChanged()}
      toast(p.name+" · "+name+" · "+b.result+" · "+b.seconds+"s",b.color==="danger-text");
    }
    return b.success===true;
  }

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
    text("detected",sources.length?wsT("Phát hiện từ ")+sources.join(", "):"");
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
    if(routes.some(v=>!/^\/(?!\/)[^\\\s]*$/.test(v)))return toast(wsT("Nhập đường dẫn bắt đầu bằng /, ví dụ /swagger."),true);
    if(p.routes && p.routes.join("\n")!==routes.join("\n"))p.previousRoutes=p.routes;
    p.routes=[...new Set(routes)];
    saveProjects();showLinks(p,true);toast(wsT("Đã lưu đường dẫn."));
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
    toast(wsT("Đã khôi phục lệnh mặc định."));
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
    fold.title=folded?wsT("Mở lại Inspector"):wsT("Thu gọn Inspector");
    fold.setAttribute("aria-label",fold.title);
    const label=expanded?wsT("Thu nhỏ Inspector"):wsT("Phóng to Inspector");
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
            $("inspect-rebuild-restart").hidden=!isIis(p);
            showLinks(p,document.activeElement!==$("routes"));
            if(tab==="build")paintBuild(p);
          }
        }finally{p.loadingDefaults=false;}
      })();
    }
    text("inspect-name",p.name);$("inspect-status").innerHTML=badge(p);
    if(p.st==="starting")tickStartup();
    $("inspect-rebuild-restart").hidden=!isIis(p);
    $("inspect-rebuild-restart").disabled=batchBusy||!!activeBuild||p.commandBusy||!!p.stopToken;
    $("inspect-restart").disabled=batchBusy||activeBuild===p||p.commandBusy||!!p.stopToken;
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
        field.placeholder=String(p.port??wsT("Tự động"));
      }
      $("apply-port").hidden=p.external||p.st!=="running";
      $("open-port").disabled=!portOf(p);
      $("remove-project").disabled=p.commandBusy||p.pulling||!!p.stopToken;
      paintMetrics();
    }
    if(tab==="git") paintGit(p);
    if(tab==="terminal"&&force){
      void act(loadFeature)("terminal");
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
    if(!p||!cmd){toast(wsT("Lệnh chạy không được để trống."),true);return;}
    if(cmd!==p.runCommand)p.previousCommand=p.runCommand;
    p.runCommand=cmd;draftCommands.delete(p.id);$("run-command").value=cmd;saveProjects();
    paintTable();paintInspector(false);
    toast(wsT("Đã lưu lệnh. Lần Run tiếp theo sẽ dùng lệnh này."));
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
      throw Error(`Port ${port} ${wsT("đang được sử dụng. Project vẫn chạy trên cổng cũ.")}`);
    }
    p.override=port;
    saveProjects();
    paintTable();
    paintInspector(false);
    if(apply && p.st==="running") return restart(p);
    toast(wsT("Đã lưu port cho lần chạy tiếp theo."));
  }
  async function openPort(p,port,route){
    if(!p)return;
    const defaults=await defaultsFor(p);
    port??=portOf(p);
    if(!port)throw Error(wsT("Project không có port dự kiến hợp lệ."));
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
    if(list.some(pending))throw Error(wsT("Đợi thao tác đang chạy hoàn tất rồi gỡ project."));
    const managed=list.filter(p=>busy(p)&&!p.external);
    const sessions=[...terms.values()].filter(t=>list.some(p=>p.id===t.pi));
    const details=[...list.map(p=>p.name+" · "+p.path),""];
    if(managed.length)details.push(wsT("Sẽ dừng ")+managed.length+wsT(" project đang chạy trong WorkSpace."));
    if(sessions.length)details.push(wsT("Sẽ đóng ")+sessions.length+wsT(" tab terminal của các project này."));
    if(list.some(p=>p.external))details.push(wsT("Phiên chạy bên ngoài vẫn tiếp tục."));
    details.push(wsT("Chỉ gỡ khỏi danh sách. Mã nguồn trên đĩa được giữ nguyên."));
    const answer=await ask(wsT("Gỡ ")+list.length+wsT(" project khỏi WorkSpace?"),details.join("\n"),
      [["cancel",wsT("Hủy")],["yes",managed.length?wsT("Dừng và gỡ"):wsT("Gỡ khỏi danh sách"),true]]);
    if(answer!=="yes")return;
    for(const p of list){
      if(pending(p)||projects.get(p.id)!==p)throw Error(wsT("Trạng thái project đã thay đổi. Hãy chọn lại."));
      if(busy(p)&&!p.external){
        if(!managed.includes(p)||!await stop(p))throw Error(wsT("Chưa dừng được ")+p.name);
      }
    }
    for(const t of sessions)if(!t.dead)await closeTerminal(t.id);
    if(sessions.some(t=>!t.dead)||list.some(p=>pending(p)||(busy(p)&&!p.external))){
      throw Error(wsT("Chưa thể gỡ khi project hoặc terminal đang chuyển trạng thái."));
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
    paintTable();paintInspector(true);paintDoctor();toast(wsT("Đã gỡ ")+list.length+wsT(" project khỏi danh sách."));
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
    const line=String(z.line??""),msg=line.startsWith("[WorkSpace] ")?wsError(line):line,n=++p.seq;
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
    $("follow").innerHTML=icon(v.follow?"pause":"play")+(v.follow?wsT("Đang follow"):wsT("Bật follow"));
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
    text("log-count",`${box.childElementCount} ${wsT("dòng khớp /")} ${p.count} ${wsT("dòng trong bộ đệm")}`);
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
    if(!lines.length)return toast(wsT("Không có dòng khớp để copy."));
    const content=lines.join("\n");
    try{await navigator.clipboard.writeText(content);toast(`${wsT("Đã copy")} ${lines.length} ${wsT("dòng.")}`);}
    catch{
      const ta=document.createElement("textarea");ta.readOnly=true;ta.rows=10;ta.style.width="100%";ta.value=content;
      await ask(wsT("Nhấn Ctrl+C để sao chép log"),ta,[["ok",wsT("Đóng")]],()=>setTimeout(()=>{ta.focus();ta.select();},0));
    }
  });
  click("clear-log",async()=>{
    const p=getCurrent();if(!p)return;
    if(await ask(wsT("Xóa bộ đệm log?"),`${wsT("Xóa toàn bộ log của")} ${p.name} ${wsT("trong giao diện. Không xóa file.")}`,
      [["cancel",wsT("Hủy")],["yes",wsT("Xóa log"),true]])==="yes"){
      p.log=new Array(1500);p.count=0;if(getCurrent()===p)paintLogs(true);
    }
  });
  function gitDetails(p,g){
    if(!g?.isRepo)return g?wsT("Không phải repo hoặc Git chưa sẵn sàng"):wsT("Đang đọc Git…");
    const color=g.dirty>0?"amber":g.behind>0?"danger-text":p.synced&&g.behind===0&&g.dirty===0?"good":"muted";
    const dirty=g.dirty==null?wsT("Chưa rõ thay đổi"):g.dirty===0?wsT("Không có thay đổi"):g.dirty+wsT(" file đang sửa");
    const time=g.fetchedAt?new Date(g.fetchedAt*1000):null;
    const pad=n=>String(n).padStart(2,"0");
    const fetch=time?`${wsT("fetch lúc")} ${pad(time.getHours())}:${pad(time.getMinutes())} ${pad(time.getDate())}/${pad(time.getMonth()+1)}`:wsT("Chưa rõ lần fetch");
    const [hash,...message]=(g.lastCommit||"").split(" ");
    return `<div class="git-branch-line ${color}">${icon("git")}
      <strong>${esc(g.branch||"HEAD")} → ${esc(g.upstream||wsT("Chưa có upstream"))}</strong>
      <span title="${wsT("Commit cần pull / commit đi trước")}">↓${g.behind??"—"} ↑${g.ahead??"—"}</span>
      <span>${dirty}${p.syncFailed?wsT(" · Fetch lỗi, đang xem dữ liệu cục bộ"):""}</span></div>
      <div class="git-subject">${hash?`<code>${esc(hash)}</code> ${esc(message.join(" "))}`:wsT("Chưa có commit")}</div>
      <div class="git-location"><span>${esc(g.repoRoot||p.path)}</span>
        <span>${esc(g.remoteUrl||wsT("Chưa có remote"))}</span>
        <time title="${time?esc(time.toLocaleString(wsT("vi-VN"))):""}">${fetch}</time></div>`;
  }
  function paintGit(p){
    const g=p.git;
    $("git-values").innerHTML=gitDetails(p,g);
    $("pull").disabled=p.pulling||!g?.isRepo;
    $("pull").innerHTML=icon("down")+(p.pulling?wsT("Đang xử lý…"):"Pull --ff-only");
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
    for(const [kind,label] of [["heads",wsT("Nhánh local")],["remotes",wsT("Remote")],["tags",wsT("Tags")]]){
      const heading=document.createElement("h3");
      heading.textContent=label;list.append(heading);
      for(const ref of refs.filter(r=>r.kind===kind)){
        const button=document.createElement("button");
        button.innerHTML=icon(kind==="remotes"?"folder":"git")+"<span>"+esc(ref.name)+"</span>"+(ref.active?'<i class="dot good"></i>':"");
        button.classList.toggle("current",ref.active);
        CM.bind(button,()=>refMenu(p,ref));
        button.title=kind==="tags"?wsT("Tìm trong lịch sử"):wsT("Chuyển sang ")+ref.name;
        button.onclick=act(async()=>{
          if(ref.active)return;
          if(kind==="tags"){
            $("commit-search").value=ref.name;filterHistory();return;
          }
          if(await ask(wsT("Chuyển nhánh?"),p.name+" → "+ref.name,[["cancel",wsT("Hủy")],["ok",wsT("Chuyển"),true]])==="ok"){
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
    text("diff-heading",hash?(action==="commit"?hash.slice(0,10):hash):action==="working"?wsT("Thay đổi trong thư mục"):wsT("Đã stage"));
    text("git-diff",wsT("Đang đọc…"));
    try{
      const entries=!demo&&["working","staged"].includes(action)?await gitCall(p,"files"):"";
      const changes=demo&&action==="working"?await gitCall(p,"changes"):"";
      const diff=await gitCall(p,action,hash);
      if(version!==detailVersion)return;
      const output=(changes+"\n"+diff).trimEnd();
      $("git-diff").innerHTML=output.trim()?output.slice(0,400000).split("\n").map(line=>{
        const color=line.startsWith("+")?"good":line.startsWith("-")?"danger-text":line.startsWith("@@")?"accent":"";
        return '<span class="'+color+'">'+esc(line)+'</span>';
      }).join("\n")+(output.length>400000?wsT("\n… Đã rút gọn"):""):entries?wsT("Chọn file để xem diff."):wsT("Không có thay đổi.");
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
    if(!list.children.length)text("commit-list",wsT("Chưa có commit."));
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
    text("repo-status",p?wsT("Đang đọc ")+p.path:wsT("Thêm project trong Projects để xem Git."));
    if(!p)return;
    try{
      await refreshGit(p);
      if(version!==repoVersion)return;
      if(!p.git?.isRepo){text("repo-status",wsT("Thư mục chưa có Git · ")+p.path);return;}
      const refs=parseRefs(await gitCall(p,"branches"));
      const raw=await gitCall(p,"history");
      if(version!==repoVersion)return;
      paintRefs(p,refs);
      const g=p.git;
      $("repo-status").innerHTML=`<strong>${icon("git")}${esc(g.branch||"HEAD")}</strong>
        <span class="${g.dirty?"amber":"good"}">${g.dirty??"—"} ${wsT("thay đổi")}</span>
        <span title="Ahead / Behind">↑ ${g.ahead??"—"}　↓ ${g.behind??"—"}</span>
        <small>${esc(p.path)}</small>`;
      drawHistory(p,raw);
      await showDiff(p,"working");
    }catch(e){if(version===repoVersion)text("repo-status",errorText(e));}
  }
  let gitBusy=false;
  window.gitTools({$,call,ask,act,projects,esc,toast,confirmMenu,repoProject,loadRepository,
    locked:async work=>{
      if(gitBusy)throw Error(wsT("Đang xử lý Git"));
      gitBusy=true;
      try{await work()}finally{gitBusy=false;await loadRepository();scheduleGit(500)}
    }});
  async function changeGit(p,action,value=""){
    if(gitBusy)return toast(wsT("Git đang xử lý."));
    gitBusy=true;p.pulling=true;p.gitOutput=wsT("Đang chạy Git…");
    const controls=all("[data-git],#pull,#git-project");
    controls.forEach(b=>b.disabled=true);
    try{
      const output=action==="pull"?await call("git_pull",{path:p.path}):await gitCall(p,action,value);
      p.gitOutput=output.trim()||wsT("Thành công");
      if(action==="fetch"||action==="pull"){p.synced=true;p.syncFailed=false;}
      toast(p.name+" · "+action+wsT(" thành công"));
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
    if(!p)return toast(wsT("Chọn project trước."));
    if(action==="view")return showPage("git");
    if(action==="reload")return loadRepository();
    if(action==="working"||action==="staged")return showDiff(p,action);
    if(action==="create"||action==="choose"){
      const input=document.createElement(action==="create"?"input":"select");
      const refs=action==="choose"?parseRefs(await gitCall(p,"branches")).filter(r=>!r.active&&r.kind!=="tags"):[];
      if(action==="choose"){
        if(!refs.length)return toast(wsT("Chưa có nhánh khác. Hãy Fetch trước."));
        refs.forEach((r,i)=>input.add(new Option((r.kind==="remotes"?"Remote · ":"")+r.name,i)));
      }else input.placeholder="feature/ten-nhanh";
      const label=action==="create"?wsT("Tạo và chuyển sang nhánh mới"):wsT("Chuyển nhánh");
      input.setAttribute("aria-label",label);
      if(await ask(label+" · "+p.name,input,[["cancel",wsT("Hủy")],["ok",wsT("Xác nhận"),true]])!=="ok")return;
      const ref=refs[input.value],value=ref?.name??input.value.trim();
      if(!value)return toast(wsT("Cần nhập tên nhánh."),true);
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
    body.innerHTML='<div>'+esc(wsT(steps))+`</div><small>${wsT("Kiểm tra trong terminal mới")}</small><code>`+esc(verify)+'</code>'+
      `<p>${wsT("Nếu PATH thay đổi, hãy thoát hẳn WorkSpace từ khay hệ thống rồi mở lại và chọn Doctor → Kiểm tra lại.")}</p>`+
      '<small>'+esc(url)+'</small>';
    const choice=await ask(wsT("Cài ")+t.label,body,[["close",wsT("Đóng")],["copy",wsT("Sao chép lệnh kiểm tra")],["open",wsT("Mở trang chính thức"),true]]);
    if(choice==="open")await call("open_external",{target:url});
    if(choice==="copy"){await CM.copy(verify);toast(wsT("Đã sao chép lệnh kiểm tra."));}
  }
  function paintDoctor(){
    const list=[...tools.values()], missing=list.filter(t=>!t.version).length;
    text("doctor-summary",toolsKnown?`${list.length-missing}/${list.length} ${wsT("sẵn sàng")}`:wsT("Chưa kiểm tra"));
    $("tools").innerHTML=list.map(t=>{
      const ps=[...projects.values()].filter(p=>t.id==="git"||requirements(p).includes(t.id));
      const logo=({cargo:"rust",dotnet:"dotnetcore",node:"nodejs",mvn:"maven"})[t.id]||t.id;
      return `<div class="tool" data-tool="${esc(t.id)}"><img class="tool-logo" alt="" src="vendor/tool-icons/${esc(logo)}.svg"><div><b>${esc(t.label)}</b>
        <small>${esc(t.version||wsT("Không phát hiện trong PATH"))}</small>
        <small>${wsT("Dùng cho:")} ${esc(ps.map(p=>p.name).join(", ")||wsT("Chưa có project tương ứng"))}</small></div>
        <div class="rhs actions">${t.version?`<span class="badge running"><i class="dot"></i>${wsT("Sẵn sàng")}</span>`:
          `<button data-guide="${esc(t.id)}">${wsT("Hướng dẫn cài")}</button>`+
          (t.wingetId?`<button data-install="${esc(t.id)}" class="amber" ${installing.has(t.id)?"disabled":""}>${icon("down")}${installing.has(t.id)?wsT("Đang cài…"):wsT("Cài đặt")}</button>`:"")}</div></div>`;
    }).join("")||`<div class="empty">${wsT("Chưa có kết quả kiểm tra công cụ.")}</div>`;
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
    if(!t)throw Error(wsT("Doctor chưa xác định công cụ cần cài."));
    if(installing.has(id))throw Error(`${t.label} ${wsT("đang được cài; đợi kiểm tra lại.")}`);
    installing.add(id);paintDoctor();
    $("install-panel").hidden=false;text("install-output",`${wsT("Đang cài")} ${t.label} (${t.wingetId})…`);
    try{
      const out=await call("install_tool",{id,upgrade});
      text("install-output",`${t.label}\n${out||wsT("Trình cài không trả nội dung.")}`);
      toast(`${t.label}${wsT(": trình cài đã hoàn tất.")}`);
    }catch(e){text("install-output",errorText(e));throw e;}
    finally{
      installing.delete(id);
      if(doctorPromise)await doctorPromise.catch(()=>{});
      await checkTools();
    }
    if(!tools.get(id)?.version)throw Error(`${wsT("Chưa thấy")} ${t.label} ${wsT("sau khi cài. Có thể cần mở lại WorkSpace để nhận PATH mới.")}`);
  }
  $("tools").onclick=act(async e=>{
    const guide=e.target.closest("[data-guide]");
    if(guide)return toolHelp(tools.get(guide.dataset.guide));
    const b=e.target.closest("[data-install]");if(!b)return;
    const t=tools.get(b.dataset.install);if(!t||t.version)return;
    if(await ask(wsT("Cho phép cài toolchain?"),`${t.label}\n${wsT("Gói winget:")} ${t.wingetId}\n\n${wsT("WorkSpace sẽ yêu cầu winget tải và cài gói này. Windows có thể hỏi quyền riêng.")}`,
      [["cancel",wsT("Hủy")],["yes",wsT("Cho phép cài"),true]])==="yes")await install(t.id);
  });
  click("check-tools",async()=>{await checkTools();toast(wsT("Đã cập nhật trạng thái toolchain."));});

  function stateChanged(){
    paintTable();paintInspector(false);
  }
  async function start(p,fromRestart=false,built=false){
    if(activeBuild===p)return toast(wsT("Đợi tác vụ build kết thúc trước khi chạy."),true);
    if(!p||projects.get(p.id)!==p||busy(p)||p.commandBusy||p.stopToken)return;
    if(!built&&p.stack==="dotnet"&&!demo&&(isIis(p)||p.runCommand.startsWith("dotnet run --project "))){
      const gen=p.gen,run=p.runCommand,path=p.path;
      const valid=()=>projects.get(p.id)===p&&p.gen===gen&&p.path===path&&p.runCommand===run&&!busy(p)&&!p.commandBusy&&!p.stopToken&&activeBuild!==p;
      const defaults=await call("project_defaults",{path,stack:p.stack});
      if(!valid())return;
      p.defaults=defaults;
      if(defaults.missingBin){
        const command=buildCommand(p,0);
        const choice=await ask(p.name+" · IIS Express",wsT("Chưa có DLL trong bin. Build trước khi chạy?")+"\n"+command,
          [["cancel",wsT("Hủy")],["skip",wsT("Vẫn chạy")],...(command?[["build","Build & Run",true]]:[])]);
        if(choice==="cancel"||!valid())return;
        if(choice==="build"){
          if(activeBuild)return toast(wsT("Đợi tác vụ build kết thúc trước khi chạy."),true);
          openInspectorTab(p.id,"build");
          if(!await executeBuild(p,0,command)||!valid())return;
        }
      }
    }
    p.health=null;p.nextHealth=0;p.startTime=Date.now();p.waitForPort=false;
    Object.assign(p,{iisPort:null,iisErrors:0,iisWarned:false,iisFailed:false,probing:false,retryAt:0,httpReady:false,httpError:null});
    p.commandBusy=true;p.st="starting";p.code=null;p.met=blankMetric();
    const gen=++p.gen;stateChanged();
    try{
      const args={id:p.id,path:p.path,runCommand:p.runCommand,environment:extra.get(p).env||null,port:p.override};
      let r;
      try{r=await call("start_project",args);}
      catch(e){
        // Chỉ thử lại lỗi trùng id đã biết, sau một exit được xác nhận.
        if(!fromRestart||!errorText(e).includes(wsT("đang chạy rồi"))||p.gen!==gen)throw e;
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
    if(p.st==="crashed")dev.event(p,wsT("Dừng do lỗi"));
    if(p.st==="crashed")toast(`${p.name}${wsT(": process bị crash (exit code")} ${z.code}).`,true);
    else if(intentional)toast(`${wsT("Đã dừng")} ${p.name}.`);
    putLog({id:p.id,line:`${wsT("[WorkSpace] Process thoát · code")} ${z.code}`,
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
        throw Error(`${p.name}${wsT(": chưa nhận project-exit sau 4 giây. Không tự chạy lại; kiểm tra PID trước khi thử tiếp.")}`);
      }
      // Event là tín hiệu xác nhận; vẫn báo lỗi IPC đến muộn nếu có.
      void request.then(ok=>{if(!ok&&stopError)toast(errorText(stopError),true);});
      return true;
    }finally{w.cancel();if(p.stopToken===token)p.stopToken=null;stateChanged();}
  }
  async function stopMany(list){
    const targets=list.filter(p=>busy(p)&&!p.commandBusy&&!p.stopToken)
      .map(p=>({p,pid:p.met.pid,startedAt:p.startedAt,external:p.external,gen:p.gen}));
    if(!targets.length)return toast(wsT("Không có process đủ điều kiện dừng."));
    const outside=targets.some(t=>t.external);
    if(outside||targets.length>1){
      const details=targets.map(({p,pid,external})=>p.name+(external?
        wsT(" · phiên ngoài · PID ")+pid+" · port "+p.ports.join(", "):"")).join("\n");
      if(await ask(wsT("Dừng ")+targets.length+" project?",details+(outside?
        wsT("\n\nPhiên ngoài sẽ bị buộc dừng theo PID. Thao tác đang xử lý có thể bị mất."):""),
        [["cancel",wsT("Hủy")],["yes",wsT("Dừng"),true]])!=="yes")return;
    }
    await pool(targets,3,async target=>{
      try{await stopTarget(target)}catch(e){toast(errorText(e),true)}
    });
  }
  async function stopTarget({p,pid,startedAt,external,gen}){
    if(projects.get(p.id)!==p||p.gen!==gen||p.external!==external||p.met.pid!==pid||
       p.stopToken||p.commandBusy||!busy(p)||(external&&p.startedAt!==startedAt))
      throw Error(p.name+wsT(": phiên đã thay đổi, vui lòng kiểm tra lại."));
    if(!external)return stop(p);
    p.stopToken={};p.gen++;stateChanged();
    try{
      await call("stop_external",{id:p.id,pid,startedAt});
      p.st="stopped";p.met=blankMetric();p.external=false;p.ports=[];p.startedAt=null;
      toast(p.name+wsT(": đã dừng PID ")+pid);
      return true;
    }finally{p.gen++;p.stopToken=null;stateChanged();schedulePoll(0);}
  }
  function restart(p){
    if(p)return restartGroup([p],false);
  }
  async function rebuildRestart(p){
    if(!p||activeBuild||batchBusy||!isIis(p))return;
    await defaultsFor(p);
    const command=buildCommand(p,1);
    if(!command)return toast(wsT("Chưa có lệnh mặc định"),true);
    return restartGroup([p],false,command);
  }
  async function restartGroup(list,group=true,rebuild=""){
    if(batchBusy)return toast(wsT("Đang chạy nhóm."));
    if(!list.length)return;
    batchBusy=true;stateChanged();
    try{
      if(!toolsKnown)await checkTools();
      const targets=[],skipped=[];
      for(const p of new Set(list)){
        if(projects.get(p.id)!==p||p.stopToken||p.commandBusy||activeBuild===p||lacks(p)||
           (p.external&&(!p.met.pid||!p.startedAt||!busy(p)))){
          skipped.push(p.name+(lacks(p)?" · "+needed(p):""));continue;
        }
        targets.push({p,pid:p.met.pid,startedAt:p.startedAt,external:p.external,gen:p.gen,
          running:busy(p),command:p.runCommand,path:p.path,port:p.override,groups:p.groups});
      }
      const skippedText=skipped.length?wsT("Bỏ qua project bận hoặc thiếu công cụ")+": "+skipped.join(", "):"";
      if(!targets.length)return toast(skippedText,true);
      const outside=targets.some(t=>t.external);
      if(group||outside||rebuild){
        const lines=targets.map(t=>t.p.name+(t.external?
          wsT(" · phiên ngoài · PID ")+t.pid+" · port "+t.p.ports.join(", "):
          " · "+wsT(t.running?"Khởi động lại":"Chạy project"))+"\n    "+t.command);
        if(skippedText)lines.push("\n"+skippedText);
        if(outside)lines.push(wsT("\n\nPhiên ngoài sẽ bị buộc dừng theo PID. Thao tác đang xử lý có thể bị mất.")+"\n"+wsT("WorkSpace sẽ chạy lại bằng lệnh đã lưu."));
        if(rebuild)lines.unshift(wsT("Dừng nếu đang chạy, rebuild và chỉ chạy lại khi thành công.")+"\n"+rebuild);
        if(await ask(rebuild?"Rebuild & Restart":wsT(group?"Khởi động lại nhóm":"Khởi động lại"),lines.join("\n"),
          [["cancel",wsT("Hủy")],["yes",rebuild?"Rebuild & Restart":wsT("Khởi động lại"),true]])!=="yes")return;
      }
      await pool(targets,prefs.parallel,async t=>{
        const {p}=t;
        const valid=()=>projects.get(p.id)===p&&p!==activeBuild&&!p.stopToken&&!p.commandBusy&&
          p.runCommand===t.command&&p.path===t.path&&p.override===t.port&&p.groups===t.groups;
        try{
          if(!valid()||p.gen!==t.gen||busy(p)!==t.running||p.external!==t.external)
            throw Error(wsT(": phiên đã thay đổi, vui lòng kiểm tra lại."));
          if(rebuild&&(activeBuild||buildCommand(p,1)!==rebuild))throw Error(wsT("Đợi tác vụ build kết thúc trước khi chạy."));
          if(t.running&&!await stopTarget(t))return;
          if(!valid()||busy(p)||p.external||p.gen!==t.gen+(t.running?(t.external?2:1):0))
            throw Error(wsT(": phiên đã thay đổi, vui lòng kiểm tra lại."));
          if(rebuild){
            const gen=p.gen;
            openInspectorTab(p.id,"build");
            if(!await executeBuild(p,1,rebuild))return;
            if(!valid()||busy(p)||p.gen!==gen)return;
          }
          await start(p,t.running,!!rebuild);
        }catch(e){toast(p.name+" · "+errorText(e),true)}
      });
    }finally{batchBusy=false;stateChanged()}
  }
  function groupProjects(){
    const group=$("group-filter").value;
    return [...projects.values()].filter(p=>belongsToFilter(p,group));
  }
  function selectedProjects(){
    return [...projects.values()].filter(p=>selected.has(p.id)&&visibleInGroup(p,$("group-filter").value));
  }
  async function launchBatch(list,fromRestart=false){
    if(batchBusy)return toast(wsT("Một yêu cầu Run đang được xử lý."));
    const ps=list.filter(p=>!busy(p)&&!p.commandBusy&&!p.stopToken);
    if(!ps.length)return toast(wsT("Không có project cần khởi động."));
    batchBusy=true;paintTable();
    const runList=xs=>pool(xs,prefs.parallel,async p=>{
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
          if(!ids.length){await ask(wsT("Thiếu công cụ trong PATH"),detail,[["ok",wsT("Đóng"),true]]);return;}
          const answer=await ask(wsT("Một số project thiếu toolchain"),
            `${ready.length} ${wsT("project đủ điều kiện được chạy ngay.")}\n\n${detail}\n\n`+
            `${wsT("“Chạy tất cả” cho phép cài")} ${ids.map(id=>tools.get(id)?.wingetId||id).join(", ")} ${wsT("bằng winget, kiểm tra lại rồi chạy phần còn thiếu.")}\n`+
            wsT("“Chạy phần đủ điều kiện” và “Hủy” không cài gì, không dừng project đã khởi động."),
            [["cancel",wsT("Hủy")],["ready",wsT("Chạy phần đủ điều kiện")],["all",wsT("Chạy tất cả"),true]]);
          if(answer==="all"){
            for(const id of ids){
              if(!tools.get(id)?.version){
                try{await install(id);}catch(e){toast(errorText(e),true);}
              }
            }
            await runningReady;await runList(blocked.filter(p=>!lacks(p)));
          }
        }
      }finally{await runningReady;}
    }finally{batchBusy=false;paintTable();}
  }
  async function smartRun(list){
    if(batchBusy)return toast(wsT("Đang chạy nhóm."));
    batchBusy=true;
    try{await extra.run(list,start,portOf,sleep,prefs.parallel)}finally{batchBusy=false;paintTable()}
  }
  async function scoped(action){
    const all=selectedProjects(),visible=new Set(viewList()),shown=all.filter(p=>visible.has(p));
    if(all.length===shown.length)return action(all);
    const choice=await ask(wsT("Phạm vi thao tác"),wsT("Project đã chọn đang ẩn")+"\n"+all.filter(p=>!visible.has(p)).map(p=>p.name).join("\n"),
      [["cancel",wsT("Hủy")],["all",wsT("Tất cả đã chọn")],["shown",wsT("Chỉ dòng đang hiện"),true]]);
    if(choice==="all")return action(all);
    if(choice==="shown"&&shown.length)return action(shown)
  }
  click("smart-run",()=>scoped(smartRun));
  click("run-group",()=>scoped(launchBatch));
  click("restart-group",()=>scoped(restartGroup));

  click("restart-filter",()=>{if($("group-filter").value.startsWith("g:"))return restartGroup(groupProjects())});
  click("stop-group",()=>scoped(stopMany));
  click("inspect-rebuild-restart",()=>rebuildRestart(getCurrent()));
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
      ${icon("terminal")}<span class="tab-label" title="${esc(t.name)} · ${esc(t.shell)}">${esc(t.name)} · ${esc(t.shell)}${t.exited?wsT(" (đã thoát)"):""}</span></button>
      <button class="close-tab" data-close="${esc(t.id)}" title="${wsT("Đóng tab")}" aria-label="${wsT("Đóng tab")} ${esc(t.name)}">×</button></span>`).join("");
    $("empty-term").hidden=!!terms.size;
    const t=terms.get(currentTerm);
    text("term-status",t?`${t.path} · ${t.exited?wsT("Shell đã thoát"):t.ready?wsT("PTY đang mở"):wsT("Đang mở PTY")}`:wsT("Chưa mở terminal"));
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
    t.term.write(wsT("\r\n[WorkSpace] Shell đã thoát.\r\n"));paintTermTabs();
  }
  async function terminalClipboard(t,copy){
    if(!t||t.dead)return toast(wsT("Mở một phiên terminal trước."));
    if(copy){
      const selection=t.term.getSelection();
      if(!selection)return toast(wsT("Chọn nội dung cần copy."));
      await navigator.clipboard.writeText(selection);
    }else{
      const data=await navigator.clipboard.readText();
      if(t.dead||t.exited||!t.ready||t.host.hidden)return;
      t.term.paste(data);
    }
    t.term.focus();
  }
  async function openTerminal(p,shell){
    if(!p)throw Error(wsT("Chọn project trước khi mở terminal."));
    await loadFeature("terminal");
    if(typeof window.Terminal!=="function")throw Error(wsT("Không nạp được global Terminal. Kiểm tra ui/vendor/xterm.js."));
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
    if(!t.ready&&!t.exited)return toast(wsT("PTY đang mở. Đợi mở xong rồi đóng tab."));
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
    inTray=hidden;hiddenToTray=hidden&&prefs.trayEco;
    rediscover=true;
    if(page==="phonelink")phoneLink.navigate();
    if(hiddenToTray){
      clearTimeout(gitTimer);clearTimeout(pollTimer);clearTimeout(startTimer);
      return;
    }
    schedulePoll(0);scheduleGit(2000);
    if(page==="projects"){paintTable();paintInspector(false);tickStartup();}
  }
  const syncStartup=act(async enabled=>{
    const toggle=$("startup-enabled");
    if(toggle.dataset.busy)return;
    toggle.dataset.busy="1";
    toggle.disabled=true;
    try{
      toggle.checked=await call("startup_mode",{enabled});
      toggle.disabled=false;
    }catch(e){
      if(enabled!==null){
        toggle.checked=!enabled;
        toggle.disabled=false;
      }
      throw e;
    }finally{delete toggle.dataset.busy;}
  });
  $("startup-enabled").onchange=e=>syncStartup(e.target.checked);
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
      toast(wsT("Nhập đường dẫn tuyệt đối, ví dụ D:\\Dev."),true);return;
    }
    prefs.root=value;if(!prefs.activeRoot&&!demo)activeRoot=value;
    savePrefs();paintTable();toast(wsT("Đã lưu thư mục mặc định."));
  };
  click("browse-default",async()=>{
    const path=await call("pick_folder");if(!path)return;
    $("default-root").value=path;$("root-form").requestSubmit();
  });
  $("default-shell").onchange=e=>{
    prefs.shell=e.target.value;$("term-shell").value=prefs.shell;savePrefs();
    toast(wsT("Đã lưu shell mặc định cho tab mới."));
  };
  $("rate").onchange=e=>{
    prefs.rate=Number(e.target.value);savePrefs();paintNav();schedulePoll(0);
  };

  const preload=()=>{if(!prefs.lazy||$("studio-auto-models").checked)void act(async()=>{
    for(const name of (prefs.lazy?["studio"]:["terminal","api","database","support","utilities","studio"]))await ensureFeature(name)
  })()};
  const perfStats=setupPerformance({prefs,savePrefs,ask,toast,demo,call,refresh:id=>{
    if(id==="lazy")preload();
    if(id==="fetchMinutes"){repoChecked.clear();lastCheck=0;scheduleGit(50)}
    if(id==="trayEco"&&inTray)trayVisibility(true);
    schedulePoll(0)
  }});
  async function init(){
    WorkEvents.on("storage-failed",e=>toast(e.detail,true));
    try{if(await restoreLocal())return}catch(e){toast(errorText(e),true)}
    setTimeout(preload,1200);
    for(const id of ["term-shell","default-shell"]){
      $(id).replaceChildren(...shells.map(s=>new Option(s,s)));$(id).value=prefs.shell;
    }
    $("preview-banner").hidden=!demo;
    text("session-label",demo?wsT("Phiên xem giao diện · không truy cập máy"):wsT("Phiên WorkSpace cục bộ"));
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
          }catch(e){toast(wsT("Không kiểm tra được lệnh Go của ")+p.name+": "+errorText(e),true);}
        }
        if(dotnet.length){
          try{Object.assign(repairs,await tauri.core.invoke("repair_dotnet",{saved:dotnet}));}
          catch(e){toast(wsT("Không kiểm tra được cấu hình .NET: ")+errorText(e),true);}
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
          throw Error(wsT("Thiếu API Tauri 2. Kiểm tra withGlobalTauri và quyền event."));
        const handlers={
          "phone-quick-share":act(phoneLink.quick),
          "workspace-hidden":trayVisibility,
          "power-page":powerPage,
          "project-log":putLog,"project-exit":onExit,
          "term-data":z=>{const t=terms.get(z?.id);if(t&&!t.dead&&typeof z.data==="string")t.term.write(z.data);},
          "term-exit":z=>terminalExit(z?.id)
        };
        for(const [name,fn] of Object.entries(handlers))
          releases.push(await tauri.event.listen(name,event=>fn(event.payload)));
        connected=true;
        syncLanguage();
        void act(phoneLink.quick)();
        $("tray-setting").hidden=!await call("background_mode",{enabled:prefs.background});
      }catch(e){
        for(const off of releases.splice(0))off();
        const b=$("bridge-error");b.hidden=false;b.textContent=`${wsT("Không kết nối được backend:")} ${errorText(e)} ${wsT("Không dùng dữ liệu giả.")}`;
        return;
      }
    }
    paintInspector(true);
    void act(async()=>{
      const info=await call("app_info");text("platform",info.os);
      if(demo){
        $("startup-setting").hidden=false;
      }else if(info.os==="windows"){
        $("startup-setting").hidden=false;
        void syncStartup(null);
      }
      if(!demo){
        $("updates").hidden=false;
        click("show-license",()=>ask(wsT("Giấy phép MIT"),info.license,[["ok",wsT("Đóng")]]));

        text("update-status",wsT("Tự kiểm tra sau khi mở và mỗi 6 giờ."));
        setTimeout(()=>checkUpdate(),5000);
        setInterval(()=>checkUpdate(),6*60*60*1000);
      }
    })();
    schedulePoll(0);
    setTimeout(()=>void act(async()=>{
      if(!hiddenToTray&&!disposed&&!toolsKnown)await checkTools();
      scheduleGit();
    })(),1500);
    window.addEventListener("focus",()=>{schedulePoll(0);scheduleGit()});
    setInterval(()=>void act(checkBranches)(),60000);
  }
  let release=null, updateBusy=false, dismissed="";
  function updateControls(busy){
    updateBusy=busy;
    for(const id of ["check-update","install-update","update-now","update-later"])$(id).disabled=busy;
  }
  async function checkUpdate(manual=false){
    if(disposed||hiddenToTray||updateBusy||!connected||demo)return;
    updateControls(true);
    text("update-status",wsT("Đang kiểm tra phiên bản…"));
    try{
      release=await call("check_update");
      const label=release?wsT("Có WorkSpace ")+release.version:wsT("Bạn đang dùng bản mới nhất.");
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
      if(await ask(wsT("Cập nhật WorkSpace ")+target.version+"?",
        wsT("Lưu ghi chú và bản nháp SQL trước khi tiếp tục. WorkSpace sẽ tải EXE từ GitHub, xác minh chữ ký phát hành và SHA-256 rồi tự mở lại."),
        [["cancel",wsT("Hủy")],["yes",wsT("Cập nhật và mở lại")]])!=="yes")return;
      const d=$("dialog");
      text("dialog-title",wsT("Đang cập nhật WorkSpace ")+target.version);
      text("dialog-body",wsT("Đang tải và kiểm tra bản phát hành. Vui lòng giữ cửa sổ này mở."));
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
  function syncLanguage(){
    if(!demo&&connected)void act(()=>call("set_language",{language:document.documentElement.lang}))();
  }
  window.addEventListener("workspace-language",()=>{
    syncLanguage();
    translatePages();
    paintNav();
    paintSettings();
    text("session-label",demo?wsT("Phiên xem giao diện · không truy cập máy"):wsT("Phiên WorkSpace cục bộ"));
    groupOptions();projectOptions();paintTable();paintDoctor();
  });
  init().catch(e=>toast(`${wsT("Không khởi tạo được WorkSpace:")} ${errorText(e)}`,true));
})();
