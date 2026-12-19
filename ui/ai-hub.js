"use strict";
const AIHub = {
 init({call,act,ask,toast,projects,esc,demo}){
  const root=document.getElementById("page-aihub"), drafts=new Map();
  const chat=AIChat.init({call,act,ask,toast,esc});
  let data,project="",room="",current,first=true,checking="",queue=Promise.resolve();
  const find=s=>root.querySelector(s);
  const request=(op,args={})=>call("ai_hub",{input:{op,request:crypto.randomUUID(),...args}});
  const opt=(id,title,sel)=>`<option value="${esc(id)}" ${sel===id?"selected":""}>${esc(title)}</option>`;
  const btn=(op,title,extra="")=>`<button data-op="${op}" ${extra}>${esc(title)}</button>`;
  const date=t=>new Date(t).toLocaleString("vi-VN");
  const key=()=>JSON.stringify([project,room]);
  const verified=a=>a.enabled&&(a.auth==="manual"||a.checked);
  function card(a){
   const api=a.provider==="claude",h=a.health,manual=a.auth==="manual",ready=verified(a);
   const label=!a.enabled?"Đã ngắt":api?"API tính phí":manual?"Thủ công":h?"Đã xác minh":"Chưa xác minh";
   const bots=data.bots.filter(b=>b.account===a.id);
   return `<article class="hub-stack" data-account="${esc(a.id)}">
    <div class="hub-row"><h3>${esc(a.alias)} ${a.preferred?"★":""}</h3><span class="hub-tag">${label}</span></div>
    <small>${api?`Claude Haiku 4.5 · ${h?`Ngân sách phiên ${(h.limit/1e6).toFixed(2)} USD`:"Đã tắt"}`:manual?"Thủ công · Chưa có chat trong Hub":`Codex ${esc(a.id.slice(0,6))} · Keyring${h?` · ${esc(h.masked)} · ${esc(h.plan)} · ${date(a.checked)}`:""}`}</small>
    ${h?h.windows.map(w=>`<div><small>Đã dùng ${esc(w.used)}% ${w.minutes?`trong ${esc(w.minutes/60)} giờ`:""} ${w.reset?` · Làm mới ${date(w.reset*1000)}`:""}</small>
    <progress max="100" value="${esc(w.used)}" class="${w.used>=90?"high":""}"></progress></div>`).join(""):""}
    ${h&&h.allowed!==true?"<small>Chưa xác nhận được hạn mức sử dụng thông thường.</small>":""}
    ${h?`<label>Model<select data-model>${opt("","Chọn mặc định",a.model)}${h.models.map(m=>opt(m,m,a.model)).join("")}</select></label>`:""}
    <div class="hub-row">
    ${api?(a.enabled?"":btn("claude","Bật Claude API")):manual?(a.enabled?"":btn("enable","Bật lại")):a.id.length>1&&!ready?btn("login","Kết nối Codex"):btn("probe",a.enabled?"Kiểm tra":"Liên kết lại")}
    ${btn("rename","Đổi tên")}${ready&&!a.preferred?btn("default","Đặt mặc định"):""}
    ${a.enabled?btn("disable","Ngắt liên kết"):""}</div>
    ${bots.map(b=>`<div class="hub-row hub-bot" data-bot="${esc(b.id)}"><strong>${esc(b.name)}</strong>
      ${ready?btn("pin",b.pinned?"★ Đã ghim":"☆ Ghim",`aria-pressed="${b.pinned}"`):""}
      ${btn("remove","Gỡ")}</div>`).join("")}
    ${ready?btn("bot","+ Thêm bot"):""}
   </article>`;
  }
  function draw(){
   const editor=find("textarea"),selection=editor&&document.activeElement===editor?[editor.selectionStart,editor.selectionEnd,editor.scrollTop]:null;
   const rooms=data.rooms.filter(r=>r.project===project);
   const draftsHere=drafts.get(key());
   const allowed=data.bots.filter(b=>data.accounts.some(a=>a.id===b.account&&verified(a)));
   const name=id=>data.accounts.find(a=>a.id===id)?.alias;
   root.innerHTML=`<header class="page-head"><div><h2>AI Hub</h2><p>Không bật công cụ · ${data.accounts.some(a=>a.provider==="claude"&&a.enabled)?"Claude API tính phí đang bật":"API tính phí đang tắt"}</p></div>
    <div class="hub-row"><small role="status" aria-live="polite"></small>${btn("backup","Sao lưu")}${btn("manual","+ Hồ sơ ngoài")}${btn("claude","+ Claude API")}${btn("channels","Kết nối")}${btn("codex","+ Codex",'class="primary"')}</div></header>
    <div class="hub-grid"><div class="hub-stack"><div class="hub-row"><h3>Tài khoản và bot</h3>${btn("all","Kiểm tra Codex")}</div>
     ${data.accounts.map(card).join("")}</div>
    <div class="hub-stack"><article class="hub-stack"><h3>Phòng dự án</h3>
     ${projects.size?`<label>Dự án<select data-project>${[...projects.values()].map(p=>opt(p.id,p.name,project)).join("")}</select></label>
      <div class="hub-row">${rooms.length?`<select aria-label="Phòng" data-room>${rooms.map(r=>opt(r.id,r.name,room)).join("")}</select>`:"<small>Chưa có phòng</small>"}${btn("room","+ Tạo phòng")}</div>`:"<p>Thêm dự án trong Projects để tạo phòng.</p>"}
     ${room?`<div class="hub-row"><button class="primary" data-op="chat">Mở chat</button>${btn("desk","Điều phối")}${btn("graph","Source")}${btn("repos","Kho repo")}${btn("learn","Gợi ý")}</div><div class="hub-row"><h3>Memo chung</h3><small>${current.revision?`Bản ${current.revision} · ${date(current.created)}`:"Chưa lưu"}</small></div>
      <textarea aria-label="Memo chung" placeholder="Mục tiêu, việc đang làm, quyết định, bước tiếp theo…"></textarea>
      <div class="hub-row"><small data-draft>${draftsHere?"Bản nháp trong bộ nhớ":""}</small>${current.revision>1?btn("history","Lịch sử"):""}${btn("memo","Lưu memo",'class="primary"')}</div>
      <h3>Bot được đọc memo</h3><small>Chỉ lưu quyền cho phòng này. Chưa gửi dữ liệu ra ngoài.</small>
      ${allowed.map(b=>`<label><input type="checkbox" data-scope="${esc(b.id)}" ${data.scopes.some(s=>s.project===project&&s.room===room&&s.account===b.account&&s.bot===b.id)?"checked":""}>${esc(b.name)} · ${esc(name(b.account))}</label>`).join("")||"<small>Hãy liên kết hồ sơ và thêm bot trước.</small>"}`:""}
     </article>
     <article class="hub-stack"><h3>Khôi phục cục bộ</h3><p>Dùng cùng tài khoản Windows. Bản sao không chứa token đăng nhập. Khôi phục sẽ ngắt mọi liên kết trong Hub và xóa quyền đã cấp.</p>
     ${data.backups.length?`<select aria-label="Bản sao" data-backup>${data.backups.map(n=>opt(n,date(+n.split("-")[1])+" · "+({manual:"Thủ công",daily:"Hằng ngày",before:"Trước khôi phục"}[n.split("-")[2].split(".")[0]]||"Khác"))).join("")}</select>${btn("restore","Khôi phục…")}`:"<small>Chưa có bản sao.</small>"}</article>
    </div></div>`;
   if(room)find("textarea").value=draftsHere?.body??current.body;
   if(selection&&room){
    const next=find("textarea");
    next.focus({preventScroll:true});next.setSelectionRange(...selection.slice(0,2));next.scrollTop=selection[2];
   }
   if(data.warning){toast(data.warning,true);delete data.warning}
   status();
  }
  async function render(){
   if(!projects.has(project))project=projects.keys().next().value||"";
   const rooms=data.rooms.filter(r=>r.project===project);
   if(!rooms.some(r=>r.id===room))room=rooms[0]?.id||"";
   current=room?await request("read",{project,room}):null;
   draw();
  }
  function lock(fn){
   const result=queue.then(fn);
   queue=result.catch(()=>{});
   return result;
  }
  function status(){
   find("[role=status]").textContent=checking;
   root.querySelectorAll('[data-op="probe"],[data-op="login"],[data-op="codex"],[data-op="all"],[data-op="disable"],[data-op="restore"]').forEach(el=>el.disabled=!!checking);
  }
  async function probes(accounts,mode="probe"){
   if(checking)return;
   try{
    for(const a of accounts){
     checking=mode==="login"?"Đang kết nối "+a.alias+" · Kiểm tra trình duyệt…":"Đang kiểm tra "+a.alias+"…";status();
     try{const result=await request(mode,{account:a.id});if(result.warning)toast(result.warning,true)}
     catch(e){toast(a.alias+" · "+e.message,true)}
     await lock(async()=>{data=await request("state");await render()});
    }
   }finally{checking="";status()}
  }
  async function show(id){
   if(demo){root.textContent="Mở WorkSpace trên Windows để dùng AI Hub với tài khoản cục bộ.";return}
   await lock(async()=>{
    if(id)project=id;
    data=await request("state");await render();
    if(first){first=false;act(probes)(data.accounts.filter(a=>a.auth==="keyring"&&a.provider!=="claude"&&a.enabled))}
   });
  }
  function draft(body,revision){
   drafts.set(key(),{body,revision});
   find("[data-draft]").textContent="Bản nháp trong bộ nhớ";
  }
  root.oninput=e=>{if(e.target.matches("textarea"))draft(e.target.value,drafts.get(key())?.revision??current.revision)};
  const confirm=(title,msg)=>ask(title,msg,[["cancel","Hủy"],["ok","Xác nhận",true]]);
  async function update(op,args={}){
   data=await request(op,args);
   if(op==="room")room=data.rooms.at(-1).id;
   if(op==="memo"){drafts.delete(key());toast("Đã lưu memo")}
   if(op==="restore"){drafts.clear();toast("Đã khôi phục. Hãy xác minh lại hồ sơ.")}
   if(op==="backup")toast("Đã tạo bản sao AI Hub");
   await render();
  }
  root.onchange=act(e=>lock(async()=>{
   const el=e.target;
   if(el.matches("[data-project]")){project=el.value;room="";return render()}
   if(el.matches("[data-room]")){room=el.value;return render()}
   if(el.matches("[data-model]")){
    const account=el.closest("[data-account]").dataset.account;
    if(!el.value)return draw();
    try{await update("model",{account,model:el.value})}catch(err){draw();throw err}
   }
   if(el.matches("[data-scope]")){
    const b=data.bots.find(b=>b.id===el.dataset.scope);
    try{await update(el.checked?"grant":"deny",{project,room,account:b.account,bot:b.id})}catch(err){draw();throw err}
   }
  }));
  root.onclick=act(e=>lock(async()=>{
   const button=e.target.closest("[data-op]");if(!button)return;
   const op=button.dataset.op,account=button.closest("[data-account]")?.dataset.account,bot=button.closest("[data-bot]")?.dataset.bot;
   const a=data.accounts.find(a=>a.id===account);
   if(op==="claude"){
    const args=await AIConnect.credential(ask,a);
    if(args)await update("claude_connect",args);
    return;
   }
   if(op==="channels")return AIConnect.channels({call,ask,request,toast,act,esc});
   if(["desk","graph","repos","learn"].includes(op)){
    const p=projects.get(project),title=p.name+" / "+data.rooms.find(r=>r.id===room&&r.project===project).name;
    const out=await AIDesk.open({project,room,path:p.path,title,data,request,call,esc,ask,toast},op);
    if(out?.memo){
     const el=find("textarea");el.value=[el.value,out.memo].filter(Boolean).join("\n\n");
     draft(el.value,drafts.get(key())?.revision??current.revision);el.focus();toast("Đã thêm vào nháp. Kiểm tra trước khi lưu memo.");
    }
    if(out?.prompt)return chat.open({project,room,data,title,seed:out});
    return;
   }
   if(op==="chat")return chat.open({project,room,data,title:projects.get(project).name+" / "+data.rooms.find(r=>r.id===room&&r.project===project).name});
   if(op==="probe"||op==="login")return void act(probes)([a],op);
   if(op==="all")return void act(probes)(data.accounts.filter(a=>a.auth==="keyring"&&a.provider!=="claude"&&a.enabled));
   if(op==="memo")return update(op,{project,room,...(drafts.get(key())||{body:current.body,revision:current.revision})});
   if(op==="history"){
    const box=document.createElement("div"),select=document.createElement("select"),view=document.createElement("textarea");
    box.className="hub-stack";view.readOnly=true;view.rows=12;view.cols=60;
    for(let n=current.revision;n>0;n--)select.add(new Option("Bản "+n,n));
    view.value=current.body;box.append(select,view);
    select.onchange=act(async()=>{const n=+select.value;view.value="";const m=await request("read",{project,room,revision:n});if(n===+select.value)view.value=m.body});
    if(await ask("Lịch sử memo",box,[["cancel","Đóng"],["ok","Dùng làm nháp",true]])==="ok"&&view.value){
     draft(view.value,current.revision);draw()
    }
    return;
   }
   if(op==="restore"){
    if(await confirm("Khôi phục AI Hub","Thay dữ liệu hiện tại, bỏ bản nháp và thu hồi quyền trong Hub? Bản hiện tại sẽ được sao lưu trước. Đăng nhập Codex vẫn được giữ.")!=="ok")return;
    return update(op,{file:find("[data-backup]").value})
   }
   if(op==="disable"&&await confirm("Ngắt liên kết "+a.alias,"Thu hồi quyền của tất cả bot trong hồ sơ này? Không đăng xuất ứng dụng gốc.")!=="ok")return;
   if(op==="remove"&&await confirm("Gỡ bot","Gỡ thẻ bot và quyền của bot trong mọi phòng?")!=="ok")return;
   const title={room:"Tên phòng",rename:"Đổi tên hồ sơ",bot:"Tên bot",manual:"Tên hồ sơ ngoài · Dot, Duet, Gemini, Grok, Muse…",codex:"Tên hồ sơ Codex mới · Đăng nhập qua trình duyệt"}[op];
   const args={account,bot};
   if(title){
    const input=document.createElement("input");input.maxLength=100;input.autofocus=true;input.placeholder="Nhập tên";input.value=op==="rename"?a.alias:"";
    if(await ask(title,input,[["cancel","Hủy"],["ok","Lưu",true]])!=="ok")return;
    args.name=input.value.trim();if(op==="room")args.project=project;
   }
   await update(op,args)
   if(op==="codex")act(probes)([data.accounts.at(-1)],"login");
  }));
  return {show};
 }
};
