// Run the built-in demo in a temporary Chrome profile. No real folders are scanned.
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
const {spawn}=require("node:child_process");
async function run(){
  const wait=()=>new Promise(resolve=>setTimeout(resolve,200));
  const ok=(condition,message)=>{if(!condition)throw Error(message)};
  const find=s=>document.querySelector(s);
  const open=async()=>{find("#pick").click();await wait()};
  const apply=()=>find('#dialog-actions [data-choice="apply"]');
  try{
    await wait();
    const panel=find("#inspector"),split=find("#inspect-split"),fold=find("#inspect-fold");
    const table=find("#table-wrap"),start=panel.offsetHeight,available=table.offsetHeight;
    ok(start>100&&available>0&&split.offsetHeight>0&&!find("#projects-panel .panel-foot"),"initial layout");
    fold.click();await Promise.resolve();
    ok(panel.offsetHeight<80&&table.offsetHeight>available&&!split.offsetHeight,"collapse");
    find(".port-edit").click();await wait();
    ok(find("#inspect-process").offsetHeight>0&&panel.offsetHeight===start,"port opens inspector");
    const key=key=>split.dispatchEvent(new KeyboardEvent("keydown",{key,cancelable:true}));
    key("ArrowUp");
    ok(panel.offsetHeight>start&&table.offsetHeight<available,"resize");
    const resized=panel.offsetHeight;
    fold.click();await Promise.resolve();fold.click();await Promise.resolve();
    ok(panel.offsetHeight===resized,"restore height");
    key("End");
    ok(table.offsetHeight>=75&&document.documentElement.scrollHeight<=innerHeight,"keep projects visible");
    split.dispatchEvent(new MouseEvent("dblclick"));
    ok(panel.offsetHeight===start,"reset height");
    find("#expand").click();await Promise.resolve();
    ok(!table.offsetHeight&&!split.offsetHeight&&panel.offsetHeight>start,"maximize");
    fold.click();await Promise.resolve();
    ok(table.offsetHeight>available,"collapse from maximized");
    fold.click();await Promise.resolve();
    find("#check-all").click();await wait();
    ok(!find("#restart-group").disabled&&find("#restart-group").offsetWidth,"restart group button");
    find("#restart-group").click();await wait();
    ok(find("#dialog").open&&find("#dialog-title").textContent.includes("Khởi động lại nhóm"),"restart confirm");
    find('[data-choice="cancel"]').click();await wait();
    find("#clear-selection").click();await wait();
    find('[data-tab="build"]').click();await wait();
    const build=find('[data-build="0"]'),clean=find('[data-build="2"]');
    ok(!build.disabled&&find("#inspect-build").offsetHeight>0&&!find(".build-result"),"manual build only");
    const begin=async()=>{
      build.click();await wait();
      ok(find("#dialog").open&&find("#dialog-body").textContent.includes("demo build"),"confirm on running project");
      const accepted=new Promise(resolve=>find("#dialog").addEventListener("close",resolve,{once:true}));
      find('[data-choice="yes"]').click();await accepted;await wait();
    };
    await begin();
    ok(build.disabled&&clean.disabled&&find(".build-result [data-start]"),"active build");
    find("#build-stop").click();
    for(let i=0;i<5;i++)await wait();
    ok(find(".build-result").textContent.includes("Đã hủy")&&!build.disabled,"cancel");
    clean.click();await wait();
    ok(find("#dialog").open&&find("#dialog-body").textContent.includes("demo clean"),"clean confirmation");
    const dismissed=new Promise(resolve=>find("#dialog").addEventListener("close",resolve,{once:true}));
    find('[data-choice="cancel"]').click();await dismissed;
    ok(find(".build-result").textContent.includes("Đã hủy"),"no clean on dismissal");
    await begin();
    find('[data-tab="logs"]').click();
    for(let i=0;i<5;i++)await wait();
    ok(find(".build-result.good"),"build completed in background");
    find(".build-result").click();await wait();
    ok(find("#build-output").offsetHeight&&find("#build-output").textContent.includes("Mã thoát · 0"),"open build log");
    for(const action of ["save","reset"]){
      find("#build-config").click();await wait();
      const input=find(".build-config input");
      if(action==="save")input.value="custom build";
      else ok(input.value==="custom build","saved command");
      const closedConfig=new Promise(resolve=>find("#dialog").addEventListener("close",resolve,{once:true}));
      find('[data-choice="'+action+'"]').click();await closedConfig;await wait();
      ok(build.title===(action==="save"?"custom build":"demo build"),"config "+action);
    }
    const respond=async key=>{
      const done=new Promise(resolve=>find("#dialog").addEventListener("close",resolve,{once:true}));
      find('[data-choice="'+key+'"]').click();await done;await wait();
    };
    find('[data-build="3"]').click();await wait();
    ok(find("#dialog-title").textContent.includes("npm"),"package options");
    await respond("ok");
    ok(find("#dialog-body").textContent.includes("npm install"),"preview install");
    await respond("cancel");
    find("#dependency-map").click();await wait();
    ok(find(".dep-map button"),"dependency diagram");await respond("cancel");
    find('[data-page="support"]').click();await wait();
    find("#cron-run").click();await wait();
    ok(find("#cron-out").textContent.includes("15 phút"),"cron preview");
    const set=(id,value,event="input")=>{
      const el=find("#"+id);el.value=value;el.dispatchEvent(new Event(event,{bubbles:true}));
    };
    set("cron-mode","custom","change");set("cron-type","quartz","change");
    set("cron-week","MON-FRI");set("cron-hour","9");set("cron-year","2090");
    find("#cron-generate").click();await wait();
    ok(find("#cron-expr").value==="0 0 9 ? * MON-FRI 2090"&&find("#cron-out").textContent.includes("2090-"),"custom Quartz");
    find('[data-helper="jwt"]').click();
    set("jwt-alg","HS384","change");set("jwt-secret","k".repeat(48));set("jwt-payload",'{"name":"Ví dụ"}');
    find("#jwt-write").click();await wait();
    ok(find("#jwt-input").value.split(".").length===3,"JWT sign");
    find("#jwt-verify").click();await wait();
    ok(find("#jwt-state").textContent.includes("hợp lệ · HS384"),"JWT verify");
    set("jwt-secret","x".repeat(48));find("#jwt-verify").click();await wait();
    ok(find("#jwt-state").textContent.includes("không hợp lệ"),"JWT wrong secret");
    find('[data-helper="cmp"]').click();
    ok(!find("#jwt-secret").value,"secret cleared");
    find("#cmp-a").value="old";find("#cmp-b").value="new";
    find("#cmp-go").click();await wait();
    ok(find("#cmp-view .added").textContent.includes("new"),"diff output");
    const a=find("#cmp-a"),b=find("#cmp-b");
    set("cmp-a","a\nb\nc\nd");set("cmp-b","x\ny\nc\nz");
    a.style.height="188px";find("#cmp-go").click();await wait();
    ok(a.offsetHeight===188&&b.offsetHeight===188,"sync height");
    find("#cmp-next").click();
    ok(document.querySelectorAll("#cmp-view .current").length===2,"first block");
    find("#cmp-next").click();
    ok(find("#cmp-view .current").dataset.group==="1","skip to second block");
    find('#cmp-view .merge-line [data-source="0"]').click();await wait();
    ok(b.value==="a\ny\nc\nz","line to right");
    const shortcut=(key,ctrlKey=false)=>document.dispatchEvent(new KeyboardEvent("keydown",{key,ctrlKey,cancelable:true}));
    shortcut("z",true);await wait();
    ok(b.value==="x\ny\nc\nz","merge undo");
    shortcut("y",true);await wait();
    ok(b.value==="a\ny\nc\nz","merge redo");
    find("#cmp-undo").click();await wait();
    find('#cmp-view .merge-block [data-source="1"]').click();await wait();
    ok(a.value==="x\ny\nc\nd","block to left");
    find("#cmp-right").click();await wait();
    ok(a.value===b.value&&!find("#cmp-view .changed"),"merge all");
    find("#cmp-wrap").click();ok(a.wrap==="off"&&b.wrap==="off","nowrap");
    shortcut("F9");ok(!a.offsetHeight&&find("#cmp-view").offsetHeight>200,"expand compare");
    shortcut("F1");ok(find("#cmp-help-text").offsetHeight,"help");
    shortcut("Escape");shortcut("Escape");ok(a.offsetHeight,"restore compare");
    set("cmp-a","line 1\nline 2");set("cmp-b","");
    find("#cmp-inline").click();await wait();
    find('#cmp-view .merge-line [data-source="0"]').click();await wait();
    ok(b.value==="line 1","inline to empty");
    find("#cmp-left").click();await wait();
    ok(a.value==="line 1","take all to left");
    b.style.height="151px";await wait();
    ok(a.offsetHeight===151,"sync from right");
    ok(find("#helper-cmp").scrollWidth<=find("#helper-cmp").clientWidth,"toolbar fits");
    find('[data-page="api"]').click();await wait();
    find("#api-import").click();await wait();
    find("#dialog textarea").value="curl https://example.invalid/path -H 'Authorization: secret'";
    await respond("ok");await respond("yes");
    ok(find("#api-path").value==="/path","curl input");
    find("#api-export").click();await wait();
    ok(!find("#dialog textarea").value.includes("secret"),"redacted export");
    await respond("cancel");
    find("#api-bookmark").click();await wait();
    find("#dialog-body input").value="Group / demo";
    await respond("ok");await respond("yes");
    find('[data-library="collection"]').click();await wait();
    ok(find("#api-saved button")?.textContent.includes("Group / demo"),"inline saved requests");
    const divider=find("#api-split");
    divider.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowDown"}));
    ok(divider.getAttribute("aria-valuenow")==="61","API split");
    const toggleApi=find("#api-toggle");
    ok(find("#api-library").contains(toggleApi),"toggle in library");
    toggleApi.click();ok(find("#api-library").hidden&&toggleApi.offsetWidth===6&&toggleApi.offsetHeight===find(".api-grid").clientHeight,"library edge");
    toggleApi.click();ok(find("#api-library").contains(toggleApi),"restore library");
    find("#api-collection").click();await wait();
    ok(find(".book-row")?.textContent.includes("Group / demo"),"collection saved");
    await respond("close");
    const [name,value,enabled]=document.querySelectorAll("#api-params input");
    name.value="q";value.value="example";enabled.click();
    find("#api-export").click();await wait();
    ok(!find("#dialog textarea").value.includes("q=example"),"disabled query");await respond("cancel");
    enabled.click();find("#api-export").click();await wait();
    ok(find("#dialog textarea").value.includes("q=example"),"enabled query");await respond("cancel");
    find("#api-env").value="Test";find("#api-env").dispatchEvent(new Event("change"));await wait();
    ok(!find("#api-saved button"),"collection scope");
    find('[data-library="spec"]').click();find("#api-sample").click();await wait();await respond("yes");await wait();await wait();
    ok(find("#api-result .json-key")&&find("#api-status").textContent.includes("200"),"demo response "+find("#api-info").textContent);
    ok(find("#api-ops details")&&find("#api-ops [data-op]"),"endpoint groups");
    find("#api-output-headers").click();ok(find("#api-result").textContent.includes("X-Source"),"response headers");
    find("#api-output-raw").click();ok(JSON.parse(find("#api-result").textContent).length===2,"raw response");
    find('[data-library="history"]').click();await wait();
    ok(find("#api-saved button")?.textContent.includes("/orders")&&!find("#api-saved").textContent.includes("limit="),"history redaction");
    find('[data-page="projects"]').click();await wait();
    await open();
    const [all,existing]=document.querySelectorAll(".scan-controls input");
    const rows=[...document.querySelectorAll(".scan-item input")];
    ok(rows.length===6&&all.checked&&existing.checked,"initial selection");
    const center=el=>{const r=el.getBoundingClientRect();return r.y+r.height/2};
    for(const input of rows){
      ok(Math.abs(center(input)-center(input.parentElement.querySelector("b")))<2,"alignment");
    }
    rows[0].click();
    ok(existing.indeterminate&&all.indeterminate&&!rows[0].checked,"individual");
    existing.click();existing.click();
    ok(rows.every((row,i)=>row.checked===(i===5))&&apply().textContent==="Thêm 1","existing only");
    const hide=find(".scan-controls button");
    hide.click();
    ok(!rows[0].offsetWidth&&rows[5].offsetWidth,"hide");
    hide.click();
    ok(rows[0].offsetWidth&&!rows[0].checked,"show preserves selection");
    all.click();all.click();
    ok(apply().disabled&&rows.every(row=>!row.checked),"clear all");
    all.click();
    ok(apply().textContent==="Thêm 1 · Cập nhật 5","select all");
    const closed=new Promise(resolve=>find("#dialog").addEventListener("close",resolve,{once:true}));
    existing.click();apply().click();await closed;await wait();
    ok(!find("#pick").disabled,"scan still busy after close");
    await open();
    ok(find("#dialog").open&&apply().textContent==="Cập nhật 6","rescan "+apply()?.textContent);
    find(".scan-controls label:nth-child(2) input").click();
    ok(apply().disabled,"unselect all existing");
    find("#dialog").close();await wait();
    document.body.textContent="PASS projects and inspector "+innerWidth+"x"+innerHeight;
  }catch(e){document.body.textContent="FAIL "+e.message}
}
const ui=path.resolve(__dirname,"../ui");
async function check(width,height,scenario=run,language,hash=""){
  const tmp=require("node:os").tmpdir();
  const dir=fs.mkdtempSync(path.join(tmp,"workspace-scan-"));
  const child=spawn(process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",
    ["--headless","--disable-background-networking","--disable-gpu","--no-first-run","--remote-debugging-pipe","--user-data-dir="+dir,
      "--window-size="+width+","+height],{windowsHide:true,stdio:["ignore","ignore","ignore","pipe","pipe"]});
  const exited=new Promise(resolve=>child.once("exit",resolve));
  const pending=new Map();
  let seq=0,data="";
  child.stdio[4].setEncoding("utf8");
  child.stdio[4].on("data",chunk=>{
    data+=chunk;
    let i;
    while((i=data.indexOf("\0"))!==-1){
      const msg=JSON.parse(data.slice(0,i));data=data.slice(i+1);
      if(msg.id){pending.get(msg.id)?.(msg);pending.delete(msg.id)}
    }
  });
  function send(method,params={},sessionId){
    return new Promise((resolve,reject)=>{
      const id=++seq;
      pending.set(id,m=>m.error?reject(Error(m.error.message)):resolve(m.result));
      child.stdio[3].write(JSON.stringify({id,method,params,sessionId})+"\0");
    });
  }
  const timer=setTimeout(()=>{child.kill();process.exitCode=1;console.error("Chrome timeout")},60000);
  try{
    const {targetId}=await send("Target.createTarget",{url:"about:blank"});
    const {sessionId}=await send("Target.attachToTarget",{targetId,flatten:true});
    if(language){
      await send("Page.enable",{},sessionId);
      await send("Page.addScriptToEvaluateOnNewDocument",{source:"localStorage.setItem('workspace.language',"+JSON.stringify(language)+")"},sessionId);
    }
    await send("Page.navigate",{url:pathToFileURL(path.join(ui,"index.html")).href+hash},sessionId);
    const {result,exceptionDetails}=await send("Runtime.evaluate",{
      expression:"(async()=>{if(document.readyState!=='complete')await new Promise(r=>addEventListener('load',r,{once:true}));await ("+scenario.toString()+")();return document.body.textContent})()",
      awaitPromise:true,returnByValue:true
    },sessionId);
    if(!result.value?.startsWith("PASS"))throw Error(exceptionDetails?.text||result.value?.slice(0,180)||"Missing result");
    console.log(result.value);
  }finally{
    send("Browser.close").catch(()=>{});
    await exited;clearTimeout(timer);
    if(path.dirname(dir)===tmp&&path.basename(dir).startsWith("workspace-scan-"))
      fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
  }
}
module.exports={check};
if(require.main===module)check(1000,720,run,"vi").then(()=>check(1680,1050,run,"vi")).catch(e=>{console.error(e);process.exitCode=1});
