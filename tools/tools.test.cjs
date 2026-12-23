const {check}=require("./project-scan.test.cjs");
async function scenario(){
 const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms));
 function ok(v,msg){if(!v)throw Error(msg)}
 try{
  $('[data-page="support"]').click();
  for(let i=0;i<50&&!$(".tool-cards");i++)await wait(80);
  ok($(".tool-cards"),$("#toasts").textContent||"missing grid");
  const cards=[...document.querySelectorAll(".tool-cards button:first-child")];
  for(const b of cards){
   const card=b.parentElement;
   ok(b.offsetWidth===card.clientWidth&&b.offsetHeight===card.clientHeight,"full card target");
  }
  const star=cards[0].nextElementSibling,box=star.getBoundingClientRect();
  ok(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===star,"independent favorite");
  const left=e=>e.getBoundingClientRect().left;
  ok(new Set(cards.map(b=>Math.round(left(b.querySelector("strong"))-left(b)))).size===1,"card alignment");
  for(const p of powerCatalog()){
   const b=cards.find(b=>b.querySelector("strong").textContent===p.name);
   const expected=document.createElement("span");expected.innerHTML=p.svg;
   ok(b&&b.firstElementChild.firstElementChild.isEqualNode(expected.firstElementChild),p.name+" icon");
  }
  function open(n){[...document.querySelectorAll(".tool-cards strong")].find(e=>e.textContent===n).click()}
  open("Smart Input");await wait(60);
  const input=$("#helper-work textarea");
  input.value='{"user":{"id":7}}';input.dispatchEvent(new Event("input"));await wait(300);
  ok($(".tool-output button"),"detect");
  $(".tool-output button").click();await wait(60);
  ok($(".tool-output").textContent.includes("user"),"JSON");
  const select=$("#helper-work select");select.value="Tree";select.onchange();await wait(80);
  ok($(".tool-output details").open,"tree");
  ok(ToolConvert.classes(JSON.parse(input.value),"C#").includes("UserModel"),"C#");
  ok(ToolConvert.classes(JSON.parse(input.value),"TypeScript").includes("interface Root"),"TS");
  for(const [lang,shape] of [["Go","type Root struct"],["Java","class Root"],["Rust","pub struct Root"]])ok(ToolConvert.classes(JSON.parse(input.value),lang).includes(shape),lang);
  ok(ToolConvert.calc("2*(3+4)^2")=="98","calc");
  ok(ToolConvert.time("0").includes("1970"),"time");
  ok($(".pt-open strong").textContent==="Alt+Tab per monitor","names");
  document.body.textContent="PASS Tools";
 }catch(e){document.body.textContent="FAIL "+e.stack}
}
check(1280,800,scenario,"vi").catch(e=>{console.error(e);process.exitCode=1});
