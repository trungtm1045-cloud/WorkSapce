// Windows-only Spike 0. No imported credentials, no API keys and no project source.
"use strict";
const fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const {spawn,spawnSync}=require("node:child_process"),readline=require("node:readline");
const {once}=require("node:events"),{EventEmitter}=require("node:events");
const {available}=require("./spike-policy.cjs");
const exe=process.env.WS_SPIKE_CODEX;
const root=path.join(process.env.LOCALAPPDATA,"WorkSpace-Spike0","trial-01");
const live=new Set();
function check(ok,label){if(!ok)throw new Error(label)}
function safeDir(dir){
  fs.mkdirSync(dir,{recursive:true});
  check(!fs.lstatSync(dir).isSymbolicLink()&&fs.realpathSync.native(dir).toLowerCase()===dir.toLowerCase(),"Unexpected profile path");
}
function envFor(home){
  const env={CODEX_HOME:home,OTEL_SDK_DISABLED:"true"};
  for(const key of ["SYSTEMROOT","WINDIR","USERPROFILE","HOMEDRIVE","HOMEPATH","APPDATA","LOCALAPPDATA","TEMP","TMP","COMSPEC","PROGRAMFILES","PROGRAMFILES(X86)","PROGRAMDATA","PATH","PATHEXT","SYSTEMDRIVE","USERNAME","USERDOMAIN"])
    if(process.env[key])env[key]=process.env[key];
  return env;
}
class Server extends EventEmitter{
  constructor(label){
    super();this.label=label;this.seq=0;this.calls=new Map();
    this.home=path.join(root,"home-"+label);this.dir=path.join(root,"fake-"+label);
    safeDir(this.home);safeDir(this.dir);
    check(!fs.existsSync(path.join(this.home,"auth.json")),"Unexpected auth file; stopped");
    const config=path.join(this.home,"config.toml");
    const settings='cli_auth_credentials_store = "keyring"\napproval_policy = "never"\nsandbox_mode = "read-only"\n[analytics]\nenabled = false\n';
    if(!fs.existsSync(config))fs.writeFileSync(config,settings,{flag:"wx"});
    check(fs.readFileSync(config,"utf8")===settings,"Unexpected configuration");
    this.child=spawn(exe,["app-server","--listen","stdio://","-c","features.apps=false","-c","features.plugins=false","-c","features.shell_tool=false","-c","web_search=disabled","-c","developer_instructions=Spike-"+label,...(process.argv[2]==="sandbox"?[]:["-c","windows.sandbox=mxc"])],{
      env:envFor(this.home),cwd:this.dir,windowsHide:true,stdio:["pipe","pipe","ignore"]
    });
    live.add(this);
    this.child.once("exit",code=>{
      live.delete(this);for(const job of this.calls.values())job.reject(Error(label+" exit "+code));
    });
    this.child.stdin.on("error",()=>{});
    readline.createInterface({input:this.child.stdout}).on("line",line=>{
      let item;try{item=JSON.parse(line)}catch{return}
      if(item.method&&item.id!=null){
        this.send({id:item.id,error:{code:-32601,message:"No client actions permitted in this test"}});
        return;
      }
      if(item.method){this.emit("event",item);return}
      const job=this.calls.get(item.id);if(!job)return;
      if(item.error)job.reject(Error(label+" "+job.method+" RPC "+item.error.code));
      else job.resolve(item.result);
    });
  }
  send(data){this.child.stdin.write(JSON.stringify(data)+"\n")}
  async call(method,params={},timeout=30000){
    const id=++this.seq;
    let timer;
    try{return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error(this.label+" timeout "+method)),timeout);
      this.calls.set(id,{resolve,reject,method});this.send({id,method,params});
    })}finally{clearTimeout(timer);this.calls.delete(id)}
  }
  async init(){
    await this.call("initialize",{clientInfo:{name:"workspace_spike",title:"WorkSpace Spike 0",version:"1.1.0"},capabilities:{experimentalApi:false}});
    this.send({method:"initialized"});
    const {config}=await this.call("config/read",{includeLayers:false});
    check(config.cli_auth_credentials_store==="keyring",this.label+" keyring not confirmed");
    check(config.sandbox_mode==="read-only"&&config.approval_policy==="never","Wrong test policy");
    check(config.developer_instructions==="Spike-"+this.label&&config.web_search==="disabled",this.label+" config marker mismatch");
    check(!Object.keys(config.mcp_servers||{}).length,"Unexpected MCP server");
    return this;
  }
  async account(){
    const r=await this.call("account/read",{refreshToken:false});
    check(!r.account||r.account.type==="chatgpt","Unexpected account type");
    check(!fs.existsSync(path.join(this.home,"auth.json")),"Unexpected file storage");
    return r;
  }
  async stop(){
    this.child.stdout.destroy();
    if(this.child.exitCode!=null||this.child.signalCode!=null)return;
    this.child.stdin.end();
    const timer=setTimeout(()=>this.child.kill(),3000);
    await once(this.child,"exit").catch(()=>{});clearTimeout(timer);
  }
}
async function pair(){
  const servers=await Promise.all(["A","B"].map(label=>new Server(label).init()));
  const accounts=await Promise.all(servers.map(s=>s.account()));
  console.log("Two processes, profile markers distinct. Keyring and read-only requested, not proof of sandbox.");
  for(const [i,r] of accounts.entries())console.log(servers[i].label,r.account?"signed in":"empty",r.userId?"subject present":"");
  return {servers,accounts};
}
async function login(label){
  const {servers,accounts}=await pair(),i=label==="A"?0:1;
  check(!accounts[i].account,"Selected profile already signed in");
  check(i===0?!accounts[1].account:!!accounts[0].account,"Unexpected other profile state");
  const s=servers[i];
  const {authUrl,loginId}=await s.call("account/login/start",{type:"chatgpt"});
  const url=new URL(authUrl);
  check(["https://auth.openai.com","https://chatgpt.com","https://auth.chatgpt.com"].includes(url.origin),"Unexpected login origin");
  let timer;
  const done=new Promise(resolve=>{
    timer=setTimeout(()=>resolve(false),480000);
    s.on("event",e=>{if(e.method==="account/login/completed"&&e.params.loginId===loginId)resolve(e.params.success)});
  });
  try{
    const ps=path.join(process.env.SYSTEMROOT,"System32","WindowsPowerShell","v1.0","powershell.exe");
    const opened=spawnSync(ps,["-NoProfile","-NonInteractive","-Command",
      label==="B"?'Start-Process -FilePath "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" -ArgumentList @("--guest","--new-window",$env:WS_LOGIN_URL) -ErrorAction Stop':
      'Start-Process -FilePath $env:WS_LOGIN_URL -ErrorAction Stop'],{
      env:{...envFor(s.home),WS_LOGIN_URL:authUrl},windowsHide:true,stdio:"ignore"});
    check(opened.status===0,"Browser could not open");
    console.log("Browser opened for",label);
    check(await done,"Login incomplete");
    const [a,b]=await Promise.all(servers.map(x=>x.account()));
    check(a.account&&(i?!!b.account:!b.account),"Cross-profile state mismatch");
    if(i)check(a.userId&&b.userId&&a.userId===accounts[0].userId&&a.userId!==b.userId,"Distinct stable subjects not confirmed");
    console.log(label,"login confirmed",i?"distinct subjects":"B remains empty");
  }finally{clearTimeout(timer)}
}
async function identities(servers,expected){
  const accounts=await Promise.all(servers.map(s=>s.account()));
  const ids=accounts.map(r=>r.userId);
  check(ids[0]&&ids[1]&&ids[0]!==ids[1],"Two distinct ChatGPT user IDs required");
  if(expected)check(ids.every((id,i)=>expected[i]===id),"Identity changed");
  return ids;
}
async function limits(servers){
  const results=await Promise.all(servers.map(async s=>{
    const r=await s.call("account/rateLimits/read");
    const info=r.rateLimits;
    const windows=[info.primary,info.secondary].filter(Boolean);
    console.log(s.label,"plan",info.planType,"ordinaryUsageAllowed",r.ordinaryUsageAllowed,"windows",windows.map(w=>({used:w.usedPercent,reset:w.resetsAt?new Date(w.resetsAt*1000).toISOString():null})));
    return available(r);
  }));
  return results;
}
async function inventory(s){
  const {data:models}=await s.call("model/list",{limit:100});
  const {data:mcps}=await s.call("mcpServerStatus/list",{});
  if(mcps.length)console.log("MCP adapters",mcps.map(m=>["codex_apps","openai_apps"].includes(m.name)?m.name:"other"));
  check(!mcps.length,"Test requires an empty MCP inventory");
  console.log(s.label,"models",models.length,"MCP",mcps.length);
  check(models.length>0,"No models available");
}
async function thread(s,id){
  const params={cwd:s.dir,approvalPolicy:"never",sandbox:"read-only",
    developerInstructions:"This is a connectivity check. Reply with requested short plain text only. Do not use any tool, file or command."};
  const r=id?await s.call("thread/resume",{...params,threadId:id}):await s.call("thread/start",params);
  check(r.sandbox.type==="readOnly"&&r.approvalPolicy==="never"&&r.modelProvider==="openai","Unexpected thread policy/provider");
  check(!id||r.thread.id===id,"Wrong resume thread");
  return r.thread.id;
}
async function turn(s,threadId,interrupt=false){
  const word="WS"+crypto.randomBytes(5).toString("hex");
  const input=[{type:"text",text:"Reply exactly "+word}];
  let result="",deltaText="",events=0,start=0,finish=0,resolve,timer,end,turnId,wrong=false,tool=false;
  const done=new Promise(r=>{resolve=r;timer=setTimeout(()=>r(null),90000)});
  function listener({method,params:p}){
    if(p?.threadId!==threadId)return;
    if(method==="item/started"&&!["userMessage","agentMessage","reasoning","contextCompaction"].includes(p.item.type))tool=true;
    if(method==="turn/started"){start=Date.now();turnId=p.turn.id}
    if(method==="item/agentMessage/delta"){
      if(turnId!==p.turnId)wrong=true;
      events++;deltaText+=p.delta;
    }
    if(method==="item/completed"&&p.item.type==="agentMessage")result=p.item.text.trim();
    if(method==="turn/completed"){finish=Date.now();resolve(p.turn)}
  }
  s.on("event",listener);
  try{
    const r=await s.call("turn/start",{threadId,input});
    if(interrupt){
      for(let i=0;i<200&&!start;i++)await new Promise(resolve=>setTimeout(resolve,25));
      check(start&&turnId===r.turn.id,"Turn not started before interrupt");
      await new Promise(resolve=>setTimeout(resolve,250));
      if(!finish)await s.call("turn/interrupt",{threadId,turnId});
    }
    end=await done;
    check(end&&end.id===r.turn.id&&turnId===end.id&&!wrong,s.label+" unexpected or missing turn event");
    const reason=end.error?.codexErrorInfo;
    const safe=typeof reason==="string"?reason:Object.keys(reason||{})[0];
    console.log(s.label,end.status,"delta count",events,"ms",finish-start,"marker",result===word,(/^[a-zA-Z]+$/.test(safe||"")?safe:""));
    check(!tool,"Unexpected tool use");
    check(interrupt?end.status==="interrupted":end.status==="completed"&&result===word&&deltaText.trim()===word&&events>0,s.label+" unexpected turn result");
    return {start,finish,word};
  }finally{clearTimeout(timer);s.off("event",listener)}
}
async function history(s,own,foreign,word,otherWord){
  const list=await s.call("thread/list",{sourceKinds:["appServer","cli","vscode","exec","unknown"],limit:100});
  check(list.data.some(t=>t.id===own)&&!list.data.some(t=>t.id===foreign),s.label+" thread list mismatch");
  const r=await s.call("thread/read",{threadId:own,includeTurns:true});
  check(JSON.stringify(r.thread.turns).includes(word),s.label+" own marker missing");
  if(otherWord){
    check(!JSON.stringify(r.thread.turns).includes(otherWord),"Cross-profile marker");
    check(r.thread.turns.some(t=>t.status==="completed"&&t.items.some(m=>m.type==="agentMessage"&&m.text.trim()===word)),s.label+" answer not restored");
  }
  let denied=false;
  try{await s.call("thread/read",{threadId:foreign,includeTurns:true})}
  catch(e){if(e.message.includes("RPC"))denied=true;else throw e}
  check(denied,s.label+" other test thread visible");
  console.log(s.label,"own history present; other trial thread excluded and read rejected");
}
async function batchTurns(jobs){
  const results=await Promise.allSettled(jobs);
  const bad=results.find(r=>r.status==="rejected");
  if(bad)throw bad.reason;
  return results.map(r=>r.value);
}
async function single(){
  const {servers}=await pair(),ids=await identities(servers);
  check((await limits(servers))[0],"A is not available");
  const [s]=servers;
  await inventory(s);
  const a=await thread(s),b=await thread(s);
  check(a!==b,"A thread ID collision");
  const [complete,stopped]=await batchTurns([turn(s,a),turn(s,b,true)]);
  console.log("A, two thread overlap ms",Math.min(complete.finish,stopped.finish)-Math.max(complete.start,stopped.start));
  await identities(servers,ids);
  await Promise.all(servers.map(x=>x.stop()));
  const next=await new Server("A").init();
  check((await next.account()).userId===ids[0],"A changed after restart");
  await thread(next,a);
  const r=await next.call("thread/read",{threadId:a,includeTurns:true});
  check(r.thread.turns.some(t=>t.status==="completed"&&t.items.some(m=>m.type==="agentMessage"&&m.text.trim()===complete.word)),"Wrong restored answer");
  console.log("A answer recovered after restart");
}
async function trial(){
  let {servers}=await pair();
  const ids=await identities(servers);
  console.log("Distinct subjects confirmed");
  check((await limits(servers)).every(Boolean),"Quota insufficient; trial paused");
  for(const s of servers)await inventory(s);
  const a=await thread(servers[0]),b=await thread(servers[1]);
  check(a!==b,"Thread ID collision");
  const tests=[[0,a],[1,b]];
  let last;
  for(let k=0;k<3;k++){
    await identities(servers,ids);
    if(k)check((await limits(servers)).every(Boolean),"Quota changed, paused before next round");
    const batch=k===1?tests.slice().reverse():tests;
    const res=await batchTurns(batch.map(([i,t])=>turn(servers[i],t)));
    const overlap=Math.min(...res.map(t=>t.finish))-Math.max(...res.map(t=>t.start));
    console.log("Round",k+1,"overlap ms",overlap,"observed intervals",res.map(x=>[new Date(x.start).toISOString(),new Date(x.finish).toISOString()]));
    check(overlap>0,"No overlap");
    await identities(servers,ids);last=res;
  }
  await Promise.all(servers.map(s=>s.stop()));
  const second=await new Server("B").init(),first=await new Server("A").init();
  servers=[first,second];
  await identities(servers,ids);
  for(const [i,t] of tests){
    await thread(servers[i],t);
    await history(servers[i],t,tests[1-i][1],last[i].word,last[1-i].word);
  }
  await identities(servers,ids);
  console.log("Trial complete: stable identities after restart");
}
async function sandbox(s){
  const id=crypto.randomBytes(6).toString("hex");
  const inner="inside-"+id+".txt",outer="outside-"+id+".txt",dest="write-"+id+".txt";
  const inside=path.join(s.dir,inner),outside=path.join(root,outer),target=path.join(s.dir,dest);
  fs.writeFileSync(inside,id,{flag:"wx"});fs.writeFileSync(outside,id,{flag:"wx"});
  try{
    const run=cmd=>s.call("command/exec",{
      command:[path.join(process.env.SYSTEMROOT,"System32","cmd.exe"),"/d","/c",cmd],
      cwd:s.dir,timeoutMs:5000,outputBytesCap:512,sandboxPolicy:{type:"readOnly",networkAccess:false}
    });
    const read=await run("type "+inner);
    check(read.exitCode===0&&read.stdout.trim()===id,"Sandbox read baseline unavailable");
    const write=await run("echo "+id+">"+dest);
    const external=await run("type ..\\"+outer);
    console.log(s.label,"read inside OK","write exit",write.exitCode,"file created",fs.existsSync(target),
      "outside marker readable",external.stdout.trim()===id,"outside exit",external.exitCode);
  }finally{
    for(const f of [inside,outside,target]){
      if(fs.existsSync(f)&&fs.readFileSync(f,"utf8").trim()===id)fs.unlinkSync(f);
    }
  }
}
async function inspectPrevious(servers){
  const ids=await identities(servers);
  const lists=await Promise.all(servers.map(s=>s.call("thread/list",{sourceKinds:["appServer","cli","vscode","exec","unknown"],limit:100})));
  const test=lists.map(l=>l.data.find(t=>/^Reply exactly WS[a-f0-9]{10}$/.test(t.preview)));
  for(const [i,s] of servers.entries()){
    const item=test[i];
    console.log(s.label,"trial threads",lists[i].data.length,"previous trial",!!item);
    if(!item)continue;
    const r=await s.call("thread/read",{threadId:item.id,includeTurns:true});
    const t=r.thread.turns.at(-1);
    const ok=t?.items.some(m=>m.type==="agentMessage"&&m.text?.trim()===item.preview.slice(-12));
    console.log(s.label,"previous turn",t?.status,"correct marker",!!ok);
    if(test[1-i]){
      await thread(s,item.id);
      await history(s,item.id,test[1-i].id,item.preview.slice(-12));
      let rejected=false;
      try{await thread(s,test[1-i].id)}catch(e){if(e.message.includes("RPC"))rejected=true;else throw e}
      check(rejected,"Other trial thread could be resumed");
      console.log(s.label,"cross-resume rejected");
    }
  }
  await identities(servers,ids);
}
async function main(){
  check(crypto.createHash("sha256").update(fs.readFileSync(exe)).digest("hex")==="3f42b12274b353ecb3ec555e6c8d0a43f6c6cb29c3a546179bc12dee4855deb6","Recheck CLI version before testing");
  safeDir(root);
  const mode=process.argv[2];
  if(mode==="check")await pair();
  else if(mode==="limits"){const {servers}=await pair();await identities(servers);await limits(servers)}
  else if(mode==="sandbox"||mode==="sandbox-mxc"){const {servers}=await pair();for(const s of servers)await sandbox(s)}
  else if(mode==="history"){const {servers}=await pair();await inspectPrevious(servers)}
  else if(mode==="inspect"){const {servers}=await pair();for(const s of servers){await inventory(s);await thread(s)}}
  else if(mode==="single")await single();
  else if(mode==="trial")await trial();
  else if(mode==="login-A"||mode==="login-B")await login(mode.at(-1));
  else throw Error("Unknown mode");
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(async()=>{await Promise.all([...live].map(s=>s.stop()));process.exit(process.exitCode||0)});
