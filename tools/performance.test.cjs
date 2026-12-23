"use strict";
const {check}=require("./project-scan.test.cjs");
async function scenario(){
 const $=s=>document.querySelector(s),wait=(n=50)=>new Promise(r=>setTimeout(r,n));
 const ok=(b,m)=>{if(!b)throw Error(m)};
 const next=async page=>{
   $('[data-page="'+page+'"]').click();
   for(let i=0;i<80&&$("#page-"+page).hidden;i++)await wait();
   ok(!$("#page-"+page).hidden,page+" "+$("#toasts").textContent);
 };
 try{
  await wait(200);
  ok([...document.scripts].filter(s=>s.src.includes("/locales/")).length===1,"only one dictionary");
  ok(!window.createSqlEditor&&!window.Terminal&&!window.setupStudioDesk,"initial scripts");
  const delay=(st,page="projects")=>WorkScheduler.delay({projects:[{st}],page});
  ok(delay("starting")===750&&delay("running")===2000&&delay("running","settings")===6000&&delay("stopped")===20000,"rates");
  await next("settings");
  for(const input of document.querySelectorAll('#page-settings input[role=switch],#notes input[role=switch]')){
    const initial=input.checked;
    for(const checked of [false,true]){
      input.checked=checked;
      const style=getComputedStyle(input);
      const expected=style.getPropertyValue(checked?"--accent":"--mut").trim();
      const probe=document.createElement("span");probe.style.color=expected;input.parentNode.append(probe);
      ok(style.backgroundColor===getComputedStyle(probe).color,input.id+" checked="+checked);
      probe.remove();
    }
    input.checked=initial;
  }
  const toggle=$("#perf-motion");toggle.click();
  ok(document.documentElement.classList.contains("reduce-motion"),"switch");
  await next("database");
  ok(window.createSqlEditor,"SQL editor");
  const root=$("#ex-grid"),table=document.createElement("table");root.replaceChildren(table);
  const head=table.createTHead().insertRow();
  for(const name of ["#","note"]){const cell=document.createElement("th");cell.textContent=name;head.append(cell)}
  const body=table.createTBody(),data=Array.from({length:10000},(_,i)=>["sample"+i]);
  Object.defineProperty(root,"clientHeight",{value:400});
  let pos=0;
  Object.defineProperty(root,"scrollTop",{get:()=>pos,set:n=>pos=n});
  DbResults.attach(table,["note"],data,false,{});
  ok(body.rows.length<60&&body.textContent.includes("sample0"),"bounded rows");
  root.scrollTop=270000;root.dispatchEvent(new Event("scroll"));await wait(150);
  ok(body.textContent.includes("sample9000"),"virtual scroll");
  table.dispatchEvent(new KeyboardEvent("keydown",{key:"a",ctrlKey:true}));
  ok($("#ex-selected").textContent.includes("10000"),"all rows");
  await next("studio");await next("projects");await next("database");
  ok(document.querySelectorAll('script[src*="sql-editor.js"]').length===1,"cached editor");
  await next("projects");
  await Promise.all([loadFeature("terminal"),loadFeature("terminal")]);
  ok(window.Terminal&&document.querySelectorAll('script[src*="xterm.js"]').length===1,"cached xterm");
  $("#note-corner").click();
  const title=$("#note-title");title.value="demo-note";title.dispatchEvent(new Event("input"));
  await wait(550);
  const key="workspace-notes-v1",saved=JSON.parse(localStorage.getItem(key));
  ok(saved.some(n=>n.title==="demo-note"),"note debounce");
  title.value="my edits";title.dispatchEvent(new Event("input"));
  Object.assign(saved.find(n=>n.title==="demo-note"),{title:"other window",revision:"foreign"});
  localStorage.setItem(key,JSON.stringify(saved));await wait(550);
  ok(JSON.parse(localStorage.getItem(key)).length===saved.length+1,"note conflict");
  document.body.textContent="PASS lazy modules, rates, settings, virtual grid, notes";
 }catch(e){document.body.textContent="FAIL "+e.stack}
}
check(1280,800,scenario,"vi").catch(e=>{console.error(e);process.exitCode=1});
