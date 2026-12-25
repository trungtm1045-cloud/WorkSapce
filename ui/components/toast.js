window.createToast=($,icon)=>{
  function toast(message,bad=false,action){
    const host=$("toasts"),box=document.createElement("div");
    box.className=bad?"toast error":"toast";
    box.innerHTML=`<div class="toast-text" tabindex="0"></div>
      <button aria-label="${wsT("Đóng thông báo")}" title="${wsT("Đóng")}">${icon("x")}</button>`;
    const content=box.firstElementChild;
    content.textContent=String(message);
    const timer=setTimeout(()=>box.remove(),5000);
    box.querySelector("button").onclick=()=>{clearTimeout(timer);box.remove();};
    if(action){
      const button=document.createElement("button");
      button.type="button";button.textContent=action.label;
      button.onclick=()=>{clearTimeout(timer);box.remove();action.run()};
      content.append(document.createElement("br"),button);
    }
    for(const old of [...host.children]){
      if(host.children.length<5)break;
      if(!old.matches(":hover,:focus-within")&&!getSelection().containsNode(old,true))old.remove();
    }
    host.append(box);
  }
  return toast;
};
