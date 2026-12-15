// Item: [icon, label, command or submenu, disabled, shortcut, destructive].
window.ContextMenu=(()=>{
  const root=document.getElementById("context-menu");
  const levels=[root];
  let origin;
  const api={open,bind,close,copy:text=>navigator.clipboard.writeText(String(text)),
    save:(kind,content)=>window.__TAURI__.core.invoke("save_text",{kind,content}),
    error:e=>console.error(e)};
  function prune(depth){
    while(levels.length>depth)levels.pop().remove();
    levels.at(-1)?.querySelectorAll('[aria-expanded=true]').forEach(b=>b.setAttribute("aria-expanded","false"));
  }
  function close(restore=false){
    prune(1);root.hidden=true;
    if(restore&&origin?.isConnected)origin.focus({preventScroll:true});
  }
  function bind(element,build){
    element.addEventListener("contextmenu",event=>{
      const spec=build(event);
      if(!spec)return;
      event.stopPropagation();open(event,spec[0],spec[1]);
    });
  }
  function open(event,title,items){
    close();origin=document.activeElement;
    render(root,title,items,event.clientX,event.clientY,0);
    root.focus({preventScroll:true});
  }
  function render(menu,title,items,x,y,depth,parent){
    menu.replaceChildren();menu.hidden=false;menu.classList.add("context-menu");
    menu.setAttribute("role","menu");menu.setAttribute("aria-label",title);
    const heading=document.createElement("strong");
    heading.textContent=heading.title=title;menu.append(heading);
    for(const item of items){
      if(!item){menu.append(document.createElement("hr"));continue;}
      const [icon,label,command,disabled,shortcut,danger]=item;
      const nested=Array.isArray(command);
      const b=document.createElement("button");
      b.type="button";b.disabled=!!disabled;b.tabIndex=-1;
      b.setAttribute("role","menuitem");
      b.innerHTML=api.icon?.(icon)||"";
      const name=document.createElement("span");name.textContent=label;b.append(name);
      if(shortcut||nested){
        const key=document.createElement("kbd");key.textContent=nested?"›":shortcut;b.append(key);
      }
      if(danger||icon==="trash")b.classList.add("danger-text");
      if(nested)b.setAttribute("aria-expanded","false");
      const expand=focus=>{
        prune(depth+1);
        if(!nested||disabled)return;
        b.setAttribute("aria-expanded","true");
        const rect=b.getBoundingClientRect(),sub=document.createElement("div");
        document.body.append(sub);levels.push(sub);
        render(sub,label,command,rect.right+1,rect.top-5,depth+1,b);
        if(focus)sub.querySelector("button:enabled")?.focus();
      };
      b.onpointerenter=()=>expand(false);
      b.onmousedown=e=>e.preventDefault();
      b.onclick=async()=>{
        if(nested)return expand(true);
        close(true);
        try{await command();}catch(e){api.error(e);}
      };
      menu.append(b);
    }
    if(parent&&x+menu.offsetWidth>innerWidth-6)x=parent.getBoundingClientRect().left-menu.offsetWidth;
    menu.style.left=Math.max(6,Math.min(x,innerWidth-menu.offsetWidth-6))+"px";
    menu.style.top=Math.max(6,Math.min(y,innerHeight-menu.offsetHeight-6))+"px";
    menu.scrollTop=0;
    menu.onkeydown=e=>{
      const keys=["Escape","Tab","ArrowLeft","ArrowRight","ArrowDown","ArrowUp","Home","End"];
      if(!keys.includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(["Escape","Tab"].includes(e.key))return close(true);
      if(e.key==="ArrowLeft"){if(parent){prune(depth);parent.focus();}return;}
      if(e.key==="ArrowRight"){if(e.target.hasAttribute("aria-expanded"))e.target.click();return;}
      const list=[...menu.querySelectorAll("button:enabled")],i=list.indexOf(document.activeElement);
      prune(depth+1);
      list[e.key==="Home"?0:e.key==="End"?list.length-1:e.key==="ArrowUp"?(i<=0?list.length-1:i-1):(i+1)%list.length]?.focus();
    };
  }
  window.addEventListener("contextmenu",e=>{e.preventDefault();close();},true);
  document.addEventListener("pointerdown",e=>{if(!e.target.closest(".context-menu"))close();},true);
  for(const type of ["blur","resize"])window.addEventListener(type,()=>close());
  return api;
})();
