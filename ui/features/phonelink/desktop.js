// One sample per status poll. Counters are measured after successful socket writes.
window.phoneStreamBudget=()=>{
  let previous,level=3,stable=0;
  return (v,rtt,now,idle)=>{
    const last=previous;
    previous={at:now,id:v.id,sent:v.sent,bytes:v.bytes,dropped:v.dropped,write:v.writeMs,quality:v.quality};
    if(!last||last.id!==v.id||last.quality!==v.quality){
      stable=0;level=rtt>100?1:3;return {level};
    }
    const ms=now-last.at,count=v.sent-last.sent,lost=v.dropped-last.dropped;
    if(!(ms>0&&count>=0&&lost>=0))return {level};
    const fps=Math.round(count*1000/ms),mbps=(v.bytes-last.bytes)*.008/ms;
    const pressure=(v.writeMs-last.write)/ms;
    if(!v.quality&&!idle){
      const high=rtt>100||pressure>.75||lost>Math.max(1,count*.12)||mbps>16;
      const low=rtt>0&&rtt<80&&pressure<.35&&!lost&&count>0&&fps>=[0,12,12,24,24,48][level]&&mbps<7;
      stable=low?stable+1:0;
      if(high){level=rtt>100?1:Math.max(1,level-1);stable=0}
      else if(stable>=4){level=Math.min(5,level+1);stable=0}
    }
    return {level,fps,mbps,lost};
  };
};
// Capture requires the main window's explicit user gesture. No audio or input.
window.phoneDesktop=({request,el,active,toast})=>{
  const allow=el("desktop-allow"),end=el("desktop-stop"),box=el("desktop");
  let current=null,owner=null,stream=null,video=null,tick,selecting=false,auto=1,closing="";
  let lease=null,armed="",screens=[],pulse;
  const start=el("away-start"),scope=el("away-scope"),monitor=el("away-monitor"),code=el("away-code");
  const usable=()=>active()&&!document.hidden;
  const budget=window.phoneStreamBudget();
  let idle=false;
  const sizes=[[720,30],[360,15],[720,15],[720,30],[1080,30],[1080,60]];
  function stop(){
    const id=owner||current?.id;
    clearTimeout(tick);clearTimeout(pulse);
    if(armed){
      const key=armed;armed="";lease=null;
      request("away_stop",JSON.stringify({id:key})).catch(()=>{});
      el("away").hidden=true;
    }
    idle=false;owner=null;current=null;box.hidden=true;
    if(stream)stream.getTracks().forEach(t=>t.stop());
    if(video)video.srcObject=null;
    stream=video=null;
    if(id){closing=id;request("desktop_stop",id).catch(()=>{});}
  }
  end.onclick=stop;
  function checkCode(){
    monitor.hidden=scope.value!=="1";
    start.disabled=!!armed||selecting||!lease||code.value.trim().toUpperCase()!==lease.code||(!monitor.hidden&&!monitor.value);
  }
  scope.onchange=monitor.onchange=code.oninput=checkCode;
  el("away-end").onclick=()=>{
    if(armed)stop();
    else if(lease)request("away_stop",JSON.stringify({id:lease.id})).catch(()=>{});
  };
  function drawLease(s){
    const v=s?.away,changed=v?.id!==lease?.id;
    if(armed&&(!usable()||v?.id!==armed)){stop();return}
    lease=v;
    el("away").hidden=!v;
    if(!v)return;
    el("away-status").textContent=(s.android?.name||"Android")+" · "+(v.control?wsT("Chuột và bàn phím"):wsT("Chỉ xem"))+" · "+v.seconds+" s";
    el("away-setup").hidden=v.armed||!!s.desktop;
    el("away-live").hidden=!v.armed;
    if(!changed)return;
    code.value="";scope.value="0";el("away-time").value="15";
    scope.options[1].disabled=!s.android?.control;
    monitor.replaceChildren(new Option(wsT("Chọn màn hình đang chia sẻ"),""));screens=[];checkCode();
    if(v.armed)return;
    el("away").scrollIntoView({block:"nearest"});
    request("away_displays",JSON.stringify({id:v.id})).then(list=>{
      if(v.id!==lease?.id||!Array.isArray(list))return;
      screens=list;
      list.forEach((d,i)=>monitor.add(new Option(d.name+" · "+d.w+" × "+d.h+" ("+d.x+", "+d.y+")",String(i))));
    }).catch(()=>{});
  }
  start.onclick=()=>{
    checkCode();
    if(start.disabled||!usable()||owner||current)return;
    const control=scope.value==="1";
    const options={id:lease.id,code:code.value.trim().toUpperCase(),minutes:Number(el("away-time").value),control,display:control?screens[Number(monitor.value)]:null};
    armed=lease.id;
    return capture(armed,options);
  };
  const select=el("desktop-quality");
  select.onchange=async()=>{
    const target=current;
    if(!target)return;
    const level=Number(select.value);
    try{
      if(await request("desktop_quality",target.id+":"+level)&&current===target)target.quality=level;
    }catch{stop()}
  };
  const input=el("input"),target=el("input-target"),grant=el("input-allow"),release=el("input-stop");
  let promptId="";
  grant.onclick=async()=>{
    if(!usable()||!stream||!target.value||current?.control!==1||owner!==current.id)return;
    grant.disabled=true;
    try{if(!await request("desktop_grant",owner+":"+current.ticket+":"+target.value))stop()}catch{stop()}
  };
  release.onclick=async()=>{
    const id=current?.id;
    if(!id)return;
    try{if(!await request("desktop_revoke",id))stop()}catch{stop()}
  };
  function drawInput(v){
    const pending=v.control===1,enabled=v.control===2;
    input.hidden=!pending&&!enabled;
    release.textContent=enabled?wsT("Dừng điều khiển"):wsT("Từ chối");
    grant.hidden=target.hidden=!pending;
    el("input-note").textContent=enabled?wsT("Điện thoại đang điều khiển chuột và bàn phím."):wsT("Chỉ duyệt khi màn hình đích đúng với màn hình đang chia sẻ. Điện thoại có thể thao tác với các ứng dụng trên máy.");
    if(!pending){promptId="";return}
    if(promptId===v.ticket)return;
    promptId=v.ticket;grant.disabled=true;
    target.replaceChildren(new Option(wsT("Chọn màn hình đang chia sẻ"),""));
    target.onchange=()=>grant.disabled=!target.value;
    input.scrollIntoView({block:"nearest"});
    request("desktop_monitors",v.id).then(rows=>{
      if(promptId!==v.ticket)return;
      if(!Array.isArray(rows)||!rows.length){
        el("input-note").textContent=wsT("Không khớp màn hình. Dừng chia sẻ và chọn lại toàn màn hình.");return
      }
      for(const d of rows)target.add(new Option(d.name+" · "+d.w+" × "+d.h+" ("+d.x+", "+d.y+")",d.name));
      if(rows.length===1){target.selectedIndex=1;target.onchange()}
    }).catch(stop);
  }
  function draw(s){
    drawLease(s);
    const v=s?.desktop;
    if(owner&&!armed&&(!usable()||v?.id!==owner)){stop();return}
    const first=v&&current?.id!==v.id;
    current=v;
    box.hidden=!v||closing===v.id;
    if(box.hidden){promptId="";return}
    drawInput(v);
    if(first&&usable())box.scrollIntoView({block:"nearest"});
    if(document.activeElement!==select)select.value=String(v.quality);
    const rate=budget(v,s.stats?.rtt,performance.now(),idle);
    auto=rate.level;
    const [h,fps]=sizes[v.quality||auto];
    const shared=!!v.seconds||!!stream;
    allow.hidden=shared;allow.disabled=selecting||!v.ready;
    end.textContent=shared?wsT("Dừng chia sẻ"):wsT("Từ chối");
    el("desktop-state").textContent=(s.android?.name||"Android")+" · "+(shared?(v.control===2?wsT("Đang điều khiển"):wsT("Chỉ xem"))+" · "+(v.seconds||300)+" s":wsT("Đang chờ duyệt"));
    el("desktop-detail").textContent=(v.quality?"":wsT("Tự động")+" · ")+h+"p / "+fps+" FPS · "+wsT("Phiên tối đa 5 phút. Giữ PhoneLink mở. Điều khiển cần duyệt riêng và chỉ hỗ trợ toàn màn hình.");
    if(shared&&Number.isFinite(rate.mbps)){
      el("desktop-detail").textContent+=" · "+wsT("Đã gửi")+" "+rate.fps+" FPS · "+rate.mbps.toFixed(2)+" Mbps · "+wsT("Bỏ khung")+" "+rate.lost+(idle?" · "+wsT("Ảnh tĩnh"):"");
    }
  }
  allow.onclick=async()=>{
    if(!usable()||!current?.ready||selecting||owner)return;
    return capture(current.id,null);
  };
  async function capture(id,options){
    owner=id;
    selecting=true;allow.disabled=true;
    try{
      const source=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
      if(owner!==id||!usable()){source.getTracks().forEach(t=>t.stop());if(owner===id)stop();return}
      stream=source;
      const track=source.getVideoTracks()[0];
      track.onended=track.onmute=()=>{if(owner===id)stop()};
      video=document.createElement("video");video.muted=true;video.srcObject=source;
      await video.play();
      const w0=video.videoWidth,h0=video.videoHeight;
      const sourceInfo=track.getSettings().displaySurface==="monitor"?":"+w0+"x"+h0:"";
      if(owner!==id||!usable())throw Error();
      if(options){
        if(options.control&&(!sourceInfo||options.display?.w!==w0||options.display?.h!==h0))throw Error();
        track.enabled=false;
        if(!await request("away_arm",JSON.stringify(options)))throw Error();
        code.value="";
        const heartbeat=async()=>{
          if(owner!==id)return;
          try{
            if(!usable()||!await request("away_tick",JSON.stringify({id})))throw Error();
            if(owner===id)pulse=setTimeout(heartbeat,1100);
          }catch{if(owner===id)stop()}
        };
        heartbeat();
      }else if(!await request("desktop_allow",id+sourceInfo))throw Error();
      const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{alpha:false});
      let previous="",repeats=0,lastId="",lastLevel=0,quality=.7;
      async function frame(){
        if(owner!==id)return;
        try{
          if(!usable()||track.readyState!=="live"||track.muted||sourceInfo&&(video.videoWidth!==w0||video.videoHeight!==h0))throw Error();
          if(options&&(!current?.away||!current.ready||!current.seconds)){
            previous="";idle=false;repeats=0;track.enabled=false;tick=setTimeout(frame,200);return;
          }
          if(!track.enabled){track.enabled=true;tick=setTimeout(frame,100);return}
          const frameId=current.id;
          const level=current.quality||auto;
          const start=performance.now(),[h,fps]=sizes[level];
          const cap=[0,2,5,9,15,24][level],maxQ=level===1 ? .52 : .72;
          if(lastId!==frameId||lastLevel!==level){
            previous="";repeats=0;idle=false;quality=maxQ;lastLevel=level;lastId=frameId;
          }
          const scale=Math.min(1,h/video.videoHeight,h*16/9/video.videoWidth);
          const w=Math.round(video.videoWidth*scale),height=Math.round(video.videoHeight*scale);
          if(!w||!height)throw Error();
          if(canvas.width!==w||canvas.height!==height){canvas.width=w;canvas.height=height}
          ctx.drawImage(video,0,0,w,height);
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",quality));
          if(!blob||blob.size>2097152)throw Error();
          const data=await new Promise((resolve,reject)=>{
            const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.onerror=reject;reader.readAsDataURL(blob);
          });
          if(owner!==id)return;
          if(!usable())throw Error();
          repeats=data===previous?repeats+1:0;previous=data;
          idle=repeats>=6;
          const bytesPerSecond=cap*125000;
          if(!idle&&blob.size*fps>bytesPerSecond*1.2)quality=Math.max(.38,quality-.045);
          else if(blob.size*fps<bytesPerSecond*.75)quality=Math.min(maxQ,quality+.02);
          if(current?.id===frameId&&!await request("desktop_frame",frameId+":"+data)){
            if(!options)throw Error();
            current=null;track.enabled=false;
          }
          // A bounded gap keeps frame stamps fresh even on an unchanged desktop.
          const interval=Math.max(1000/fps,idle?200:0,Math.min(320,1000*blob.size/bytesPerSecond));
          if(owner===id)tick=setTimeout(frame,Math.max(0,interval-(performance.now()-start)));
        }catch{if(owner===id)stop()}
      }
      frame();
    }catch(e){
      if(owner===id){stop();if(e?.name!=="NotAllowedError")toast(wsT("Không thể mở chia sẻ màn hình. Kiểm tra WebView2 và yêu cầu lại."))}
    }finally{selecting=false;checkCode()}
  };
  document.addEventListener("visibilitychange",()=>{if(owner&&document.hidden)stop()});
  window.addEventListener("pagehide",stop);
  return {draw,stop};
};
