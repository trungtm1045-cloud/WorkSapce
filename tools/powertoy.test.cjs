"use strict";
const {check}=require("./project-scan.test.cjs");
async function scenario(){
  const ok=(x,msg)=>{if(!x)throw Error(msg)};
  try{
    const root=document.getElementById("helper-power");
    const search=root.querySelector("input[type=search]");
    document.querySelector('[data-page="support"]').click();
    for(let i=0;i<50&&!document.querySelector(".tool-cards");i++)await new Promise(r=>setTimeout(r,60));
    document.querySelector('[data-helper="power"]').click();
    const summary=root.querySelector(".pt-shortcuts").closest("details");
    summary.open=true;
    const rows=[...summary.querySelectorAll(".setting")];
    ok(rows.length>1&&rows[0].offsetWidth>0,"shortcut visibility");
    for(const col of [0,1,2])ok(new Set(rows.map(row=>row.children[col].getBoundingClientRect().left)).size===1,"shortcut column "+col);
    summary.open=false;
    const ids=new Set();
    for(const tab of root.querySelectorAll(".pt-filter button")){
      tab.click();
      for(const b of root.querySelectorAll(".pt-open"))ids.add(Number(b.dataset.index));
    }
    ok(ids.size===24&&[8,15,16,20,22,25].every(i=>!ids.has(i)),"retired tools");
    search.value="zoom";search.oninput();
    root.querySelector('[data-index="11"]').click();
    const modal=document.querySelector(".pt-options");
    ok(modal.open&&[...modal.querySelectorAll("option")].some(o=>o.value==="16"),"zoom levels");
    modal.querySelector("footer button").click();
    search.value="snippets";search.oninput();
    root.querySelector('[data-index="19"]').click();
    const raw=modal.querySelector("textarea").value;
    ok(raw.includes("gst=git status -sb")&&raw.includes("dnr=dotnet run")&&raw.includes("log=console.log()"),"shortcut defaults");
    modal.querySelector("footer button").click();
    search.value="zoom";search.oninput();
    let packet;
    window.__TAURI__={core:{invoke:async(_,p)=>{if(_==="powertoy_config")packet=p.config}}};
    root.querySelector(".pt-toggle").click();
    await new Promise(r=>setTimeout(r,60));
    ok(packet.tools[11].on&&packet.tools.length===31&&[8,15,16,20,22,25].every(i=>!packet.tools[i].on),"stable shortcut IDs");
    document.body.textContent="PASS PowerToy";
  }catch(e){document.body.textContent="FAIL "+e.stack}
}
check(1280,800,scenario,"vi").catch(e=>{console.error(e);process.exitCode=1});
