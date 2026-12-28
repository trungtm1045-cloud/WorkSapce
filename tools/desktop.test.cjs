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
   assert(cards.length===14,"module count");
   assert(document.querySelectorAll(".desk-group").length===3,"dock groups");
   const colors=[...document.querySelectorAll(".desk-colors button")];
   assert(colors.length===10,"desktop palette");
   for(const chip of colors){chip.click();assert(chip.getAttribute("aria-pressed")==="true","accent");}
   assert(!document.querySelector(".desk-shortcut[title]"),"unwanted tooltip");
   const scene=$("#desk-scene"),dock=$(".desk-dock");
   assert(dock.offsetWidth<=scene.clientWidth,"dock overflow");
   const theme=$("#desk-theme");
   theme.value="light";theme.dispatchEvent(new Event("change"));
   assert(scene.dataset.theme==="light","light");
   $('[data-shortcut="home"]').click();
   assert($('.desk-card[data-module="home"]').getAttribute("aria-pressed")==="true","shortcut");
   $("#desk-stop").click();
   for(const card of cards){
      card.click();await wait(1);
      assert(card.getAttribute("aria-pressed")==="true",card.dataset.module);
   }
   assert($("#desk-root").scrollWidth<=$("#desk-root").clientWidth+1,"horizontal overflow");
   $("#desk-stop").click();
   assert(!$(".desk-card[aria-pressed=true]"),"close all");
   const edge=$("#desk-edge");edge.value="top";edge.dispatchEvent(new Event("change"));
   $("#desk-apply").click();
   $('[data-page="projects"]').click();await wait(60);await open();
   assert($("#desk-scene").dataset.edge==="top","settings");
   assert(!$("#desk-replace").checked,"taskbar default");
   $("#desk-replace").click();$("#desk-apply").click();
   assert($('.desk-card[data-module="bar"]').getAttribute("aria-pressed")==="true","replacement opens dock");
   $("#desk-stop").click();
   assert(!window.Terminal,"unrelated module");
   document.body.textContent="PASS Desktop "+document.documentElement.lang;
 }catch(e){document.body.textContent="FAIL "+e.stack}
}
(async()=>{for(const lang of ["vi","en","zh","ja"])await check(lang==="vi"?1000:1480,740,scenario,lang)})().catch(e=>{console.error(e);process.exitCode=1});
