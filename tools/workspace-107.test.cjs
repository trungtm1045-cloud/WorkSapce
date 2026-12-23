require("../ui/locales/vi.js");require("../ui/locales/en.js");require("../ui/core/i18n.js");
"use strict";
const assert=require("node:assert/strict"),test=require("node:test");
global.window=global;
require("../ui/support.js");require("../ui/request-book.js");require("../ui/features/projects/project-tools.js");
test("cURL · text only, preview and quoting",()=>{
 const r=RequestBook.parse("curl -X POST 'https://example.invalid/v1?q=a' -H 'X-Foo: abc' --data-raw '{\"text\":\"xin chào\"}'");
 for(const shell of ["Bash","PowerShell","CMD"])assert.deepEqual(RequestBook.parse(RequestBook.format(r,shell)),r);
 assert.throws(()=>RequestBook.parse("curl https://example.invalid --data @config"));
 assert.throws(()=>RequestBook.parse("curl https://example.invalid ; other"));
 assert.throws(()=>RequestBook.parse("curl file:///abc"));
 assert.equal(RequestBook.parse("curl.exe ^\r\n  -H ^\"A: a^\" ^\"https://example.invalid/x^\"").method,"GET");
});
test("request history excludes credentials and bodies",()=>{
 const r={method:"POST",url:"https://example.invalid/path?q=demo&token=hidden",body:'{"secret":"hidden","name":"demo"}',headers:"Authorization: hidden\nCookie: hidden\nX-Key: hidden\nAccept: application/json"};
 assert.ok(!JSON.stringify(RequestBook.clean(r)).includes("hidden"));
 assert.deepEqual(RequestBook.clean(r,true),{method:"POST",url:"https://example.invalid/path",body:"",headers:""});
});
test("cron · timezone, calendar, Quartz",()=>{
 const time=Date.parse("2026-01-31T23:59:59Z");
 assert.deepEqual(Support.upcoming("*/15 * * * *",false,2,420,time),["2026-02-01 07:00:00","2026-02-01 07:15:00"]);
 assert.deepEqual(Support.upcoming("0 0 12 L * ?",true,1,0,time),["2026-02-28 12:00:00"]);
 assert.deepEqual(Support.upcoming("0 0 8 ? FEB MON#2",true,1,0,time),["2026-02-09 08:00:00"]);
 assert.throws(()=>Support.upcoming("*/0 * * * *",false,1,0,time));
});
test("diff · unchanged, added, deleted and ignored space",()=>{
 const d=Support.diff("1\n2\n3","1\nx\n2\n3");
 assert.deepEqual(d[1],[undefined,"x",true]);
 assert.equal(Support.diff("a ","a",s=>s.trim())[0][2],false);
 assert.throws(()=>Support.diff("\n".repeat(3000),"\n".repeat(3000)));
});
test("JWT · decode locally",()=>{
 const enc=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
 const r=Support.jwt("Bearer "+enc({alg:"HS256"})+"."+enc({name:"Thử"})+".abc");
 assert.equal(r[1].name,"Thử");assert.throws(()=>Support.jwt("bad"));
});
test("dependency cycle rejected before launch",async()=>{
 const projects=new Map([["A",{id:"A",path:"a"}],["B",{id:"B",path:"b"}]]);
 const saved={"p:a":{deps:["B"]},"p:b":{deps:["A"]}};
 const interval=global.setInterval;global.setInterval=()=>{};
 try{
  const extra=projectTools({readLocal:()=>saved,projects});
  await assert.rejects(extra.run([...projects.values()]),/Vòng phụ thuộc/);
 }finally{global.setInterval=interval}
});

test("smart group waits for HTTP success and never launches a blocked branch",async()=>{
 const interval=global.setInterval;global.setInterval=()=>{};
 global.document={createElement:()=>({firstChild:{},querySelector:()=>({value:"2",checked:true})})};
 try{
  for(const fail of [false,true]){
   const projects=new Map(["web","api","root","other"].map(id=>[id,{id,name:id,path:id,st:"stopped"}]));
   const events=[],saved={"p:web":{deps:["api"]},"p:api":{deps:["root"]},"p:root":{deps:[],route:"/health"}};
   let tries=0;
   const extra=projectTools({readLocal:()=>saved,projects,ask:async()=>"go",paintTable:()=>{},call:async()=>{events.push("health");return ++tries===2?204:503}});
   await extra.run([projects.get("web"),projects.get("other")],async p=>{
     events.push(p.id);
     if(fail&&p.id==="root")throw Error("fail");
     p.st="running";
   },()=>1234,async()=>{if(tries>4)throw Error("unexpected loop")});
   if(fail)assert.deepEqual(events,["root","other"]);
   else assert.deepEqual(events,["root","other","health","health","api","web"]);
  }
 }finally{global.setInterval=interval;delete global.document}
});
test("resource alerts throttle and history has a per-project limit",()=>{
 const timer=global.setInterval;global.setInterval=()=>{};
 try{
  const notices=[],p={path:"test",met:{cpu:30,memMb:80}};
  const tools=projectTools({demo:true,readLocal:()=>({}),toast:m=>notices.push(m)});
  tools.get(p).cpu=20;tools.sample(p);tools.sample(p);assert.equal(notices.length,1);
  for(let i=0;i<50;i++)tools.record(p,"Test "+i);
  assert.equal(tools.get(p).history.length,40);assert.equal(tools.get(p).history[0][1],"Test 49");
 }finally{global.setInterval=timer}
});
