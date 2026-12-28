window.setupStudioChat=({call,demo,act,projects=new Map()})=>{
  const host=document.getElementById("ai-desk");
  if(host.studioController)return host.studioController;
  // Optional chaining skips null/undefined only. The desktop path must never pass false.
  const preview=demo?window.createStudioPreview?.():null;
  if(preview){call=preview.call;demo=false;projects=preview.projects}
  const $=id=>document.getElementById("ai-"+id);
  const states={scheduled:"Đã lên lịch",archived:"Đã lưu trữ",running:"Đang xử lý",queued:"Đang xếp hàng",paused:"Đã tạm dừng",completed:"Đã hoàn thành",cancelled:"Đã hủy",
    uncertain:"Cần xác minh",reviewed:"Đã xác nhận",empty:"Chưa gửi",identity:"Sai tài khoản",permission:"Đã chặn yêu cầu quyền",
    quota:"Cần kiểm tra hạn mức",signedOut:"Chưa đăng nhập",profile:"Chưa có hồ sơ tương thích",protocol:"Không đọc được phản hồi",
    launch:"Không khởi chạy được",timeout:"Hết thời gian kiểm tra"};

  const drafts=new Map();
  let active=false,timer,serial=0,busy=false,session="",snapshot={sessions:[],turns:[]};

  const live=t=>["running","queued"].includes(t.state);
  const status=k=>wsT(states[k]||"Không thực hiện được");
  const count=n=>n==null?"—":n.toLocaleString(document.documentElement.lang);
  const usd=n=>n==null?"USD —":"≈ $"+(Number(n)/1e12).toFixed(7).replace(/0{1,5}$/,"");
  function turnControls(parent,t){
    const button=(label,op)=>{
      const b=document.createElement("button");
      b.textContent=wsT(label);b.disabled=busy;b.onclick=act(()=>request(op,t.id));parent.append(b)
    };
    if(live(t)||["scheduled","paused"].includes(t.state))button("Hủy","cancel");
    if(t.state==="paused")button("Tiếp tục","continue");
    if(t.state==="uncertain")button("Đã kiểm tra, không gửi lại","ack")
  }
  function render(force=false){
    const s=snapshot.sessions.find(v=>v.id===session);
    const turns=snapshot.turns.filter(t=>t.session===session);
    const priced=turns.filter(t=>t.pico!=null);
    const total=priced.reduce((v,t)=>v+BigInt(t.pico),0n);
    const summary=s?count(s.tokens)+" tokens ("+s.measured+"/"+s.count+") · "+(priced.length?
      "Σ "+usd(total)+" · Ø "+usd(Number(total)/priced.length)+" ("+priced.length+"/"+turns.length+")":"USD —"):"";
    desk.render(snapshot,s,turns,force,{summary,draft:drafts.get(session)?.text||"",
      locked:busy||s?.archive||turns.some(t=>t.state==="scheduled"),
      blocked:turns.some(t=>["paused","uncertain"].includes(t.state))})
  }
  async function request(op="list",id="",force=false,extra={}){
    if(demo||busy)return;
    clearTimeout(timer);
    const pass=++serial;
    busy=op!=="list";
    const payload={op,id,session,...extra};
    if(op==="create")payload.session=id;
    if(op==="submit")payload.from=snapshot.sessions.find(x=>x.id===session)?.profile;
    if(op==="delete"&&id===session)payload.session="";
    try{
      let data=await call("studio_task",{payload});
      if(pass!==serial)return;
      if(op==="delete")drafts.delete(id);
      if(!payload.session&&data.sessions.length){
        payload.session=data.sessions[0].id;
        data=await call("studio_task",{payload:{op:"list",session:payload.session}});
        if(pass!==serial)return
      }
      session=payload.session;snapshot=data;
      if(op==="submit"&&drafts.get(session)?.id===id)drafts.delete(session);
    }finally{
      if(pass===serial){
        busy=false;
        if(active)render(force);
        if(snapshot.turns.some(live))poll(pass)
      }
    }
  }
  const desk=window.setupStudioDesk({preview,call,act,demo,projects,request,status,turnControls,usd,count,ai:$,
    select:id=>request("list","",true,{session:id}),
    draft:text=>drafts.set(session,{id:crypto.randomUUID(),text}),
    submit:()=>{const d=drafts.get(session);if(d?.text.trim())return request("submit",d.id,true,{text:d.text.trim()})}
  });
  let priceCheck=0;
  async function refreshPrices(){
    if(demo||Date.now()-priceCheck<3600000)return;
    priceCheck=Date.now();
    try{
      const changed=await call("studio_task",{payload:{op:"refreshPrices"}});
      if(changed&&active&&!busy&&!snapshot.turns.some(live))await request()
    }catch{priceCheck=0}
  }
  function poll(pass){
    if(!active||document.hidden||pass!==serial)return;
    const turn=snapshot.turns.find(t=>t.session===session&&t.state==="running");
    if(!turn){
      if(snapshot.turns.some(live))timer=setTimeout(act(()=>request()),450);
      return
    }
    let offset=new TextEncoder().encode(turn.reply||"").length,delay=60;
    const next=async()=>{
      if(!active||document.hidden||pass!==serial)return;
      let delta;
      try{delta=await call("studio_task",{payload:{op:"delta",session,id:turn.id,offset}})}catch{}
      if(!active||document.hidden||pass!==serial)return;
      if(!delta||!desk.appendDelta(turn.id,delta.text))return act(()=>request())();
      turn.reply=(turn.reply||"")+delta.text;
      offset=delta.offset;delay=delta.text?48:Math.min(240,delay+32);
      timer=setTimeout(next,delay)
    };
    timer=setTimeout(next,delay)
  }
  document.addEventListener("visibilitychange",()=>{clearTimeout(timer);if(active&&!document.hidden)act(()=>request())()});
  window.addEventListener("workspace-language",()=>{if(active)render()});
  return host.studioController={navigate(visible){
    active=visible;clearTimeout(timer);
    if(!visible){desk.suspend();return}
    desk.resume();render();refreshPrices();if(!demo)act(()=>request())()
  }}
};
