"use strict";
const AIChat={
 init({call,act,ask,toast,esc}){
  const dlg=document.createElement("dialog"),drafts=new Map();
  dlg.id="ai-chat";
  const el=k=>dlg.querySelector("[data-chat="+k+"]");
  const opt=(v,t)=>`<option value="${esc(v)}">${esc(t)}</option>`;
  const labels={starting:"Đang kết nối",running:"Đang trả lời",completed:"Hoàn tất",failed:"Lỗi",unknown:"Chưa xác minh",interrupted:"Đã dừng"};
  const modes={private:"Riêng tư",snapshot:"Memo cố định",follow:"Theo memo mới"};
  const normalize=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replaceAll("đ","d");
  let ctx,selected,chats=[],messages=[],timer,version=0,slots=2,tabs=[];
  const graphChats=new Set(),jobs=new Map(),unread=new Map();
  const tabKey=()=>JSON.stringify(["ai-side-tabs",ctx.project,ctx.room]);
  const busy=()=>jobs.has(selected?.id);
  const req=(op,args={})=>call("ai_hub",{input:{request:crypto.randomUUID(),op:"chat_"+op,project:ctx.project,room:ctx.room,chat:selected?.id,...args}});
  const side=AISide.init({call,req,ask,toast,esc,opt,context:()=>ctx,load});
  function paintTabs(){
   if(!dlg.open)return;
   const state=id=>jobs.has(id)?"● ":unread.get(id)||"";
   el("tabs").innerHTML=tabs.map(id=>chats.find(c=>c.id===id)).filter(Boolean).map(c=>`<span class="${selected?.id===c.id?"current":""}"><button data-id="${esc(c.id)}" title="${esc(c.title)}">${state(c.id)}${esc(c.title)}</button><button data-x="${esc(c.id)}" aria-label="Đóng tab" ${jobs.has(c.id)?"disabled":""}>×</button></span>`).join("");
   el("count").textContent=jobs.size+" / "+slots+" lượt";
   el("list").querySelectorAll("[data-id]").forEach(b=>{b.classList.toggle("primary",b.dataset.id===selected?.id);b.querySelector("i").textContent=state(b.dataset.id)});
   try{localStorage.setItem(tabKey(),JSON.stringify({tabs,active:selected?.id}))}catch{}
  }
  const account=id=>ctx.data.accounts.find(a=>a.id===id);
  const draft=()=>drafts.get(selected.id);
  function showFiles(){
   el("files").innerHTML=draft().files.map((f,i)=>`<button data-remove="${i}" title="Bỏ tệp">${esc(f.name)} ×</button>`).join("");
  }
  const usd=n=>"$"+(n/1e6).toFixed(6);
  function display(){
   const pane=el("messages"),bottom=pane.scrollHeight-pane.scrollTop-pane.clientHeight<50;
   const q=normalize(el("search").value.trim());
   const visible=messages.filter(m=>normalize(m.prompt+" "+(m.answer||"")).includes(q));
   pane.innerHTML=visible.map(m=>`<section><small>Bạn ${m.revision?" · Memo v"+m.revision:""} ${m.files.map(f=>" · "+esc(f.name)).join("")}</small><div>${esc(m.prompt)}</div></section>
    <section><small>${account(selected?.account)?.provider==="claude"?"Claude API":"Codex"}${m.reserved?` · ${m.actual==null?"Giữ "+usd(m.reserved):usd(m.actual)}`:""} · ${labels[m.status]} ${esc(m.reason)}</small><div>${esc(m.answer)}</div></section>`).join("")||`<p>${q?"Không có kết quả.":"Chưa có tin nhắn. Xem trước nội dung trước khi gửi."}</p>`;
   if(bottom)pane.scrollTop=pane.scrollHeight;
   const last=messages.at(-1),running=["starting","running"].includes(last?.status);
   el("stop").hidden=!running;
   el("prompt").readOnly=busy()||running;el("pick").disabled=busy()||running;
   el("fork").disabled=busy()||running||selected?.closed||last?.status==="unknown";
   el("fork").textContent=last?.reason?.includes("QUOTA")?"Chuyển tài khoản…":"Tách nhánh / Bàn giao";
   el("send").disabled=busy()||running||selected?.closed||last?.status==="unknown";
   el("send").textContent=running?labels[last.status]:"Xem trước và gửi";
  }
  async function refresh(){
   const token=++version;clearTimeout(timer);
   if(!selected||!dlg.open)return;
   const tail=messages.length>0&&["starting","running"].includes(messages.at(-1).status);
   const rows=await req(tail?"tail":"history");
   if(token!==version||!dlg.open)return;
   const prev=messages.at(-1),next=rows.at(-1);
   if(!prev||prev.id!==next?.id||prev.seq!==next?.seq){
    if(tail&&prev.id===next?.id)messages[messages.length-1]=next;
    else messages=rows;
    display()
   }
   if(["starting","running"].includes(next?.status))timer=setTimeout(act(refresh),350);
  }
  async function choose(id){
   clearTimeout(timer);version++;messages=[];selected=chats.find(c=>c.id===id);
   el("conversation").hidden=!selected;el("new").hidden=!!selected;
   el("list").querySelectorAll("button").forEach(b=>b.classList.toggle("primary",b.dataset.id===id));
   if(selected&&!tabs.includes(id))tabs.push(id);
   unread.delete(id);paintTabs();
   if(!selected)return;
   if(!drafts.has(id))drafts.set(id,{prompt:"",files:[]});
   const a=account(selected.account);
   el("parent").hidden=!selected.source;
   el("parent").title=chats.find(c=>c.id===selected.source)?.title||"";
   el("binding").textContent=[a?.alias,ctx.data.bots.find(b=>b.id===selected.bot)?.name,selected.model,modes[selected.mode],selected.closed?"Đã khóa":""].filter(Boolean).join(" · ");
   el("graph").parentElement.hidden=selected.mode!=="follow";
   el("graph").checked=graphChats.has(id);
   el("prompt").value=draft().prompt;el("search").value="";
   showFiles();display();await refresh();
  }
  async function load(id){
   const scope=ctx;
   const rows=await req("list");
   if(scope!==ctx||!dlg.open)return;
   chats=rows;
   el("list").innerHTML=chats.map(c=>`<button data-id="${esc(c.id)}"><i></i>${esc(c.title)}<small>${esc(account(c.account)?.alias)} · ${esc(c.model)}</small></button>`).join("");
   let saved;
   try{saved=JSON.parse(localStorage.getItem(tabKey()))}catch{}
   tabs=Array.isArray(saved?.tabs)?saved.tabs.filter(k=>chats.some(c=>c.id===k)):[];
   await choose(id||(tabs.includes(saved?.active)?saved.active:chats[0]?.id));
  }
  function models(){
   const b=ctx.data.bots.find(b=>b.id===el("bot").value);
   const a=b&&account(b.account);
   el("model").innerHTML=a?.health?.models.map(m=>opt(m,m)).join("")||"";
   if(a?.health?.models.includes(a.model))el("model").value=a.model;
   const grant=ctx.data.scopes.some(s=>s.project===ctx.project&&s.room===ctx.room&&s.bot===b?.id&&s.account===a?.id);
   el("mode").innerHTML=Object.entries(modes).filter(([k])=>grant||k==="private").map(([k,v])=>opt(k,v)).join("");
   el("create").disabled=!el("model").value;
   el("notice").textContent=!a?"Cần xác minh hồ sơ AI và thêm bot trong AI Hub.":grant?"Memo cố định dùng bản đã lưu khi tạo chat. Theo memo mới chỉ gửi thêm khi có thay đổi.":"Muốn dùng memo, hãy cấp quyền cho bot tại phòng này.";
  }
  async function send(){
   if(busy()||!selected||el("send").disabled)return;
   const id=selected.id,d=draft(),args={prompt:d.prompt,files:d.files,graph:selected.mode==="follow"&&graphChats.has(id),link:d.link||null};
   if(!args.prompt.trim())throw Error("Nhập tin nhắn trước khi gửi.");
   const origin=selected;
   if(jobs.size>=slots||[...jobs.values()].some(c=>c.account===origin.account))throw Error("Đã đạt giới hạn máy hoặc hồ sơ đang trả lời.");
   jobs.set(id,origin);paintTabs();display();
   const box=document.createElement("div");
   let poll;
   try{
    const preview=await req("preview",args);
    if(!dlg.open||id!==selected?.id)return;
    box.innerHTML=`<small>${esc(el("binding").textContent)} · ${preview.bytes} byte</small><pre></pre><p>Chỉ gửi nếu đã kiểm tra bí mật. Lịch sử trên Codex có thể tiếp tục chứa nội dung đã gửi. Dùng hạn mức thuê bao, chưa có trần token đầu ra.</p>`;
    box.querySelector("pre").textContent=preview.input;
    box.querySelector("pre").className="chat-preview";
    const api=preview.api;
    if(d.link)box.querySelector("small").textContent+=" · Gắn kết quả vào "+(d.link.kind==="repos"?"kho repo":d.link.kind==="review"?"review":"công việc");
    if(api)box.querySelector("p").textContent=`Claude API tính phí · ${api.price}. Gửi kèm tối đa 12 lượt gần nhất. Đã dùng hoặc giữ ${usd(api.used)} / ${usd(api.limit)}. Dự toán lượt này ${usd(api.reserve)} với trần ${api.output} token đầu ra. Chi phí thực tế có thể khác. Dừng hoặc mất mạng vẫn có thể bị tính phí.`;
    if(await ask(api?"Duyệt chi phí Claude API":"Duyệt nội dung gửi Codex",box,[["cancel","Quay lại"],["yes",api?"Duyệt và gửi "+usd(api.reserve):"Gửi",true]])!=="yes"||!dlg.open||id!==selected?.id)return;
    const payload={...args,digest:preview.digest,paidApproval:!!api};
    el("prompt").readOnly=true;el("pick").disabled=true;
    poll=setInterval(()=>{if(dlg.open&&selected?.id===id&&!["running","starting"].includes(messages.at(-1)?.status))act(refresh)()},550);
    const result=await req("send",payload);
    if(!dlg.open||selected?.id!==id)unread.set(id,result.status==="completed"?"✓ ":"! ");
    if(result.warning)toast(result.warning,true);
    if(result.status!=="failed"){
     drafts.set(id,{prompt:"",files:[]});
     if(selected?.id===id){el("prompt").value="";showFiles()}
    }
    if(result.reason)toast(origin.title+" · "+result.reason,true);
   }finally{
    clearInterval(poll);jobs.delete(id);paintTabs();
    if(dlg.open&&selected?.id===id){await refresh();if(selected?.id===id)display()}
   }
  }
  async function open(context){
   if(!dlg.isConnected)document.body.append(dlg);
   ctx=context;
   dlg.innerHTML=`<header><h2>${esc(ctx.title)}</h2><small data-chat="count"></small><label>Giới hạn máy <select data-chat="slots"><option value="1">1 lượt</option><option value="2">2 lượt</option></select></label><button data-chat="inbox">Hộp thư</button><button data-chat="close" aria-label="Đóng chat">×</button></header>
   <nav data-chat="tabs"></nav><aside><button data-chat="add">＋ Chat mới</button><div data-chat="list"></div></aside>
   <div data-chat="new" hidden><h2>Chat mới</h2>
   <label>Tiêu đề<input data-chat="title" maxlength="75" placeholder="Tên hội thoại"></label>
   <label>Tài khoản và bot<select data-chat="bot"></select></label>
   <label>Model<select data-chat="model"></select></label>
   <label>Bộ nhớ<select data-chat="mode"></select></label>
   <p data-chat="notice"></p><button class="primary" data-chat="create">Tạo chat</button></div>
   <div data-chat="conversation" hidden>
   <header><button data-chat="parent" hidden>↰ Chat gốc</button><strong data-chat="binding"></strong><label hidden title="Tự thêm quan hệ liên quan từ đồ thị đã lưu vào bản xem trước"><input type="checkbox" data-chat="graph">Graphify</label><input type="search" data-chat="search" placeholder="Tìm trong chat"></header>
   <div data-chat="messages"></div>
   <div data-chat="files"></div>
   <textarea data-chat="prompt" placeholder="Nhập tin nhắn…  Ctrl + Enter để xem trước"></textarea>
   <footer><button data-chat="fork" title="Bôi đen một đoạn tin nhắn để đưa vào gói">Tách nhánh / Bàn giao</button><button data-chat="pick">＋ Tệp văn bản</button><button data-chat="stop" hidden>Dừng</button><button class="primary" data-chat="send">Xem trước và gửi</button></footer></div>`;
   el("bot").innerHTML=ctx.data.bots.filter(b=>{const a=account(b.account);return a?.auth==="keyring"&&a.enabled&&a.checked}).sort((a,b)=>Number(account(b.account).preferred)-Number(account(a.account).preferred)).map(b=>opt(b.id,account(b.account).alias+" / "+b.name+(account(b.account).provider==="claude"?" · API tính phí":""))).join("");
   models();el("bot").onchange=models;
   el("tabs").onclick=act(e=>{
    const b=e.target.closest("button");if(!b)return;
    if(b.dataset.id)return choose(b.dataset.id);
    const id=b.dataset.x;tabs=tabs.filter(k=>k!==id);
    if(selected?.id===id)return choose(tabs.at(-1));
    paintTabs();
   });
   el("slots").onchange=act(async()=>{
    try{slots=await req("side_slots",{slots:+el("slots").value})}
    finally{el("slots").value=slots;paintTabs()}
   });
   el("inbox").onclick=act(()=>side.inbox());
   el("parent").onclick=act(()=>choose(selected.source));
   el("fork").onmousedown=e=>e.preventDefault();
   el("fork").onclick=act(()=>{
    const s=getSelection(),pane=el("messages");
    const text=s&&pane.contains(s.anchorNode)&&pane.contains(s.focusNode)?s.toString():"";
    return side.fork(selected,messages.at(-1),text);
   });
   el("close").onclick=()=>dlg.close();
   el("add").onclick=act(()=>{ctx.seed=null;return choose(null)});
   el("list").onclick=act(e=>{const b=e.target.closest("button");if(b){ctx.seed=null;return choose(b.dataset.id)}});
   el("create").onclick=act(async()=>{
    const b=ctx.data.bots.find(b=>b.id===el("bot").value);
    if(ctx.seed?.link?.bot&&ctx.seed.bot!==b?.id)throw Error("Chọn đúng bot đã giao hoặc tạo lại bản giao.");
    const id=await req("create",{bot:b.id,account:b.account,title:el("title").value.trim()||"Chat "+new Date().toLocaleString("vi-VN"),model:el("model").value,mode:el("mode").value});
    if(ctx.seed){drafts.set(id,{prompt:ctx.seed.prompt,files:[],link:ctx.seed.link});ctx.seed=null}
    el("title").value="";await load(id);
   });
   el("search").oninput=display;
   el("graph").onchange=()=>{if(el("graph").checked)graphChats.add(selected.id);else graphChats.delete(selected.id)};
   el("prompt").oninput=e=>{draft().prompt=e.target.value};
   el("prompt").onkeydown=e=>{if(e.ctrlKey&&e.key==="Enter"){e.preventDefault();el("send").click()}};
   el("files").onclick=e=>{if(!busy()&&e.target.dataset.remove!=null){draft().files.splice(+e.target.dataset.remove,1);showFiles()}};
   el("pick").onclick=act(async()=>{
    const d=draft();if(d.files.length>=3)throw Error("Tối đa 3 tệp.");
    const f=await req("pick");if(f&&dlg.open&&selected&&d===draft()&&d.files.length<3){d.files.push(f);showFiles()}
   });
   el("send").onclick=act(send);
   el("stop").onclick=act(()=>req("stop",{turn:messages.at(-1).id}));
   dlg.onclose=()=>{version++;clearTimeout(timer);for(const d of drafts.values())d.files=[]};
   dlg.showModal();slots=await req("side_slots");el("slots").value=slots;await load();
   if(ctx.seed){
    await choose(null);
    if(ctx.seed.bot){el("bot").value=ctx.seed.bot;models()}
    el("title").value=ctx.seed.title.slice(0,65);
    el("mode").value="private";
    toast("Chọn model và tạo chat để xem nháp. Chưa gửi dữ liệu.");
   }
  }
  return {open};
 }
};
