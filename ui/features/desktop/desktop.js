// Desktop owns only this session's test panels and its own preferences.
window.setupDesktop=({$,call,icon,toast,readLocal,writeLocal,demo})=>{
  const css=document.createElement("link");
  css.rel="stylesheet";css.href="features/desktop/desktop.css";document.head.append(css);
  const modules=[
    ["bar","Floating Taskbar","panel","Chuyển nhanh giữa các ứng dụng đang mở."],
    ["island","Dynamic Island","pulse","Đồng hồ và hoạt động Desktop mới nhất. Bấm để mở Home Panel."],
    ["home","Home Panel","grid","Mở nhanh các bảng điều khiển từ một nơi."],
    ["start","Start Menu","search","Tìm và mở lối tắt từ menu Start của Windows."],
    ["switch","Window Switcher","restart","Lọc cửa sổ theo tên rồi nhấn Enter để chuyển."],
    ["quick","Quick Settings","settings","Âm lượng và lối tắt đến cài đặt Windows."],
    ["monitor","System Monitor","cpu","Theo dõi CPU, RAM và dung lượng ổ đĩa."],
    ["usage","AI Usage","brainai","Hạn mức còn lại nhập tay, độc lập với AI Studio."],
    ["media","Media Controller","play","Phát, tạm dừng, chuyển bài và chỉnh âm lượng."],
    ["clipboard","Clipboard","copy","Thêm thủ công tối đa 20 đoạn văn bản. Đóng để xóa."],
    ["preview","App Preview","scan","Xem trực tiếp cửa sổ đã chọn bằng DWM."],
    ["screens","Multi Monitor","desktop","Chuyển các cửa sổ Desktop sang màn hình khác."],
    ["theme","Theme","star","Xem bảng màu riêng cho các cửa sổ Desktop."],
    ["notifications","Notification Center","logs","50 sự kiện Desktop gần nhất trong phiên này."]
  ];
  const key="workspace.desktop.lab.v1", saved=readLocal(key,{})||{};
  const palette=Appearance.accents;
  const config={replaceBar:false,theme:saved.theme==="light"?"light":"dark",edge:saved.edge==="top"?"top":"bottom",
    accent:Number.isInteger(saved.accent)&&palette[saved.accent]?saved.accent:0,
    screen:Number.isInteger(saved.screen)?saved.screen:-1,five:75,week:40};
  let active=new Set(),screens=demo?["DISPLAY 1 · 1920 × 1080","DISPLAY 2 · 2560 × 1440"]:[],visible=false,waiting=false,timer;
  let last="",applied={...config};
  const root=$("desk-root"),actions=$("desk-actions"),cards=new Map();
  function el(tag,cls="",text=""){
    const node=document.createElement(tag);node.className=cls;node.textContent=text;return node
  }
  function glyph(name){const n=el("span","desk-glyph");n.innerHTML=icon(name);return n}
  function field(label,id,options){
    const group=el("label","desk-field",wsT(label));
    const input=options?UI.select(el("select"),options,config[id]):el("input");
    if(!options){input.type="number";input.min=0;input.max=100;input.value=config[id]}
    input.id="desk-"+id;
    input.onchange=()=>{
      config[id]=options?(id==="screen"?Number(input.value):input.value):Math.max(0,Math.min(100,Math.round(Number(input.value)||0)));
      input.value=config[id];paintScene()
    };
    group.append(input);return group
  }
  function build(){
    cards.clear();root.replaceChildren();actions.replaceChildren();
    const close=UI.button(wsT("Đóng tất cả"),()=>send("stop"));close.id="desk-stop";
    actions.append(el("span","desk-count"),close);
    const hero=el("div","desk-hero"),scene=el("div","desk-scene"),options=el("div","desk-options");
    scene.id="desk-scene";
    options.append(el("strong","",wsT("Cấu hình Desktop")),field("Giao diện riêng","theme",[["dark",wsT("Tối")],["light",wsT("Sáng")]]),
      field("Vị trí thanh nổi","edge",[["top",wsT("Bên trên")],["bottom",wsT("Bên dưới")]]),
      field("Màn hình đích","screen",[[-1,wsT("Màn hình chính")],...screens.map((s,i)=>[i,s])]));
    if(!screens.length)options.append(el("small","",wsT("Mở Multi Monitor để nhận danh sách màn hình.")));
    const replace=el("label","desk-field",wsT("Thay thanh tác vụ Windows"));
    const toggle=el("input");toggle.id="desk-replace";toggle.type="checkbox";toggle.checked=config.replaceBar;
    toggle.onchange=()=>{config.replaceBar=toggle.checked};
    replace.append(toggle);options.append(replace,el("small","",wsT("Khôi phục thanh Windows")+" · Ctrl+Alt+F10"));
    const apply=UI.button(wsT("Áp dụng"),()=>send("apply"),{primary:true});apply.id="desk-apply";
    options.append(apply);hero.append(scene,options);
    const colors=el("div","desk-colors");
    palette.forEach(([,name,color],i)=>{
      const chip=UI.button(name,()=>{config.accent=i;paintScene()});
      chip.style.setProperty("--swatch",color||"var(--accent)");
      colors.append(chip);
    });
    root.append(hero,colors,el("div","desk-hint",wsT(demo?"Bản xem trước HTML chỉ mô phỏng các cửa sổ.":"Các cửa sổ chạy riêng. Thanh tác vụ và phím tắt Windows được giữ nguyên.")));
    const grid=el("div","desk-modules");
    for(const [id,title,g,desc] of modules){
      const card=UI.button("",()=>send(id));card.className="desk-card";card.dataset.module=id;
      const content=el("span","desk-copy");
      content.append(el("strong","",title),el("span","",wsT(desc)));
      card.append(glyph(g),content,el("span","desk-indicator"));grid.append(card);cards.set(id,card)
    }
    const limits=el("div","desk-limits");limits.append(el("strong","",wsT("Hạn mức mẫu còn lại")),field("5 giờ","five"),field("1 tuần","week"));
    root.append(grid,limits);
    refresh()
  }
  function paintScene(){
    const scene=$("desk-scene");if(!scene)return;
    const now=new Date(),clock=now.toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    const state=JSON.stringify([clock,config,last,...active]);
    if(scene.dataset.state===state)return;
    scene.dataset.state=state;
    const focused=scene.contains(document.activeElement)?document.activeElement.dataset.shortcut:null;
    scene.replaceChildren();scene.dataset.theme=config.theme;scene.dataset.edge=config.edge;
    scene.style.setProperty("--tint",palette[config.accent][2]||"transparent");
    scene.style.setProperty("--glow",palette[config.accent][2]||"white");
    scene.style.setProperty("--shade",config.accent?"color-mix(in srgb,var(--glow) 55%,black)":"black");
    root.querySelectorAll(".desk-colors button").forEach((b,i)=>b.setAttribute("aria-pressed",i===config.accent));
    const label=el("span","desk-badge",wsT(demo?"Mô phỏng":"Thử nghiệm riêng"));
    const island=UI.button("",()=>send("island"));
    island.className="desk-pill";island.setAttribute("aria-label","Dynamic Island");island.dataset.shortcut="island";
    island.setAttribute("aria-pressed",active.has("island"));
    island.append(glyph("pulse"),el("span","",active.has("island")?"Dynamic Island":"WorkSpace"));
    const body=el("div","desk-float");
    const item=modules.find(m=>m[0]===last&&active.has(last))||modules.find(m=>active.has(m[0]));
    if(item){
      body.classList.add("desk-glass");
      body.append(glyph(item[2]),el("strong","",item[1]),el("small","",item[0]==="usage"?"5h  "+config.five+"%   /   7d  "+config.week+"%":wsT(item[3])))
    }else{
      body.append(el("strong","desk-date",clock),el("small","",now.toLocaleDateString(document.documentElement.lang,{weekday:"long",month:"long",day:"numeric"})))
    }
    const dock=el("div","desk-dock");
    for(const indices of [[3,2],[4,6,8,10],[5,13]]){
      const group=el("div","desk-group");
      for(const i of indices){
        const [id,title,g]=modules[i],b=UI.button("",()=>send(id));
        b.className="desk-shortcut";b.dataset.shortcut=id;b.setAttribute("aria-label",title);
        b.setAttribute("aria-pressed",active.has(id));b.append(glyph(g));group.append(b)
      }
      dock.append(group)
    }
    scene.append(label,island,body,dock);
    for(const node of scene.querySelectorAll(".desk-group,.desk-pill")){
      node.onpointermove=e=>{
        const rect=node.getBoundingClientRect();
        node.style.setProperty("--spot",(e.clientX-rect.left)+"px "+(e.clientY-rect.top)+"px")
      };
      node.onpointerleave=()=>node.style.removeProperty("--spot")
    }
    if(focused)scene.querySelector('[data-shortcut="'+focused+'"]')?.focus({preventScroll:true})
  }
  function refresh(){
    for(const [id,b] of cards){
      const on=active.has(id);b.setAttribute("aria-pressed",on);b.title=wsT(on?"Đóng cửa sổ":"Mở thử");
      b.disabled=waiting
    }
    actions.firstChild.textContent=wsT("Đang mở")+"   "+active.size+" / 14";
    $("desk-stop").disabled=waiting||!active.size;
    $("desk-apply").disabled=waiting;
    root.querySelectorAll("input, select").forEach(n=>n.disabled=waiting);
    paintScene()
  }
  async function send(action){
    if(waiting)return;
    waiting=true;
    if(action!=="status")refresh();
    try{
      let rebuild=false;
      if(demo){
        if(action==="apply"&&config.replaceBar)active.add("bar");
        else if(action==="stop")active.clear();
        else if(!["status","apply"].includes(action))active.has(action)?active.delete(action):active.add(action)
      }else{
        const cfg=action==="apply"?config:{...applied,five:config.five,week:config.week};
        const result=await call("desktop_lab",{action,config:{...cfg,lang:document.documentElement.lang}});
        if(result.error)throw Error(result.error);
        active=new Set(result.active);
        if(result.screens&&JSON.stringify(result.screens)!==JSON.stringify(screens)){
          screens=result.screens;
          if(config.screen>=screens.length)config.screen=-1;
          rebuild=true
        }
      }
      if(action==="apply"){
        applied={...config};writeLocal(key,{theme:config.theme,edge:config.edge,screen:config.screen,accent:config.accent})
      }
      if(!["status","stop","apply"].includes(action))last=action;
      if(rebuild)build()
    }catch(e){toast(wsT("Không mở được cửa sổ Desktop.")+" "+e.message,true)}
    finally{waiting=false;refresh()}
  }
  function navigate(open){
    clearInterval(timer);visible=open;if(!open)return;
    build();
    if(!demo)void send("status");
    timer=setInterval(()=>{if(!document.hidden){if(active.size&&!demo)void send("status");else paintScene()}},2500)
  }
  window.addEventListener("workspace-language",()=>{if(visible)build()});
  return {navigate}
};
