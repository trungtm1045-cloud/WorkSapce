window.setupTools=({select,CM,call,ask,act,projects,icon})=>{
 const $=s=>document.getElementById(s),t=wsT,root=$("helper-tools"),desk=$("helper-work");
 function node(parent,tag,text="",cls=""){
  const n=document.createElement(tag);n.textContent=text;n.className=cls;parent.append(n);return n
 }
 function button(parent,text,action,primary=false){const b=UI.button(text,act(action),{primary});parent.append(b);return b}
 const store=k=>{try{return JSON.parse(localStorage.getItem("tools."+k))||[]}catch{return []}};
 let fav=store("favorites"),recent=store("recent"),dispose=()=>{};
 const save=(k,v)=>localStorage.setItem("tools."+k,JSON.stringify(v));
 const query=node(root,"input");query.type="search";
 const grid=node(root,"div");
 function entries(){
  return [
   ["smart","Smart Input","Tự nhận diện dữ liệu","scan"],
   ["json","JSON Editor & Viewer","Định dạng và xem cây JSON","grid"],
   ["class","JSON to Class","Sinh kiểu từ JSON mẫu","terminal"],
   ["time","Timestamp Converter","Đổi giờ địa phương, UTC và Unix","cron"],
   ["calc","Quick Calculator","Tính biểu thức số học","toolbox"],
   ["image","Image Resizer","Đổi kích thước và định dạng ảnh","panel"],
   ["clean","Project Cleaner","Kiểm tra thư mục có thể dọn","folder"],
   ["cron","Cron Expression","Cron","cron"],["jwt","JWT Inspector","JWT","jwt"],["cmp","File Compare","Diff","diff"],
   ...window.powerCatalog().map(p=>["pt:"+p.name,p.name,p.description,p.svg,p.open])
  ]
 }
 function render(){
  query.placeholder=t("Tìm công cụ…");grid.replaceChildren();
  const all=entries().filter(row=>[row[1],row[2],t(row[2]),t(row[1])].join(" ").toLowerCase().includes(query.value.trim().toLowerCase()));
  const from=ids=>ids.map(k=>all.find(row=>row[0]===k)).filter(Boolean);
  function section(label,list){
   if(!list.length)return;
   node(grid,"h3",t(label));const cards=node(grid,"div","","tool-cards");
   for(const [key,name,desc,ic] of list){
    const card=node(cards,"div","","panel");
    const b=button(card,"",()=>open(key));
    const glyph=node(b,"span");glyph.innerHTML=key.startsWith("pt:")?ic:icon(ic);
    const content=node(b,"span");node(content,"strong",name);node(content,"small",t(desc));
    const pinned=fav.includes(key);
    const star=button(card,pinned?"★":"☆",()=>{fav=pinned?fav.filter(x=>x!==key):[key,...fav];save("favorites",fav);render()});
    star.title=t("Yêu thích");star.setAttribute("aria-pressed",pinned)
   }
  }
  if(!query.value){section("Yêu thích",from(fav));section("Gần đây",from(recent))}
  section("Dữ liệu và lập trình",all.filter(r=>!r[4]&&!["image","clean"].includes(r[0])));
  section("Tệp và dự án",from(["image","clean"]));
  section("PowerToy",all.filter(r=>r[4]));
  if(!all.length)node(grid,"p",t("Không tìm thấy tiện ích."))
 }
 function open(key,raw=""){
  const row=entries().find(r=>r[0]===key);if(!row)return;
  recent=[key,...recent.filter(k=>k!==key)].slice(0,5);save("recent",recent);
  dispose();dispose=()=>{};render();
  if(row[4]){select("power");row[4]();return}
  if(["cron","cmp","jwt"].includes(key)){
   select(key);if(raw)$(key==="jwt"?"jwt-input":"cron-expr").value=raw;return
  }
  select("work");desk.replaceChildren();
  const bar=node(desk,"div","","actions");button(bar,"← "+t("Công cụ"),()=>select("tools"));node(bar,"h2",row[1]);
  if(key==="image")return images(bar);
  if(key==="clean")return cleaner(bar);
  const input=node(desk,"textarea");input.spellcheck=false;input.placeholder=t(row[2]);input.value=raw;
  const controls=node(desk,"div","","actions"),options=node(controls,"select");
  const kinds={json:["JSON","Minify","Tree"],time:["auto","s","ms"],class:["C#","TypeScript","Java","Go","Rust"]}[key];
  options.hidden=!kinds;if(kinds)UI.select(options,kinds.map(k=>[k,k]),kinds[0]);
  if(key==="time")button(controls,t("Bây giờ"),()=>{input.value=String(Date.now());options.value="ms";run()});
  const output=node(desk,"pre","","tool-output");
  let result="";
  function run(){
   output.replaceChildren();result="";
   try{
    const v=input.value.trim();if(!v)return;
    if(key==="smart"){
     const type=ToolConvert.detect(v);
     if(type)button(output,"→ "+entries().find(r=>r[0]===type)[1],()=>open(type,v),true);
     if(type==="json")button(output,"→ JSON to Class",()=>open("class",v));
     if(!type)output.textContent=t("Chưa nhận diện được dữ liệu");
     return
    }
    if(key==="calc")result=ToolConvert.calc(v);
    else if(key==="time")result=ToolConvert.time(v,options.value);
    else {
     const data=JSON.parse(v);
     result=key==="class"?ToolConvert.classes(data,options.value):JSON.stringify(data,null,options.value==="Minify"?0:2);
     if(options.value==="Tree"){
      function show(parent,k,x){
       if(x===null||typeof x!=="object"){node(parent,"div",k+" : "+JSON.stringify(x));return}
       const d=node(parent,"details");node(d,"summary",k+" · "+Object.keys(x).length);
       d.ontoggle=()=>{if(d.open&&d.childElementCount===1)for(const [a,b] of Object.entries(x))show(d,a,b)};
       if(parent===output)d.open=true
      }
      show(output,"$",data);return
     }
    }
    output.textContent=result
   }catch(e){output.textContent=e.message}
  }
  if(key!=="smart")button(controls,t("Sao chép"),()=>result&&CM.copy(result));
  if(key==="json")button(controls,t("Áp dụng"),()=>{if(result)input.value=result});
  let timer;input.oninput=()=>{result="";clearTimeout(timer);timer=setTimeout(run,180)};dispose=()=>clearTimeout(timer);
  options.onchange=run;input.focus();run()
 }
 function images(bar){
  const picker=node(desk,"input");picker.type="file";picker.multiple=true;picker.accept="image/png,image/jpeg,image/webp";
  const row=node(desk,"div","","actions");node(row,"label",t("Giới hạn cạnh dài (px)"));
  const width=node(row,"input");width.type="number";width.value=1280;width.min=1;width.max=8192;
  const type=node(row,"select");UI.select(type,["png","jpeg","webp"].map(f=>[f,f.toUpperCase()]),"webp");
  const results=node(desk,"div"),urls=[];let stop=false;
  const clear=()=>{urls.splice(0).forEach(u=>URL.revokeObjectURL(u));results.replaceChildren()};
  dispose=()=>{stop=true;clear()};
  const start=button(row,t("Xử lý ảnh"),async()=>{
   if(!width.reportValidity()||!width.valueAsNumber||!picker.files.length)return;
   clear();start.disabled=true;
   const ext=type.value,max=+width.value;
   try{for(const file of [...picker.files]){
    if(stop)break;
    const img=await createImageBitmap(file);
    try{
     const ratio=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement("canvas");
     c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
     const ctx=c.getContext("2d");ctx.imageSmoothingQuality="high";
     if(ext==="jpeg"){ctx.fillStyle="white";ctx.fillRect(0,0,c.width,c.height)}
     ctx.drawImage(img,0,0,c.width,c.height);
     const blob=await new Promise(r=>c.toBlob(r,"image/"+ext,.91));if(stop)break;
     const link=node(results,"a",file.name+" → "+c.width+" × "+c.height+" · "+Math.ceil(blob.size/1024)+" KB ↓");
     link.download=file.name.replace(/\.[^.]+$/,"")+"-resized."+ext;link.href=URL.createObjectURL(blob);urls.push(link.href)
    }finally{img.close()}
   }}finally{start.disabled=false}
  },true)
 }
 function cleaner(bar){
  const sel=node(bar,"select");UI.select(sel,[...projects.values()].map(p=>[p.id,p.name]),projects.keys().next().value);
  const list=node(desk,"div");sel.onchange=()=>list.replaceChildren();
  const scan=button(bar,t("Quét"),async()=>{
   const p=projects.get(sel.value);if(!p)return;
   list.textContent=t("Đang tải…");scan.disabled=sel.disabled=true;
   try{
    const args={id:p.id,path:p.path};
    const rows=await call("project_cleaner",args);
    list.textContent=t("Chỉ dọn khi project đã dừng. Windows có thể xóa vĩnh viễn nếu không dùng được Thùng rác.");
    if(!rows.length)node(list,"p",t("Không có dữ liệu"));
    for(const r of rows){
     const line=node(list,"div","","setting");node(line,"span",r.path+" · "+(r.bytes/1048576).toFixed(2)+" MiB");
     const b=button(line,t("Dọn dẹp"),async()=>{
      if(!await UI.confirm(ask,t("Dọn dẹp"),line.firstChild.textContent+"\n"+t("Cần cài hoặc build lại sau khi dọn.")))return;
      if(projects.get(p.id)!==p||p.st!=="stopped"||p.build?.done===false||p.commandBusy)throw Error(t("Project đang chạy"));
      b.disabled=true;try{await call("project_cleaner",{...args,remove:r.name,expected:r.bytes});line.remove()}finally{b.disabled=false}
     });b.disabled=p.st!=="stopped"
    }
   }finally{scan.disabled=sel.disabled=false}
  },true)
 }
 query.oninput=render;WorkEvents.on("workspace-language",render);render();
 return {open,render}
};
