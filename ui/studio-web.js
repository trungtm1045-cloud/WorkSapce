// The native controller is separate from Tauri. Never forward browser data to the chat.
window.setupStudioWeb=({call,act,demo,lookup})=>{
  const $=lookup;
  const box=$("browser"),input=$("url");
  let id="",frame=0,ready=false;
  function bounds(){
    const r=box.getBoundingClientRect();
    return [r.left,r.top,r.right,r.bottom].map(n=>Math.round(n*devicePixelRatio));
  }
  function native(op,url=""){
    return call("studio_web",{op,id,url,bounds:bounds()})
  }
  function close(){
    cancelAnimationFrame(frame);
    if(id)native("close").catch(()=>{});
    id="";ready=false;input.value="";
  }
  function failed(){
    if(id)native("close").catch(()=>{});
    id="";ready=false;box.textContent=wsT("Không mở được trang Web.");
  }
  function resize(){
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      if(!id||!ready)return;
      if(!box.clientWidth||!box.clientHeight)return close();
      const key=id;native("resize").catch(()=>{if(key===id)failed()})
    })
  }
  if(!demo&&window.__TAURI__?.event){
    const listen=window.__TAURI__.event.listen;
    listen("studio-web-error",e=>{if(e.payload===id)failed()}).catch(()=>{});
    listen("studio-web-source",e=>{
      if(e.payload[0]===id&&document.activeElement!==input)input.value=e.payload[1];
    }).catch(()=>{});
  }
  function show(){
    box.textContent=wsT(demo?"Mở WorkSpace trên Windows để kiểm tra các kết nối thật.":"Chỉ bạn xem trang này. Không chia sẻ với AI.");
    input.focus();
  };
  $("address").onsubmit=e=>{
    e.preventDefault();if(demo)return;
    const raw=input.value.trim();
    let u;
    try{u=new URL(/^(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(raw)?"http://"+raw:raw)}catch{}
    if(!u||!["http:","https:"].includes(u.protocol)||u.username||u.password){
      input.setCustomValidity(wsT("URL không hợp lệ"));input.reportValidity();return;
    }
    const op=id?"navigate":"open";if(!id)id=crypto.randomUUID();
    const key=id;
    native(op,u.href).then(()=>{if(key===id){ready=true;resize()}}).catch(()=>{if(key===id)failed()})
  };
  input.oninput=()=>input.setCustomValidity("");
  $("address").onclick=act(async e=>{
    const op=e.target.closest("[data-web]")?.dataset.web;
    if(op==="close")return close();
    if(op&&ready)await native(op);
  });
  new ResizeObserver(resize).observe(box);
  window.addEventListener("resize",resize);
  window.addEventListener("pagehide",close);
  return {close,resize,show}
};
