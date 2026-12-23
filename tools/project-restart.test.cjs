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
 console.log("PASS mixed group restart, external ownership, failed stops, cancellation and stale targets")
})().catch(e=>{console.error(e);process.exitCode=1});
