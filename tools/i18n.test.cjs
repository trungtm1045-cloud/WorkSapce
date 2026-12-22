"use strict";
const {check}=require("./project-scan.test.cjs");
function testFirstRun(){
  const vm=require("node:vm"),assert=require("node:assert/strict");
  const source=file=>require("node:fs").readFileSync(require("node:path").join(__dirname,"../ui",file+".js"),"utf8");
  const scope=vm.createContext({});
  for(const lang of ["vi","en","zh","ja"])vm.runInContext(source("locales/"+lang),scope);
  for(const dict of [scope.workSpaceChinese,scope.workSpaceJapanese]){
    for(const key of Object.keys({...scope.workSpaceEnglish,...scope.workSpaceVietnamese}))assert.ok(dict[key],key);
  }
  const script=new vm.Script(source("i18n"));
  for(const [language,saved,expected] of [["zh-Hans-CN",null,"zh"],["ja-JP",null,"ja"],["vi-VN",null,"vi"],["en-US",null,"en"],["de-DE",null,"en"],[undefined,null,"en"],["ja-JP","vi","vi"],["en-US","zh","zh"]]){
    let stored=saved;
    Object.assign(scope,{navigator:{language},localStorage:{getItem:()=>stored,setItem:(_,v)=>stored=v},
      document:{documentElement:{},createTreeWalker:()=>({nextNode:()=>null}),getElementById:()=>null},
      window:{addEventListener(){},dispatchEvent(){}},CustomEvent:class{},NodeFilter:{}});
    script.runInContext(scope);
    assert.equal(scope.document.documentElement.lang,expected);
    assert.equal(stored,expected);
  }
  console.log("PASS first run, saved language and dictionary coverage");
}
testFirstRun();
async function languageScenario(){
  const wait=()=>new Promise(resolve=>setTimeout(resolve,170));
  const ok=(condition,message)=>{if(!condition)throw Error(message)};
  const find=s=>document.querySelector(s);
  try{
    await wait();
    const select=find("#ui-language"),note=find("#note-body"),sql=find("#sn-body");
    const switchTo=value=>{select.value=value;select.dispatchEvent(new Event("change"));};
    const literal="Ghi chú · Settings · Đang chạy";
    note.textContent=literal;sql.value=literal;
    find("[data-page=settings]").click();
    if(select.value!=="en")switchTo("en");
    ok(document.documentElement.lang==="en","English locale");
    ok(find("#page-settings h1").textContent==="Settings","Settings");
    ok(wsError("Không thể · PostgreSQL không hỗ trợ TLS trên cổng này.").includes("PostgreSQL does not support TLS"),"Native diagnostic");
    const pages=[...document.querySelectorAll("#nav [data-page]")].map(b=>b.dataset.page);
    ok(pages.length===10&&pages.includes("studio"),"navigation "+pages);
    const leftovers=new Set(),vi=/[À-ÖØ-öø-ỹ]/;
    for(const id of pages){
      find('[data-page="'+id+'"]').click();await wait();
      const root=find("#page-"+id);
      ok(root&&!root.hidden,"page "+id);
      const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      while(w.nextNode()){
        const n=w.currentNode;
        if(vi.test(n.data)&&!n.parentElement.closest("[translate=no],script,style,textarea,[contenteditable]"))leftovers.add(n.data.trim().slice(0,90));
      }
      for(const a of ["title","aria-label","placeholder","alt"])for(const el of root.querySelectorAll("["+a+"]")){
        if(vi.test(el.getAttribute(a)))leftovers.add(el.getAttribute(a).slice(0,80));
      }
    }
    ok(!leftovers.size,"Untranslated: "+[...leftovers].join("|"));
    find('[data-page="studio"]').click();
    ok(find("#studio-all").disabled && document.querySelectorAll(".studio-provider").length===3,"offline studio");
    // Fixture only. Never start a CLI or request credentials during browser tests.
    let calls=0;
    const probe=window.setupStudio({demo:false,act:f=>f,call:async(cmd,{agent})=>{
      calls++;
      if(cmd!=="studio_check")throw Error("unexpected command");
      if(agent==="claude")throw Error("fixture failure");
      return agent==="codex"?{version:"0.1",details:{differentLogins:true,profiles:[
        {label:"A",status:"local",windows:[{minutes:300,used:45},{minutes:10080,used:0}]},
        {label:"B",status:"local",windows:[]}
      ]}}:{version:"1.0",details:{status:"acp",usage:"usageRead",windows:[{minutes:10080,used:75,resetIso:"2026-12-29T03:03:27Z"}]}};
    }});
    probe.show();
    ok(!calls,"no automatic provider probes");
    await find("#studio-all").onclick();
    const results=find("#studio-providers").textContent;
    ok(calls===3&&find("#studio-providers progress").value===55&&results.includes("100%"),"quota");
    ok(results.includes("25%")&&results.includes("2026"),"Antigravity usage and reset");
    ok(results.includes("Quota unavailable")&&results.includes("Could not start")&&results.includes("ACP connected"),"provider states");
    find('[data-page="settings"]').click();
    const menu=find("#nav-style");
    for(const mode of ["rail","top","classic"]){
      menu.value=mode;
      menu.dispatchEvent(new Event("change"));
      await wait();
      ok(find("#layout").dataset.nav===mode,"navigation layout "+mode);
      const nav=find("#nav");
      if(mode!=="top")ok(find("main>.topbar .crumb").offsetWidth&&find("#note-corner span").offsetWidth&&find("#metrics-detail").offsetWidth&&!find("#metrics-toggle").offsetWidth,"restore sidebar header");
      if(mode==="rail")ok(find("#sidebar").offsetWidth===74&&find(".nav-short").offsetHeight,"compact labels");
      if(mode==="top"){
        ok(!find(".crumb").offsetWidth&&find("#note-corner svg").getBoundingClientRect().width,"compact header");
        ok(find("#note-corner").getBoundingClientRect().right<=innerWidth,"note fits");
        const toggle=find("#metrics-toggle"),detail=find("#metrics-detail");
        find("#metrics-menu").dispatchEvent(new PointerEvent("pointerenter",{pointerType:"mouse"}));
        ok(detail.offsetWidth,"metrics hover");
        toggle.click();toggle.click();
        ok(!detail.offsetWidth,"metrics close");
        ok(nav.scrollWidth<=nav.clientWidth,"top overflow");
        ok(nav.classList.contains("icons-only")===(innerWidth<1100),"responsive menu "+innerWidth);
        ok(find("#nav button").title,"icon tooltip");
        find("[data-page=projects]").click();await wait();
        ok(find("main").getBoundingClientRect().bottom<=innerHeight+1,"main height");
        find("[data-page=settings]").click();
      }
    }
    find("#note-corner").click();
    ok(find("#note-pin").title==="Pin to screen","Pin");
    ok(find("#note-settings label").textContent==="Spell check","Spell check");
    for(const [code,title] of [["zh","设置"],["ja","設定"]]){
      switchTo(code);
      ok(find("#page-settings h1").textContent===title,code+" settings");
      ok(localStorage.getItem("workspace.language")===code,code+" preference");
    }
    switchTo("vi");
    ok(find("#page-settings h1").textContent==="Cài đặt","Vietnamese settings");
    ok(find("#note-settings label").textContent==="Kiểm tra chính tả","Vietnamese notes");
    ok(localStorage.getItem("workspace.language")==="vi","preference");
    ok(note.textContent===literal&&sql.value===literal,"preserve data");
    document.body.textContent="PASS language switch and "+pages.length+" pages";
  }catch(e){document.body.textContent="FAIL "+e.message}
}
check(1000,720,languageScenario,"vi").then(()=>check(1680,1050,languageScenario,"en"))
  .catch(e=>{console.error(e);process.exitCode=1});

