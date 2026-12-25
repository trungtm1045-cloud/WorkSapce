// file:// only. No pass-through to IPC, provider pages or persisted Studio profiles.
window.createStudioPreview=()=>{
 const preset=location.hash.split("/")[1]||"normal", empty=preset==="empty";
 const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const options={auth:"ok",chat:"ok",web:"ok"};
 const projects=new Map(["WorkSpace","Portal","Analytics","Mobile"].map(name=>[name,{name,path:"D:\\Demo\\"+name}]));
 const folders=[...projects.values()].map(p=>p.path),[a,b]=folders;
 const accounts=empty?[]:["A","B","G","HA"];
 const connected=new Set(preset==="offline"?[]:accounts);
 const cache=new Map([["studio.desk.v3",JSON.stringify({accountRegistryVersion:1,accounts,profile:"A",
  folders:empty?[]:[a,b],pin:a,links:{one:a,two:b},design:{[a]:{symbol:"folder",color:"#4594fa"},[b]:{symbol:"folder",color:"#33bf78"}}})]]);
 const storage={getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v)};
 const models=p=>p.startsWith("G")?["Low","Medium","High","XHigh"].map(x=>({id:"gemini-"+x,name:"Gemini Helium ("+x+")"})):
 ["GPT-5","GPT-5 mini"].map(name=>({id:name,name,efforts:["low","medium","high","xhigh"].map(reasoningEffort=>({reasoningEffort}))}));
 const sessions=[],turns=[];
 function add(id,title,profile,model="",effort=""){
  const c={id,title,profile,model,effort,count:0,measured:0,tokens:0,note:"",pending:""};
  sessions.push(c);return c
 }
 function complete(c,t){
  const input=240+t.text.length,output=58;
  Object.assign(t,{state:"completed",usage:{model:c.model||models(c.profile)[0].name,input,output},tokens:input+output,pico:String((input+output*4)*1000000)});
  c.tokens+=t.tokens;c.measured++
 }
 if(!empty){
  for(const [id,title,p,text,reply] of [
   ["one","WorkSpace · AI Studio","A","Review AI Studio","✓ Agent → Dot / Spark / Duet\n✓ Bot Chat → GPT, Gemini, Claude, Grok, DeepSeek, Muse\n✓ WorkSpace → UI / IPC / WebView2"],
   ["two","Portal · API / Database / SQL / Transaction / Rollback","G","GET /projects","200 OK\n[ { \"name\": \"Portal\" } ]"],
   ["three","README.md","B","README.md","# WorkSpace\n\n- Projects\n- AI Studio\n- PhoneLink"]]){
   const c=add(id,title,p),t={session:id,id:"t"+id,text,reply,profile:p};
   if(id==="one")c.note="WorkSpace · AI Studio · vi / en / zh / ja";
   c.count++;turns.push(t);complete(c,t)
  }
  if(["paused","uncertain","scheduled","queued"].includes(preset)){
   turns.push({id:"pending",session:"one",profile:"A",state:preset,text:"Review README.md",reply:""});sessions[0].count++
  }
 }
 let toast=()=>{},activeBot,folder=0;
 const answers=new Map();
 async function call(cmd,args={}){
  if(cmd==="pick_folder")return "D:\\Demo\\Sample-"+(++folder);
  if(cmd==="open_external")return toast(wsT("Mô phỏng")+" · "+args.target);
  if(cmd==="studio_web"){
   if(["back","forward","reload"].includes(args.op))activeBot?.(args.op);
   return
  }
  if(cmd!=="studio_task")throw Error(cmd);
  const p=args.payload,k=p.profile,c=sessions.find(x=>x.id===p.session),t=turns.find(x=>x.id===p.id);
  switch(p.op){
   case "providerIcon":return null;
   case "refreshPrices":return false;
   case "profileInfo":return {status:connected.has(k)?"local":accounts.includes(k)?"signedOut":"uninitialized",
    windows:k.startsWith("H")?[]:[...(k.startsWith("G")?[]:[{minutes:300,used:k==="B"?95:18,reset:Date.now()/1000+3700}]),{minutes:10080,used:56,reset:Date.now()/1000+174000}]};
   case "loginEmpty":case "logoutProfile":{
    const mode=options.auth;await delay(mode==="slow"?5000:1400);
    if(!["ok","slow"].includes(mode))throw Error(mode);
    if(p.op==="loginEmpty"){connected.add(k);if(!accounts.includes(k))accounts.push(k)}
    else if(k==="G"){for(const id of connected)if(id.startsWith("G"))connected.delete(id)}
    else connected.delete(k);
    return true
   }
   case "models":return models(k);
   case "pickText":return {name:"example.js",folder:a,text:"export const sum = (a, b) => a + b;"};
   case "create":add(p.id,p.title,k,p.model,p.effort);sessions.unshift(sessions.pop());break;
   case "delete":
    for(const list of [sessions,turns])for(let i=list.length-1;i>=0;i--)if((list===sessions?list[i].id:list[i].session)===p.id){answers.delete(list[i].id);list.splice(i,1)}
    break;
   case "switchProfile":Object.assign(c,{profile:k,pending:p.context,model:"",effort:""});break;
   case "saveMemo":Object.assign(c,{note:p.note,pending:p.pending});break;
   case "setModel":Object.assign(c,{model:p.model,effort:p.effort});break;
   case "submit":{
    const state=connected.has(c.profile)?options.chat==="ok"?"running":options.chat:"signedOut";
    turns.push({id:p.id,profile:c.profile,session:c.id,text:p.text,reply:"",state});
    answers.set(p.id,wsT("Phản hồi mô phỏng")+" · "+(c.model||models(c.profile)[0].name)+"\n"+p.text.slice(0,250)+(c.note?"\n\nMemo · "+c.note:""));
    c.count++;c.pending="";break
   }
   case "delta":{
    if(t?.state!=="running")return null;
    const rest=(answers.get(t.id)||"").slice(t.reply.length);
    if(!rest){complete(c,t);answers.delete(t.id);return null}
    const text=Array.from(rest).slice(0,3).join("");t.reply+=text;
    return {text,offset:p.offset+new TextEncoder().encode(text).length}
   }
   case "cancel":t.state="cancelled";answers.delete(t.id);break;
   case "ack":t.state="reviewed";break;
   case "continue":t.state="running";answers.set(t.id,wsT("Phản hồi mô phỏng"));break;
   case "list":break;
   default:throw Error(p.op)
  }
  return structuredClone({sessions,turns:turns.filter(x=>x.session===p.session),note:c?.note||"",pending:c?.pending||""})
 }
 const el=(parent,tag,label="")=>{const node=document.createElement(tag);node.textContent=label;parent.append(node);return node};
 function button(parent,label,click){
  const b=el(parent,"button",wsT(label));b.type="button";b.onclick=click;return b
 }
 const bots=new Map();
 function bot(v,box,status){
  if(!bots.has(v.key))bots.set(v.key,{online:false,messages:[],draft:"",page:0});
  const data=bots.get(v.key);
  function draw(op){
   if(op==="back")data.page=0;
   if(op==="forward"&&data.online)data.page=1;
   box.replaceChildren();
   status.textContent=wsT("Mô phỏng ngoại tuyến");
   const panel=el(box,"section");panel.className="sampleBot";
   el(panel,"small",wsT("Mô phỏng")+" · "+new URL(v.url).hostname);
   el(panel,"h2",v.name);
   if(options.web!=="ok"){
    el(panel,"p",wsT(options.web==="blocked"?"Đã chặn chuyển hướng":"Không mở được trang nhúng"));
    button(panel,"Thử lại",()=>{options.web="ok";draw()});return
   }
   if(!data.online||!data.page){
    button(panel,data.online?"Tiếp tục":"Đăng nhập mô phỏng",()=>{data.online=true;data.page=1;draw()});return
   }
   button(panel,"Đăng xuất",()=>{data.online=false;data.draft="";draw()});
   const log=el(panel,"div");log.className="sampleLog";
   for(const text of data.messages)el(log,"p",text);
   const form=el(panel,"form"),input=el(form,"input");
   input.placeholder=wsT("Tin nhắn mẫu");input.value=data.draft;input.oninput=()=>data.draft=input.value;
   el(form,"button",wsT("Gửi")).type="submit";
   form.onsubmit=e=>{e.preventDefault();if(!input.value.trim())return;data.messages.push(input.value,v.name+" · "+wsT("Phản hồi mô phỏng"));data.draft="";draw();panel.querySelector("input").focus()};
   log.scrollTop=log.scrollHeight
  }
  activeBot=draw;draw()
 }
 function browser(nodes){
  let index=0;const pages=["localhost:7019"];
  const show=()=>{nodes.browser.replaceChildren();const card=el(nodes.browser,"section");card.className="sampleBot";
   el(card,"small",wsT("Mô phỏng ngoại tuyến"));el(card,"h3",pages[index]);el(card,"p","GET /projects  ·  200 OK");el(card,"pre",'[ "WorkSpace", "Portal" ]')};
  nodes.address.onsubmit=e=>{e.preventDefault();pages.splice(++index,Infinity,nodes.url.value);show()};
  nodes.address.onclick=e=>{const key=e.target.dataset.web;if(!key)return;
   index=Math.max(0,Math.min(pages.length-1,index+(key==="back"?-1:key==="forward"?1:0)));nodes.url.value=pages[index];show()};
  return {show,resize(){},close(){}}
 }
 function mount(root,notify){
  toast=notify;
  el(root,"style",`
   #previewCases{color:var(--gold);border:1px solid var(--line);font-size:12px;justify-content:center;margin:3px 0}
   #previewPanel label{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:14px 0}
   #previewPanel select{width:56%;padding:8px;background:var(--panel);color:inherit;border:1px solid var(--line);border-radius:9px}
   #previewPanel p,.sampleBot small{color:var(--muted)}
   #previewPanel footer,.sampleBot form{display:flex;gap:8px;justify-content:flex-end}
   #previewPanel button,.sampleBot button{border:1px solid var(--line);padding:8px 14px;background:var(--active)}
   #webBotBox:has(.sampleBot){grid-template-rows:minmax(0,1fr);grid-template-columns:minmax(0,1fr)}
   .sampleBot{width:min(520px,94%);padding:20px;max-height:96%;overflow:auto;overflow-wrap:anywhere}
   .sampleBot input{flex:1;min-width:0;padding:10px;border:1px solid var(--line);border-radius:10px}
   .sampleLog{max-height:35vh;overflow:auto;margin:14px 0}.sampleLog p:nth-child(odd){background:var(--active);border-radius:12px;padding:10px}
  `);
  const panel=el(root,"dialog");panel.id="previewPanel";
  const open=button(root.getElementById("sidebar"),"Mô phỏng",()=>panel.showModal());open.id="previewCases";
  root.querySelector(".studioSideHead").after(open);
  el(panel,"b",wsT("Mô phỏng ngoại tuyến"));
  el(panel,"p",wsT("Chỉ dùng dữ liệu mẫu. Tải lại trang sẽ đặt lại phiên thử."));
  function select(id,title,items,value){
   const label=el(panel,"label",wsT(title)),node=el(label,"select");node.id="sample-"+id;
   for(const [key,name] of Object.entries(items))el(node,"option",wsT(name)).value=key;
   node.value=value;return node
  }
  const start=select("preset","Dữ liệu ban đầu",{normal:"Đã kết nối",empty:"Trống",offline:"Chưa đăng nhập",paused:"Đã tạm dừng",uncertain:"Cần xác minh",queued:"Đang xếp hàng",scheduled:"Đã lên lịch"},preset);
  const fields={
   auth:select("auth","Đăng nhập / Đăng xuất",{ok:"Thành công",slow:"5 s",timeout:"Hết thời gian đăng nhập",missing:"Chưa cài CLI",identity:"Không xác minh được danh tính",permission:"Không đủ quyền",busy:"Đang chờ đăng nhập",accountType:"Loại tài khoản không được hỗ trợ"},"ok"),
   chat:select("chat","Agent",{ok:"Thành công",paused:"Đã tạm dừng",uncertain:"Cần xác minh",quota:"Cần kiểm tra hạn mức",permission:"Đã chặn yêu cầu quyền",timeout:"Hết thời gian kiểm tra",signedOut:"Chưa đăng nhập",queued:"Đang xếp hàng"},"ok"),
   web:select("web","Bot Chat",{ok:"Thành công",blocked:"Đã chặn chuyển hướng",error:"Không mở được trang nhúng"},"ok")
  };
  const footer=el(panel,"footer");
  function restart(mode){location.hash="studio-preview/"+mode;location.reload()}
  button(footer,"Đặt lại",()=>restart("normal"));
  button(footer,"Đóng",()=>panel.close());
  button(footer,"Áp dụng",()=>{
   if(start.value!==preset)return restart(start.value);
   for(const [key,node] of Object.entries(fields))options[key]=node.value;
   panel.close();activeBot?.("reload");notify(wsT("Mô phỏng ngoại tuyến"))
  });
  panel.onclose=()=>{start.value=preset;for(const [key,node] of Object.entries(fields)){node.value=options[key];node.disabled=false}};
  start.onchange=()=>{for(const node of Object.values(fields))node.disabled=start.value!==preset}
 }
 return {mount,projects,storage,call,bot,browser}
};
