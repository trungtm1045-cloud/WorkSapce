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
  const pages = { projects:["Projects","grid"], terminal:["Terminal","terminal"],
    doctor:["Doctor","doctor"], settings:["Settings","settings"] };
  const stacks = {
    dotnet:["C#","dotnet"], go:["Go","go"], rust:["Rs","cargo"],
    react:["TS","node"], next:["Nx","node"], node:["JS","node"]
  };
  const labels = { running:"Running", starting:"Starting", stopped:"Stopped", crashed:"Crashed" };
  const tauri = window.__TAURI__;
  // Nếu đang ở WebView nhưng bridge lỗi, báo lỗi; không được tráo bằng dữ liệu demo.
  const inside = Boolean(tauri || window.__TAURI_INTERNALS__ ||
    location.protocol === "tauri:" || location.hostname === "tauri.localhost");
  const demo = !inside;
  let connected = demo;
  const KEY_PREF = "workspace-prefs-v1", KEY_PROJ = "workspace-projects-v1";
  const DEMO_ROOT = "D:\\Dev\\viet-stack";

  function toast(message, bad = false) {
    const box = document.createElement("div");
    box.className = bad ? "toast error" : "toast";
    box.textContent = String(message).slice(0, 650);
    const host = $("toasts");
    while (host.children.length >= 5) host.firstElementChild.remove();
    host.append(box);
    setTimeout(() => box.remove(), bad ? 7500 : 3600);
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
  const lacks = p => toolsKnown && !tools.get(needed(p))?.version;
  const busy = p => p.st === "running" || p.st === "starting";
  const blankMetric = () => ({ pid:null, cpu:null, memMb:null, uptimeSec:null });
  const portOf = p => Number.isInteger(p?.port) && p.port > 0 && p.port <= 65535 ? p.port : null;
  const badge = p => `<span class="badge ${p.st}"><i class="dot"></i>${labels[p.st]}</span>`;
  function normalize(v) {
    if (!v || typeof v.id !== "string" || !v.id ||
        !Object.hasOwn(stacks, v.stack) ||
        !["name","path","runCommand"].every(k => typeof v[k] === "string" && v[k].length)) return null;
    return {
      id:v.id, name:v.name, path:v.path, stack:v.stack,
      stackLabel:String(v.stackLabel || v.stack), runCommand:v.runCommand,
      port:portOf(v), gitBranch:typeof v.gitBranch === "string" ? v.gitBranch : null,
      gitDirty:finite(v.gitDirty) ? v.gitDirty : null
    };
  }
  function addProject(raw) {
    const v = normalize(raw);
    if (!v || projects.has(v.id)) return;
    projects.set(v.id, { ...v, st:"stopped", gen:0, stopToken:null, waiters:new Set(),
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
        return r ? {id,pid:r.pid,cpu:1.6 + Math.sin(Date.now()/3500 + r.pid),
          memMb:72 + r.pid % 107,uptimeSec:Math.floor((Date.now()-r.startedAt)/1000),alive:true}
          : {id,...blankMetric(),alive:false};
      });
      case "git_status": {
        const v = demoRows.find(x => x.path === a.path);
        return {isRepo:!!v,branch:v?.gitBranch ?? null,dirty:v?.gitDirty ?? null,
          ahead:0,behind:0,lastCommit:"a18e7d2 Sửa kiểm tra tồn kho (mẫu)"};
      }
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
      const n = k === "projects" ? projects.size : k === "terminal" ? terms.size :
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
    page = next;
    Object.keys(pages).forEach(k => { $("page-"+k).hidden = k !== next; });
    paintNav();
    if (next === "projects") { paintTable(); paintInspector(false); }
    if (next === "terminal") { projectOptions(); selectTerm(currentTerm); }
    if (next === "doctor") { paintDoctor(); if (!toolsKnown) act(checkTools)(); }
    if (next === "settings") { $("default-root").value = prefs.root; paintSettings(); }
  }
  $("nav").onclick = e => { const b = e.target.closest("[data-page]"); if (b) showPage(b.dataset.page); };
  click("fold",() => { prefs.folded = !prefs.folded; savePrefs(); paintNav(); });
  function viewList() {
    const q = $("project-search").value.trim().toLowerCase(), f = $("project-filter").value;
    return Array.from(projects.values()).filter(p =>
      (!q || `${p.name} ${p.stackLabel} ${p.gitBranch||""} ${p.path}`.toLowerCase().includes(q)) &&
      (f === "all" || p.st === f || (f === "attention" && (p.st === "crashed" || lacks(p)))));
  }
  const rowButton = (k,label,ic,disabled) =>
    `<button data-do="${k}" class="icon-button" title="${esc(label)}" aria-label="${esc(label)}" ${disabled?"disabled":""}>${icon(ic)}</button>`;
  function fillRow(p) {
    return `<td class="check"><input type="checkbox" data-check aria-label="Chọn ${esc(p.name)}" ${selected.has(p.id)?"checked":""}></td>
      <td><button data-do="select" class="name-button"><span class="stack ${p.stack}">${stacks[p.stack][0]}</span>
      <span>${esc(p.name)}<small>${esc(p.stackLabel)}${lacks(p)?` · <span class="amber">thiếu ${needed(p)}</span>`:""}</small></span></button></td>
      <td>${badge(p)}${p.stopToken?' <small>đang dừng</small>':""}</td>
      <td class="num" data-m="cpu"></td><td class="num" data-m="memMb"></td>
      <td>${portOf(p)?`<button class="link-button" data-do="port" title="Mở port dự kiến">${p.port}</button>`:"—"}</td>
      <td><span class="branch" title="${esc(p.gitBranch||"Chưa rõ branch")}">${esc(p.gitBranch||"—")}</span>
      ${p.gitDirty===null?"":`<small class="${p.gitDirty?"amber":"good"}">${p.gitDirty?`M:${p.gitDirty}`:"clean"}</small>`}</td>
      <td><div class="row-actions">${rowButton(busy(p)?"stop":"run",`${busy(p)?"Stop":"Run"} ${p.name}`,busy(p)?"stop":"play",p.commandBusy||p.st==="starting"||!!p.stopToken)}
      ${rowButton("restart","Restart "+p.name,"restart",p.commandBusy||p.st==="starting"||!!p.stopToken)}</div></td>`;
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
    const targets = selected.size ? Array.from(selected,id=>projects.get(id)).filter(Boolean) : [...projects.values()];
    $("run-all").disabled = batchBusy || !targets.some(p=>!busy(p)&&!p.commandBusy);
    $("run-group").disabled = $("run-all").disabled;
    $("stop-all").disabled = ![...projects.values()].some(p=>p.st==="running"&&!p.stopToken&&!p.commandBusy);
    $("stop-group").disabled = !targets.some(p=>p.st==="running"&&!p.stopToken&&!p.commandBusy);
    $("pick").disabled = $("rescan").disabled = scanning;
    if (scanning) text("active-root",`Đang quét · ${scanPath || activeRoot || "chọn thư mục"}`);
    paintMetrics(); paintNav();
  }
  function selectProject(id) {
    if (!projects.has(id)) return;
    const changed = inspectId !== id; inspectId = id;
    if (changed) tab = "logs";
    for (const tr of $("project-rows").rows) tr.classList.toggle("selected",tr.dataset.id===id);
    paintInspector(changed);
  }
  $("project-rows").addEventListener("click",act(async e => {
    const tr = e.target.closest("tr"); if (!tr || e.target.closest("[data-check]")) return;
    const p = projects.get(tr.dataset.id); if (!p) return;
    switch(e.target.closest("button")?.dataset.do) {
      case "run": return launchBatch([p]);
      case "stop": return stopMany([p]);
      case "restart": return restart(p);
      case "port": return openPort(p);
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
  click("attention",()=>{ $("project-filter").value = $("project-filter").value==="attention"?"all":"attention"; paintTable(); });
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
    const sum=k=> !running.length?0:running.every(p=>finite(p.met[k]))?
      running.reduce((s,p)=>s+p.met[k],0):null;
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
      $("process-values").innerHTML=facts([["PID",p.met.pid],["Port dự kiến",p.port],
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
        const rows=await call("project_metrics",{ids:ps.map(p=>p.id)});
        let structural=false;
        for(const m of rows){
          const p=projects.get(m.id);
          if(!p||p.gen!==gens.get(p.id)||p.commandBusy||p.stopToken) continue;
          if(m.alive){
            if(p.st!=="running"){p.st="running";p.code=null;structural=true;}
            p.met={pid:m.pid??null,cpu:m.cpu??null,memMb:m.memMb??null,uptimeSec:m.uptimeSec??null};
          }else{
            // Chỉ project-exit phân biệt crash, stop và exit code. Không lấy
            // mẫu alive=false để ghi đè một lần start/exit đang đi qua IPC.
            p.met=blankMetric();
          }
          pushSample(p.cpuHist,p.met.cpu);pushSample(p.ramHist,p.met.memMb);
        }
        const t=totals();pushSample(totalCpuHistory,t.cpu);pushSample(totalRamHistory,t.ram);
        if(structural){paintTable();paintInspector(false);} else if(page==="projects") paintMetrics();
      }
      lastMetricError="";
    }catch(e){
      const err=errorText(e);
      if(err!==lastMetricError){toast(err,true);lastMetricError=err;}
    }finally{
      polling=false;const immediate=pollAgain;pollAgain=false;schedulePoll(immediate?60:prefs.rate*1000);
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
      activeRoot=root;
      if(!demo){prefs.activeRoot=root;savePrefs();}
      const added=rows.filter(p=>choices.has(p.id)&&!projects.has(p.id));
      if(result==="add"){
        added.forEach(addProject);saveProjects();
        if(added.length){inspectId=added[0].id;tab="logs";}
        toast(`Đã thêm ${added.length} project. Chưa chạy lệnh nào.`);
        void refreshGitList(added.map(p=>projects.get(p.id)).filter(Boolean));
      }
      projectOptions();paintInspector(true);paintDoctor();
    }finally{scanning=false;scanPath="";paintTable();}
  }
  click("pick",()=>scan(true));click("rescan",()=>scan(false));

  function inspectView(p){
    if(!logViews.has(p.id)) logViews.set(p.id,{level:"all",q:"",follow:true,top:0});
    return logViews.get(p.id);
  }
  function paintInspector(force){
    const p=getCurrent();$("inspector").hidden=!p;
    if(!p) return;
    text("inspect-name",p.name);$("inspect-status").innerHTML=badge(p);
    $("inspect-restart").disabled=p.commandBusy||p.st==="starting"||!!p.stopToken;
    for(const b of all("[data-tab]")){
      b.classList.toggle("active",b.dataset.tab===tab);
      b.setAttribute("aria-pressed",String(b.dataset.tab===tab));
    }
    for(const name of ["logs","process","git"]) $("inspect-"+name).hidden=name!==tab;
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
      $("open-port").disabled=!portOf(p);
      $("remove-project").disabled=busy(p)||p.commandBusy||p.pulling||[...terms.values()].some(t=>t.pi===p.id);
      paintMetrics();
    }
    if(tab==="git") paintGit(p);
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
    p.runCommand=cmd;draftCommands.delete(p.id);$("run-command").value=cmd;saveProjects();
    toast("Đã lưu lệnh. Lần Run tiếp theo sẽ dùng lệnh này.");
  };
  async function openPort(p){
    const port=portOf(p);if(!port) throw Error("Project không có port dự kiến hợp lệ.");
    return call("open_external",{target:`http://localhost:${port}`});
  }
  click("open-port",()=>openPort(getCurrent()));
  click("open-folder",()=>{const p=getCurrent();if(p)return call("open_external",{target:p.path});});
  click("remove-project",async()=>{
    const p=getCurrent();if(!p)return;
    const blocked=()=>busy(p)||p.commandBusy||p.pulling||[...terms.values()].some(t=>t.pi===p.id);
    if(blocked()) throw Error("Dừng project và đóng tab terminal của nó trước khi gỡ.");
    if(await ask("Gỡ khỏi danh sách?",`${p.name}\n${p.path}\n\nKhông xóa file hoặc thư mục trên đĩa.`,
      [["cancel","Hủy"],["yes","Gỡ project",true]])!=="yes")return;
    if(blocked()) throw Error("Project vừa đổi trạng thái; chưa gỡ.");
    projects.delete(p.id);selected.delete(p.id);draftCommands.delete(p.id);logViews.delete(p.id);
    inspectId=projects.keys().next().value||"";tab="logs";saveProjects();projectOptions();
    paintTable();paintInspector(true);paintDoctor();toast("Đã gỡ project khỏi danh sách.");
  });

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
  function paintGit(p){
    const g=p.git;
    $("git-values").innerHTML=g?.isRepo?facts([
      ["Branch",g.branch],["Working tree",g.dirty===null?"—":g.dirty?`${g.dirty} file thay đổi`:"clean"],
      ["Ahead",g.ahead],["Behind",g.behind],["Commit gần nhất",g.lastCommit]
    ]):facts([["Repository",g?"Không phải repo hoặc Git chưa sẵn sàng":"Chưa có thông tin"]]);
    $("pull").disabled=p.pulling||!g?.isRepo;
    $("pull").innerHTML=icon("down")+(p.pulling?"Đang pull…":"Pull --ff-only");
    $("git-output").hidden=!p.gitOutput;text("git-output",p.gitOutput);
  }
  function refreshGit(p){
    if(!p)return Promise.resolve();
    if(gitPending.has(p.id))return gitPending.get(p.id);
    const req=(async()=>{
      const g=await call("git_status",{path:p.path});
      if(projects.get(p.id)!==p)return;
      p.git=g;p.gitBranch=g.isRepo?g.branch:null;p.gitDirty=g.isRepo?g.dirty:null;
      if(page==="projects"){paintTable();if(getCurrent()===p&&tab==="git")paintGit(p);}
    })().finally(()=>gitPending.delete(p.id));
    gitPending.set(p.id,req);return req;
  }
  async function refreshGitList(list){
    const errors=new Set();
    await pool(list,2,async p=>{try{await refreshGit(p);}catch(e){errors.add(errorText(e));}});
    if(errors.size)toast([...errors].join("\n"),true);
    saveProjects();
  }
  click("refresh-git",()=>refreshGit(getCurrent()));
  click("pull",async()=>{
    const p=getCurrent();if(!p||p.pulling)return;
    p.pulling=true;p.gitOutput="Đang chạy git pull --ff-only…";paintGit(p);
    try{
      p.gitOutput=String(await call("git_pull",{path:p.path})||"Git không trả nội dung.");
      toast(`${p.name}: Pull thành công.`);
    }catch(e){p.gitOutput=errorText(e);toast(`${p.name}: ${p.gitOutput}`,true);}
    finally{
      p.pulling=false;if(getCurrent()===p&&tab==="git")paintGit(p);
      if(gitPending.has(p.id))await gitPending.get(p.id).catch(()=>{});
      await refreshGit(p);saveProjects();
    }
  });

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
    p.commandBusy=true;p.st="starting";p.code=null;p.met=blankMetric();
    const gen=++p.gen;stateChanged();
    try{
      const args={id:p.id,path:p.path,runCommand:p.runCommand};
      let r;
      try{r=await call("start_project",args);}
      catch(e){
        // Backend 2A phát project-exit trước khi xóa id khỏi running.
        // Chỉ thử lại lỗi trùng id đã biết, sau một exit được xác nhận.
        if(!fromRestart||!errorText(e).includes("đang chạy rồi")||p.gen!==gen)throw e;
        await sleep(140);r=await call("start_project",args);
      }
      // Process cực ngắn có thể exit trước khi Promise start resolve.
      if(p.gen===gen){
        p.st="running";p.met={...blankMetric(),pid:r.pid,uptimeSec:0};
        toast(`${p.name}: đã chạy · PID ${r.pid}`);
      }
    }catch(e){
      if(p.gen===gen){p.st="stopped";p.met=blankMetric();}
      throw e;
    }finally{p.commandBusy=false;stateChanged();schedulePoll(100);}
  }
  function onExit(z){
    const p=projects.get(z?.id);if(!p)return;
    const intentional=!!p.stopToken;
    p.gen++;p.stopToken=null;p.code=z.code;p.st=intentional||z.code===0?"stopped":"crashed";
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
    if(p.st!=="running"||p.commandBusy||p.stopToken)return false;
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
  async function stopMany(list,allButton=false){
    const ps=list.filter(p=>p.st==="running"&&!p.commandBusy&&!p.stopToken);
    if(!ps.length)return toast("Không có process đủ điều kiện dừng.");
    if(allButton||ps.length>=2){
      if(await ask(`Dừng ${ps.length} process?`,ps.map(p=>p.name).join("\n")+
        "\n\nDừng cả cây process của từng project. Log hiện tại được giữ lại.",
        [["cancel","Hủy"],["yes",`Dừng ${ps.length} process`,true]])!=="yes")return;
    }
    await pool(ps,3,async p=>{try{await stop(p);}catch(e){toast(errorText(e),true);}});
  }
  async function restart(p){
    if(!p||p.commandBusy||p.stopToken||p.st==="starting")return;
    const wasRunning=p.st==="running";
    if(wasRunning && !await stop(p))return;
    if(!busy(p))await launchBatch([p],wasRunning);
  }
  const selectedOrAll=()=>selected.size?[...selected].map(id=>projects.get(id)).filter(Boolean):[...projects.values()];
  async function launchBatch(list,fromRestart=false){
    if(batchBusy)return toast("Một yêu cầu Run đang được xử lý.");
    const ps=list.filter(p=>!busy(p)&&!p.commandBusy&&!p.stopToken);
    if(!ps.length)return toast("Không có project cần khởi động.");
    batchBusy=true;paintTable();
    const runList=xs=>pool(xs,3,async p=>{
      try{await start(p,fromRestart);}catch(e){toast(`${p.name}: ${errorText(e)}`,true);}
    });
    try{
      await checkTools();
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
  click("run-all",()=>launchBatch(selectedOrAll()));
  click("run-group",()=>launchBatch(selectedOrAll()));
  click("stop-all",()=>stopMany([...projects.values()],true));
  click("stop-group",()=>stopMany(selectedOrAll()));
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
    const t=terms.get(currentTerm);
    if(t&&page==="terminal")requestAnimationFrame(()=>{if(!t.dead){queueFit(t);t.term.focus();}});
  }
  // Đo lưới hiện tại của xterm khi nó nhìn thấy được. Không dùng _core
  // hoặc FitAddon; có phép đo font DOM dự phòng nếu bản vendor đổi markup.
  function fitLocal(t){
    if(t.dead||t.host.hidden||page!=="terminal"||!t.host.clientWidth)return null;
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
      if(t.dead||t.exited)return;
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
    t.exited=true;t.ready=false;t.term.options.disableStdin=true;
    t.term.write("\r\n[WorkSpace] Shell đã thoát.\r\n");paintTermTabs();
  }
  async function openTerminal(p,shell){
    if(!p)throw Error("Chọn project trước khi mở terminal.");
    if(typeof window.Terminal!=="function")throw Error("Không nạp được global Terminal. Kiểm tra ui/vendor/xterm.js.");
    showPage("terminal");$("term-project").value=p.id;$("term-shell").value=shell;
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
      paintTermTabs();if(currentTerm===id&&page==="terminal")term.focus();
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
      if(t.exited)disposeTerm(t);else throw e;
    }finally{t.closing=false;}
  }
  $("term-tabs").onclick=act(e=>{
    const close=e.target.closest("[data-close]");
    if(close)return closeTerminal(close.dataset.close);
    const b=e.target.closest("[data-term]");if(b)selectTerm(b.dataset.term);
  });
  click("new-term",()=>openTerminal(projects.get($("term-project").value),$("term-shell").value));
  click("inspect-term",()=>openTerminal(getCurrent(),prefs.shell));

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
      if(Array.isArray(saved))saved.forEach(addProject);
    }
    projectOptions();paintTable();paintInspector(true);paintDoctor();paintSettings();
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
      const info=await call("app_info");text("version",`WorkSpace ${info.version}`);text("platform",info.os);
    })();
    void act(checkTools)();void refreshGitList([...projects.values()]);schedulePoll(0);
  }
  window.addEventListener("pagehide",e=>{
    if(e.persisted)return;
    disposed=true;clearTimeout(pollTimer);clearTimeout(logTimer);
    for(const off of releases.splice(0)){try{off();}catch{}}
    // Không dựa vào invoke bất đồng bộ trong unload để bảo đảm kill process.
    for(const t of terms.values()){t.observer?.disconnect();clearTimeout(t.fitTimer);}
  });
  init().catch(e=>toast(`Không khởi tạo được WorkSpace: ${errorText(e)}`,true));
})();
