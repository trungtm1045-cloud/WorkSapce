const {check}=require("./project-scan.test.cjs");
async function scenario(){
  try{
    const el=k=>document.getElementById("pl-"+k),assert=(ok,msg)=>{if(!ok)throw Error(msg)};
    const p={id:"local",name:"Example",st:"stopped",gen:0,path:"PRIVATE_FOLDER",runCommand:"PRIVATE_COMMAND",count:2,seq:2,
      log:[{msg:"PRIVATE_DATA",ts:1,level:"warn"},{msg:"EADDRINUSE PRIVATE_VALUE",ts:2,level:"error"}],
      git:{isRepo:true,dirty:3,branch:"PRIVATE_BRANCH",behind:2}};
    let starts=0,stops=0,ok=false,active=true,rows=[],op="",clears=0;
    const api={projects:new Map([[p.id,p]]),environment:()=>"PRIVATE_ENV",locked:()=>false,
      start:async()=>starts++,stop:async()=>{stops++;if(ok)p.st="stopped";return ok}};
    const pc=window.phoneProjects({api,el,active:()=>active,act:f=>f,request:async(a,value)=>{
      assert(!value.includes("PRIVATE"),"raw data leak");const v=JSON.parse(value);
      if(a==="projects_clear"){clears++;rows=[];return true}
      if(a==="projects_sync"){rows=v.items;return op?{id:rows[0].id,ticket:"one",op}:null}
      if(a==="projects_decide"){op="";return v.approve}
      throw Error(a);
    }});
    const s={approved:true,session:"s",android:{id:"phone",platform:"android"}};
    const draw=async()=>{pc.draw(s);await Promise.resolve()};
    await draw();assert(!rows.length,"default deny");
    el("project-add").click();await draw();
    assert(!rows[0].actions.length&&rows[0].logs[0].event==="port"&&rows[0].logs[1].event==="hidden"&&rows[0].git.dirty===3,"projection");
    el("project-shared").querySelector("input").click();
    op="start";await draw();assert(!el("project-request").hidden,"approval needed");
    await el("project-deny").onclick();assert(!starts,"deny");
    op="start";await draw();await Promise.all([el("project-allow").onclick(),el("project-allow").onclick()]);assert(starts===1,"single use");
    p.external=true;p.st="running";op="stop";await draw();assert(!rows[0].actions.length&&el("project-request").hidden,"external blocked");
    p.external=false;op="restart";await draw();await el("project-allow").onclick();assert(stops===1&&starts===1,"failed stop");
    ok=true;op="restart";await draw();await el("project-allow").onclick();assert(stops===2&&starts===2,"restart");
    op="start";await draw();p.runCommand="changed";await el("project-allow").onclick();await draw();
    assert(starts===2&&!rows.length&&clears,"changed config");
    op="";el("project-add").click();await draw();assert(rows.length,"share again");
    s.android.id="other";await draw();assert(!rows.length,"peer switch");
    active=false;await draw();assert(el("projects").hidden,"leave");
    document.body.textContent="PASS projection, permission, deny, double click, external, restart, stale, peer, leave";
  }catch(e){document.body.textContent="FAIL "+e.stack}
}
check(1280,800,scenario,"vi").catch(e=>{console.error(e);process.exitCode=1});
