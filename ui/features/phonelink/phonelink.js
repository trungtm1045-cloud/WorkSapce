window.setupPhoneLink=({call,act,toast,active,confirmMenu,open,projectApi})=>{
  const el=id=>document.getElementById("pl-"+id);
  const request=(action,value)=>call("phone",{action,value});
  const remote=window.phoneProjects({request,el,active,act,api:projectApi});
  const desktop=window.phoneDesktop({request,el,active,toast});
  let timer,lastQR="",session=null,revision=0;
  const bind=(id,fn)=>el(id).onclick=act(async()=>{
    const b=el(id);
    if(b.dataset.pending)return;
    b.dataset.pending="1";
    b.setAttribute("aria-busy","true");
    try{await fn()}finally{
      delete b.dataset.pending;
      b.removeAttribute("aria-busy");
    }
  });
  function queue(id,items,upload){
    const box=el(id),key=JSON.stringify(items);
    if(box.dataset.list===key)return;
    box.dataset.list=key;box.replaceChildren();
    for(const file of items){
      const row=document.createElement("div"),desc=document.createElement("div"),bar=document.createElement("progress"),button=document.createElement("button");
      row.className="pl-head pl-job";
      desc.textContent=file.name+" · "+(file.size/1048576).toFixed(2)+" MiB · "+(file.size?Math.max(0,Math.min(100,Math.floor(file.offset*100/file.size))):100)+"%";
      desc.title=file.sha?"SHA-256 "+file.sha:file.name;
      bar.max=file.size||1;bar.value=file.size?file.offset:1;
      button.textContent=upload?wsT("Hủy"):wsT("Gỡ");
      button.onclick=act(()=>update(upload?"cancel":"remove",file.id));
      desc.append(bar);row.append(desc,button);box.append(row);
    }
  }
  let lastAlerts="";
  function drawStats(s){
    const p=s?.pulse,m=s?.stats;
    el("standby").hidden=!m?.count||s.android?.platform==="ios";
    if(!m?.count)return;
    el("transport").textContent=!s.online?wsT("Ngoại tuyến"):m.stream?"WebSocket · TLS":"HTTPS";
    el("sleep").disabled=!m.stream||!p?.remote||!!p?.standby;
    el("sleep").textContent=p?.standby?wsT("Đang hiển thị"):wsT("Bật màn hình chờ");
    el("wallpaper").disabled=!s.android?.files||!s.online;
    el("sleep-hint").textContent=p?.standby?wsT("Chạm hai lần trên điện thoại để thoát."):!s.online?wsT("Chờ điện thoại kết nối."):!p?.remote?wsT("Mở PhoneLink trên Android và cho phép PC bật màn hình chờ."):wsT("Ảnh gửi vào hàng đợi. Chọn Dùng làm ảnh nền trên điện thoại.");
    const delta=m.latest-m.initial;
    const metrics=[[wsT("Phản hồi"),s.online&&Number.isFinite(m.rtt)?m.rtt+" ms":"—"],[wsT("Thay đổi pin"),Number.isFinite(m.initial)&&Number.isFinite(m.latest)?(delta>0?"+":"")+delta+wsT(" điểm %"):"—"],[wsT("Đồng bộ"),m.count+wsT(" lần")],[wsT("Dữ liệu trạng thái"),(m.bytes/1024).toFixed(1)+" KiB"],[wsT("Thời gian phiên"),Math.floor(m.seconds/60)+wsT(" phút")],[wsT("Kết nối WSS"),m.connections]];
    const key=JSON.stringify(metrics);
    if(el("metrics").dataset.key===key)return;
    el("metrics").dataset.key=key;
    el("metrics").replaceChildren(...metrics.map(([label,value])=>{
      const row=document.createElement("div"),title=document.createElement("small"),v=document.createElement("strong");
      title.textContent=label;v.textContent=value;row.append(title,v);return row;
    }));
  }
  bind("sleep",async()=>{await update("standby",session.session);toast(wsT("Đã gửi yêu cầu tới điện thoại."))});
  bind("wallpaper",()=>prepare("wallpaper"));
  function drawPulse(s){
    drawStats(s);
    const p=s?.pulse,allowed=!!s?.android?.notifications,items=allowed&&p?.enabled?p.alerts:[];
    el("live").hidden=!s?.android||!s.approved;
    const level=p?.battery;
    el("power").textContent=Number.isInteger(level)?level+"%"+(p.charging?wsT(" · Đang sạc"):""):wsT("Chưa có mức pin");
    el("battery").hidden=!Number.isInteger(level);
    el("battery").firstElementChild.style.width=(level||0)+"%";
    el("battery").classList.toggle("low",level<=20&&!p?.charging);
    el("mode").textContent=p?(p.background?wsT("Đang chạy nền trên Android")+(p.interval?wsT(" · Chu kỳ ")+p.interval+wsT(" giây"):""):wsT("Đang đồng bộ khi mở ứng dụng")):s?.connection==="reconnecting"?wsT("Chưa nhận cập nhật mới. Đang chờ điện thoại nối lại."):wsT("Mở PhoneLink trên Android để cập nhật trạng thái.");
    el("alerts-toggle").textContent=allowed?wsT("Tắt nhận"):wsT("Bật nhận");
    el("alert-help").textContent=!allowed?wsT("Chỉ nhận thông báo từ các ứng dụng bạn chọn trên điện thoại."):!p?.enabled?wsT("Trên Android, cấp quyền đọc thông báo và chọn ứng dụng."):items.length?wsT("Đánh dấu chỉ áp dụng trên PC. Để trả lời, bật xem trước và quyền phản hồi trong PhoneLink trên Android."):wsT("Không có thông báo đang hiện.");
    center(s,items,allowed&&p?.enabled);
  }
  bind("screen",()=>request("screen"));
  bind("stop-live",async()=>{
    remote.draw(null);
    desktop.stop();
    if(session?.session)await update("stop_live",session.session);
  });
  bind("studio",()=>request("studio"));
  bind("vpn",async()=>{
    const ip=el("vpn-ip").value;
    if(ip&&await confirmMenu(wsT("Mở PhoneLink qua VPN riêng?"),ip+wsT(" · Chỉ tiếp tục nếu đây là địa chỉ VPN của anh trên máy này. Phiên chỉ nhận thiết bị Android đã ghép.")))await update("vpn",ip);
  });
  async function stopPad(){
    const id=session?.pad?.id;
    if(id)await request("pad_stop",id);
  }
  bind("pad-stop",async()=>{await stopPad();await update("status")});
  bind("pad-allow",async()=>{
    const id=session?.pad?.id;
    if(id&&await confirmMenu(wsT("Cho ")+session.android.name+wsT(" điều khiển chuột PC?"),
      wsT("Trong tối đa 5 phút, thiết bị có thể di chuột, nhấp trái và cuộn trên Windows. Giữ bảng PhoneLink mở. Bấm Dừng để thu hồi."))&&session?.pad?.id===id&&active()&&!document.hidden){
      await request("pad_allow",id);await update("status");
    }
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&session?.pad?.seconds)stopPad().catch(()=>{});
  });
  bind("alerts-toggle",async()=>{
    const enabled=session?.android?.notifications;
    if(enabled||await confirmMenu(wsT("Nhận thông báo Android?"),wsT("Điện thoại quyết định ứng dụng nào được chia sẻ. Chỉ lưu tạm trong phiên.")))await update("notifications",enabled?"off":"on");
  });
  const powerKey="phonelink.power.v1";
  const powerLabels={low:"Pin yếu",full:"Đã sạc đầy",unplug:"Đã ngắt sạc"};
  for(const kind of Object.keys(powerLabels)){
    const input=el("notify-"+kind);
    input.checked=localStorage.getItem(powerKey+kind)!=="off";
    input.onchange=()=>localStorage.setItem(powerKey+kind,input.checked?"on":"off");
  }
  window.__TAURI__?.event?.listen("phonelink-alert",({payload})=>{
    if(payload?.kind==="alert"||!payload){if(!active())toast(wsT("PhoneLink · Có thông báo mới trên điện thoại."));return}
    if(Object.hasOwn(powerLabels,payload.kind)&&el("notify-"+payload.kind).checked)
      toast("PhoneLink · "+wsT(powerLabels[payload.kind])+" · "+payload.level+"%");
  });
  let readSession="",target=null,readIds=new Set(),filtered=[];
  const notificationKey=x=>JSON.stringify([x.id,x.time]);
  const matchesTarget=(s,x)=>s?.session===target?.session&&notificationKey(x)===target?.key&&x.preview===target.preview&&x.app===target.app;
  const input=el("reply-text");
  function editReply(item,s){
    target=item?{session:s.session,key:notificationKey(item),preview:item.preview,app:item.app}:null;
    input.value="";el("chars").textContent="0 / 500";el("compose").hidden=!item;
    el("recipient").textContent=item?wsT("Trả lời ")+item.app+" · "+item.preview:"";
    if(item)input.focus();
  }
  input.oninput=()=>el("chars").textContent=input.value.length+" / 500";
  el("discard").onclick=()=>editReply(null);
  el("compose").onsubmit=e=>{
    e.preventDefault();
    const draft=target,text=input.value.trim(),btn=el("reply-send");
    if(!text||!draft||btn.disabled)return;
    btn.disabled=true;
    act(async()=>{
      try{
        if(!await confirmMenu(wsT("Gửi phản hồi qua ")+draft.app+"?",draft.preview+"\n\n"+text))return;
        const item=session?.pulse?.alerts?.find(x=>target===draft&&matchesTarget(session,x)&&x.reply);
        if(!item||!session.online)throw Error(wsT("Thông báo đã thay đổi."));
        await update("reply",JSON.stringify({session:draft.session,id:item.id,time:item.time,text}));
        if(target===draft)editReply(null);
      }finally{btn.disabled=false}
    })();
  };
  function center(s,items,enabled){
    const owner=s?.session||s?.url;
    if(!enabled)el("find-alert").value="";
    if(s&&owner!==readSession){
      readSession=owner;readIds.clear();el("find-alert").value="";el("unread").checked=false;
      el("app-filter").replaceChildren();
    }
    if(enabled)readIds=new Set(items.map(notificationKey).filter(k=>readIds.has(k)));
    const pending=s?.replyStatus==="pending";
    const canReply=x=>x.reply&&x.time&&x.preview&&s.online&&s.stats?.stream&&s.android?.text&&!pending;
    if(target){
      if(target.session!==s?.session||!s?.android?.text||!s?.android?.notifications)editReply(null);
      else if(!s.online||!s.stats?.stream)el("compose").hidden=true;
      else if(!items.some(x=>canReply(x)&&matchesTarget(s,x)))editReply(null);
      else el("compose").hidden=false;
    }
    el("reply-status").textContent=enabled?({pending:wsT("Chờ Android xử lý…"),sent:wsT("Android đã chuyển phản hồi cho ứng dụng."),expired:wsT("Đã hủy yêu cầu hết hạn hoặc mất kết nối."),unknown:wsT("Chưa nhận xác nhận. Kiểm tra trên điện thoại trước khi gửi lại."),rejected:wsT("Android từ chối hoặc thông báo đã thay đổi.")}[s.replyStatus]||""):"";
    el("alert-tools").hidden=!items.length;
    const apps=[...new Set(items.map(x=>x.app))].sort(),select=el("app-filter");
    if(select.dataset.apps!==JSON.stringify(apps)||!select.options.length){
      const old=select.value;select.dataset.apps=JSON.stringify(apps);
      select.replaceChildren(new Option(wsT("Tất cả ứng dụng"),""),...apps.map(x=>new Option(x,x)));
      if(apps.includes(old))select.value=old;
    }
    const q=el("find-alert").value.trim().toLocaleLowerCase();
    const unread=x=>!readIds.has(notificationKey(x));
    filtered=items.filter(x=>(!select.value||select.value===x.app)&&(!el("unread").checked||unread(x))&&
      (x.app+" "+(x.preview||"")).toLocaleLowerCase().includes(q));
    el("read-all").disabled=!filtered.some(unread);
    el("count").textContent=wsT("Thông báo · ")+items.filter(unread).length+"/"+items.length+wsT(" chưa đọc");
    const key=JSON.stringify([filtered,[...readIds],pending,s?.online,s?.stats?.stream,s?.android?.text,items.length]);
    if(key===lastAlerts)return;
    lastAlerts=key;
    const box=el("alert-list");box.replaceChildren();
    if(items.length&&!filtered.length)box.textContent=wsT("Không có thông báo phù hợp.");
    for(const item of filtered){
      const row=document.createElement("div"),head=document.createElement("div"),app=document.createElement("strong"),time=document.createElement("small"),body=document.createElement("div"),actions=document.createElement("div");
      head.className="pl-head";app.textContent=item.app;row.classList.toggle("pl-new",unread(item));
      time.textContent=item.time?new Date(item.time).toLocaleString(wsT("vi-VN"),{hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"}):"";
      body.textContent=item.preview||wsT("Nội dung đã ẩn");
      actions.className="actions";
      actions.append(actionButton(unread(item)?wsT("Đã đọc"):wsT("Chưa đọc"),()=>{
        if(unread(item))readIds.add(notificationKey(item));else readIds.delete(notificationKey(item));
        drawPulse(session);
      }));
      if(canReply(item))actions.append(actionButton(wsT("Trả lời"),()=>editReply(item,s)));
      head.append(app,time);row.append(head,body,actions);box.append(row);
    }
  }
  el("read-all").onclick=()=>{for(const item of filtered)readIds.add(notificationKey(item));drawPulse(session)};
  for(const k of ["find-alert","app-filter","unread"])el(k).oninput=()=>drawPulse(session);
  function draw(s){
    remote.draw(s);
    desktop.draw(s);
    drawExtras(s);
    drawPulse(s);
    el("endpoint").textContent=s?.url?"PC · "+s.url.replace(/^https:\/\//,""):"";
    if(!s||s.session!==session?.session)el("out").value=el("name").value="";
    session=s;
    privacy(s?.approved?s.android:null);
    stageState(s);
    const approved=!!s?.approved;
    el("state").textContent=s?(approved?wsT("Đã kết nối"):s.peer?wsT("Chờ duyệt"):wsT("Chờ quét QR"))+" · "+Math.floor(s.remaining/60)+":"+String(s.remaining%60).padStart(2,"0"):wsT("Chưa mở phiên");
    const native=s?.android;
    const ios=native?.platform==="ios";
    el("display").textContent=ios?"iPhone · ReplayKit":wsT("Màn hình Android");
    el("ios").hidden=!ios;
    el("studio-box").hidden=ios||!native;
    el("studio").disabled=native?.screen===false;
    const pad=s?.pad;
    const mode={waiting:wsT("Đợi điện thoại"),screen:wsT("Trình chiếu"),control:wsT("Trình chiếu và chuột"),studio:"Camera / mic"}[s?.liveMode];
    const activities=[s?.desktop?.seconds?"Remote Desktop":null,mode,pad?.seconds?wsT("Chuột PC"):null].filter(Boolean);
    el("stop-live").hidden=!approved||!activities.length;
    el("session-health").hidden=!approved;
    el("sharing").textContent=activities.join(" · ")||wsT("Không phát trực tiếp");
    const used=s?.receivedBytes||0;
    el("capacity").value=used;
    el("capacity-label").textContent=wsT("Tệp đã nhận và đang nhận · ")+(used/1048576).toFixed(1)+" / 512 MiB";
    el("capacity").hidden=el("capacity-label").hidden=!!native&&!native.files;
    el("pad").hidden=!pad||!approved||ios;
    el("pad-allow").hidden=!!pad?.seconds;
    el("pad-stop").textContent=pad?.seconds?wsT("Dừng điều khiển"):wsT("Từ chối");
    el("pad-state").textContent=pad?.seconds?wsT("Đang điều khiển chuột PC · ")+pad.seconds+wsT(" giây"):(native?.name||"Android")+wsT(" muốn dùng bàn di chuột");
    if(pad?.seconds&&active()&&!document.hidden)request("pad_alive",pad.id).catch(()=>{});
    el("android-info").hidden=ios;
    const status={online:wsT("Đã kết nối"),sleeping:wsT("Đang nghỉ"),reconnecting:wsT("Chờ nối lại"),offline:wsT("Ngoại tuyến")};
    if(native&&approved)el("state").textContent=(status[s.connection]||(s.online?wsT("Đã kết nối"):wsT("Đang chờ")))+" · "+native.name;
    const age=s?.lastSeenSeconds;
    el("last-sync").hidden=!native||!approved||!Number.isFinite(age);
    el("last-sync").textContent=Number.isFinite(age)?wsT("Liên lạc gần nhất · ")+(age<5?wsT("Vừa xong"):age<60?age+wsT(" giây trước"):age<3600?Math.floor(age/60)+wsT(" phút trước"):Math.floor(age/3600)+wsT(" giờ trước")):"";
    el("native").hidden=el("grant").hidden=!native;
    el("revoke").hidden=!native||!approved;
    el("peer").textContent=native?(ios?"iOS":"Android")+" · "+native.name:"";
    for(const k of ["pick","clear","file","files","folder"])el(k).style.display=native&&!native.files?"none":"";
    for(const k of ["in","out","send","erase","copy","paste"])el(k).style.display=native&&!native.text?"none":"";
    el("state").classList.toggle("good",approved&&(!native||s.online));
    el("setup").hidden=!!s;
    el("session").hidden=el("stop").hidden=!s;
    el("guide").hidden=approved;
    el("share").hidden=!approved;
    el("request").hidden=!s?.peer||approved;
    el("hint").hidden=!!s?.peer||!!native;
    el("address").textContent=s?.peer?wsT("Điện thoại · ")+s.peer:s?.url||"";
    el("code").textContent=s?.code||"";
    el("fp").textContent=s?.fingerprint||"";
    if(lastQR!==(s?.qr||"")){
      lastQR=s?.qr||"";
      el("qr").replaceChildren();
      if(lastQR)el("qr").append(new DOMParser().parseFromString(lastQR,"image/svg+xml").documentElement);
    }
    el("file").textContent=s?.file||wsT("Chưa chia sẻ file · tối đa 512 MiB");
    el("transfer").hidden=!native?.files;
    el("pick").textContent=native?wsT("Chọn nhiều file"):wsT("Chọn file");
    if(native?.files)el("file").textContent=wsT("Hàng đợi · ")+(s.offers?.length||0)+wsT(" mục");
    queue("offers",s?.offers||[],false);queue("uploads",s?.uploads||[],true);
    el("clear").hidden=!s?.file&&!s?.offers?.length;
    el("clear").textContent=native?wsT("Gỡ tất cả"):wsT("Gỡ file");
    if(el("in").value!==(s?.incoming||""))el("in").value=s?.incoming||"";
    el("folder").textContent=approved?wsT("Thư mục nhận · ")+s.folder:"";
    const names=s?.received.join("\n")||"";
    if(el("files").textContent!==names)el("files").textContent=names;
  }
  async function update(action,value){
    const rev=++revision;clearTimeout(timer);
    try{const data=await request(action,value);if(rev===revision){draw(data);if(!data)await trusted()}}
    finally{if(rev===revision&&active()&&session)timer=setTimeout(act(()=>update("status")),document.hidden?6000:1200)}
  }
  el("profiles").onchange=act(async()=>{
    try{await request("choose_device",el("profiles").value)}finally{await trusted()}
  });
  bind("apply",async()=>{
    await request("edit_device",JSON.stringify({id:el("profiles").value,name:el("alias").value,autoLan:el("auto-lan").checked,text:el("allow-text").checked,files:el("allow-files").checked}));
    await trusted();toast(wsT("Đã lưu tên và quyền."));
  });
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden&&active()&&session)act(()=>update("status"))();
  });
  let clipVersion="",clipItems=[];
  let savedDevice=null,vpnCards={};
  const tailscale=name=>typeof name==="string"&&/^tailscale(?:$|[ #_-])/i.test(name);
  bind("navigate",async()=>{
    if(session){await ips();await update("status");el("diagnose").scrollIntoView({block:"center"});return}
    const target=el("vpn-box").hidden?el("pair"):el("vpn-box");
    if(target===el("vpn-box"))target.open=true;
    target.scrollIntoView({block:"center"});await ips();
  });
  let vpnAddresses=[],network=[],page=null,loadingPage="",clipKey="",picturesKey="";
  const selected=new Set();
  let checkedAt=0;
  const vpnIP=ip=>/^100\.(6[4-9]|[789]\d|1[01]\d|12[0-7])\./.test(ip||"");
  function diagnose(s){
    const ip=s?.url?.split("//")[1]?.split(":")[0];
    const vpn=vpnIP(ip);
    const device=s?.android||(!s?savedDevice:null);
    el("peer-title").textContent=device?.name||"PhoneLink";
    el("overview").classList.toggle("online",!!s?.online);
    el("connection-state").textContent=s?.online?wsT("Đã kết nối"):s?wsT("Đang chờ thiết bị"):wsT("Chưa mở phiên");
    const medium=vpn?(tailscale(vpnCards[ip])?"Tailscale":wsT("VPN riêng")):wsT("Mạng nội bộ");
    el("route-summary").textContent=s?[medium,s.url?.replace(/^https:\/\//,""),s.stats?.stream?"WSS":"HTTPS",s.online&&Number.isFinite(s.stats?.rtt)?"RTT "+s.stats.rtt+" ms":""].filter(Boolean).join(" · "):[network.length?"LAN":"",...new Set(Object.values(vpnCards).map(name=>tailscale(name)?"Tailscale":wsT("VPN riêng")))].filter(Boolean).join(" · ")||wsT("Chưa thấy địa chỉ mạng");
    el("navigate").textContent=s?wsT("Kiểm tra"):wsT("Kết nối");
    el("route").textContent=(vpn?wsT("VPN riêng"):wsT("Mạng nội bộ"))+" · "+(s?.stats?.stream?"WSS":"HTTPS");
    el("diagnose").textContent=vpn?(!vpnAddresses.includes(ip)?wsT("Không còn địa chỉ VPN đã chọn. Kết nối lại VPN, rồi mở lại phiên."):s.online?wsT("Đã liên lạc qua VPN riêng."):wsT("Kiểm tra VPN trên hai máy và nhập IP:cổng hiển thị trên PC.")) : !network.length?wsT("Chưa có IPv4 mạng nội bộ. Kiểm tra Wi-Fi hoặc USB."):!s?wsT("Mở phiên với địa chỉ cùng mạng điện thoại."):!network.includes(ip)?wsT("IP cũ không còn hoạt động. Android đã ghép sẽ thử lại trên cùng card mạng. Nếu có nhiều IP, đóng phiên và chọn lại IPv4."):!s.approved?wsT("Đang chờ quét QR và xác nhận hai phía."):!s.android?wsT("Phiên Quick Share đang mở."):!s.online?wsT("Kiểm tra Wi-Fi, quyền chạy nền và địa chỉ PC trên điện thoại."):wsT("Đã liên lạc qua ")+(s.stats?.stream?"WebSocket TLS":"HTTPS")+" · "+[s.android.text?wsT("Văn bản"):"",s.android.files?wsT("Tệp"):"",s.android.notifications?wsT("Thông báo"):""].filter(Boolean).join(", ");
    if(!s?.approved||!s.android)return;
    const lines=[s.url];
    if(s.moves)lines.push(wsT("Tự đổi IP ")+s.moves+wsT(" lần"));
    if(Number.isFinite(s.lastSeenSeconds))lines.push(wsT("Liên lạc cách đây ")+s.lastSeenSeconds+wsT(" giây"));
    if(s.online&&Number.isFinite(s.stats?.rtt)){
      const ms=s.stats.rtt;
      lines.push(wsT("RTT đồng bộ ")+ms+" ms"+(ms>150?wsT(" · phản hồi chậm, thử HD hoặc USB"):""));
    }
    if(s.connection==="sleeping")lines.push(wsT("Điện thoại đang nghỉ, đồng bộ thưa hơn"));
    el("diagnose").textContent+="\n"+lines.join(" · ");
  }
  bind("check",async()=>{await ips();await update("status");diagnose(session)});
  function actionButton(label,fn){
    const b=document.createElement("button");b.textContent=label;b.onclick=act(fn);return b;
  }
  const visible=()=>page?.items.filter(x=>page.browser===2||x.name.toLocaleLowerCase().includes(el("filter").value.toLocaleLowerCase()))||[];
  const pictures=()=>visible().filter(x=>x.image&&!x.dir);
  function closePhoto(){
    el("viewer").hidden=true;el("photo").removeAttribute("src");el("photo").classList.remove("zoom");
    el("caption").textContent="";
  }
  function setupPage(){
    const modern=page.browser===2;
    el("manage").hidden=!page.manage;
    el("filename").value="";
    const target=el("target");target.replaceChildren(new Option(wsT("Chọn thư mục đích"),""));
    if(page.up)target.add(new Option(wsT("↑ Thư mục cha"),"parent"));
    for(const x of page.items)if(x.dir)target.add(new Option(x.name,x.id));
    el("options").hidden=el("preview").hidden=!modern;
    el("filter").placeholder=modern?wsT("Tìm trong thư mục · Enter"):wsT("Tìm trên trang này");
    el("filter").value=page.query||"";
    el("sort").value=page.sort||"name";el("kind").value=page.kind||"any";
    const trail=el("trail");trail.replaceChildren();
    if(modern&&Array.isArray(page.trail))page.trail.forEach((name,depth)=>{
      if(depth)trail.append("›");
      const b=actionButton(name,()=>browse("ancestor",[],{depth}));
      b.disabled=depth===page.trail.length-1;trail.append(b);
    });
    const item=pictures().find(x=>x.id===page.preview?.id);
    if(item){
      el("photo").src="data:image/jpeg;base64,"+page.preview.jpeg;
      el("caption").textContent=item.name;
      el("viewer").hidden=false;el("viewer").focus();
    }
  }
  const query=()=>browse("query",[],{query:el("filter").value.trim(),kind:el("kind").value,sort:el("sort").value});
  el("filename").oninput=el("target").onchange=countSelected;
  for(const op of ["mkdir","rename","move","trash"])bind(op,async()=>{
    const name=el("filename").value.trim(),target=el("target").value;
    if(!page?.manage)return;
    await browse(op,op==="mkdir"?[]:[...selected],{name,target});
    if(page)countSelected();
  });
  bind("search",query);
  el("kind").onchange=el("sort").onchange=act(query);
  el("filter").onkeydown=act(async e=>{if(e.key==="Enter"&&!e.isComposing&&page?.browser===2)await query()});
  function selectPage(toggle){
    const files=visible().filter(x=>!x.dir);
    const clear=toggle&&files.length===selected.size;
    selected.clear();if(!clear)files.forEach(x=>selected.add(x.id));renderPage();
  }
  el("select").onclick=()=>selectPage(true);
  el("entries").onkeydown=e=>{
    if(e.ctrlKey&&e.key.toLowerCase()==="a"){e.preventDefault();selectPage(false)}
  };
  bind("preview",()=>{
    const images=pictures(),item=images.find(x=>selected.has(x.id))||images[0];
    if(item)return browse("preview",[item.id]);
  });
  function stepPhoto(delta){
    if(!page?.preview||pictures().length<2||session?.libraryBusy)return;
    const images=pictures(),index=images.findIndex(x=>x.id===page.preview.id);
    return browse("preview",[images[(index+delta+images.length)%images.length].id]);
  }
  bind("backpic",()=>stepPhoto(-1));bind("fwdpic",()=>stepPhoto(1));
  bind("original",()=>page?.preview&&!session?.libraryBusy&&browse("get",[page.preview.id]));
  el("photo").onclick=()=>el("photo").classList.toggle("zoom");
  el("closepic").onclick=()=>{closePhoto();el("preview").focus()};
  el("viewer").onkeydown=act(async e=>{
    if(e.key==="Escape")el("closepic").click();
    if(e.key==="ArrowRight"||e.key==="ArrowLeft")await stepPhoto(e.key==="ArrowRight"?1:-1);
  });
  function countSelected(){
    const files=visible().filter(x=>!x.dir),busy=!!session?.libraryBusy;
    el("mkdir").disabled=busy||!el("filename").value.trim();
    el("rename").disabled=el("mkdir").disabled||selected.size!==1;
    el("move").disabled=busy||selected.size!==1||!el("target").value;
    el("trash").disabled=busy||selected.size!==1||page.trash===true;
    el("select").disabled=!files.length;
    el("select").textContent=selected.size&&selected.size===files.length?wsT("Bỏ chọn"):wsT("Chọn cả trang");
    el("total").textContent=selected.size?files.filter(x=>selected.has(x.id)).reduce((n,x)=>n+Math.max(0,x.size||0),0).toLocaleString()+wsT(" byte đã biết"):"";
    el("preview").disabled=busy||!pictures().length;
    el("backpic").disabled=el("fwdpic").disabled=busy||pictures().length<2;
    for(const k of ["search","kind","sort","original","gallery","all"])el(k).disabled=busy;
    el("get").disabled=!selected.size||!!session?.libraryBusy;
    el("get").textContent=wsT("Tải về PC")+(selected.size?" ("+selected.size+")":"");
  }
  async function browse(op,ids=[],extra={}){
    if(!page)return;
    await request("browse",JSON.stringify({page:page.id,op,ids,...extra}));await update("status");
  }
  for(const op of ["up","prev","next","all","gallery","refresh"])bind(op,()=>browse(op));
  bind("get",()=>browse("get",[...selected]));
  function renderPage(){
    const box=el("entries");box.replaceChildren();
    if(!page)return;
    const q=el("filter").value.toLocaleLowerCase();
    box.classList.toggle("gallery",!!page.gallery);
    for(const item of visible()){
      const b=actionButton("",async()=>{
        if(item.dir)return browse("open",[item.id]);
        if(selected.has(item.id))selected.delete(item.id);else selected.add(item.id);
        b.setAttribute("aria-pressed",String(selected.has(item.id)));countSelected();
      });
      b.title=item.name+(item.modified>0?" · "+new Date(item.modified).toLocaleString():"");
      if(!item.dir)b.setAttribute("aria-pressed",String(selected.has(item.id)));
      if(item.thumb){
        const img=document.createElement("img");img.alt="";img.src="data:image/jpeg;base64,"+item.thumb;b.append(img);
        if(item.image&&page.browser===2){
          img.title=wsT("Xem ảnh");img.style.cursor="zoom-in";
          img.onclick=e=>{e.stopPropagation();act(()=>browse("preview",[item.id]))()};
        }
      }
      const title=document.createElement("span"),size=document.createElement("small");
      title.textContent=item.name;size.textContent=item.dir?wsT("Mở ›"):(item.video?"Video · ":"")+(item.size>=0?(item.size/1048576).toFixed(2)+" MiB":wsT("Tệp"));
      b.append(title,size);box.append(b);
    }
    if(!box.childElementCount)box.textContent=q?wsT("Không có kết quả"):wsT("Không có mục nào");
    el("page").textContent=wsT("Trang ")+(page.page+1)+(page.browser===2?" · "+page.total+(page.limited?wsT("+ (giới hạn)"):"")+wsT(" mục"):"");
    for(const k of ["next","prev","up"])el(k).disabled=!page[k];
    el("gallery").setAttribute("aria-pressed",String(page.gallery));
    el("all").setAttribute("aria-pressed",String(!page.gallery));
    countSelected();
  }
  el("filter").oninput=()=>{if(page?.browser!==2){selected.clear();renderPage()}};
  for(const id of ["previous","playPause","forward","quieter","louder"])bind(id,()=>request("media",id==="forward"?"next":id));
  el("clipquery").oninput=()=>{clipKey="";drawExtras(session)};
  function drawExtras(s){
    diagnose(s);
    if(active()&&!document.hidden&&Date.now()-checkedAt>12000){checkedAt=Date.now();ips().catch(()=>{})}
    const native=s?.approved&&s.android,files=native?.files&&native.platform!=="ios";
    el("web-name").hidden=!!native;
    el("music").hidden=!native||native.platform==="ios";
    el("transport").hidden=!s?.mediaEnabled||!s.online;
    el("music-note").hidden=!el("transport").hidden;
    el("library").hidden=!files;
    el("clipboard").hidden=!native||(!files&&!native.text);
    el("image").hidden=!files;
    el("recent-clips").hidden=!native?.text;
    const change=native?.text&&s.online&&s.clipsId?s.session+"-"+s.clipsId:"";
    if(change!==clipVersion){
      clipVersion=change;clipItems=[];
      if(change)act(async()=>{
        try{
          const items=await request("clips");
          if(change===clipVersion&&Array.isArray(items)){clipItems=items;drawExtras(session)}
        }catch(error){if(clipVersion===change)clipVersion="";throw error}
      })();
    }
    const clips=clipItems;
    const key=clipVersion+"|"+clips.length+"|"+el("clipquery").value;
    if(key!==clipKey){
      clipKey=key;
      if(!clips.length)el("clipquery").value="";
      const q=el("clipquery").value.toLocaleLowerCase();
      el("clips").replaceChildren(...clips.filter(x=>x.text.toLocaleLowerCase().includes(q)).map(x=>{
        const row=document.createElement("div");
        row.append(actionButton((x.source==="pc"?"PC":wsT("Điện thoại"))+" · "+x.text.slice(0,96),async()=>{await navigator.clipboard.writeText(x.text);toast(wsT("Đã sao chép."))}));
        if(x.id)row.append(actionButton(x.pinned?wsT("Bỏ ghim"):wsT("Ghim"),async()=>{await request("pin_clip",x.id);await update("status")}));
        return row;
      }));
      if(!el("clips").childElementCount)el("clips").textContent=wsT("Không tìm thấy.");
      if(!clips.length){el("clips").textContent=wsT("Chưa có văn bản.");el("recent-clips").open=false}
    }
    const pictures=files?s.received.filter(n=>/\.(png|jpe?g|webp)\.download$/i.test(n)):[];
    if(picturesKey!==JSON.stringify(pictures)){
      picturesKey=JSON.stringify(pictures);
      el("pictures").replaceChildren(...pictures.map(n=>actionButton(wsT("Sao chép ảnh · ")+n,()=>copyImage(n))));
    }
    const id=files&&s.online?s.catalogId:null;
    if(!id||page?.id!==id){
      const prior=[...selected];
      closePhoto();el("trail").replaceChildren();el("target").replaceChildren();el("filename").value="";
      page=null;selected.clear();el("browser").hidden=true;el("entries").replaceChildren();el("filter").value="";
      if(!id)loadingPage="";
      else if(loadingPage!==id){
        loadingPage=id;
        act(async()=>{
          try{
            const fresh=await request("library");
            if(loadingPage!==id||fresh?.id!==id)return;
            page=fresh;el("browser").hidden=false;
            if(fresh.preview)for(const x of fresh.items)if(prior.includes(x.id)&&!x.dir)selected.add(x.id);
            setupPage();renderPage();drawExtras(session);
          }finally{if(loadingPage===id)loadingPage=""}
        })();
      }
    }
    el("refresh").hidden=!page;
    el("location").textContent=page?page.title+" · "+(s.libraryBusy?wsT("Chờ điện thoại…"):page.message||wsT("Chọn tệp để tải xuống")):id?wsT("Đang lấy thư mục…"):wsT("Mở PhoneLink trên Android, chọn Chia sẻ thư mục để duyệt. Giữ app mở trong khi duyệt.");
    if(page)countSelected();
  }
  bind("purge",async()=>{await request("forget_clips");el("out").value="";await update("status")});
  bind("image",async()=>{
    const owner=session?.session;
    if(!navigator.clipboard?.read)throw Error(wsT("Clipboard ảnh không khả dụng. Dùng Chọn file."));
    const item=(await navigator.clipboard.read()).find(x=>x.types.includes("image/png"));
    if(!item)throw Error(wsT("Hãy sao chép một ảnh trước."));
    const png=await item.getType("image/png");
    if(png.size>12582912)throw Error(wsT("Ảnh tối đa 12 MiB."));
    const encoded=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(",")[1]);r.onerror=reject;r.readAsDataURL(png)});
    if(owner&&session?.session===owner&&await confirmMenu(wsT("Gửi ảnh đến ")+session.android.name+"?",(png.size/1048576).toFixed(2)+" MiB · PNG")&&session?.session===owner)await prepare("clip_image",encoded);
  });
  function imagePixels(bytes){
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const tag=offset=>String.fromCharCode(...bytes.slice(offset,offset+4));
    if(tag(1)==="PNG\r"&&tag(12)==="IHDR")return view.getUint32(16)*view.getUint32(20);
    if(tag(0)==="RIFF"&&tag(8)==="WEBP"){
      switch(tag(12)){
        case "VP8X":return (1+(view.getUint32(24,true)&0xffffff))*(1+(view.getUint32(26,true)>>>8));
        case "VP8 ":return (view.getUint16(26,true)&16383)*(view.getUint16(28,true)&16383);
        case "VP8L":{
          const bits=view.getUint32(21,true);
          return (1+(bits&16383))*(1+((bits>>>14)&16383));
        }
      }
    }
    if(view.getUint16(0)===0xffd8){
      let pos=2;
      while(pos+8<bytes.length&&bytes[pos]===255){
        while(bytes[pos]===255)pos++;
        const marker=bytes[pos++];
        if(marker===0xda||marker===0xd9)break;
        const length=view.getUint16(pos);
        if(length<2)break;
        if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker))
          return view.getUint16(pos+3)*view.getUint16(pos+5);
        pos+=length;
      }
    }
    return 0;
  }
  async function copyImage(name){
    const raw=Uint8Array.from(atob(await request("read_image",name)),c=>c.charCodeAt(0));
    const pixels=imagePixels(raw);
    if(!pixels||pixels>24000000)throw Error(wsT("Kích thước ảnh không hợp lệ hoặc vượt 24 MP."));
    const img=await createImageBitmap(new Blob([raw]));
    try{
      if(img.width*img.height>24000000)throw Error(wsT("Ảnh quá lớn để sao chép."));
      const canvas=document.createElement("canvas");canvas.width=img.width;canvas.height=img.height;
      canvas.getContext("2d").drawImage(img,0,0);
      const png=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      await navigator.clipboard.write([new ClipboardItem({"image/png":png})]);toast(wsT("Đã sao chép ảnh."));
    }finally{img.close()}
  }
  const rights=["text","files","notifications","screen","control","apk"];
  let profile=null,profileKey="";
  function dependencies(){
    const ios=profile?.platform==="ios";
    for(const [key,disabled] of [["control",ios||!el("p-screen").checked],["notifications",ios],["apk",ios||!el("p-files").checked]]){
      const field=el("p-"+key);field.disabled=disabled;if(disabled)field.checked=false;
    }
    const dirty=rights.some(k=>!!profile?.[k]!==el("p-"+k).checked);
    el("privacy-save").disabled=el("privacy-reset").disabled=!dirty;
  }
  for(const k of rights)el("p-"+k).onchange=dependencies;
  function privacy(info,force=false){
    el("privacy").hidden=!info?.id;
    const key=JSON.stringify([session?.session,info]);
    if(!force&&profileKey===key)return;
    profileKey=key;profile=info;
    if(!info?.id){el("screen").disabled=false;return;}
    const ios=info.platform==="ios";
    el("cut").hidden=!session;
    el("privacy-device").textContent=info.name+" · "+(ios?"iOS":"Android")+" · "+(session?wsT("Phiên đang mở"):wsT("Đã lưu"));
    for(const k of rights)el("p-"+k).checked=!!info[k];
    dependencies();
    el("screen").disabled=info.screen===false;
    el("update-box").hidden=ios;
    el("apk-send").hidden=!session||!info.apk;
    el("apk-note").textContent=!info.apk?wsT("Bật Tệp và Cập nhật APK để nhận bản mới từ máy này."):!session?wsT("Mở lại kết nối để cập nhật PhoneLink."):wsT("Trên điện thoại, bấm Kiểm tra cập nhật. Với bản cũ, dùng nút bên dưới để nhận APK qua hàng đợi.");
    const log=el("audit");log.replaceChildren();
    for(const [time,event] of info.audit||[]){
      const row=document.createElement("div");
      row.textContent=new Date(time*1000).toLocaleString(wsT("vi-VN"))+" · "+wsError(event);log.append(row);
    }
    el("audit-clear").hidden=!log.childElementCount;
    if(!log.childElementCount)log.textContent=wsT("Chưa có sự kiện.");
  }
  el("privacy-reset").onclick=()=>privacy(profile,true);
  bind("cut",()=>update("stop"));
  bind("audit-clear",async()=>{
    const id=profile.id;
    if(await confirmMenu(wsT("Xóa nhật ký của ")+profile.name+"?",wsT("Chỉ xóa lịch sử phiên trên máy tính này."))){
      await request("erase_audit",JSON.stringify({id}));await update("status");
    }
  });
  bind("privacy-save",async()=>{
    const args={id:profile.id,session:session?.session};
    for(const k of rights)args[k]=el("p-"+k).checked;
    if(!await confirmMenu(wsT("Lưu quyền cho ")+profile.name+"?",session?wsT("Phiên sẽ ngắt ngay. Mở lại kết nối để dùng quyền mới."):wsT("Áp dụng cho lần kết nối tới.")))return;
    await request("privacy",JSON.stringify(args));
    await update("status");toast(wsT("Đã lưu quyền thiết bị."));
  });
  bind("apk-send",async()=>{
    const id=session.session;
    if(await confirmMenu(wsT("Gửi APK đến ")+profile.name+"?",wsT("Xác minh chữ ký gói và SHA-256 trước khi thêm vào hàng đợi. Điện thoại sẽ hỏi trước khi cài."))){
      await update("apk_send",id);toast(wsT("APK đã có trong hàng đợi."));
    }
  });
  async function trusted(){
    const info=await request("trusted");
    savedDevice=info;
    el("vpn-last").textContent=info?.vpnEndpoint?wsT("VPN gần nhất")+" · "+info.vpnEndpoint:"";
    if(!session){privacy(info);diagnose(null)}
    el("trusted").hidden=!info;
    el("vpn-box").hidden=!info||info.platform==="ios";
    el("pair").hidden=false;
    const profiles=await request("profiles");
    const list=Array.isArray(profiles)?profiles:[];
    el("profiles").replaceChildren(...list.map((x,i)=>new Option((i+1)+" · "+x.name+" · "+(x.platform==="ios"?"iOS":"Android"),x.id)));
    el("profiles").disabled=list.length<2;
    el("edit").open=false;
    el("alias").value=info?.name||"";
    el("auto-lan").checked=!!(info?.autoLan??info?.enabled);
    el("allow-files").checked=!!info?.files;
    el("allow-text").checked=!!info?.text;
    if(info&&Array.from(el("ip").options).some(x=>x.value===info.ip))el("ip").value=info.ip;
    el("model").textContent=info?(info.platform==="ios"?"iOS":"Android")+" · "+info.name:"";
    el("access").textContent=info?[info.text?wsT("Văn bản"):"",info.files?wsT("File"):""].filter(Boolean).join(" · "):"";
  }
  bind("pair",()=>{el("text").checked=true;el("data").checked=false;return update("pair",el("ip").value)});
  bind("resume",()=>update("resume",el("ip").value));
  for(const k of ["revoke","forget"])bind(k,async()=>{if(await confirmMenu(wsT("Thu hồi ghép nối?"),wsT("Điện thoại sẽ cần quét QR mới.")))await update("revoke")});
  async function ips(){
    const list=await request("ips");
    const adapters=await request("adapters").catch(()=>null);
    const routes=await request("vpn_routes").catch(()=>null);
    const vpn=el("vpn-ip"),oldVpn=vpn.value;
    const options=Object.entries(routes||{}).filter(([ip,name])=>vpnIP(ip)&&typeof name==="string");
    vpnCards=Object.fromEntries(options);
    el("vpn-status").textContent=options.some(([,name])=>tailscale(name))?wsT("Đã tìm thấy card Tailscale. Kiểm tra cả hai máy cùng mạng riêng."):options.length?wsT("Chưa xác định được Tailscale. Kiểm tra tên card trước khi mở."):wsT("Chưa thấy IPv4 VPN");
    vpnAddresses=options.map(([ip])=>ip);
    vpn.replaceChildren(new Option(options.length?wsT("Chọn card VPN"):wsT("Chưa thấy IPv4 VPN"),""),...options.map(([ip,name])=>new Option(ip+" · "+name,ip)));
    if(options.some(([ip])=>ip===oldVpn))vpn.value=oldVpn;
    vpn.onchange=()=>el("vpn").disabled=!vpn.value;
    vpn.onchange();
    checkedAt=Date.now();network=list;diagnose(session);
    el("network").textContent=list.map(ip=>ip+" · "+(adapters?.[ip]||"LAN")).join(" / ");
    const old=el("ip").value;
    el("ip").replaceChildren(...(list.length?list:[wsT("Không có IPv4 LAN")]).map(ip=>new Option(adapters?.[ip]?ip+" · "+adapters[ip]:ip,ip)));
    if(list.includes(old))el("ip").value=old;
    el("start").disabled=el("pair").disabled=el("resume").disabled=!list.length;
  }
  const historyKey="phonelink.recent";
  function recent(){
    try{const a=JSON.parse(localStorage.getItem(historyKey));if(Array.isArray(a))return a.filter(x=>typeof x?.name==="string"&&Number.isFinite(x.time)).slice(0,12)}catch{}
    return [];
  }
  function history(){
    const list=recent();el("history").hidden=!list.length;
    el("list").replaceChildren();
    for(const item of list){
      const row=document.createElement("div"),name=document.createElement("p"),del=document.createElement("button");
      name.textContent=item.name+" · "+new Date(item.time).toLocaleString(wsT("vi-VN"));
      del.textContent=wsT("Quên");del.onclick=()=>{localStorage.setItem(historyKey,JSON.stringify(list.filter(x=>x!==item)));history()};
      row.className="pl-head";row.append(name,del);el("list").append(row);
    }
  }
  bind("save",()=>{
    const name=el("name").value.trim();
    if(!name)throw Error(wsT("Nhập tên thiết bị."));
    localStorage.setItem(historyKey,JSON.stringify([{name,time:Date.now()},...recent().filter(x=>x.name!==name)].slice(0,12)));history();
  });
  bind("reload",ips);
  bind("start",()=>update("start",el("ip").value));
  for(const id of ["approve","clear","stop","deny"])bind(id,()=>update(id==="deny"?"stop":id,id==="approve"?session.code+(session.android?":"+(el("text").checked?"t":"")+(el("data").checked?"f":""):""):undefined));
  let preparing=false;
  async function prepare(action,value){
    if(preparing)return;
    preparing=true;el("prep").textContent=wsT("Đang chuẩn bị…");
    try{await request(action,value);await update("status")}finally{preparing=false;el("prep").textContent=""}
  }
  bind("pick",()=>prepare(session?.android?"multi":"pick"));
  bind("dir",async()=>{if(await confirmMenu(wsT("Chia sẻ thư mục ZIP?"),wsT("Mọi file hợp lệ bên trong thư mục được chọn sẽ được chia sẻ. Kiểm tra bí mật trước khi chọn.")))await prepare("directory")});
  bind("paste",async()=>{el("out").value=await navigator.clipboard.readText();el("out").focus()});
  const listen=window.__TAURI__?.event?.listen;
  const hint=document.createElement("div");
  hint.className="pl-quick-drop";hint.hidden=true;hint.setAttribute("role","status");
  hint.textContent=wsT("PhoneLink · Thả để chọn tệp gửi sang điện thoại");
  document.body.append(hint);
  let dragTimer,confirming=false;
  function hideDrop(){hint.hidden=true;clearTimeout(dragTimer)}
  listen?.("tauri://drag-enter",()=>{hideDrop();hint.hidden=false;dragTimer=setTimeout(hideDrop,15000)});
  listen?.("tauri://drag-leave",hideDrop);
  listen?.("tauri://drag-drop",act(async({payload})=>{
    hideDrop();
    const paths=payload?.paths;
    if(!Array.isArray(paths)||!paths.length||confirming)return;
    if(preparing)return toast(wsT("Đang chuẩn bị tệp. Hãy thả lại sau."));
    if(paths.length>50)return toast(wsT("PhoneLink nhận tối đa 50 mục mỗi lần."));
    confirming=true;
    try{
      const current=await request("status");
      if(!current?.approved||!current.session||!current.android?.files||current.android.platform==="ios")
        return toast(wsT("Mở PhoneLink và kết nối Android có quyền tệp để gửi."));
      const title=wsT("Chia sẻ ")+paths.length+wsT(" mục với ")+current.android.name+"?";
      const preview=paths.slice(0,6).join("\n")+(paths.length>6?wsT("\n… và ")+(paths.length-6)+wsT(" mục khác"):"");
      if(!await confirmMenu(title,preview+wsT("\nThư mục sẽ được nén ZIP. Kiểm tra dữ liệu nhạy cảm trước khi gửi.")))return;
      await prepare("drop",JSON.stringify({session:current.session,paths}));
      toast(wsT("Đã thêm ")+paths.length+wsT(" mục vào PhoneLink · ")+current.android.name);
    }finally{confirming=false}
  }));
  bind("send",async()=>{await update("send",el("out").value);if(session)toast(wsT("Đã chia sẻ văn bản trong phiên."))});
  bind("erase",async()=>{await update("send","");el("out").value=""});
  bind("copy",async()=>{await navigator.clipboard.writeText(el("in").value);toast(wsT("Đã sao chép."))});
  bind("scan",async()=>{
    const box=el("devices");box.textContent=wsT("Đang tìm…");
    try{
      const data=await request("scan");box.replaceChildren();
      for(const [address,name] of Object.entries(data)){
        if("https://"+address===session?.url)continue;
        const row=document.createElement("p");row.textContent=name+" · "+address;box.append(row);
      }
      if(!box.childElementCount)box.textContent=wsT("Chưa tìm thấy dịch vụ khác.");
    }catch(e){box.textContent=wsT("Không thể tìm thiết bị.");throw e}
  });
  const shell=action=>call("quick_share",{action});
  const staged=new Set();
  let shellState="off",sending=false;
  function paintShell(state){
    shellState=state;
    el("shell").hidden=false;
    el("shell-toggle").textContent=state==="on"?wsT("Gỡ"):state==="repair"?wsT("Sửa đường dẫn"):wsT("Bật");
    el("shell-status").textContent=state==="on"?wsT("Đã bật Gửi đến PhoneLink cho tài khoản Windows này."):state==="repair"?wsT("Thiếu mục hoặc đường dẫn EXE đã thay đổi."):wsT("Thêm Gửi đến PhoneLink vào menu chuột phải cho tài khoản Windows này.");
  }
  bind("shell-toggle",async()=>{
    const remove=shellState==="on";
    if(await confirmMenu(remove?wsT("Gỡ menu PhoneLink?"):wsT("Cài menu PhoneLink cho tài khoản này?"),
      remove?wsT("Chỉ gỡ hai mục của WorkSpace cho tệp và thư mục."):wsT("Explorer sẽ mở bản WorkSpace.exe này để xem lại trước khi gửi. Nếu di chuyển EXE, hãy cập nhật đường dẫn tại đây.")))
      paintShell(await shell(remove?"disable":"enable"));
  });
  function stageState(s){
    const web=s?.approved&&!s.android;
    const ready=web||(s?.approved&&s.android?.files&&s.android.platform!=="ios");
    el("stage-send").disabled=!ready||!staged.size||sending;
    el("stage-hint").textContent=!s?wsT("Kết nối Android hoặc mở QR bên dưới."):!s.approved?wsT("Chờ xác nhận thiết bị."):web?
      wsT("Trình duyệt ")+s.peer+wsT(" · Gửi từng mục. Mục mới thay tệp đang chia sẻ."):ready?
      wsT("Gửi tới ")+s.android.name+wsT(" · Thư mục sẽ được nén ZIP."):wsT("Cần kết nối Android đã cấp quyền tệp.");
    el("stage-clear").disabled=sending;
  }
  function paintStage(){
    el("staged").hidden=!staged.size;
    el("stage-title").textContent=wsT("Chờ gửi · ")+staged.size;
    const list=el("stage-list");list.replaceChildren();
    for(const path of staged){
      const row=document.createElement("div"),text=document.createElement("span");
      text.textContent=path;
      const remove=actionButton("×",()=>{if(!sending){staged.delete(path);paintStage()}});
      remove.setAttribute("aria-label",wsT("Bỏ ")+path);row.append(text,remove);list.append(row);
    }
    stageState(session);
  }
  bind("stage-clear",()=>{staged.clear();paintStage()});
  el("stage-send").onclick=act(async()=>{
    if(preparing||sending||!staged.size)return;
    const target=session;
    if(!target?.approved||!target.session)return;
    const web=!target.android,paths=web?[[...staged][0]]:[...staged];
    const name=web?target.peer:target.android.name;
    sending=true;stageState(session);
    try{
      const details=paths.join("\n")+wsT("\nThư mục được nén ZIP. Kiểm tra nội dung nhạy cảm.")+(web&&target.file?wsT("\nThay tệp ")+target.file:"");
      if(!await confirmMenu(wsT("Gửi ")+paths.length+wsT(" mục tới ")+name+"?",details))return;
      if(preparing||target.session!==session?.session)throw Error(wsT("Phiên thay đổi. Hãy kiểm tra lại người nhận."));
      preparing=true;
      try{
        const result=await request(web?"quick_offer":"drop",JSON.stringify(web?{session:target.session,peer:target.peer,path:paths[0]}:{session:target.session,paths}));
        if(!result||result.session!==target.session)throw Error(wsT("Phiên đã đóng. Kiểm tra hàng đợi trước khi gửi lại."));
        paths.forEach(path=>staged.delete(path));
        toast(wsT("Đã chia sẻ với ")+name);
        if(active())await update("status");
      }finally{preparing=false}
    }finally{sending=false;paintStage()}
  });
  async function quick(){
    const pending=await shell("take");
    if(!pending?.qr&&!pending?.paths?.length&&!pending?.overflow)return;
    if(!active())open();
    let skipped=pending.overflow;
    for(const p of pending.paths||[]){
      if(staged.size<50)staged.add(p);else skipped=true;
    }
    paintStage();
    if(skipped)toast(wsT("Đã bỏ qua đường dẫn không hợp lệ hoặc vượt giới hạn 50 mục."),true);
    el("staged").parentElement.scrollIntoView({block:"start"});
    await ips();
    const s=await request("status");
    if(!active())return;
    if(pending.qr&&!s&&network.length===1)await update("start",network[0]);
    else{
      await update("status");
      if(pending.qr&&s?.android)toast(wsT("Đang có phiên điện thoại. Đóng phiên trước khi mở QR tạm."));
      if(pending.qr&&!s&&network.length>1){el("ip").focus();toast(wsT("Chọn mạng của điện thoại rồi bấm Quick Share."));}
    }
  }
  return {quick,navigate(){
    revision++;clearTimeout(timer);
    if(active()){shell("status").then(paintShell).catch(()=>{el("shell").hidden=true});history();act(async()=>{await ips();if(active())await update("status")})()}
    else {if(session?.pad?.seconds)stopPad().catch(()=>{});draw(null);}
  }};
};