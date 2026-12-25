// Exercise the actual restart handlers without stopping any Windows process.
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=fs.readFileSync(path.resolve(__dirname,"../ui/app.js"),"utf8");
function section(from,to){
 const i=code.indexOf(from),j=code.indexOf(to,i);
 assert.ok(i>=0&&j>i,from);return code.slice(i,j);
}
function fixture(){
 const projects=new Map(),events=[],dialogs=[];
 function project(id,type="external"){
   const p={id,name:id,path:id,st:type==="off"?"stopped":"running",external:type==="external",met:{pid:100+projects.size},startedAt:200,ports:[443],gen:1,waiters:new Set(),runCommand:"dotnet run"};
   projects.set(id,p);return p
 }
 const ctx=vm.createContext({prefs:{parallel:2},projects,events,dialogs,activeBuild:null,batchBusy:false,toolsKnown:true,
   setTimeout,clearTimeout,blankMetric:()=>({pid:null}),stateChanged(){},schedulePoll(){},putLog(){},
   extra:{record(){},get:()=>({})},portOf:()=>0,toast:()=>{},wsT:t=>t,errorText:e=>e.message,
   lacks:p=>p.missing,needed:()=>"dotnet",busy:p=>["running","starting"].includes(p.st),
   ask:async(title,body)=>{dialogs.push(body);return "yes"},
   call:async(op,args)=>{
     events.push([op,args.id,args.pid,args.startedAt]);
     if(op==="stop_project")ctx.onExit({id:args.id,code:0});
     if(args.id==="bad")throw Error("denied");
     if(op==="start_project")return {pid:700};
   }
 });
 vm.runInContext(section("async function pool(","// Một dialog")+section("async function start(p,","async function stopMany(")+section("async function stopTarget(","function groupProjects()"),ctx);
 return {ctx,project,events,dialogs}
}
(async()=>{
 for(const type of ["external","managed","off"]){
  for(const success of [false,true]){
   const {ctx,project,events}=fixture(),p=project("iis",type);
   Object.assign(ctx,{buildCommand:()=>"msbuild /t:Rebuild",openInspectorTab(){},executeBuild:async(_,index)=>{events.push(["build",index]);return success}});
   await ctx.restartGroup([p],false,"msbuild /t:Rebuild");
   assert.deepEqual(events.map(x=>x[0]),[...(type==="off"?[]:[type==="external"?"stop_external":"stop_project"]),"build",...(success?["start_project"]:[])]);
   assert.equal(events.find(x=>x[0]==="build")[1],1)
  }
 }
 {
  const {ctx,project}=fixture(),p=project("iis","off"),alerts=[],logs=[];
  let code=500;
  Object.assign(ctx,{act:f=>f,toast:m=>alerts.push(m),putLog:e=>logs.push(e.line),elapsed:()=>10,call:async()=>[code,"DevExpress.Data.v14.2"]});
  Object.assign(p,{st:"starting",iisErrors:0});
  vm.runInContext(section("function isIis(","function schedulePoll("),ctx);
  async function probe(){p.retryAt=0;ctx.checkIis(p);await new Promise(r=>setImmediate(r))}
  await probe();await probe();assert.equal(alerts.length,0);
  await probe();assert.ok(p.iisFailed);assert.match(logs[0],/DevExpress/);assert.equal(alerts.length,1);
  code=200;await probe();assert.ok(p.httpReady);
  p.iisFailed=false;ctx.elapsed=()=>61;code=404;
  await probe();await probe();assert.equal(alerts.length,2)
 }
 for(const choice of ["build","cancel","skip"]){
  const {ctx,project,events}=fixture(),p=project("iis","off");
  Object.assign(p,{stack:"dotnet",runCommand:"iisexpress"});
  const call=ctx.call;
  Object.assign(ctx,{demo:false,isIis:()=>true,call:(op,args)=>op==="project_defaults"?{missingBin:true}:call(op,args),ask:async()=>choice,
   buildCommand:()=>"build",openInspectorTab(){},executeBuild:async()=>{events.push(["build"]);return true}});
  await ctx.start(p);
  assert.deepEqual(events.map(e=>e[0]),choice==="cancel"?[]:choice==="skip"?["start_project"]:["build","start_project"])
 }
 {
 const {ctx,project,events,dialogs}=fixture();
 const ext=project("outside"),inside=project("inside","managed"),off=project("off","off"),bad=project("bad"),missing=project("missing");
 missing.missing=true;
 await ctx.restartGroup([ext,inside,ext,off,bad,missing]);
 assert.equal(dialogs.length,1);assert.match(dialogs[0],/PID 100/);
 assert.deepEqual(events[0],["stop_external","outside",100,200]);
 assert.deepEqual(events.filter(e=>e[0]==="start_project").map(e=>e[1]).sort(),["inside","off","outside"]);
 assert.equal(ext.external,false);assert.equal(ext.met.pid,700);assert.equal(bad.external,true);
 assert.equal(ctx.batchBusy,false)
 }
 for(const cause of ["cancel","pid","time","command","busy","build","removed"]){
 const {ctx,project,events}=fixture(),p=project("app");
 ctx.ask=async()=>{
   if(cause==="cancel")return "cancel";
   if(cause==="pid")p.met.pid++;
   if(cause==="time")p.startedAt++;
   if(cause==="command")p.runCommand="changed";
   if(cause==="busy")p.commandBusy=true;
   if(cause==="build")ctx.activeBuild=p;
   if(cause==="removed")ctx.projects.delete(p.id);
   return "yes"
 };
 await ctx.restart(p);assert.equal(events.length,0,cause)
 }
 {
  const {ctx,project}=fixture(),a=project("app","off"),b=project("skip","off"),c=project("other","off"),calls=[];
  const packages=new Map([a,b,c].map(p=>[p.path,{path:p.path,install:p===a?"pnpm install":"npm install",missingPackages:["vue"]}]));
  const inputs=[];
  Object.assign(ctx,{openInspectorTab(){},document:{createElement(tag){const node={append(){}};if(tag==="input")inputs.push(node);return node}},
    executeBuild:async(p,i,cmd)=>calls.push([p.id,i,cmd]),ask:async()=>{inputs[1].checked=false;return "install"}});
  vm.runInContext(section("async function offerInstalls(","const buildNames="),ctx);
  await ctx.offerInstalls([a,b,c],packages);
  assert.deepEqual(calls,[["app",3,"pnpm install"],["other",3,"npm install"]]);
  ctx.ask=async()=>"cancel";await ctx.offerInstalls([a],packages);assert.equal(calls.length,2)
 }
 console.log("PASS IIS readiness, preflight, rebuild, FE install selection, mixed restart and stale targets")
})().catch(e=>{console.error(e);process.exitCode=1});
