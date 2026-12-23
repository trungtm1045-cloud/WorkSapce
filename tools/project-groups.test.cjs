"use strict";
const {check}=require("./project-scan.test.cjs");
const vm=require("node:vm"),assert=require("node:assert/strict");
const code=require("node:fs").readFileSync(require("node:path").join(__dirname,"../ui/app.js"),"utf8");
const normalize=vm.runInNewContext("("+code.slice(code.indexOf("function normalize(v)"),code.indexOf("function addProject(raw)"))+")",{stacks:{node:true},finite:Number.isFinite,validPort:()=>null});
const old={id:"a",name:"A",stack:"node",path:"A",runCommand:"npm start",group:"Cũ"};
assert.deepEqual([...normalize(old).groups],["Cũ"]);
const restored=normalize(JSON.parse(JSON.stringify(normalize({...old,groups:["A","B","A",null],alwaysVisible:true}))));
assert.deepEqual([...restored.groups],["A","B"]);assert.equal(restored.alwaysVisible,true);
assert.equal(normalize({...old,groups:[]}).groups.length,0);
async function test(){
 const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
 const wait=()=>new Promise(r=>setTimeout(r,100));
 const ok=(result,desc)=>{if(!result)throw Error(desc)};
 const click=async s=>{ok($(s),s);$(s).click();await wait()};
 const open=()=>click("#manage-groups");
 const pick=i=>click('.group-projects input[value="demo-'+i+'"]');
 const add=async g=>{$(".group-new input").value=g;await click(".group-new button")};
 const save=()=>click('[data-choice="save"]');
 const filter=g=>{const f=$("#group-filter");f.value=g;f.onchange();ok(f.value===g,"missing "+g)};
 const ids=()=>all("#project-rows tr").map(t=>t.dataset.id).sort().join();
 try{
  await wait();await open();await pick(0);await add("Alpha");await add("Beta");
  ok($("#dialog").scrollWidth<=$("#dialog").clientWidth,"editor overflow");
  ok(getComputedStyle($(".group-choices"),"::-webkit-scrollbar-thumb").borderRadius==="999px","round scrollbar");
  await save();
  ok(all("tr[data-id='demo-0'] .project-group").length===2,"group tags");
  await open();await pick(1);await click(".group-always input");await save();
  for(const g of ["g:Alpha","g:Beta"]){filter(g);ok(ids()==="demo-0,demo-1","filter "+g+" "+ids())}
  const query=$("#project-search");query.value="alpha";query.oninput();ok(ids()==="demo-0","search still applies");query.value="";query.oninput();
  await click("#restart-filter");for(let i=0;i<20&&!$("#dialog").open;i++)await wait();ok($("#dialog").open&&$("#dialog-body").textContent.includes("sen-api")&&!$("#dialog-body").textContent.includes("may-web"),"restart only members "+document.documentElement.lang+" "+$("#dialog").open+" "+[$("#group-filter").value,$("#restart-filter").disabled,$("#restart-filter").hidden,ids(),document.querySelector("#toast")?.textContent,all(".toast").map(x=>x.textContent),$("#project-rows").textContent.slice(0,80)].join("/"));await click('[data-choice="cancel"]');
  await click("tr[data-id='demo-1'] [data-check]");ok(!$("#restart-group").disabled,"can explicitly select global project");
  filter("");await open();await pick(0);await pick(2);
  ok($(".group-choices input").indeterminate,"partial membership");
  await add("Gamma");await save();
  filter("g:Gamma");ok(ids()==="demo-0,demo-1,demo-2","bulk");
  filter("g:Alpha");ok(ids()==="demo-0,demo-1","preserve prior assignment");
  await open();await click('.group-choices input[value="Alpha"]');await save();
  ok(!all("#group-filter option").some(o=>o.value==="g:Alpha"),"uncheck");
  filter("g:Beta");ok(ids()==="demo-0,demo-1","other group retained");
  filter("");await open();await pick(1);await click(".group-always input");await save();
  filter("g:Beta");ok(ids()==="demo-0","disable always visible");
  filter("-");ok(ids()==="demo-1,demo-3,demo-4","ungrouped");
  document.body.textContent="PASS multi-group";
 }catch(e){document.body.textContent="FAIL "+e.stack}
}
(async()=>{for(const lang of ["vi","en","zh","ja"])await check(1050,720,test,lang)})().catch(e=>{console.error(e);process.exitCode=1});
