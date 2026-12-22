const {check}=require("./project-scan.test.cjs");
async function scenario(){
 const wait=()=>new Promise(r=>setTimeout(r,80));
 const ok=(b,msg)=>{if(!b)throw Error(msg)};
 try{
 await wait();document.querySelector('[data-page="studio"]').click();await wait();
 const host=document.getElementById("ai-desk").cloneNode(false);
 document.getElementById("ai-desk").replaceWith(host);
 const sessions=[],turns=[],ops=[];
 async function call(cmd,args){
   if(cmd==="studio_check")return {details:{profiles:[{label:"A",windows:[{minutes:300,used:10}]}]}};
   if(cmd==="studio_web"){ops.push(args.op);return}
   const p=args.payload;
   if(p.op==="profileInfo")return {status:"local",windows:[{minutes:300,used:10,reset:Date.now()/1000+86400}]};
   if(p.op==="loginEmpty"){ops.push("login:"+p.profile);return true}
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
 const obj=window.setupStudioChat({call,act:fn=>fn,demo:false,projects:new Map([[1,{name:"sample",path:"demo"}]])});
 obj.navigate(true);await wait();
 const root=host.shadowRoot,d=id=>root.getElementById(id);
 ok(!d("manager")&&!document.getElementById("ai-tabs"),"retired menu");
 d("new").click();await wait();ok(sessions.length===1&&d("quota").getAttribute("aria-label").includes("90%"),"account");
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
     if(!ops.length){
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
 d("account").click();d("menu").querySelectorAll("button")[1].click();await wait();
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
 d("account").click();d("menu").querySelector("button").click();await wait();
 const preview=d("modal").querySelector("textarea[name=context]");
 ok(preview.value.includes("hello")&&!preview.value.includes("unsent")&&!preview.value.includes("draft"),"only completed chat context");
 d("modal").close();ok(sessions[0].profile==="B","switch cancelled");
 d("account").click();d("menu").querySelector("button").click();await wait();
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
 d("account").click();d("menu").querySelectorAll("button")[1].click();await wait();
 const delta=d("modal").querySelector("textarea[name=context]").value;
 ok(delta.includes("second question")&&!delta.includes("hello"),"only newer turns on return");
 d("modal").close();
 d("account").click();d("menu").querySelectorAll("button")[2].click();await wait();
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
 d("account").click();option(3);d("modal").querySelector("form").requestSubmit();await wait();
 ok(ops.includes("login:C"),"Codex C");
 for(const [v,code] of [["Anti","GB"],["Claude","HA"]]){
   d("account").click();
   [...d("menu").querySelectorAll("button")].at(-1).click();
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
 document.body.textContent="PASS Studio desk + 9 themes x 3 layouts "+innerWidth+" "+document.documentElement.lang;
 }catch(e){document.body.textContent="FAIL "+e.message+" "+e.stack}
}
(async()=>{for(const language of ["vi","en","zh","ja"])for(const [w,h] of [[1000,720],[1680,1050]])await check(w,h,scenario,language)})().catch(e=>{console.error(e);process.exitCode=1});
