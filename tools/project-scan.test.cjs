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
    find("#api-collection").click();await wait();
    ok(find(".book-row")?.textContent.includes("Group / demo"),"collection saved");
    await respond("close");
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
    find('[data-page="aihub"]').click();await wait();
    const hub=find("#page-aihub");
    ok(!hub.hidden&&hub.textContent.includes("Windows"),"hub navigation");
    // UI fixture only. The Rust integration test independently exercises App Server.
    const d={accounts:["A","B"].map(id=>({id,auth:"keyring",alias:"Codex "+id,enabled:true})),
      bots:[{account:"A",id:"bot",name:"<img src=x>"},{account:"B",id:"bot2",name:"B"}],rooms:[{project:"p",id:"r",name:"Room"}],scopes:[],backups:[]};
    const calls=[],errors=[];
    const chats=[],turns=[];
    let latest={revision:0,body:""},desk={revision:"",body:{}};
    const instance=AIHub.init({projects:new Map([["p",{name:"One",id:"p"}],["q",{name:"Two",id:"q"}]]),
      esc:s=>String(s).replaceAll("<","&lt;"),act:fn=>(...args)=>Promise.resolve(fn(...args)).catch(e=>errors.push(e.message)),
      ask:async(title,form,choices)=>{
        if(title==="Tách nhánh và bàn giao"){
          const to=form.querySelector("[name=bot]");to.value="bot2";to.onchange();
          for(const el of form.querySelectorAll("textarea"))el.value="Trial";
          return "preview";
        }
        if(title==="Duyệt bàn giao")return "accept";
        return choices.some(([key])=>key==="yes")?"yes":"ok"
      },toast:(msg,bad)=>{if(bad)errors.push(msg)},
      call:async(cmd,{input:x})=>{
        ok(cmd==="ai_hub","command");calls.push(x.op);
        switch(x.op){
          case "state":break;
          case "read":return latest;
          case "desk_load":return structuredClone(desk);
          case "desk_save":desk={revision:"ok",body:structuredClone(x.body)};return desk;
          case "desk_files":return {installed:true,files:["demo.rs"]};
          case "desk_graph":return {files:x.files,nodes:[["demo.rs","L1","main()"],["demo.rs","L2","demo()"]],edges:[[0,1,"calls","EXTRACTED"]],version:"test",hash:"0123456789"};
          case "desk_find":return [["demo.rs",1,"fn main() {}"]];
          case "desk_search":return [{name:"example/demo",checked:1,description:"<img src=x>",license:"MIT",stars:10}];
          case "probe":
            await wait();Object.assign(d.accounts.find(a=>a.id===x.account),{checked:1,health:{models:["test"],windows:[{used:98}],allowed:true}});break;
          case "memo":latest={revision:1,body:x.body,created:1};break;
          case "grant":d.scopes.push(x);break;
          case "chat_list":return chats;
          case "chat_side_slots":return x.slots||2;
          case "chat_side_preview":return {seq:1,digest:"fork",bytes:64,package:{goal:x.goal}};
          case "chat_side_accept":
            ok(x.chat==="c"&&x.account==="B"&&x.digest==="fork","fork target");
            chats.push({...x,id:"d",mode:"private"});return {target:"d"};
          case "chat_create":{const id=chats.length?"seed":"c";chats.push({...x,id});return id}
          case "chat_history":return structuredClone(turns.filter(t=>t.chat===x.chat));
          case "chat_tail":return structuredClone(turns.filter(t=>t.chat===x.chat).slice(-1));
          case "chat_preview":return {input:x.prompt,digest:"preview",bytes:10};
          case "chat_send":
            ok(x.digest==="preview"&&x.room==="r","preview binding");
            const turn={...x,id:x.request,seq:1,status:"running",answer:"Đăng"};
            turns.push(turn);
            for(let i=0;i<5;i++)await wait();
            Object.assign(turn,{seq:3,status:"completed",answer:x.chat==="c"?"Đăng nhập <img src=x>":"B answer"});return {status:"completed"};
          case "disable":d.accounts.find(a=>a.id===x.account).enabled=false;break;
          default:throw Error(x.op)
        }
        return structuredClone(d);
      }});
    await instance.show("p");
    const edit=find("#page-aihub textarea");
    edit.focus();edit.value="draft";edit.dispatchEvent(new Event("input",{bubbles:true}));
    await wait();await wait();await wait();
    ok(find("#page-aihub textarea").value==="draft"&&!hub.querySelector("img")&&hub.querySelectorAll("progress.high").length===2,"draft while probing");
    ok(hub.scrollWidth<=hub.clientWidth+1,"hub overflow");
    const select=async id=>{const el=hub.querySelector("[data-project]");el.value=id;el.dispatchEvent(new Event("change",{bubbles:true}));await wait()};
    await select("q");ok(!hub.querySelector("textarea"),"project isolation");await select("p");
    hub.querySelector('[data-op="memo"]').click();await wait();
    ok(latest.body==="draft","save draft");
    hub.querySelector("[data-scope]").click();await wait();
    ok(d.scopes[0].room==="r"&&d.scopes[0].project==="p","scope binding");
    hub.querySelector('[data-op="desk"]').click();await wait();
    const board=find("#ai-desk");
    const step=async(a,k)=>{board.querySelector('[data-action="'+a+'"]'+(k?'[data-key="'+k+'"]':'')).click();await wait()};
    ok(board.open&&board.scrollWidth<=board.clientWidth+1,"desk layout");
    find("#ad-title").value="One";find("#ad-scope").value="Test";find("#ad-owner").value="bot";
    await step("create");await step("move","ready");await step("move","sent");
    ok(desk.body.tasks[0].status==="sent","task transition");
    await step("tab","learn");await step("learning");ok(desk.body.learn,"learning opt in");
    await step("tab","repos");await step("scan");
    ok(desk.body.repos.some(r=>r.name==="example/demo")&&!board.querySelector("img"),"safe repo");
    await step("tab","graph");await step("files");await step("all");
    await step("build");
    ok(board.querySelectorAll("[data-focus]").length===2,"graph nodes");
    board.querySelector('[data-focus="1"]').dispatchEvent(new MouseEvent("click",{bubbles:true}));await wait();
    ok(board.textContent.includes("calls")&&board.querySelector("[data-focus]").dataset.focus==="1","graph traversal");
    await step("tab","desk");find("#ad-title").value="Plan";find("#ad-scope").value="test";await step("plan");
    ok(desk.body.tasks.length===4&&desk.body.tasks[3].deps[0]===desk.body.tasks[2].id,"chained drafts");
    await step("tab","graph");
    find("#ad-term").value="main";find("#ad-term").dispatchEvent(new Event("input",{bubbles:true}));
    await step("text");await step("memo");
    ok(hub.querySelector("textarea").value.includes("demo.rs")&&latest.body==="draft","source draft only");
    hub.querySelector('[data-op="chat"]').click();await wait();
    const chat=k=>find("#ai-chat [data-chat="+k+"]");
    ok(chat("mode").options.length===3,"chat permission");
    chat("create").click();await wait();
    chat("prompt").value="test";chat("prompt").dispatchEvent(new Event("input"));
    chat("send").click();
    for(let i=0;i<4;i++)await wait();
    ok(!chat("stop").hidden&&chat("messages").textContent.includes("Đăng"),"stream partial");
    for(let i=0;i<3;i++)await wait();
    ok(calls.includes("chat_tail")&&chat("stop").hidden,"stream end");
    ok(chat("messages").textContent.includes("Đăng nhập")&&!chat("messages").querySelector("img"),"safe answer "+errors);
    chat("search").value="dang nhap";chat("search").dispatchEvent(new Event("input"));
    ok(chat("messages").textContent.includes("Đăng nhập"),"accent search");
    chat("fork").click();await wait();
    const tab=id=>chat("tabs").querySelector('[data-id="'+id+'"]');
    ok(tab("c")&&tab("d")&&!chat("messages").textContent.includes("Đăng nhập"),"clean fork "+errors);
    const type=s=>{chat("prompt").value=s;chat("prompt").dispatchEvent(new Event("input"))};
    type("Draft B");tab("c").click();await wait();
    type("A only");chat("send").click();await wait();tab("d").click();await wait();
    ok(chat("prompt").value==="Draft B"&&!chat("send").disabled,"separate draft");
    chat("send").click();await wait();
    ok(chat("count").textContent.includes("2 / 2"),"parallel");
    tab("c").click();await wait();tab("d").click();
    for(let i=0;i<6;i++)await wait();
    ok(chat("messages").textContent.includes("B answer")&&!chat("messages").textContent.includes("A only"),"parallel routing "+errors);
    ok(find("#ai-chat").scrollWidth<=find("#ai-chat").clientWidth+1,"chat overflow");
    chat("close").click();await wait();
    hub.querySelector('[data-op="chat"]').click();await wait();
    ok(tab("c")&&tab("d")&&chat("messages").textContent.includes("B answer"),"restore tabs");
    chat("close").click();await wait();
    const beforeSend=calls.filter(c=>c==="chat_send").length;
    hub.querySelector('[data-op="repos"]').click();await wait();
    find('#ai-desk [data-action="evaluate"]').click();await wait();
    ok(chat("mode").value==="private","analysis private preview");
    chat("create").click();await wait();
    ok(chat("prompt").value.includes("example/demo")&&!chat("prompt").value.includes("demo.rs"),"public metadata only");
    ok(chat("graph").parentElement.hidden,"private graph isolation");
    ok(calls.filter(c=>c==="chat_send").length===beforeSend,"no auto send");
    chat("close").click();await wait();
    hub.querySelector('[data-op="disable"]').click();await wait();
    ok(!d.accounts[0].enabled&&d.accounts[1].enabled&&!errors.length,errors.join(",")||"detach only A");
    ok(hub.textContent.includes("API tính phí đang tắt"),"Claude off");
    let secrets;
    const credential=await AIConnect.credential(async(title,form)=>{
      const fields=form.querySelectorAll("input");
      secrets=fields[1];ok(secrets.type==="password"&&!fields[3].checked&&!fields[2].value,"consent default");
      secrets.value="demo";fields[2].value="0.25";fields[3].checked=true;
      return "connect";
    });
    ok(credential.consent&&credential.cents===25&&!secrets.value,"Claude form");
    let opened=0;
    await AIConnect.channels({call:async()=>opened++,toast:()=>{},act:f=>f,ask:async(title,form)=>{
      ok(form.querySelectorAll("[data-link]").length===4,"linked assistants");
      ok(form.textContent.includes("Muse")&&!opened,"no automatic open");
    }});
    const ops=[];
    await AIConnect.pair({ctx:{project:"p",room:"r",title:"Room"},h:{id:"trial",package:{goal:"test"}},esc:String,toast:()=>{},call:async(cmd,{input})=>{
      ops.push(input.op);
      ok(input.package==="trial"&&input.room==="r","MCP scope");
      if(input.op==="mcp_approve")ok(input.code==="012345"&&input.session==="local","approval binding");
      return {state:ops.length===1?{session:"local",paired:true,until:1}:null,logs:[],exe:"WorkSpace.exe"}
    },ask:async(title,form)=>{
      ok(JSON.parse(form.querySelector("textarea").value).mcpServers["workspace-hub"].args[0]==="--ai-mcp","stdio");
      if(ops.length===1){form.querySelector("input").value="012345";return "approve"}
      return "cancel"
    }});
    ok(ops.join(",")==="mcp_status,mcp_approve,mcp_status","MCP approval");
    document.body.textContent="PASS projects, inspector and AI Hub A–E "+innerWidth+"x"+innerHeight;
  }catch(e){document.body.textContent="FAIL "+e.message}
}
const ui=path.resolve(__dirname,"../ui");
async function check(width,height){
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
    await send("Page.navigate",{url:pathToFileURL(path.join(ui,"index.html")).href},sessionId);
    const {result,exceptionDetails}=await send("Runtime.evaluate",{
      expression:"(async()=>{if(document.readyState!=='complete')await new Promise(r=>addEventListener('load',r,{once:true}));await ("+run.toString()+")();return document.body.textContent})()",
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
check(1000,720).then(()=>check(1680,1050)).catch(e=>{console.error(e);process.exitCode=1});
