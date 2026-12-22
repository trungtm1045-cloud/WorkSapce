// Vietnamese source strings are the stable lookup keys. Never translate user text or HTML at runtime.
(() => {
  "use strict";
  const key="workspace.language";
  const en=globalThis.workSpaceEnglish, vi=globalThis.workSpaceVietnamese;
  const dictionaries={vi,en,zh:globalThis.workSpaceChinese,ja:globalThis.workSpaceJapanese};
  const supported=id=>Object.hasOwn(dictionaries,id)&&!!dictionaries[id];
  function initialLanguage(){
    if(typeof document==="undefined")return "vi";
    try {
      const saved=localStorage.getItem(key);
      if(supported(saved))return saved;
    } catch {}
    let selected="en";
    try {
      const local=navigator.language || navigator.languages?.[0];
      const id=local?.toLowerCase().split(/[-_]/)[0];
      if(supported(id))selected=id;
    } catch {}
    try {localStorage.setItem(key,selected)} catch {}
    return selected;
  }
  let lang=initialLanguage();
  function wsT(value) {
    if(typeof value!=="string")return value;
    const dict=dictionaries[lang];
    const trimmed=value.trim(),id=trimmed.replace(/\s+/g," ");
    return Object.hasOwn(dict,id)?value.replace(trimmed,()=>dict[id]):value;
  }
  globalThis.wsT=wsT;
  // Restrict fragment matching to native diagnostics, never editor or database values.
  const fragments=Object.keys(en).filter(k=>k.length>=8 && /[À-ỹ]/.test(k))
    .sort((a,b)=>b.length-a.length);
  let pattern;
  globalThis.wsError=value=>{
    const message=String(value);
    if(lang==="vi"||!/[À-ỹ]/.test(message))return message;
    const direct=wsT(message);
    if(direct!==message)return direct;
    pattern??=new RegExp(fragments.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|"),"g");
    return message.replace(pattern,key=>dictionaries[lang][key]??en[key]);
  };
  if(typeof document==="undefined")return;
  document.documentElement.lang=lang;
  // Capture the static page before editors and data views populate it.
  const bindings=[];
  function bind(node,attr,source) {
    const id=source.trim().replace(/\s+/g," ");
    if(!Object.values(dictionaries).some(d=>d&&Object.hasOwn(d,id)))return;
    let previous=source;
    bindings.push(()=>{
      const current=attr?node.getAttribute(attr):node.data;
      if(current!==previous)return;
      const next=wsT(source);
      if(next!==current){
        if(attr)node.setAttribute(attr,next);else node.data=next;
      }
      previous=next;
    });
  }
  const walker=document.createTreeWalker(document,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  for(let node; (node=walker.nextNode());){
    if(node.nodeType===Node.TEXT_NODE){
      if(!node.parentElement||node.parentElement.closest("script,style,textarea,[contenteditable],[translate=no]"))continue;
      if(node.parentElement.matches("option:not([value])"))node.parentElement.value=node.parentElement.value;
      bind(node,null,node.data);
    }else for(const name of ["title","placeholder","aria-label","alt"]){
      if(node.hasAttribute(name))bind(node,name,node.getAttribute(name));
    }
  }
  const select=document.getElementById("ui-language");
  // These controls are generated once after startup. Only touch their UI labels.
  function refreshControls(previousLang){
    const labels=new Map();
    for(const source of [...Object.keys(en),...Object.keys(vi)]){
      const old=dictionaries[previousLang][source]??source;
      if(!labels.has(old)||source==="Settings")labels.set(old,wsT(source));
    }
    const selector="#theme-options *,#pl-app-filter option:first-child,#pl-clips,#jwt-state,#cmp-total,#sn-reset,.cm-content,#jwt-secret,#ex-scope";
    for(const el of document.querySelectorAll(selector)){
      for(const n of el.childNodes){
        if(n.nodeType!==3||el.matches(".cm-content"))continue;
        const id=n.data.trim();
        if(labels.has(id))n.data=n.data.replace(id,()=>labels.get(id));
      }
      for(const name of ["title","aria-label","placeholder"]){
        const value=el.getAttribute(name);
        if(labels.has(value))el.setAttribute(name,labels.get(value));
        if(name==="placeholder"&&el.id==="jwt-secret"&&value)
          el.placeholder=value.replace(dictionaries[previousLang]["Tối thiểu"]??"Tối thiểu",wsT("Tối thiểu"));
      }
    }
  }
  function apply(next) {
    const previousLang=lang;
    lang=supported(next)?next:initialLanguage();
    document.documentElement.lang=lang;
    if(select)select.value=lang;
    for(const refresh of bindings)refresh();
    if(lang!==previousLang)refreshControls(previousLang);
    window.dispatchEvent(new CustomEvent("workspace-language",{detail:lang}));
  }
  select?.addEventListener("change",()=>{
    try { localStorage.setItem(key,select.value); } catch {}
    apply(select.value);
  });
  window.addEventListener("storage",e=>{if(e.key===key)apply(e.newValue)});
  apply(lang);
})();
