// Opt-in live acceptance check. Never invoked by the app or the automated tests.
"use strict";
const fs=require("node:fs"), path=require("node:path"), crypto=require("node:crypto");
const {spawn}=require("node:child_process"),{createInterface}=require("node:readline");
const live=[], root=path.join(process.env.LOCALAPPDATA,"WorkSpace-Spike0","trial-01");
const bin=path.join(process.env.APPDATA,"npm/node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe");
function check(ok,reason){if(!ok)throw Error(reason)}
function start(label){
 const home=path.join(root,"home-"+label);
 check(fs.existsSync(home)&&!fs.existsSync(path.join(home,"auth.json")),"profile unavailable");
 const dir=fs.mkdtempSync(path.join(root,"empty-"));
 const env={CODEX_HOME:home,OTEL_SDK_DISABLED:"true"};
 for(const k of "SystemRoot WINDIR USERPROFILE HOMEDRIVE HOMEPATH APPDATA LOCALAPPDATA TEMP TMP COMSPEC PROGRAMFILES PROGRAMDATA PATH PATHEXT SYSTEMDRIVE USERNAME USERDOMAIN".split(" "))if(process.env[k])env[k]=process.env[k];
 const args=["app-server","--listen","stdio://"];
 for(const setting of ['cli_auth_credentials_store="keyring"','features.apps=false','features.plugins=false','features.shell_tool=false','web_search=disabled','model_provider="openai"','sandbox_mode="read-only"','windows.sandbox="mxc"'])args.push("-c",setting);
 const child=spawn(bin,args,{env,cwd:dir,windowsHide:true,stdio:["pipe","pipe","ignore"]});
 const requests=new Map(),state={child,dir,label};
 live.push(state);
 let seq=0;
 const send=obj=>child.stdin.write(JSON.stringify(obj)+"\n");
 function stop(){
   for(const task of requests.values())task.reject(Error("runtime closed"));
   requests.clear();state.done?.();
 }
 child.once("exit",stop);child.once("error",stop);child.stdin.on("error",stop);
 createInterface({input:child.stdout}).on("line",line=>{
   let m;try{m=JSON.parse(line)}catch{return}
   if(m.method&&m.id!=null){state.tool=true;send({id:m.id,error:{code:-32601,message:"Not allowed"}});return}
   if(!m.method){const task=requests.get(m.id);if(!task)return;requests.delete(m.id);
     if(m.error)task.reject(Error("RPC failure"));else task.resolve(m.result);return}
   const p=m.params;if(!state.thread||p?.threadId!==state.thread)return;
   if(m.method==="turn/started"){state.start=Date.now();state.turn=p.turn.id}
   if(m.method==="item/started"&&!["userMessage","agentMessage","reasoning","contextCompaction"].includes(p.item.type))state.tool=true;
   if(m.method==="item/agentMessage/delta"&&p.turnId===state.turn)state.stream=true;
   if(m.method==="item/completed"&&p.item.type==="agentMessage"&&p.turnId===state.turn)state.match=p.item.text.trim()===state.word;
   if(m.method==="turn/completed"){state.end=Date.now();state.ok=p.turn.status==="completed"&&state.turn===p.turn.id;state.done?.()}
 });
 state.rpc=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;requests.set(id,{resolve,reject});send({id,method,params})});
 state.init=async()=>{
  await state.rpc("initialize",{clientInfo:{name:"workspace_studio_check",version:"0.1.0"}});
  send({method:"initialized"});
  const {account}=await state.rpc("account/read",{refreshToken:false});
  check(account?.type==="chatgpt"&&account.email,"no subscription login");
  const {rateLimits:q}=await state.rpc("account/rateLimits/read");
  check(q.primary?.usedPercent<100&&q.secondary?.usedPercent<100,"quota unavailable");
  const r=await state.rpc("thread/start",{ephemeral:true,cwd:dir,approvalPolicy:"never",sandbox:"read-only",developerInstructions:"Connectivity test only. Respond with the exact code requested. Do not use tools, files, or commands."});
  check(r.modelProvider==="openai"&&r.sandbox.type==="readOnly"&&r.approvalPolicy==="never","unexpected policy");
  state.thread=r.thread.id;
  return account.email.toLowerCase()
 };
 state.run=async()=>{
   check(!state.word,"one turn only");
   state.word="WS"+crypto.randomBytes(6).toString("hex");
   const finished=new Promise(resolve=>state.done=resolve);
   const r=await state.rpc("turn/start",{threadId:state.thread,input:[{type:"text",text:"Reply exactly "+state.word}]});
   await finished;
   return {label,start:state.start,end:state.end,valid:!!(state.ok&&state.turn===r.turn.id&&state.stream&&state.match&&!state.tool),tool:!!state.tool}
 };
 return state
}
async function main(){
 check(process.argv[2]==="--one-turn-per-profile","explicit opt-in required");
 const pair=["A","B"].map(start),ids=await Promise.all(pair.map(s=>s.init()));
 check(ids[0]!==ids[1]&&pair[0].thread!==pair[1].thread,"not distinct");
 const result=await Promise.all(pair.map(s=>s.run()));
 const overlap=Math.min(...result.map(r=>r.end))-Math.max(...result.map(r=>r.start));
 console.log(JSON.stringify({differentLogins:true,differentThreads:true,result,overlap}));
 check(overlap>0&&result.every(r=>r.valid),"acceptance not met")
}
const timer=setTimeout(()=>{for(const s of live)s.child.kill();process.exitCode=1},120000);
main().catch(()=>{console.error("Check incomplete. Attempts started:",live.filter(s=>s.word).length);process.exitCode=1}).finally(()=>{
 clearTimeout(timer);for(const {child,dir} of live){
 child.stdin.end();setTimeout(()=>{if(child.exitCode===null)child.kill()},1500).unref();
 child.once("close",()=>{try{fs.rmdirSync(dir)}catch{}})
 }
});
