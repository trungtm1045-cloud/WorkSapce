"use strict";
window.RequestBook=(()=>{
  const sensitive=/auth|cookie|key|token|secret|password|pass|jwt|session|credential|signature|csrf|pin/i;
  function parse(raw){
    const words=[];let q="",word="",started=false;
    const flush=()=>{if(started)words.push(word);word="";started=false};
    const s=raw.trim().replace(/\^"/g,'"').replace(/[\\^`]\r?\n/g," ");
    for(let i=0;i<s.length;i++){
      const c=s[i];
      if(!q&&/\s/.test(c)){flush();continue}
      started=true;
      if(c===q){if(q==="'"&&s[i+1]==="'"){word+="'";i++}else q="";continue}
      if(!q&&["'",'"'].includes(c)){q=c;continue}
      if(q!=="'"&&["\\","^","`"].includes(c)&&i+1<s.length&&(!q||['"',"\\","$","^","`"].includes(s[i+1]))){word+=s[++i];continue}
      if(!q&&/[;|<>]/.test(c))throw Error("Chỉ nhập một lệnh cURL");
      word+=c;
    }
    if(q)throw Error("Dấu nháy chưa đóng");flush();
    if(!/^curl(?:\.exe)?$/i.test(words.shift()))throw Error("Cần lệnh curl hoặc curl.exe");
    let url,method,body="",headers=[];
    while(words.length){
      const arg=words.shift(),take=()=>{if(!words.length)throw Error("Thiếu giá trị "+arg);return words.shift()};
      if(["-X","--request"].includes(arg))method=take().toUpperCase();
      else if(["-H","--header"].includes(arg))headers.push(take());
      else if(["-b","--cookie"].includes(arg))headers.push("Cookie: "+take());
      else if(["-d","--data","--data-ascii","--data-raw","--data-binary","--json"].includes(arg)){
        const data=take();
        if(arg!=="--data-raw"&&data.startsWith("@"))throw Error("Không đọc file qua cURL");
        body+=(body?"&":"")+data;method??="POST";
        if(arg==="--json")headers.push("Content-Type: application/json");
      }else if(arg==="--url"){if(url)throw Error("Chỉ nhập một URL");url=take()}
      else if(["--compressed","-s","--silent","-L","--location"].includes(arg))continue;
      else if(arg.startsWith("-")||url)throw Error("Tham số cURL chưa hỗ trợ");
      else url=arg;
    }
    method??="GET";
    const u=new URL(url);
    if(!["GET","POST","PATCH","DELETE","PUT","HEAD","OPTIONS"].includes(method)||!/^https?:$/.test(u.protocol)||u.hash||u.username||u.password||headers.some(h=>!h.includes(":")||/[\r\n]/.test(h)))throw Error("Kiểm tra method, URL hoặc header");
    return {method,url:u.href,headers:headers.join("\n"),body};
  }
  function clean(r,history=false){
    const u=new URL(r.url);
    for(const k of [...u.searchParams.keys()])if(history||sensitive.test(k))u.searchParams.delete(k);
    const headers=history?"":r.headers.split("\n").filter(h=>!sensitive.test(h.split(":")[0])).join("\n");
    let body="";
    if(!history&&r.body){
      try{
        const parsed=JSON.parse(r.body,(_,v)=>{if(typeof v==="number"&&Number.isInteger(v)&&!Number.isSafeInteger(v))throw Error();return v});
        if(parsed&&typeof parsed==="object")body=JSON.stringify(parsed,(k,v)=>sensitive.test(k)?"":v,2);
      }catch{}
    }
    return {method:r.method,url:u.href,body,headers};
  }
  function format(r,type){
    const args=["-X",r.method,r.url];
    for(const h of r.headers.split(/\r?\n/))if(h.trim())args.push("-H",h);
    if(r.body)args.push("--data-raw",r.body);
    const quote=s=>{
      if(type==="CMD"){
        if(/[%!\r\n^&|<>]/.test(s))throw Error("CMD không an toàn cho dữ liệu này. Chọn PowerShell hoặc Bash.");
        return '"'+s.replace(/(\\*)"/g,'$1$1\\"').replace(/\\+$/,v=>v+v)+'"';
      }
      return "'"+s.replaceAll("'",type==="Bash"?"'\\''":"''")+"'";
    };
    return (type==="Bash"?"curl":"curl.exe")+" "+args.map(quote).join(" ");
  }
  function init({el,invoke,session,ask,act,CM,toast,read,apply,esc}){
    let queue=Promise.resolve();
    const scope=()=>"request-book:"+session();
    const load=async key=>await invoke("load",{key})||{collection:[],history:[]};
    function change(key,fn){
      const work=queue.then(async()=>{
        const book=await load(key);fn(book);
        await invoke("save",{key,body:JSON.stringify(book)});
      });
      queue=work.catch(()=>{});return work;
    }
    function record(key,req,result){
      return change(key,b=>{
        b.history.unshift({...clean(req,true),result,ts:Date.now()});b.history.length=Math.min(100,b.history.length);
      }).catch(()=>toast("Không lưu được lịch sử API.",true));
    }
    async function preview(r,label){
      const text=document.createElement("pre");text.className="output";text.textContent=r.method+" "+r.url+"\n"+r.headers+"\n"+r.body;
      return await ask(label,text,[["cancel","Hủy"],["yes","Đồng ý",true]])==="yes";
    }
    el("import").onclick=act(async()=>{
      const f=document.createElement("textarea");f.className="api-vars";f.placeholder="curl 'https://...'";f.spellcheck=false;
      if(await ask("Import cURL · chỉ phân tích văn bản",f,[["cancel","Hủy"],["ok","Xem trước",true]])!=="ok")return;
      const r=parse(f.value);if(await preview(r,"Thay request hiện tại? Kiểm tra máy chủ và thông tin xác thực."))apply(r);
    });
    el("export").onclick=act(async()=>{
      const box=document.createElement("div");
      box.innerHTML='<select><option>Bash</option><option>PowerShell</option><option>CMD</option></select> <label><input type="checkbox"> Bao gồm cả thông tin xác thực và body gốc</label><textarea class="api-vars" readonly></textarea>';
      const r=read(),field=box.querySelector("textarea");
      const render=()=>{field.value="";field.value=format(box.querySelector("input").checked?r:clean(r),box.firstChild.value)};
      box.onchange=act(render);render();
      if(await ask("Kiểm tra dữ liệu trước khi sao chép",box,[["cancel","Hủy"],["copy","Copy",true]])==="copy"&&field.value)await CM.copy(field.value);
    });
    const transfer=async(key,list,action)=>{
      if(action==="export"){
        if(await confirmTransfer("Xuất collection ra JSON?",list.map(r=>r.name+" · "+r.url).join("\n")))await CM.save("json",JSON.stringify(list,null,2));
      }else if(action==="import"){
        const f=document.createElement("input");f.type="file";f.accept=".json";
        if(await ask("Chọn JSON xuất từ WorkSpace",f,[["cancel","Hủy"],["go","Đọc",true]])!=="go"||!f.files.length)return;
        if(f.files[0].size>2*1024*1024)throw Error("Tối đa 2 MiB");
        const raw=JSON.parse(await f.files[0].text());
        if(!Array.isArray(raw)||raw.length>500)throw Error("Cần danh sách tối đa 500 request");
        const records=raw.map((r,i)=>{
          const url=new URL(r.url);
          if(!["GET","HEAD","POST","PUT","DELETE","PATCH","OPTIONS"].includes(r.method)||!["http:","https:"].includes(url.protocol)||url.username||url.password||url.hash||url.pathname.startsWith("//")||typeof r.name!=="string"||typeof r.headers!=="string"||typeof r.body!=="string")throw Error("Request không hợp lệ");
          return {...clean(r),name:r.name.slice(0,160),ts:Date.now()-i,id:crypto.randomUUID()};
        });
        if(await confirmTransfer("Thêm "+records.length+" request?",records.map(r=>r.name+" · "+r.url).join("\n")))await change(key,b=>b.collection.unshift(...records));
      }
    };
    const confirmTransfer=async(title,content)=>{
      const pre=document.createElement("pre");pre.className="output";pre.textContent=content;
      return await ask(title,pre,[["cancel","Hủy"],["ok","Xác nhận",true]])==="ok";
    };
    el("bookmark").onclick=act(async()=>{
      const key=scope(),r=clean(read());
      const f=document.createElement("input");f.placeholder="Thư mục con / Tên request";f.maxLength=160;
      if(await ask("Lưu theo project và môi trường",f,[["cancel","Hủy"],["ok","Tiếp",true]])!=="ok"||!f.value.trim())return;
      if(!await preview(r,"Xem trước bản lưu · đã lọc khóa nhạy cảm, bỏ body ngoài JSON"))return;
      await change(key,b=>b.collection.unshift({...r,name:f.value.trim(),ts:Date.now(),id:crypto.randomUUID()}));toast("Đã lưu request.");
    });
    for(const kind of ["collection","history"])el(kind).onclick=act(async()=>{
      const key=scope();await queue;const list=(await load(key))[kind];
      const box=document.createElement("div");box.innerHTML='<input type="search" placeholder="Tìm tên, method, URL, ngày, mã HTTP"><div class="scan-list"></div>';
      let selection;
      const folder=document.createElement("select");
      if(kind==="collection"){
        folder.add(new Option("Mọi thư mục",""));
        for(const path of new Set(list.map(r=>r.name.split("/").slice(0,-1).join("/")).filter(Boolean)))folder.add(new Option(path,path+"/"));
        box.insertBefore(folder,box.lastChild);
      }
      const paint=()=>{
        box.lastChild.replaceChildren();
        for(const r of list){
          if(folder.value&&!r.name?.startsWith(folder.value))continue;
          const label=[r.name,r.method,r.url,r.result,new Date(r.ts).toLocaleString("vi-VN")].filter(Boolean).join(" · ");
          if(!label.toLowerCase().includes(box.firstChild.value.toLowerCase()))continue;
          const row=document.createElement("div");row.className="book-row";
          row.innerHTML='<button>'+esc(label)+'</button><button title="Xóa">×</button>';
          if(kind==="collection")for(const [op,title] of [["rename","Đổi tên / di chuyển"],["duplicate","Nhân bản"]]){
            const button=document.createElement("button");button.dataset.op=op;button.textContent=op==="rename"?"✎":"＋";button.title=title;
            row.insertBefore(button,row.lastChild);
          }
          row.onclick=e=>{selection=r;box.closest("dialog").close(e.target.dataset.op||(e.target===row.lastChild?"remove":"open"))};
          box.lastChild.append(row);
        }
        if(!box.lastChild.childElementCount)box.lastChild.textContent="Chưa có request phù hợp";
      };
      paint();folder.onchange=box.firstChild.oninput=paint;
      const action=await ask(kind==="history"?"Lịch sử · không lưu query, header và body":"Collections · "+JSON.parse(session())[1],box,kind==="history"?[["close","Đóng"],["clear","Xóa lịch sử"]]:[["close","Đóng"],["import","Nhập JSON"],["export","Xuất JSON"]]);
      if(action==="clear"&&await confirmTransfer("Xóa lịch sử môi trường này?",list.length+" request"))return change(key,b=>b.history=[]);
      if(["import","export"].includes(action))return transfer(key,list,action);
      if(!selection||key!==scope())return;
      const matches=r=>selection.id?r.id===selection.id:r.ts===selection.ts;
      if(action==="rename"||action==="duplicate"){
        const input=document.createElement("input");input.value=selection.name+(action==="duplicate"?" copy":"");input.maxLength=160;
        if(await ask("Thư mục / Tên request",input,[["cancel","Hủy"],["ok","Lưu",true]])==="ok"&&input.value.trim())await change(key,b=>{
          if(action==="duplicate")b.collection.unshift({...selection,name:input.value.trim(),ts:Date.now(),id:crypto.randomUUID()});
          else b.collection.find(matches).name=input.value.trim();
        });
      }
      else if(action==="remove"){if(await confirmTransfer("Xóa request?",selection.name||selection.url))await change(key,b=>b[kind]=b[kind].filter(r=>!matches(r)))}
      else if(await preview(selection,"Mở lại để chỉnh sửa?"))apply(selection);
    });
    return {record,scope};
  }
  return {parse,format,clean,init};
})();
