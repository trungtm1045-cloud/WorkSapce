window.WorkEvents={
 on(name,handler){window.addEventListener(name,handler);return ()=>window.removeEventListener(name,handler)},
 emit(name,detail){window.dispatchEvent(new CustomEvent(name,{detail}))}
};