const {check}=require("./project-scan.test.cjs");
async function scenario(){
 const wait=()=>new Promise(r=>setTimeout(r,80));
 const ok=(b,msg)=>{if(!b)throw Error(msg)};
 try{
 await wait();document.querySelector('[data-page="studio"]').click();await wait();
 const host=document.getElementById("ai-desk").cloneNode(false);
 document.getElementById("ai-desk").replaceWith(host);
 const sessions=[],turns=[],ops=[],signedOut=new Set(),initialized=new Set(),webOps=[],nativeWebIds=new Set();
 async function call(cmd,args){
   if(cmd==="studio_check")return {details:{profiles:[{label:"A",windows:[{minutes:300,used:10}]}]}};
   if(cmd==="studio_web"){if(args.provider)nativeWebIds.add(args.id);if(nativeWebIds.has(args.id)){webOps.push({...args});return}ops.push(args.op);return}

   const p=args.payload;
   if(p.op==="openBotProfile"){ops.push("bot:"+p.provider+":"+p.id+(p.botId?":"+p.botId:""));return {opened:true,mode:"browserProfile"}}
   if(p.op==="providerIcon")return p.vendor==="codex"?{dataUrl:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY44AAAAASUVORK5CYII="}:null;
   if(p.op==="externalCliInfo"){ops.push("info:"+p.vendor);return {status:"installed"}}
   if(p.op==="launchExternalCli"){ops.push("launch:"+p.vendor);return true}
   if(p.op==="logoutProfile"){if(p.profile==="G")ok(p.confirmShared===true,"shared Anti confirmation");ops.push("logout:"+p.profile);signedOut.add(p.profile);return true}
   if(p.op==="profileInfo")return {status:!initialized.has(p.profile)?"uninitialized":signedOut.has(p.profile)?"signedOut":"local",windows:[{minutes:300,used:10,reset:Date.now()/1000+86400}]};
   if(p.op==="loginEmpty"){ops.push("login:"+p.profile);initialized.add(p.profile);signedOut.delete(p.profile);return true}
   if(p.op==="refreshPrices")return false;
   if(p.op==="models"){ops.push("models:"+p.profile);if(p.profile==="G")return ["High","XHigh","Medium","Low"].map(x=>({id:"gemini-"+x,name:"Gemini Helium ("+x+")"}));return [{id:"m",name:"Model A",efforts:["low","medium","high","xhigh"].map(reasoningEffort=>({reasoningEffort}))}]}
   const c=sessions.find(x=>x.id===p.session);
   if(p.op==="switchProfile"){
     ok(p.from===c.profile,"profile guard");
     c.profile=p.profile;c.pending=p.context;
   }
   if(p.op==="setModel"){c.model=p.model;c.effort=p.effort}
   if(p.op==="saveMemo"){c.note=p.note;c.pending=p.pending}
   if(p.op==="delete"){sessions.splice(sessions.findIndex(c=>c.id===p.id),1);return {sessions:[...sessions],turns}}
   if(p.op==="create")sessions.unshift({...p,count:0,measured:0});
   if(p.op==="pickText")return {name:"file.js",folder:"demo",text:"<img src=x>hello"};
   if(p.op==="delta"){
      if(!p.offset)return {text:"ộ",offset:3};
      ok(p.offset===3&&d("thread").textContent.includes("ộ"),"utf8 delta");
      turns[0].state="completed";turns[0].reply="<div>reply</div>";ops.push("delta");return null
   }
   if(p.op==="submit"){turns.push({...p,profile:c.profile,state:turns.length?"completed":"running",tokens:99,reply:"",usage:{model:"test",input:80,output:19}});c.count++;c.pending=""}
   return {sessions:sessions.map(c=>({...c})),turns,note:c?.note,pending:c?.pending}
 }

 // Both clean install and legacy placeholder migration must start with no fake profiles.
 if(innerWidth<1200)localStorage.setItem("studio.desk.v3",JSON.stringify({accounts:["A","B","G"],profile:"A",folders:[],links:{}}));
 else localStorage.removeItem("studio.desk.v3");

 const obj=window.setupStudioChat({call,act:fn=>fn,demo:false,projects:new Map([[1,{name:"sample",path:"demo"}]])});
 obj.navigate(true);await wait();
 const root=host.shadowRoot,d=id=>root.getElementById(id);
 ok(!d("manager")&&!document.getElementById("ai-tabs"),"retired menu");

 ok(sessions.length===0,"opening studio does not create chat");
 d("account").click();ok(d("menu").querySelector(".vendorCount").textContent==="0","fresh or migrated GPT count zero");d("menu").querySelector(".vendorRow").click();
 ok(!d("menu").querySelector("[data-profile=A]")&&!d("menu").querySelector("[data-profile=B]"),"no seed account rows");
 d("menu").querySelector(".vendorAdd").click();d("modal").querySelector("form").requestSubmit();await wait();
 ok(ops.includes("login:A")&&JSON.parse(localStorage.getItem("studio.desk.v3")).accounts.includes("A"),"first actual login registers A");
 d("account").click();d("menu").querySelector(".vendorRow").click();d("menu").querySelector(".vendorAdd").click();d("modal").querySelector("form").requestSubmit();await wait();
 d("account").click();d("menu").querySelectorAll(".vendorRow")[2].click();d("menu").querySelector(".vendorAdd").click();d("modal").querySelector("form").requestSubmit();await wait();
 ok(ops.includes("login:B")&&ops.includes("login:G"),"actual registrations B and G");

 d("new").click();await wait();ok(sessions.length===1&&d("quota").getAttribute("aria-label").includes("90%"),"account");


 // Bot Chat is a separate embedded website view; assistant profiles and CLI remain intact.
 ok(d("assistants").previousElementSibling.id==="new"&&d("botChat").previousElementSibling.id==="assistants","separate assistant and Bot Chat navigation");
 d("prompt").value="CLI draft before Bot Chat";d("prompt").oninput();
 d("botChat").click();await wait();ok(!d("webChatArea").hidden&&!d("botPanel").open&&d("webBotSelect").querySelectorAll(".webBotChip").length===6,"six embedded platforms");
 ok(!webOps.length,"no provider automatically opened from fresh view");
 const chooseWeb=p=>d("webBotSelect").querySelector('[data-platform="'+p+'"]').click();
 chooseWeb("gpt");await wait();const w1=webOps.find(o=>o.op==="open");ok(w1.provider==="gpt"&&w1.url==="","fixed provider native pane");
 chooseWeb("gemini");await wait();const opened=webOps.filter(o=>o.op==="open");const w2=opened.at(-1);
 ok(opened.length===2&&w2.provider==="gemini"&&w1.id!==w2.id&&webOps.some(o=>o.op==="close"&&o.id===w1.id),"provider switch closes old view and opens fresh UUID");
 chooseWeb("gemini");await wait();ok(webOps.filter(o=>o.op==="open").length===2,"same provider selection not duplicated");
 d("webBotToolbar").querySelector('[data-bot-web=reload]').click();await wait();ok(webOps.some(o=>o.op==="reload"&&o.id===w2.id&&!o.provider),"reload exact view no provider override");
 d("webBotExit").click();await wait();ok(d("webChatArea").hidden&&d("prompt").value==="CLI draft before Bot Chat"&&sessions.length===1,"return to original draft");
 d("botChat").click();await wait();const w3=webOps.filter(o=>o.op==="open").at(-1);ok(w3.provider==="gemini"&&w3.id!==w2.id,"reopen recent persistent provider with fresh UUID");
 d("assistants").click();await wait();ok(d("botPanel").open&&d("webChatArea").hidden&&webOps.some(o=>o.op==="close"&&o.id===w3.id),"assistants close embedded view");
 d("botPanel").close();d("prompt").value="";d("prompt").oninput();

 // Bot profiles are separate from Studio chats and opened only via explicit launch.
 localStorage.removeItem("studio.botProfiles.v1");
 d("assistants").click();ok(d("botPanel").open&&d("botPanel").querySelectorAll(".botIntro>div").length===5,"five bot providers");
 const addBot=(provider,alias,account)=>{d("botPanel").querySelector(".botHeader .primary").click();const f=d("botForm");f.elements.provider.value=provider;f.elements.provider.onchange();f.elements.alias.value=alias;f.elements.account.value=account;f.requestSubmit()};
 addBot("dot","Dot cá nhân","Personal");
 addBot("dot","Dot công việc","Work");
 const saved=JSON.parse(localStorage.getItem("studio.botProfiles.v1"));
 ok(saved.length===2&&saved[0].id!==saved[1].id&&saved.every(p=>p.provider==="dot"),"two distinct same-provider profiles");
 ok(d("botCount").textContent==="2"&&sessions.length===1,"separate bot count");
 const cards=()=>[...d("botPanel").querySelectorAll(".botCard")];
 cards()[1].querySelector(".botEdit").click();ok(d("botForm").elements.provider.disabled,"provider fixed to stable profile");
  d("botForm").elements.alias.value="Dot renamed";
 const avatarCanvas=document.createElement("canvas");avatarCanvas.width=avatarCanvas.height=12;
 const context=avatarCanvas.getContext("2d");context.fillStyle="#f5624a";context.fillRect(0,0,12,12);
 const blob=await new Promise(resolve=>avatarCanvas.toBlob(resolve,"image/png"));const dt=new DataTransfer();dt.items.add(new File([blob],"avatar.png",{type:"image/png"}));
 const avatar=d("botForm").elements.avatar;avatar.files=dt.files;await avatar.onchange();d("botForm").requestSubmit();
 const renamed=JSON.parse(localStorage.getItem("studio.botProfiles.v1"));ok(renamed[1].alias==="Dot renamed"&&renamed[1].id===saved[1].id&&renamed[1].avatar.startsWith("data:image/png;base64,"),"rename retains UUID");
 d("botPanel").close();d("assistants").click();ok(cards()[1].querySelector(".botAvatar img")&&cards()[1].textContent.includes("Dot renamed"),"reopen preserves avatar and alias");cards()[1].querySelector(".botOpen").click();await wait();ok(ops.includes("bot:dot:"+saved[1].id),"open selected profile only");
  ok(ops.filter(x=>x.startsWith("bot:")).length===1,"explicit launch only");
 cards()[1].querySelector(".botLogout").click();ok(ops.filter(x=>x.startsWith("bot:")).length===1,"bot logout opens only after manual confirmation");
 d("botPanel").querySelector(".botFormActions .primary").click();await wait();ok(ops.filter(x=>x==="bot:dot:"+saved[1].id).length===2,"manual bot logout opens exact profile");
 cards()[0].querySelector(".botDelete").click();ok(JSON.parse(localStorage.getItem("studio.botProfiles.v1")).length===2,"delete confirmation");
 d("botPanel").querySelector(".botDanger").click();ok(JSON.parse(localStorage.getItem("studio.botProfiles.v1")).length===1&&d("botCount").textContent==="1","delete alias only");
  d("botPanel").querySelector(".botHeader .primary").click();const gf=d("botForm");gf.elements.provider.value="grokbot";gf.elements.provider.onchange();gf.elements.alias.value="Grok Bot";
 gf.elements.botId.value="not-a-uuid";gf.requestSubmit();ok(JSON.parse(localStorage.getItem("studio.botProfiles.v1")).length===1,"invalid bot UUID rejected");
 const botUuid=crypto.randomUUID();gf.elements.botId.value=botUuid;gf.requestSubmit();
 const grok=JSON.parse(localStorage.getItem("studio.botProfiles.v1")).at(-1);cards().at(-1).querySelector(".botOpen").click();await wait();ok(ops.includes("bot:grokbot:"+grok.id+":"+botUuid),"Grok UUID forwarded");
 d("botPanel").close();
 // Bot panel is modal; the original Studio session and unsent draft survive.
 ok(sessions.length===1&&!d("botPanel").open,"return to original Studio chat");

 d("full").click();await wait();
 ok(host.clientWidth===innerWidth&&host.clientHeight===innerHeight,"full window");
 d("full").click();await wait();
 const style=id=>getComputedStyle(d(id)).backgroundColor;
 for(const mode of ["classic","top","rail"]){
   const nav=document.querySelector("#nav-style");nav.value=mode;nav.dispatchEvent(new Event("change"));await wait();
   for(const theme of ["paper","midnight","ocean","iris","forest","plum","linen","peach","lagoon"]){
     document.documentElement.dataset.theme=theme;
     void d("new").offsetWidth; await Promise.all(d("new").getAnimations().map(a=>a.finished.catch(()=>{})));
     const before=style("shell"),button=style("new");
     d("right").click();d("menu").querySelectorAll("button")[1].click();await wait();
     ok(!d("pane").hidden&&d("nativeBox").clientHeight>50,"web visible");
     ok(style("shell")===before&&style("new")===button&&before===getComputedStyle(document.body).backgroundColor,"theme "+button+" "+style("new")+" "+style("shell")+" "+theme+" "+before+" "+getComputedStyle(document.body).backgroundColor);
     ok(host.clientWidth>=host.parentNode.parentNode.clientWidth-2&&host.clientHeight>320,"full "+host.clientWidth);
     ok(d("shell").scrollWidth<=host.clientWidth+1,"overflow");
     if(!ops.includes("open")){
        d("address").querySelector("input").value="localhost:7019/swagger";d("address").requestSubmit();await wait();
        ok(ops.includes("open")&&!turns.length,"web isolation");
     }
     d("close").click()
   }
 }
 ok(ops.includes("close"),"close");
 d("prompt").value="draft";d("prompt").oninput();
 d("nav").querySelector(".cap button").click();d("menu").querySelectorAll("button")[1].click();await wait();
 ok(d("scope").textContent==="demo"&&!d("prompt").value,"project");
 const original=sessions[0].id;
 const accountGroup=i=>{d("account").click();d("menu").querySelectorAll(".vendorRow")[i].click()};
 const accountPick=(i,p)=>{accountGroup(i);d("menu").querySelector('[data-profile="'+p+'"]').click()};
 const accountAdd=i=>{accountGroup(i);d("menu").querySelector(".vendorAdd").click()};
 d("account").click();await wait();
 ok(d("menu").querySelectorAll(".vendorRow").length===5&&d("menu").querySelectorAll(".vendorMark").length===5,"vendor logos");
 ok(d("menu").querySelector(".vendorCount").textContent==="2","profile count");
 ok(d("menu").querySelectorAll(".vendorMark img").length===1&&d("menu").querySelector("[data-vendor-icon=DeepSeek]").textContent==="DS","native icon and fallback");
 ok(!root.querySelector(".brand .logo")&&root.querySelector(".brand").textContent.includes("AI Studio"),"header logo removed");
 d("menu").querySelectorAll(".vendorRow")[3].click();await wait();d("modal").querySelector("form").requestSubmit();await wait();ok(ops.includes("launch:deepseek"),"DeepSeek CLI");
 d("account").click();d("menu").querySelectorAll(".vendorRow")[4].click();await wait();d("modal").querySelector("form").requestSubmit();await wait();ok(ops.includes("launch:grok"),"Grok CLI");
 accountPick(0,"B");await wait();
 ok(sessions.length===2&&sessions[0].id===original,"same chat on switch");
 ok(sessions[0].profile==="B"&&d("scope").textContent==="demo","switch");
 d("right").click();d("menu").querySelector("button").click();await wait();
 ok(!d("view").querySelector("img")&&d("view").textContent.includes("hello"),"escaped file");
 d("pathbar").querySelectorAll("button")[1].click();d("close").click();
 d("send").click();await wait();
 for(let i=0;i<12&&!ops.includes("delta");i++)await wait();
 ok(ops.includes("delta")&&d("thread").textContent.includes("80 in / 19 out"),"live delta and usage");
 ok(turns.length===1&&turns[0].text.includes("hello")&&d("thread").textContent.includes("<div>reply")&&!d("prompt").value,"submit");
 d("prompt").value="unsent";d("prompt").oninput();
 d("topic").click();d("menu").querySelector("button").click();
 d("modal").querySelector("textarea").value="remember demo";
 d("modal").querySelector("form").requestSubmit();await wait();
 accountPick(0,"A");await wait();
 const preview=d("modal").querySelector("textarea[name=context]");
 ok(preview.value.includes("hello")&&!preview.value.includes("unsent")&&!preview.value.includes("draft"),"only completed chat context");
 d("modal").close();ok(sessions[0].profile==="B","switch cancelled");
 accountPick(0,"A");await wait();
 d("modal").querySelector("form").requestSubmit();await wait();
 ok(sessions[0].profile==="A"&&sessions[0].id===original&&sessions[0].note==="remember demo"&&sessions[0].pending.includes("hello"),"shared note and memory");
 ok(d("prompt").value==="unsent"&&d("thread").textContent.includes("Codex B")&&turns.length===1,"draft, attribution and no automatic message");
 d("memo").click();
 const staged=d("modal").querySelector("[name=pending]");
 ok(staged.value.includes("hello"),"pending memo available");
 staged.value="approved summary";
 d("modal").querySelector("form").requestSubmit();await wait();
 ok(sessions[0].pending==="approved summary","edited handoff");
 d("prompt").value="second question";d("prompt").oninput();d("send").click();await wait();
 ok(turns.length===2&&turns[1].profile==="A"&&!sessions[0].pending,"new message only on send");
 accountPick(0,"B");await wait();
 const delta=d("modal").querySelector("textarea[name=context]").value;
 ok(delta.includes("second question")&&!delta.includes("hello"),"only newer turns on return");
 d("modal").close();
 accountPick(2,"G");await wait();
 ok(d("modal").querySelector("textarea[name=context]").value.includes("hello"),"fresh destination");
 d("modal").querySelector("form").requestSubmit();await wait();
 ok(sessions[0].id===original&&sessions[0].profile==="G"&&turns.length===2,"Anti same side chat");
 d("model").click();d("menu").querySelector(".modelHead .i").click();await wait();
 const variants=root.querySelectorAll(".modelChoices button");ok(variants.length===2&&variants[1].textContent.includes("Gemini Helium"),"one Anti model");
 variants[1].click();const anti=d("menu").querySelector("input");anti.value="2";anti.onchange();
 d("menu").querySelector(".applyModel").click();await wait();ok(sessions[0].model==="gemini-High"&&!sessions[0].effort,"Anti level mapping");
 root.querySelector(".chatLink:not(.sub)").click();await wait();
 ok(d("memo").hidden,"no note leakage");
 ok(d("prompt").value==="draft","restore");
 d("quota").click();ok(d("menu").textContent.includes("90%")&&d("menu").textContent.includes("Còn"),"quota");
 const right=b=>b.dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true}));
 const option=i=>d("menu").querySelectorAll("button")[i].click();
 right(root.querySelector(".project button"));option(0);ok(d("symbols").children.length>=20,"icons");
 d("symbols").children[4].click();d("colors").children[3].click();d("modal").querySelector("form").requestSubmit();
 right(root.querySelector(".project button"));option(1);ok(root.querySelectorAll(".project svg").length===3,"pin");
 right(root.querySelector(".chatLink"));option(0);d("modal").querySelector("input").value="Updated";d("modal").querySelector("form").requestSubmit();
 ok(root.querySelector(".chatLink").textContent.includes("Updated"),"rename");
 const old=sessions.length;
 right(root.querySelector(".chatLink"));option(1);d("modal").querySelector("form").requestSubmit();await wait();ok(sessions.length===old-1,"delete");
 accountAdd(0);d("modal").querySelector("form").requestSubmit();await wait();
 ok(ops.includes("login:C"),"Codex C");
 for(const [v,code] of [["Anti","GB"],["Claude","HA"]]){
   accountAdd(v==="Anti"?2:1);
   d("modal").querySelector("select").value=v;d("modal").querySelector("form").requestSubmit();await wait();
   ok(ops.includes("login:"+code),v);
 }
 right(d("account"));option(0);
 d("modal").querySelector("input").value="Primary";d("modal").querySelector("form").requestSubmit();
 ok(d("account").textContent.includes("Primary"),"account alias");

 d("model").click();d("menu").querySelector(".modelHead .i").click();await wait();
 d("menu").querySelectorAll(".modelChoices button")[1].click();
 const slider=d("menu").querySelector("input");ok(slider.max==="3"&&!d("effort"),"one model selector");
 slider.value="1.65";slider.oninput();ok(slider.value==="1.65","smooth");slider.onchange();ok(slider.value==="2","snap");
 const ticks=[...root.querySelectorAll(".ticks i")],bounds=slider.getBoundingClientRect();
 for(const i of [3,2,1,0]){
  slider.value=i;slider.oninput();
  const x=ticks[i].getBoundingClientRect().left-bounds.left;
  const fill=parseFloat(getComputedStyle(slider.parentNode,"::before").width);
  ok(Math.abs(x-(14+(bounds.width-28)*i/3))<1&&Math.abs(fill-x)<1,"slider tick and fill "+i);
 }
 d("menu").querySelector(".applyModel").click();await wait();
 ok(sessions.length===1&&d("prompt").value==="draft","model without new chat");
 ok(sessions[0].effort==="low","effort");
 const count=ops.length;d("model").click();await wait();ok(ops.length===count,"model cache");
 right(root.querySelector(".project button"));option(2);d("modal").querySelector("form").requestSubmit();await wait();
 ok(!root.querySelector(".project")&&root.querySelectorAll(".chatLink").length===sessions.length,"remove project only");

 // Exact sign-in: a previously registered D is signed out, not replaced by A/B.
 accountAdd(0);d("modal").querySelector("form").requestSubmit();await wait();ok(ops.includes("login:D"),"D newly registered");
 signedOut.add("D");const nD=ops.filter(x=>x==="login:D").length,priorProfile=sessions[0].profile;
 accountPick(0,"D");await wait();ok(d("modal").open&&d("modal").textContent.includes("Codex D")&&ops.filter(x=>x==="login:D").length===nD,"D sign-in prompt exact slot");
 d("modal").close();ok(sessions[0].profile===priorProfile,"cancel exact-slot login does not switch");
 accountPick(0,"D");await wait();d("modal").querySelector("form").requestSubmit();await wait();
 ok(ops.filter(x=>x==="login:D").length===nD+1&&!signedOut.has("D"),"confirmed exact-slot D login");
 if(d("modal").open)d("modal").close();

 const beforeLogout=sessions.length,currentProfile=sessions[0].profile;
 right(d("account"));option(1);ok(!ops.some(x=>x.startsWith("logout:")),"no logout before confirmation");d("modal").close();
 right(d("account"));option(1);d("modal").querySelector("form").requestSubmit();await wait();
 ok(ops.includes("logout:"+currentProfile)&&sessions.length===beforeLogout,"logout exact profile retains history");
 accountGroup(2);right(d("menu").querySelector('[data-profile="G"]'));option(1);ok(d("modal").textContent.includes("CLI")&&!ops.includes("logout:G"),"warn shared Anti before logout");
 d("modal").querySelector("form").requestSubmit();await wait();ok(ops.includes("logout:G")&&sessions.length===beforeLogout,"confirmed shared logout fixture");
 document.body.textContent="PASS Studio desk + 9 themes x 3 layouts "+innerWidth+" "+document.documentElement.lang;
 }catch(e){document.body.textContent="FAIL "+e.message+" "+e.stack}
}
(async()=>{for(const language of ["vi","en","zh","ja"])for(const [w,h] of [[1000,720],[1680,1050]])await check(w,h,scenario,language)})().catch(e=>{console.error(e);process.exitCode=1});
