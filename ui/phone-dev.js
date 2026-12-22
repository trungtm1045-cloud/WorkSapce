// Shared, explicit handoff to an approved điện thoại session.
window.PhoneDev=(()=>{
  let masked=wsT("[đã ẩn]");
  window.addEventListener("workspace-language",()=>{masked=wsT("[đã ẩn]")});
  const sensitive=k=>/(authorization|cookie|password|passwd|pwd|token|secret|apikey|accesskey|privatekey|sessionid|credential|connectionstring|signature|otp|bearer|authcode|^auth$|^pass$|^salt$|^passwordhash$|^pwdhash$|^pin$|^key$)/i.test(String(k).replace(/[\W_]+/g,""));
  function plain(s){
    return s.replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/gi,masked)
      .replace(/(^|\n)(\s*(?:authorization|proxy-authorization|cookie|set-cookie|x-api-key)\s*:)[^\n]*/gi,"$1$2 "+masked)
      .replace(/\b(Bearer|Basic)\s+[^\s"',;]+/gi,"$1 "+masked)
      .replace(/(\b\w{1,24}:\/\/)[^/\s@]+@/g,"$1"+masked+"@")
      .replace(/(["']?[\w.-]{0,64}(?:token|secret|password|passwd|pwd|api[_-]?key|credential|authorization|cookie|sessionid|signature|otp)[\w.-]{0,64}["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'[^']*'|[^\r\n&;,}]+)/gi,"$1"+masked)
      .replace(/\b(?:AKIA[A-Z0-9]{16}|gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[\w]{16,}|sk-[\w-]{16,})/g,masked)
      .replace(/(\b(?:pass|auth|salt|key|pin)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;&]+)/gi,"$1"+masked)
      .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,masked);
  }
  function scrub(value){
    if(Array.isArray(value))return value.length===2&&typeof value[0]==="string"&&sensitive(value[0])?[value[0],masked]:value.map(scrub);
    if(JSON.isRawJSON?.(value))return value;
    if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,sensitive(k)?masked:scrub(v)]));
    return typeof value==="string"?plain(value):value;
  }
  function redact(raw){
    const s=String(raw??"");
    if(/^\s*[\[{]/.test(s)){
      try{return JSON.stringify(scrub(JSON.parse(s,(k,v,c)=>typeof v==="number"&&c?.source&&JSON.rawJSON?JSON.rawJSON(c.source):v)),null,2)}catch{}
    }
    return plain(s);
  }
  function table(columns,rows,hideHashes=false){
    const flags=columns.map(k=>sensitive(k)||(hideHashes&&/hash/i.test(k)));
    return rows.map(row=>row.map((v,i)=>flags[i]?masked:typeof v==="string"?redact(v):scrub(v)));
  }
  function cleanUrl(raw,ip){
    const url=new URL(raw);
    if(!/^https?:$/.test(url.protocol)||url.username||url.password)throw Error(wsT("Chỉ chia sẻ HTTP/HTTPS không kèm tài khoản."));
    if(["localhost","127.0.0.1","0.0.0.0","[::1]"].includes(url.hostname))url.hostname=ip;
    url.hash="";
    for(const k of [...url.searchParams.keys()]){
      if(sensitive(k)||url.searchParams.getAll(k).some(v=>redact(v).includes(masked)))url.searchParams.delete(k);
    }
    if(plain(decodeURI(url.pathname))!==decodeURI(url.pathname))throw Error(wsT("Đường dẫn chứa thông tin xác thực."));
    return url;
  }
  function setup({call,ask,toast,portOf,defaultsFor}){
    const req=(action,value)=>call("phone",{action,value});
    async function session(key="text"){
      const s=await req("status");
      if(!s?.android||!s.approved||!s.online||!s.session)throw Error(wsT("Mở PhoneLink trên điện thoại và kết nối với PC trước."));
      if(!s.android[key])throw Error(wsT("Cần cấp quyền ")+(key==="text"?wsT("văn bản"):"file")+wsT(" cho điện thoại."));
      return s;
    }
    async function send(source,raw,web=false,formatted=false){
      if(String(raw).length>524288)throw Error(wsT("Dữ liệu quá lớn. Hãy chọn ít dòng hơn."));
      const s=await session();
      let content=formatted?raw:redact(raw),hint=wsT("Kiểm tra nội dung trước khi gửi. Bộ lọc không phát hiện mọi bí mật.");
      if(web){
        const url=cleanUrl(raw,s.android.ip);
        if(url.hostname===s.android.ip){
          if(!await req("dev_port",url.port||(url.protocol==="https:"?"443":"80")))throw Error(wsT("Phiên đã đóng."));
          hint=wsT("PC kết nối được cổng LAN. Điện thoại vẫn cần cùng mạng và được firewall cho phép.");
        }else hint=wsT("Địa chỉ ngoài PC. Kiểm tra tên miền trước khi gửi.");
        if(url.protocol==="https:")hint+=wsT(" Chứng chỉ HTTPS phải hợp lệ trên điện thoại.");
        content=url.href;
      }
      if(!content?.trim())throw Error(wsT("Chưa có nội dung để gửi."));
      const box=document.createElement("div"),preview=document.createElement("textarea"),note=document.createElement("p"),size=document.createElement("small");
      box.className="pl-preview";preview.value=content;preview.rows=web?3:10;
      preview.setAttribute("aria-label",wsT("Nội dung gửi sang điện thoại"));note.textContent=hint;
      const bytes=()=>new TextEncoder().encode(preview.value).length;
      preview.oninput=()=>size.textContent=bytes().toLocaleString(wsT("vi-VN"))+wsT(" / 65.536 byte · Thay nội dung trước trên điện thoại");
      box.append(note);
      const allowedParams=new Set();
      if(web){
        const original=new URL(content);
        const keys=[...new Set(original.searchParams.keys())];
        if(keys.length){
          const group=document.createElement("fieldset");
          const legend=document.createElement("legend");
          legend.textContent=wsT("Chọn tham số URL muốn gửi");
          group.append(legend);
          const refreshQuery=()=>{
            const edited=new URL(preview.value,original);
            edited.search="";
            for(const [k,v] of original.searchParams)if(allowedParams.has(k))edited.searchParams.append(k,v);
            preview.value=edited.href;
            preview.oninput();
          };
          for(const k of keys){
            const label=document.createElement("label"),check=document.createElement("input");
            check.type="checkbox";
            label.append(check," "+k);
            check.onchange=()=>{
              if(check.checked)allowedParams.add(k);else allowedParams.delete(k);
              refreshQuery();
            };
            group.append(label);
          }
          box.append(group);
          refreshQuery();
        }
      }
      preview.oninput();box.append(preview,size);
      if(await ask(source+" → "+s.android.name,box,[["cancel",wsT("Hủy")],["yes",wsT("Gửi qua PhoneLink"),true]])!=="yes")return;
      if(bytes()>65536||!preview.value.trim())throw Error(wsT("Chọn ít dữ liệu hơn hoặc nhập từ 1 đến 65.536 byte."));
      if(web){
        const edited=cleanUrl(preview.value,s.android.ip);
        if(edited.origin!==new URL(content).origin)throw Error(wsT("Hãy chọn lại URL nếu muốn đổi máy chủ hoặc cổng."));
        for(const key of edited.searchParams.keys()){
          if(!allowedParams.has(key))throw Error(wsT("Chỉ gửi các tham số đã chọn."));
        }
        content=edited.href;
      }else{
        content=formatted?plain(preview.value):redact(preview.value);
      }
      if(new TextEncoder().encode(content).length>65536)throw Error(wsT("Nội dung sau lọc vượt 64 KiB."));
      if(!await req("dev_share",JSON.stringify({session:s.session,source,text:content,web})))throw Error(wsT("Phiên đã đóng."));
      toast(wsT("Đã chia sẻ với ")+s.android.name+".");
    }
    const watches=new Map();
    async function project(p){
      if(!p)throw Error(wsT("Chọn một project."));
      const opts=await defaultsFor(p),box=document.createElement("div"),ports=document.createElement("select"),route=document.createElement("select");
      box.className="pl-preview";
      for(const port of new Set([portOf(p),...(p.ports||[])].filter(Boolean)))ports.add(new Option((opts.tls.includes(port)?"https":"http")+"://localhost:"+port,port));
      for(const path of new Set(["/",...(p.routes??opts.routes??[]),"/swagger/index.html"]))if(/^\/(?!\/)/.test(path)&&!path.includes("\\"))route.add(new Option(path,path));
      const watch=watches.get(p.id);
      box.append(wsT("Cổng"),ports,wsT("Đường dẫn"),route,wsT("Theo dõi chỉ gửi tên project và trạng thái build, chạy hoặc lỗi trong phiên điện thoại này. File đã chọn được thêm vào hàng đợi."));
      const action=await ask("PhoneLink · "+p.name,box,[["cancel",wsT("Hủy")],["watch",watch?wsT("Dừng theo dõi"):wsT("Theo dõi build")],["files","APK / ZIP / File"],["url",wsT("Xem URL"),true]]);
      if(action==="cancel")return;
      if(action==="watch"){
        if(watch){watches.delete(p.id);toast(wsT("Đã dừng theo dõi."));return}
        const s=await session();watches.set(p.id,{session:s.session,last:"",time:0});toast(wsT("Đã bật báo trạng thái cho ")+p.name);return;
      }
      if(action==="files"){
        if(await ask(wsT("Chia sẻ file project"),wsT("File được chọn sẽ vào hàng đợi PhoneLink ngay. Kiểm tra nội dung và không chọn file chứa mật khẩu hoặc khóa."),[["cancel",wsT("Hủy")],["yes",wsT("Chọn file"),true]])!=="yes")return;
        const s=await session("files");
        const n=await req("dev_files",JSON.stringify({session:s.session,root:p.path}));
        if(n)toast(wsT("Đã thêm ")+n+wsT(" file vào PhoneLink."));return;
      }
      if(action!=="url")return;
      if(p.st!=="running"||!ports.value)throw Error(wsT("Project cần đang chạy và có cổng web."));
      return send("Project · "+p.name,ports.selectedOptions[0].text+route.value,true);
    }
    function event(p,type){
      const w=watches.get(p.id);
      if(!w||!type||w.last===type&&Date.now()-w.time<5000)return;
      w.last=type;w.time=Date.now();
      req("dev_event",JSON.stringify({session:w.session,text:String(p.name).slice(0,45)+" · "+type})).then(ok=>{if(!ok)watches.delete(p.id)}).catch(()=>watches.delete(p.id));
    }
    function build(p,line){
      if(!watches.has(p.id))return;
      if(/\b(build failed|compilation failed|failed to compile)\b/i.test(line))event(p,wsT("Build lỗi"));
      else if(/\b(build succeeded|build successful|compiled successfully|build completed successfully)\b/i.test(line))event(p,wsT("Build thành công"));
    }
    return {send,project,event,build};
  }
  return {setup,redact,table,cleanUrl};
})();