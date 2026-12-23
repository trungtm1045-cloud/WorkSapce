UI.tooltip=(el,text)=>{el.title=text;return el};
UI.popover=(anchor,content)=>{
 content.popover="auto";anchor.popoverTargetElement=content;
 content.addEventListener("toggle",()=>anchor.setAttribute("aria-expanded",content.matches(":popover-open")));
 return content
};