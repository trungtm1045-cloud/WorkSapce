"use strict";
window.openApiTools=(()=>{
  const methods=new Set(["get","post","put","patch","delete","head","options"]);
  const list=value=>Array.isArray(value)?value:[];
  function ref(doc,value){
    const seen=new Set();
    while(typeof value?.$ref==="string"){
      const path=value.$ref;
      if(!path.startsWith("#/")||seen.has(path)||seen.size>=24)return {};
      seen.add(path);
      value=path.slice(2).split("/").reduce((obj,k)=>{
        const key=k.replace(/~1/g,"/").replace(/~0/g,"~");
        return obj&&Object.hasOwn(obj,key)?obj[key]:null;
      },doc);
    }
    return value||{};
  }
  function example(doc,schema,depth=0,budget={left:200}){
    if(depth>6||--budget.left<0)return null;
    const s=ref(doc,schema),child=v=>example(doc,v,depth+1,budget);
    if(s.example!==undefined)return s.example;
    if(s.default!==undefined)return s.default;
    if(s.enum?.length)return s.enum[0];
    if(s.oneOf?.length||s.anyOf?.length)return child(s.oneOf?.[0]||s.anyOf[0]);
    if(s.type==="array")return [child(s.items)];
    if(s.properties||s.type==="object"||s.allOf){
      const value=Object.create(null);
      for(const sub of list(s.allOf)){if(budget.left<=0)break;Object.assign(value,child(sub))}
      for(const [name,v] of Object.entries(s.properties||{})){
        if(budget.left<=0)break;
        if(!ref(doc,v).readOnly)value[name]=child(v);
      }
      return value;
    }
    if(s.type==="integer"||s.type==="number")return 0;
    if(s.type==="boolean")return false;
    return "";
  }
  function operations(doc){
    const rows=[];
    for(const [path,item] of Object.entries(doc.paths)){
      if(!path.startsWith("/")||path.startsWith("//"))continue;
      const group=ref(doc,item);
      for(const [verb,op] of Object.entries(group)){
        if(!methods.has(verb)||!op||typeof op!=="object")continue;
        rows.push({path,method:verb.toUpperCase(),tag:String(list(op.tags)[0]||wsT("Khác")),title:String(op.summary||op.operationId||""),op,group});
      }
    }
    return rows.sort((a,b)=>a.tag.localeCompare(b.tag)||a.path.localeCompare(b.path));
  }
  function draft(doc,row){
    const {op,group}=row,params=new Map(),headers=[];
    let body,contentType;
    for(const p of [...list(group.parameters),...list(op.parameters)].map(p=>ref(doc,p))){
      if(!p.name)continue;
      if(p.in==="body"){
        body=example(doc,p.schema);contentType=op.consumes?.[0]||doc.consumes?.[0]||"application/json";
      }else if(["path","query","header"].includes(p.in)){
        const s=ref(doc,p.schema||p);
        const value=p.example??s.example??s.default??"";
        params.set(p.in+":"+p.name,{key:String(p.name),value:String(value),kind:p.in,required:p.required||p.in==="path",description:p.description||s.type||""});
      }
    }
    const content=ref(doc,op.requestBody).content||{};
    if(Object.keys(content).length){
      contentType=Object.keys(content).find(k=>k.includes("json"))||Object.keys(content)[0];
      const media=content[contentType]||{};
      body=media.example??Object.values(media.examples||{})[0]?.value??example(doc,media.schema);
    }
    if(contentType)headers.push("Content-Type: "+contentType);
    for(const [key,p] of params)if(p.kind==="header"){
      headers.push(p.key+": "+p.value);params.delete(key);
    }
    // Use only the server path. The selected environment always owns the origin.
    const server=(op.servers||group.servers||doc.servers)?.[0]?.url;
    let prefix=doc.basePath||"";
    if(typeof server==="string"&&!server.includes("{")){
      try{prefix=new URL(server,"https://localhost/").pathname}catch{}
    }
    return {prefix:String(prefix).replace(/\/+$/,""),params:[...params.values()],headers:headers.join("\n"),
      body:body===undefined?"":typeof body==="string"&&!contentType?.includes("json")?body:JSON.stringify(body,null,2)};
  }
  function hints(project,defaults){
    const options=[...(project?.routes??defaults?.routes??[])].filter(s=>typeof s==="string"&&s.startsWith("/")&&!s.startsWith("//"));
    const known=[...options.filter(s=>/\.(json|ya?ml)(\?|$)/i.test(s)),...(defaults?.specPaths||[])];
    for(const raw of options){
      const s=raw.replace(/\/index\.html\/?$/i,"").replace(/\/$/,"");
      if(/\/swagger$/i.test(s))known.push(s+"/v1/swagger.json");
      if(project?.stack==="nest"&&s&&!s.includes("?")&&!s.endsWith(".json"))known.push(s+"-json");
    }
    const preset={fastapi:"/openapi.json",spring:"/v3/api-docs",nest:"/api-json",go:"/swagger/doc.json",laravel:"/docs/api-docs.json"};
    return [...new Set([...known,preset[project?.stack],"/swagger/v1/swagger.json","/openapi/v1.json","/openapi.json","/v3/api-docs","/swagger.json"].filter(Boolean))];
  }
  return {operations,draft,hints};
})();
