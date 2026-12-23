window.UI={
 button(label,action,{icon,primary=false}={}){
  const b=document.createElement("button");b.type="button";
  if(icon){b.innerHTML=icon;b.setAttribute("aria-label",label);b.title=label}
  else b.textContent=label;
  b.classList.toggle("primary",primary);b.onclick=action;return b
 }
};