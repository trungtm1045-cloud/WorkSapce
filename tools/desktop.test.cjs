"use strict";
const {check}=require("./project-scan.test.cjs");
async function scenario(){
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 const assert=(b,msg)=>{if(!b)throw Error(msg)};
 const $=s=>document.querySelector(s);
 try{
   assert(!window.setupDesktop,"eager loading");
   const open=async()=>{
     $('[data-page="desktop"]').click();
     for(let i=0;i<60&&!$(".desk-card");i++)await wait(60);
     await wait(160);
     assert(!$("#page-desktop").hidden,"route");
   };
   await open();
   const cards=[...document.querySelectorAll(".desk-card")];
   assert(cards.length===2,"two controls");
   assert(document.querySelectorAll(".desk-group").length===3,"three groups");
   assert([...document.querySelectorAll(".desk-glyph svg")].every(n=>n.children.length),"icons");
   for(const card of cards){
     card.click();await wait(5);
     assert(card.getAttribute("aria-pressed")==="true",card.dataset.module);
   }
   assert($("#desk-root").scrollWidth<=$("#desk-root").clientWidth+1,"horizontal overflow");
   $('[data-page="projects"]').click();await wait(60);await open();
   assert($('.desk-card[data-module="bar"]').getAttribute("aria-pressed")==="true","state");
   $("#desk-stop").click();
   assert(!$(".desk-card[aria-pressed=true]"),"stop");
   assert(!window.Terminal,"unrelated module");
   document.body.textContent="PASS Desktop "+document.documentElement.lang;
 }catch(e){document.body.textContent="FAIL "+e.stack}
}
(async()=>{for(const lang of ["vi","en","zh","ja"])await check(lang==="vi"?1000:1480,740,scenario,lang)})().catch(e=>{console.error(e);process.exitCode=1});
