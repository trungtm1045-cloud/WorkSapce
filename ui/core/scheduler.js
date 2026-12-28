window.WorkScheduler={
 delay({projects,page,rate,mode}){
    if(projects.some(p=>p.st==="starting"&&!p.iisFailed))return 750;
  if(rate)return rate*1000;
  if(!projects.some(p=>p.st==="running"||p.external))return mode==="eco"?30000:20000;
  if(page!=="projects")return mode==="eco"?10000:6000;
  return mode==="eco"?5000:mode==="fast"?1000:2000
 },
 createLoader(manifest){
  const cache=new Map();
  function load(path){
   if(!cache.has(path))cache.set(path,new Promise((resolve,reject)=>{
    const tag=document.createElement("script");
    tag.src=path;tag.onload=resolve;tag.onerror=()=>{cache.delete(path);tag.remove();reject(Error(path))};
    document.head.append(tag)
   }));
   return cache.get(path)
  }
  return async key=>{for(const path of manifest[key])await load(path)}
 }
};
window.loadFeature=WorkScheduler.createLoader({
 desktop:["features/desktop/desktop.js"],
 calc:["features/tools/convert.js"],
 database:["vendor/sql-editor.js","features/database/db-tools.js","components/data-grid.js","features/database/explorer.js"],
 terminal:["vendor/xterm.js"],
 studio:[...(location.protocol==="file:"?["features/studio/studio-preview.js"]:[]),"features/studio/studio-desk.js","features/studio/studio-web.js","features/studio/studio-chat.js"],
 api:["openapi.js","request-book.js","api.js"],
 support:["features/tools/convert.js","features/tools/tools.js","compare.js","support.js"],
 utilities:["utilities.js"]
});
