"use strict";
window.setupApi=({$,call,CM,confirmMenu,toast,esc,ask,act,projects,portOf,defaultsFor,demo})=>{
  const el=id=>$("api-"+id),val=id=>el(id).value,put=(id,v)=>el(id).value=v,
    text=(id,v)=>el(id).textContent=v,invoke=(op,args={})=>call("api_client",{input:{op,...args}});
  const spec=window.openApiTools;
  let key="",version=0,vars={},doc=null,rows=[],selected=null,response=null,out="body",sending=false;
  const session=()=>JSON.stringify([val("project"),val("env")]);
  let source="spec",revision=0,records=[];
  const page=$("page-api"),work=page.querySelector(".api-work"),split=el("split");
  function resize(percent){
    const ratio=Math.max(30,Math.min(80,Math.round(percent)));
    work.style.setProperty("--request-size",ratio+"%");
    split.setAttribute("aria-valuenow",ratio);
  }
  UI.split(work,split,(e,r)=>resize(100*(e.clientY-r.top)/r.height));
  split.setAttribute("aria-valuemin",30);split.setAttribute("aria-valuemax",80);
  split.ondblclick=()=>resize(56);
  split.onkeydown=e=>{
    if(["ArrowUp","ArrowDown"].includes(e.key)){
      e.preventDefault();resize(Number(split.getAttribute("aria-valuenow"))+(e.key==="ArrowUp"?-5:5));
    }
  };
  resize(56);
  const side=UI.sidebar(el("toggle"),el("library"));
  function closeOverlay(){
    if(page.clientWidth>0&&page.clientWidth<=760)side(false);
  }
  let compact;
  new ResizeObserver(()=>{
    if(!page.clientWidth)return;
    const narrow=page.clientWidth<=760;
    if(narrow!==compact){compact=narrow;if(narrow)side(false)}
  }).observe(page);
  const switches=page.querySelectorAll("[data-library]");
  for(const button of switches)button.onclick=()=>{
    source=button.dataset.library;put("filter","");refreshLibrary();
  };
  function drawList(){
    const list=el("saved"),q=val("filter").toLowerCase().trim();
    list.replaceChildren();
    for(const item of records){
      const detail=[item.url,item.result,source==="history"?new Date(item.ts).toLocaleString(document.documentElement.lang):""].filter(Boolean).join(" · ");
      if(![item.method,item.name,detail].join(" ").toLowerCase().includes(q))continue;
      const button=UI.button("",act(()=>book.reopen(item)));
      const method=document.createElement("b"),label=document.createElement("span"),sub=document.createElement("small");
      method.textContent=item.method;method.className="verb-"+item.method;
      label.textContent=item.name||item.url;sub.textContent=item.name?detail:detail.slice(item.url.length).replace(/^ · /,"");
      label.append(sub);button.append(method,label);button.title=detail;list.append(button);
    }
    if(!list.childElementCount)UI.state(list,wsT("Chưa có request phù hợp"));
  }
  async function refreshLibrary(){
    const stamp=++revision,open=source==="spec";
    UI.tabs(switches,source,b=>b.dataset.library);
    el("source").hidden=el("ops").hidden=!open;el("saved").hidden=open;
    for(const kind of ["collection","history"])el(kind).hidden=source!==kind;
    el("filter").placeholder=wsT(open?"Tìm endpoint, tag, method…":"Tìm tên, method, URL, ngày, mã HTTP");
    el("filter").setAttribute("aria-label",el("filter").placeholder);
    if(open)return render();
    records=[];UI.state(el("saved"),"…",true);
    try{
      const data=await book.list(source);
      if(stamp===revision){records=data;drawList()}
    }catch(e){if(stamp===revision)UI.state(el("saved"),e.message)}
    finally{if(stamp===revision)el("saved").setAttribute("aria-busy","false")}
  }
  function indicators(){
    el("method").className="verb-"+val("method");
    el("env").classList.toggle("danger-text",val("env")==="Production");
    const active={params:[...el("params").querySelectorAll(".api-line")].some(r=>!r.classList.contains("omitted")&&r.querySelector("input").value.trim()),
      body:val("body").trim(),headers:val("headers").trim(),auth:val("token"),schema:selected};
    for(const b of el("tabs").querySelectorAll("[data-edit]"))b.classList.toggle("filled",!!active[b.dataset.edit]);
  }
  page.addEventListener("input",indicators);
  el("method").onchange=indicators;
  function showJson(value){
    if(value.length>128000)return;
    const frag=document.createDocumentFragment();
    let last=0,count=0;
    for(const m of value.matchAll(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/g)){
      if(++count>4000)return;
      const token=document.createElement("span");
      token.className=m[0][0]==='"'?(value[m.index+m[0].length]===":"?"json-key":"json-string"):"json-value";
      token.textContent=m[0];frag.append(value.slice(last,m.index),token);last=m.index+m[0].length;
    }
    frag.append(value.slice(last));el("result").replaceChildren(frag);
  }
  function output(which="body"){
    out=which;
    for(const name of ["body","headers","raw"])el("output-"+name).setAttribute("aria-pressed",String(which===name));
    el("empty").hidden=!!response;el("result").hidden=!response;
    text("result",response?.[which]??"");
    if(response?.json&&which==="body")showJson(response.body);
    el("result").scrollTop=0;el("copy").disabled=!response;
  }
  function resetResponse(){
    response=null;output();text("status","");el("status").className="";
  }
  function tab(id){
    indicators();
    for(const b of el("tabs").querySelectorAll("[data-edit]")){
      const on=b.dataset.edit===id;
      b.setAttribute("aria-pressed",String(on));el(b.dataset.edit).hidden=!on;
    }
  }
  function addParam(p={}){
    const row=document.createElement("div");
    row.className="api-line";row.dataset.kind=p.kind==="path"?"path":"query";
    const fixed=p.kind==="path";
    row.innerHTML='<small>'+row.dataset.kind+(p.required?" *":"")+`</small><input aria-label="${wsT("Tên tham số")}" placeholder="${wsT("Tên")}"><input aria-label="${wsT("Giá trị")}" placeholder="${wsT("Giá trị")}"><button aria-label="${wsT("Xóa tham số")}">×</button>`;
    const [k,v]=row.querySelectorAll("input");
    const enabled=document.createElement("input");
    enabled.type="checkbox";enabled.checked=true;enabled.disabled=fixed||!!p.required;
    enabled.setAttribute("aria-label",wsT("Gửi tham số này"));
    enabled.oninput=()=>row.classList.toggle("omitted",!enabled.checked);
    row.append(enabled);
    k.value=p.key||"";k.readOnly=fixed;v.value=p.value??"";v.required=!!p.required;
    if(p.description)v.placeholder=String(p.description);
    row.querySelector("button").onclick=()=>{row.remove();indicators()};
    el("params").insertBefore(row,el("params").lastElementChild);
  }
  function choose(row){
    selected=row;resetResponse();
    const d=row?spec.draft(doc,row):{params:[],headers:"",body:""};
    put("method",row?.method||"GET");
    let prefix=d.prefix||"";
    if(prefix&&val("base").replace(/\/+$/,"").endsWith(prefix))prefix="";
    put("path",row?prefix+row.path:"/");
    put("body",d.body);put("headers",d.headers);
    text("schema",row?JSON.stringify(row.op,null,2):wsT("Chọn endpoint trong Swagger Explorer."));
    const add=document.createElement("button");add.textContent=wsT("+ Tham số query");add.onclick=()=>addParam();
    el("params").replaceChildren(add);
    for(const p of d.params)addParam(p);
    if(!d.params.length)addParam();
    tab(d.params.length||!d.body?"params":"body");
    for(const b of el("ops").querySelectorAll("button"))b.setAttribute("aria-pressed",String(rows[b.dataset.op]===row));
  }
  function render(){
    const filter=val("filter").toLowerCase().trim();
    let tag=null;
    el("ops").innerHTML=rows.map((r,i)=>{
      if(![r.path,r.tag,r.title,r.method,r.op.operationId,...(Array.isArray(r.op.tags)?r.op.tags:[])].join(" ").toLowerCase().includes(filter))return "";
      const heading=tag!==r.tag?(tag===null?"":"</details>")+"<details open><summary>"+esc(r.tag)+"</summary>":"";
      tag=r.tag;
      return heading+'<button data-op="'+i+'" aria-pressed="'+(r===selected)+'"><b class="verb-'+r.method+'">'+r.method+'</b><span>'+esc(r.path)+'<small>'+esc(r.title)+'</small></span></button>';
    }).join("")+(tag===null?"":"</details>")||'<p class="pad">'+(doc?wsT("Không có endpoint phù hợp."):wsT("Có thể gửi request trực tiếp mà chưa cần OpenAPI."))+'</p>';
  }
  function clearSpec(){
    doc=null;rows=[];selected=null;put("filter","");render();text("info",wsT("Tải OpenAPI hoặc mở file JSON / YAML."));
  }
  function base(){
    const url=new URL(val("base").trim());
    if(!["http:","https:"].includes(url.protocol)||url.username||url.password||url.search||url.hash)throw Error(wsT("Kiểm tra Base URL. Không nhập query, mật khẩu hoặc fragment."));
    return url.href.replace(/\/+$/,"");
  }
  function expand(value){
    return value.replace(/\{\{\s*([\w.-]+)\s*\}\}/g,(_,k)=>{
      if(!Object.hasOwn(vars,k))throw Error(wsT("Thiếu biến môi trường ")+k);
      return String(vars[k]);
    });
  }
  function target(path){
    const root=base();
    if(!path.startsWith("/")||path.startsWith("//")||path.includes("\\")||path.includes("#"))throw Error(wsT("Nhập đường dẫn bắt đầu bằng / và không chứa fragment."));
    const url=new URL(root+path);
    if(url.origin!==new URL(root).origin)throw Error(wsT("Đường dẫn nằm ngoài môi trường."));
    return url;
  }
  const auth=()=>val("token").trim()?[["Authorization","Bearer "+val("token").trim()]]:[];
  async function load(file){
    const stamp=++version;
    text("info",wsT("Đang đọc OpenAPI…"));
    try{
      if(file?.size>5242880)throw Error(wsT("File vượt 5 MiB."));
      let result;
      if(file)result=await invoke("parse",{body:await file.text()});
      else{
        const path=val("doc").trim();
        const url=/^https?:\/\//i.test(path)?new URL(path):target(path);
        if(url.origin!==new URL(base()).origin)throw Error(wsT("Địa chỉ tài liệu phải cùng máy chủ với Base URL."));
        result=await invoke("spec",{url:url.href,headers:auth()});
      }
      if(stamp!==version)return;
      const ops=spec.operations(result);
      doc=result;rows=ops;selected=null;put("filter","");render();
      text("info",(doc.info?.title||file?.name||"OpenAPI")+" · "+rows.length+" endpoint");
      text("schema",wsT("Chọn endpoint để xem mô tả."));
    }catch(e){if(stamp===version){clearSpec();text("info",e.message)}}
  }
  async function setup(reset=false){
    const stamp=++version;
    const p=projects.get(val("project")),local=val("env")==="Local";
    key=session();vars={};clearSpec();choose(null);
    for(const id of ["token","base","doc"])put(id,"");
    indicators();refreshLibrary();
    el("detect").disabled=!p||!local;
    const [defaults,saved]=await Promise.all([p?defaultsFor(p).catch(()=>null):null,reset?null:invoke("load",{key})]);
    if(stamp!==version)return;
    const port=p&&portOf(p),protocol=defaults?.tls?.includes(port)?"https":"http";
    const hints=spec.hints(p,defaults);
    el("hints").innerHTML=hints.map(v=>'<option value="'+esc(v)+'"></option>').join("");
    put("base",saved?.base??(local?protocol+"://localhost:"+(port||8080):""));
    put("doc",saved?.spec??hints[0]);
    vars=saved?.vars||{};
  }
  async function show(id,active){
    const next=id??(key?val("project"):active);
    el("project").innerHTML=`<option value="">${wsT("Request tự do")}</option>`+[...projects.values()].map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join("");
    put("project",projects.has(next)?next:"");
    if(id&&key!==session())put("env","Local");
    if(key!==session())await setup();
  }
  async function save(){
    const b=base(),path=val("doc").trim();
    if(path.includes("?")||path.includes("#")||(/^[a-z]+:/i.test(path)&&new URL(path).origin!==new URL(b).origin))throw Error(wsT("Cấu hình chỉ lưu đường dẫn tài liệu cùng máy chủ, không kèm query."));
    if(/^https?:/i.test(path)&&(new URL(path).username||new URL(path).password))throw Error(wsT("Không lưu thông tin đăng nhập trong URL."));
    await invoke("save",{key,body:JSON.stringify({base:b,spec:path,vars})});
    toast(wsT("Đã lưu môi trường ")+val("env")+wsT(" trên máy."));
  }
  async function settings(){
    const box=document.createElement("div");
    box.innerHTML=`<p>${wsT("Biến dạng JSON dùng trong đường dẫn, Params, Headers và Body. Ví dụ {{tenant}}. Chọn Lưu cấu hình để lưu trên máy bằng Windows DPAPI.")}</p><textarea class="api-vars" spellcheck="false" aria-label="${wsT("Biến môi trường")}"></textarea>`;
    const field=box.querySelector("textarea");field.value=JSON.stringify(vars,null,2);
    if(await ask(wsT("Biến môi trường · ")+val("env"),box,[["cancel",wsT("Hủy")],["ok",wsT("Áp dụng"),true]])!=="ok")return;
    const value=JSON.parse(field.value);
    if(!value||typeof value!=="object"||Array.isArray(value)||Object.entries(value).some(([k,v])=>!/^[\w.-]+$/.test(k)||!["string","number","boolean"].includes(typeof v)))throw Error(wsT("Dùng object JSON với giá trị chuỗi, số hoặc boolean."));
    vars=value;resetResponse();
  }
  function requestUrl(){
    let path=expand(val("path").trim());
    const query=[];
    for(const row of el("params").querySelectorAll(".api-line")){
      if(row.classList.contains("omitted"))continue;
      const [k,v]=row.querySelectorAll("input");
      const name=k.value.trim(),value=expand(v.value);
      if(v.required&&!value){tab("params");v.focus();throw Error(wsT("Thiếu giá trị cho ")+name)}
      if(!name)continue;
      if(row.dataset.kind==="path")path=path.replaceAll("{"+name+"}",()=>encodeURIComponent(value));
      else if(value!=="")query.push([name,value]);
    }
    if(/[{}]/.test(path))throw Error(wsT("Cần điền đủ tham số trên đường dẫn."));
    const url=target(path);
    for(const pair of query)url.searchParams.append(...pair);
    return url;
  }
  const book=RequestBook.init({el,invoke,session,ask,act,CM,toast,esc,onChange:()=>{if(source!=="spec")refreshLibrary()},
    read:()=>({method:val("method"),url:requestUrl().href,headers:[...auth().map(h=>h.join(": ")),expand(val("headers"))].filter(Boolean).join("\n"),body:expand(val("body"))}),
    apply:r=>{
      const url=new URL(r.url);
      if(url.pathname.startsWith("//"))throw Error(wsT("Kiểm tra đường dẫn"));
      ++version;clearSpec();choose(null);put("token","");put("base",url.origin);
      put("path",url.pathname+url.search);put("method",r.method);put("headers",r.headers);put("body",r.body);
      tab(r.body?"body":"headers");
      closeOverlay();
      if(source!=="spec")drawList();
    }
  });
  async function send(){
    if(sending)return;
    const stamp=version,method=val("method"),url=requestUrl();
    const headers=auth();
    for(const line of val("headers").split(/\r?\n/)){
      if(!line.trim())continue;
      const i=line.indexOf(":");
      if(i<=0)throw Error(wsT("Mỗi header cần tên và giá trị cách nhau bằng dấu hai chấm."));
      const name=line.slice(0,i).trim(),value=expand(line.slice(i+1).trim());
      if(!value)continue;
      if(headers.some(([k])=>k.toLowerCase()===name.toLowerCase()))throw Error(wsT("Header bị trùng ")+name);
      headers.push([name,value]);
    }
    const body=expand(val("body"));
    if(body&&["GET","HEAD"].includes(method))throw Error(wsT("Hãy xóa Body khi dùng GET hoặc HEAD."));
    if(body&&headers.some(([k,v])=>k.toLowerCase()==="content-type"&&v.includes("json")))JSON.parse(body);
    sending=true;el("send").disabled=true;
    try{
      if((val("env")==="Production"||!["GET","HEAD","OPTIONS"].includes(method))&&
        !await confirmMenu(wsT("Gửi ")+method+" · "+val("env")+"?",url.origin+url.pathname+wsT("\nKiểm tra đúng môi trường và dữ liệu trước khi gửi.")))return;
      if(stamp!==version)return;
      resetResponse();el("empty").hidden=true;text("status",wsT("Đang gửi…"));
      const scope=book.scope(),summary={method,url:url.href,headers:"",body:""};
      let res;
      try{res=await invoke("send",{method,url:url.href,headers,body})}
      catch(e){void book.record(scope,summary,wsT("Lỗi"));throw e}
      void book.record(scope,summary,res.status+" · "+res.ms+"ms");
      if(stamp!==version)return;
      res.raw=res.body;
      if(/^\s*[\[{]/.test(res.body)){
        try{
          const parsed=JSON.parse(res.raw,(_,v,context)=>{
            if(typeof v!=="number")return v;
            if(context?.source&&JSON.rawJSON)return JSON.rawJSON(context.source);
            if(!Number.isSafeInteger(v))throw Error(wsT("Giữ nguyên số gốc."));
            return v;
          });
          res.body=JSON.stringify(parsed,null,2);
          res.json=true;
        }catch{/* Preserve the original text when pretty printing is lossy. */}
      }
      response=res;output();
      text("status",res.status+" "+(res.reason||"")+" · "+res.ms+" ms · "+res.bytes+" B");
      el("status").className=res.status>=400?"danger-text":res.status>=300?"amber":"good";
    }catch(e){if(stamp===version){text("status",wsT("Lỗi"));el("status").className="danger-text";el("empty").hidden=true;el("result").hidden=false;text("result",e.message)}}
    finally{sending=false;el("send").disabled=false}
  }
  el("project").onchange=act(()=>{put("env","Local");return setup()});
  el("env").onchange=act(()=>setup());
  el("detect").onclick=act(()=>setup(true));
  el("base").oninput=()=>{++version;put("token","");put("headers","");clearSpec();resetResponse();if(source!=="spec")drawList()};
  el("settings").onclick=act(settings);el("save").onclick=act(save);
  el("filter").oninput=()=>source==="spec"?render():drawList();
  el("file-btn").onclick=()=>el("file").click();
  el("file").onchange=()=>{const file=el("file").files[0];if(file)load(file);put("file","")};
  el("load").onclick=()=>load();
  if(demo){
    const sample=UI.button(wsT("Thử API mẫu"),act(async()=>{
      if(!await confirmMenu(wsT("Thử API mẫu"),wsT("Thay request đang soạn bằng dữ liệu mẫu trên máy?")))return;
      put("base","https://demo.invalid");el("base").oninput();put("doc","/openapi.json");
      choose(null);await load();
      const first=rows.find(r=>r.path==="/orders"&&r.method==="GET");
      if(first&&val("base")==="https://demo.invalid"){choose(first);closeOverlay();await send()}
    }));
    sample.id="api-sample";el("source").append(sample);
  }
  el("ops").onclick=act(e=>{const b=e.target.closest("[data-op]");if(b){++version;choose(rows[b.dataset.op]);closeOverlay()}});
  el("tabs").onclick=e=>{const b=e.target.closest("[data-edit]");if(b)tab(b.dataset.edit)};
  el("new").onclick=()=>{++version;choose(null);closeOverlay();el("path").select()};
  el("send").onclick=act(send);
  el("phone").onclick=act(async()=>{
    const result=response?.[out],kind=out;
    const choices=[["cancel",wsT("Hủy")],["url",wsT("URL · mở bằng GET")]];
    if(result)choices.push(["response",wsT("Phản hồi · ")+kind,true]);
    const action=await ask("PhoneLink · API",wsT("Chọn URL (bỏ header và body) hoặc dữ liệu của tab đang xem."),choices);
    if(action==="url")return window.devShare.send("API · URL",requestUrl().href,true);
    if(action==="response")return window.devShare.send("API · "+kind,result);
  });
  $("page-api").addEventListener("keydown",e=>{if(e.ctrlKey&&e.key==="Enter"){e.preventDefault();act(send)()}});
  for(const type of ["body","headers","raw"])el("output-"+type).onclick=()=>output(type);
  el("copy").onclick=act(async()=>{await CM.copy(response[out]);toast(wsT("Đã sao chép phản hồi."))});
  CM.bind(el("result"),()=>[wsT("Phản hồi"),[
    ["phone",wsT("Gửi phản hồi qua PhoneLink"),()=>window.devShare.send("API · "+out,response[out]),!response],
    ["copy",wsT("Sao chép"),()=>CM.copy(window.getSelection().toString()||response[out]),!response],
    ["down",wsT("Lưu nội dung"),()=>CM.save(out==="body"&&/^\s*[\[{]/.test(response.body)?"json":"log",response[out]),!response]
  ]]);
  CM.bind(el("ops"),e=>{
    const row=rows[e.target.closest("[data-op]")?.dataset.op];
    if(row)return [row.method+" "+row.path,[["api",wsT("Soạn request"),()=>{++version;choose(row)}],["copy",wsT("Sao chép đường dẫn"),()=>CM.copy(row.path)],["copy",wsT("Sao chép mô tả"),()=>CM.copy(JSON.stringify(row.op,null,2))]]];
  });
  return {show};
};

// Only the browser preview dispatches here. No network or persisted data.
window.apiSample=async({op,url,method})=>{
  const orders=[{id:101,status:"paid",total:249000},{id:102,status:"pending",total:159000}];
  if(op==="spec")return {openapi:"3.0.3",info:{title:"Demo Store"},paths:{
    "/orders":{get:{tags:["Orders"],operationId:"listOrders",parameters:[{name:"limit",in:"query",example:10}]},
      post:{tags:["Orders"],operationId:"createOrder",requestBody:{content:{"application/json":{example:orders[0]}}}}},
    "/orders/{id}":{get:{tags:["Orders"],operationId:"getOrder",parameters:[{name:"id",in:"path",example:101}]}},
    "/products":{get:{tags:["Products"],operationId:"listProducts"}},
    "/users/me":{get:{tags:["Users"],operationId:"getProfile"}}
  }};
  await new Promise(resolve=>setTimeout(resolve,240));
  const u=new URL(url),path=u.pathname;
  const payload=path==="/orders"?(method==="POST"?orders[0]:orders.slice(0,Number(u.searchParams.get("limit")||10))):
    path==="/products"?[{id:1,name:"Keyboard",stock:24}]:path==="/users/me"?{name:"Demo",active:true}:orders.find(o=>path==="/orders/"+o.id);
  const body=JSON.stringify(payload??{error:"Not Found"});
  return {status:payload?200:404,reason:payload?"OK · Demo":"Not Found · Demo",body,ms:240,
    bytes:new TextEncoder().encode(body).length,headers:"Content-Type: application/json\nX-Source: Demo"};
};
