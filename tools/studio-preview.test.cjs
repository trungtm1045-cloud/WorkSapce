const {check}=require("./project-scan.test.cjs");
async function scenario(){
 const wait=(ms=100)=>new Promise(r=>setTimeout(r,ms)),ok=(a,b)=>{if(!a)throw Error(b)};
 try{
 await wait();
 const host=document.getElementById("ai-desk");
 // A prior initialization may have stopped immediately after attachShadow.
 if(!location.hash){
  if(!host.shadowRoot)host.attachShadow({mode:"open"});
  document.querySelector('[data-page="studio"]').click();
 }
 for(let i=0;i<60&&!document.getElementById("ai-desk").shadowRoot?.getElementById("thread")?.textContent.includes("WebView2");i++)await wait();
 const root=document.getElementById("ai-desk").shadowRoot,d=id=>root.getElementById(id);
 ok(d("thread").textContent.includes("WebView2"),"seed "+d("thread").textContent.slice(0,55));
 const prompt=d("prompt");
 ok(window.setupStudioChat({demo:true})===host.studioController&&d("prompt")===prompt,"reuse Studio without resetting chat");
 ok(root.querySelector(".mozzy-stage video.show").poster.endsWith("/logo.png"),"new logo fallback");
 function toggleSide(){
  const toggle=d("hide"),title=d("studioBar").querySelector("h1"),left=title.getBoundingClientRect().left;
  ok(d("sidebar").contains(toggle),"collapse button inside Studio sidebar");
  toggle.click();
  ok(d("sidebar").hidden&&toggle.getAttribute("aria-expanded")==="false"&&title.offsetWidth&&left===title.getBoundingClientRect().left,"persistent title");
  ok(toggle.offsetWidth===6&&toggle.offsetHeight===d("shell").clientHeight&&getComputedStyle(toggle.querySelector("svg")).display==="none","Studio edge");
  toggle.click();ok(!d("sidebar").hidden&&toggle.getAttribute("aria-expanded")==="true","expand sidebar")
 }
 toggleSide();
 d("previewCases").click();ok(d("previewPanel").open,"panel");d("previewPanel").close();
 d("prompt").value="hello";d("prompt").oninput();d("send").click();await wait();
 if(d("modal").open)d("modal").querySelector("form").requestSubmit();
 await wait(2000);ok(d("thread").textContent.split("hello").length>=3,"response "+d("thread").textContent.slice(-110));
 d("botChat").click();await wait();
 toggleSide();
 const choose=k=>root.querySelector('[data-platform="'+k+'"]').click(),box=d("webBotBox");
 for(const k of ["gpt","gemini","grok","claude","deepseek","muse"]){
  choose(k);await wait();ok(!box.querySelector("input"),"isolated");box.querySelector("button").click();
  box.querySelector("input").value="test-"+k;box.querySelector("form").requestSubmit()
 }
 choose("gpt");ok(box.textContent.includes("test-gpt")&&!box.textContent.includes("test-muse"),"history");
 d("webBotExit").click();ok(!localStorage.getItem("studio.desk.v3"),"storage");
 const login=async()=>{
  d("account").click();d("menu").querySelector(".vendorRow").click();d("menu").querySelector(".vendorAdd").click();
  d("modal").querySelector("form").requestSubmit();await wait();
  ok(!d("authWait").hidden&&d("account").disabled,"waiting");await wait(1550);
  ok(d("authWait").hidden&&!d("account").disabled,"unlocked")
 };
 await login();d("account").click();d("menu").querySelector(".vendorRow").click();
 ok(d("menu").querySelector('[data-profile="C"]'),"added C");
 d("previewCases").click();d("sample-auth").value="timeout";d("previewPanel").querySelector("footer button:last-child").click();
 await login();ok(!d("toast").hidden,"timeout notification");
 document.querySelector('[data-page="projects"]').click();await wait();document.querySelector('[data-page="studio"]').click();await wait();
 ok(d("thread").textContent.includes("hello"),"retained session");
 document.body.textContent="PASS Studio preview "+document.documentElement.lang
 }catch(e){document.body.textContent="FAIL "+e.stack}
}
(async()=>{for(const lang of ["vi","en","zh","ja"])await check(1280,800,scenario,lang,lang==="vi"?"":"#studio-preview")})().catch(e=>{console.error(e);process.exitCode=1});
