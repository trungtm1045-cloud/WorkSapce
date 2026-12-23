"use strict";
window.Support=(()=>{
  const $=id=>document.getElementById(id);
  function field(s,min,max){
    const set=new Set();
    for(const group of s.split(",")){
      const match=/^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(group);
      if(!match)throw Error(wsT("Trường Cron không hợp lệ: ")+group);
      const [,start,end,interval]=match,lo=start==="*"?min:+start,hi=end?+end:start==="*"||interval?max:lo,step=interval?+interval:1;
      if(lo<min||hi>max||lo>hi||!step||start==="*"&&end)throw Error(wsT("Giá trị ngoài phạm vi: ")+group);
      for(let i=lo;i<=hi;i+=step)set.add(i);
    }
    return [...set].sort((a,b)=>a-b);
  }
  function upcoming(expr,quartz,count,offset,now=Date.now()){
    const parts=expr.trim().toUpperCase().split(/\s+/);
    if(quartz?![6,7].includes(parts.length):parts.length!==5)throw Error(quartz?wsT("Quartz cần 6 hoặc 7 trường"):wsT("Cron cần 5 trường"));
    if(!quartz)parts.unshift("0");
    let [s,m,h,d,mo,w,y="*"]=parts;
    if(quartz?((d==="?")===(w==="?")):parts.includes("?"))throw Error(wsT("Quartz cần dấu ? tại ngày hoặc thứ"));
    const names=(v,list,base)=>v.replace(/[A-Z]{3}/g,key=>list.indexOf(key)<0?key:String(list.indexOf(key)+base));
    mo=names(mo,"JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split(" "),1);
    w=names(w,"SUN MON TUE WED THU FRI SAT".split(" "),quartz?1:0);
    const days=field(d==="?"||quartz&&d==="L"?"*":d,1,31),months=field(mo,1,12),years=field(y,1970,2199);
    const nth=quartz&&/^([1-7])#([1-5])$/.exec(w);
    const week=field(nth?nth[1]:w==="?"?"*":w,quartz?1:0,7).map(n=>quartz?n-1:n%7);
    const sec=field(s,0,59),min=field(m,0,59),hours=field(h,0,23);
    const out=[],shift=offset*60000;
    const date=new Date(now+shift);
    date.setUTCHours(0,0,0,0);
    for(;date.getUTCFullYear()<=2199;date.setUTCDate(date.getUTCDate()+1)){
      if(!years.includes(date.getUTCFullYear())||!months.includes(date.getUTCMonth()+1))continue;
      const n=date.getUTCDate(),dom=d==="L"?new Date(+date+86400000).getUTCDate()===1:days.includes(n);
      const dow=week.includes(date.getUTCDay())&&(!nth||Math.ceil(n/7)===+nth[2]);
      if(!quartz&&d!=="*"&&w!=="*"?!dom&&!dow:!dom||!dow)continue;
      for(const hour of hours)for(const minute of min)for(const second of sec){
        const t=+date+(hour*3600+minute*60+second)*1000;
        if(t-shift>now)out.push(new Date(t).toISOString().slice(0,19).replace("T"," "));
        if(out.length>=count)return out;
      }
    }
    return out;
  }
  function jwt(token){
    const parts=token.trim().replace(/^Bearer\s+/i,"").split(".");
    if(parts.length!==3)throw Error(wsT("Cần JWT gồm 3 phần"));
    return parts.slice(0,2).map(s=>{
      if(!/^[a-zA-Z0-9_-]+$/.test(s))throw Error(wsT("Base64url không hợp lệ"));
      const raw=new TextDecoder("utf8",{fatal:true}).decode(Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0)));
      const obj=JSON.parse(raw,(_,v,ctx)=>typeof v==="number"&&Number.isInteger(v)&&!Number.isSafeInteger(v)?ctx?.source||String(v):v);
      if(!obj||typeof obj!=="object"||Array.isArray(obj))throw Error(wsT("JWT không hợp lệ"));
      return obj;
    });
  }
  function diff(a,b,normalize=s=>s){
    const x=a?a.split(/\r?\n/):[],y=b?b.split(/\r?\n/):[],n=x.length,m=y.length;
    if(n*m>6000000||n+m>10000||a.length+b.length>2000000)throw Error(wsT("Nội dung quá lớn để so sánh trực tiếp."));
    const X=x.map(normalize),Y=y.map(normalize);
    const l=Array.from({length:n+1},()=>new Uint16Array(m+1));
    for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)l[i][j]=X[i]===Y[j]?1+l[i+1][j+1]:Math.max(l[i+1][j],l[i][j+1]);
    let i=0,j=0;const rows=[];
    while(i<n||j<m){
      if(i<n&&j<m&&X[i]===Y[j]){rows.push([x[i++],y[j++],false]);continue}
      const del=[],ins=[];
      while((i<n||j<m)&&(i>=n||j>=m||X[i]!==Y[j])){
        if(j===m||i<n&&l[i+1][j]>=l[i][j+1])del.push(x[i++]);else ins.push(y[j++]);
      }
      for(let k=0;k<Math.max(del.length,ins.length);k++)rows.push([del[k],ins[k],true]);
    }
    return rows;
  }
  function draw(host,a,b,{space=false,fold=false,inline=false,onRows}={}){
    const rows=diff(a,b,s=>{if(space)s=s.replace(/\s+/g,"");return fold?s.toLowerCase():s});
    onRows?.(rows);
    const content=document.createDocumentFragment();
    let total=0,left=0,right=0;
    for(const [x,y,change] of rows){
      const row=document.createElement("div");row.className="diff-row"+(change?" changed":"");
      if(change)total++;
      let prefix=0,end=0;
      if(change&&x&&y){
        const size=Math.min(x.length,y.length);
        while(prefix<size&&x[prefix]===y[prefix])prefix++;
        while(end<size-prefix&&x.at(-end-1)===y.at(-end-1))end++;
      }
      for(const [index,v] of [x,y].entries()){
        if(inline&&(v==null||!change&&index)){if(index&&v!=null)right++;continue}
        const cell=document.createElement("div");
        if(v!=null){
          cell.append((index?++right:++left)+"  ");
          if(change){
            cell.className=index?"added":"removed";
            const highlight=document.createElement("b");
            highlight.textContent=v.slice(prefix,v.length-end);
            cell.append(v.slice(0,prefix),highlight,v.slice(v.length-end));
          }else cell.append(v);
        }
        row.append(cell);
      }
      content.append(row);
    }
    host.className="diff-view"+(inline?" unified":"");host.replaceChildren(content);host.scrollTop=0;
    return total;
  }
  const algorithms=new Map([["HS256",256],["HS384",384],["HS512",512]]);
  const utf8=new TextEncoder();
  function base64url(bytes){
    let s="";
    for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(s).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
  }
  function jsonObject(text){
    const obj=JSON.parse(text,(_,v)=>{
      if(typeof v==="number"&&(!Number.isFinite(v)||Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error(wsT("Số ngoài phạm vi an toàn"));
      return v;
    });
    if(!obj||typeof obj!=="object"||Array.isArray(obj))throw Error(wsT("Cần một đối tượng JSON"));
    return obj;
  }
  async function hmac(alg,secret,usage){
    const bits=algorithms.get(alg);
    if(!bits)throw Error(wsT("Thuật toán không hỗ trợ"));
    const bytes=utf8.encode(secret);
    if(bytes.length<bits/8)throw Error(wsT("Secret cần ít nhất ")+bits/8+" byte UTF-8");
    return crypto.subtle.importKey("raw",bytes,{name:"HMAC",hash:"SHA-"+bits},false,[usage]);
  }
  function checkHeader(header,alg){
    if(header.alg!==alg||header.crit!==undefined||header.b64!==undefined)
      throw Error(wsT("Kiểm tra alg trong Header. Không hỗ trợ crit hoặc b64 tùy chỉnh."));
  }
  async function encode(header,payload,alg,secret){
    checkHeader(header,alg);
    const data=[header,payload].map(o=>base64url(utf8.encode(JSON.stringify(o)))).join(".");
    const key=await hmac(alg,secret,"sign");
    return data+"."+base64url(new Uint8Array(await crypto.subtle.sign("HMAC",key,utf8.encode(data))));
  }
  async function verify(token,alg,secret){
    const [header]=jwt(token);
    checkHeader(header,alg);
    const [h,p,s]=token.trim().replace(/^Bearer\s+/i,"").split(".");
    if(!/^[\w-]+$/.test(s))return false;
    const signature=Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0));
    if(base64url(signature)!==s)return false;
    return crypto.subtle.verify("HMAC",await hmac(alg,secret,"verify"),signature,utf8.encode(h+"."+p));
  }

  function initJwt({act,CM}){
    const el=id=>$("jwt-"+id),state=el("state"),input=el("input"),secret=el("secret"),alg=el("alg");
    let timer,revision=0;
    function jwtAction(fn){
      return act(async()=>{
        try{await fn()}catch(error){
          // Do not include raw JSON fragments from parser exceptions in a toast.
          if(error instanceof SyntaxError)throw Error(wsT("JSON không hợp lệ. Kiểm tra Header và Payload."));
          throw error;
        }
      });
    }
    function invalidate(){
      revision++;clearInterval(timer);state.textContent=wsT("Chưa xác minh chữ ký");
      el("time").textContent="";el("signature").textContent="";el("json").hidden=true;
    }
    function decode(message){
      invalidate();
      const [header,data]=jwt(input.value);
      el("header").value=JSON.stringify(header,null,2);el("payload").value=JSON.stringify(data,null,2);
      el("signature").textContent=input.value.trim().split(".")[2];
      const update=()=>{
        const remain=Math.floor(data.exp-Date.now()/1000);
        el("time").textContent=(typeof data.exp!=="number"?wsT("Không có exp"):remain>0?wsT("Còn ")+remain+wsT(" giây"):wsT("Hết hạn"))+"\n"+
          ["iat","nbf","exp"].filter(k=>typeof data[k]==="number").map(k=>k+" · "+new Date(data[k]*1000).toLocaleString(wsT("vi-VN"))).join("\n");
      };
      update();timer=setInterval(update,1000);
      el("find").value="";
      state.textContent=message||wsT("Chưa xác minh chữ ký");
    }
    el("find").oninput=()=>{
      const q=el("find").value.trim().toLowerCase(),out=el("json");
      out.hidden=!q;
      if(q)try{
        const hits=Object.entries(JSON.parse(el("payload").value)).filter(([k,v])=>(k+JSON.stringify(v)).toLowerCase().includes(q));
        out.textContent=hits.length?JSON.stringify(Object.fromEntries(hits),null,2):wsT("Không có claim phù hợp");
      }catch{out.textContent=wsT("Payload chưa hợp lệ")}
    };
    input.oninput=()=>{
      invalidate();el("header").value=el("payload").value="";
    };
    for(const id of ["header","payload"])el(id).oninput=()=>{
      invalidate();input.value="";state.textContent=wsT("Đã sửa · cần ký lại");
    };
    secret.oninput=()=>{revision++;state.textContent=wsT("Chưa xác minh chữ ký")};
    alg.onchange=()=>{
      revision++;state.textContent=wsT("Chưa xác minh chữ ký");
      secret.placeholder=wsT("Tối thiểu ")+algorithms.get(alg.value)/8+" byte";
      if(!input.value)try{
        const obj=jsonObject(el("header").value);
        obj.alg=alg.value;el("header").value=JSON.stringify(obj,null,2);
      }catch{}
    };
    alg.onchange();
    el("read").onclick=jwtAction(()=>decode());
    el("write").onclick=jwtAction(async()=>{
      const id=++revision;
      state.textContent=wsT("Chưa xác minh chữ ký");
      const header=jsonObject(el("header").value),payload=jsonObject(el("payload").value);
      header.alg=alg.value;
      const token=await encode(header,payload,alg.value,secret.value);
      if(id===revision){input.value=token;decode(wsT("Đã ký bằng ")+alg.value)}
    });
    el("verify").onclick=jwtAction(async()=>{
      decode();
      const id=revision,valid=await verify(input.value,alg.value,secret.value);
      if(id===revision)state.textContent=valid?wsT("Chữ ký hợp lệ · ")+alg.value:wsT("Chữ ký không hợp lệ");
    });
    el("copy").onclick=act(()=>input.value&&CM.copy(input.value));
    el("clear").onclick=()=>{
      invalidate();input.value=secret.value=el("find").value=el("json").textContent="";
      el("header").value=JSON.stringify({alg:alg.value,typ:"JWT"});el("payload").value="{}";
    };
  }
  function cronExpression(fields,quartz){
    let [second,minute,hour,day,month,week,year]=fields.map(v=>v.trim());
    if(quartz){
      if(week==="*"&&day!=="?")week="?";
      else if(day==="*"&&week!=="?")day="?";
    }
    const parts=[minute,hour,day,month,week];
    if(quartz){parts.unshift(second);if(year)parts.push(year)}
    if(parts.some(v=>!v||/\s/.test(v)))throw Error(wsT("Điền đủ các trường, dùng * cho mọi giá trị"));
    return parts.join(" ");
  }
  function init({act,CM,toast,call,ask,projects,icon}){
    const tools=window.setupTools({select,CM,call,ask,projects,act,icon});
    function select(name){
      $("helper-work").hidden=name!=="work";
      if(name==="tools")tools.render();
      if(name!=="jwt"&&!$("helper-jwt").hidden)$("jwt-clear").click();
      for(const b of document.querySelectorAll("[data-helper]")){
        const hit=b.dataset.helper===name;b.setAttribute("aria-pressed",hit);
        $("helper-"+b.dataset.helper).hidden=!hit;
      }
    }
    for(const b of document.querySelectorAll("[data-helper]"))b.onclick=()=>select(b.dataset.helper);
    const custom=()=>$("cron-mode").value==="custom";
    const quartz=()=>$("cron-type").value==="quartz";
    function builder(){
      $("cron-interval").hidden=custom();
      $("cron-custom").hidden=$("cron-hint").hidden=!custom();
      for(const name of ["second","year"])$("cron-"+name).parentNode.hidden=!quartz();
      $("cron-hint").textContent=wsT("Dùng * cho mọi giá trị, 1,3 cho danh sách, MON-FRI cho ngày làm việc. ")+
        (quartz()?wsT("Quartz dùng ? ở ngày hoặc thứ. Tự điền ? nếu trường còn lại là *."):wsT("Chủ nhật là 0 hoặc 7."));
    }
    window.addEventListener("workspace-language",builder);
    $("cron-mode").onchange=$("cron-type").onchange=builder;builder();
    $("cron-generate").onclick=act(()=>{
      if(!custom()&&(!$("cron-min").value||!$("cron-min").reportValidity()))return;
      const parts=custom()?["second","minute","hour","day","month","week","year"].map(k=>$("cron-"+k).value):
        ["0","*/"+$("cron-min").value,"*","*","*","*",""];
      $("cron-expr").value=cronExpression(parts,quartz());$("cron-run").click();
    });
    $("cron-run").onclick=act(()=>{
      const expr=$("cron-expr").value,quartz=$("cron-type").value==="quartz";
      $("cron-out").textContent="";
      const times=upcoming(expr,quartz,+$("cron-count").value,+$("cron-zone").value);
      const every=/^(?:0 )?\*\/(\d+) \* \* \* [*?]$/.exec(expr.trim());
      $("cron-out").textContent=(every?wsT("Mỗi ")+every[1]+wsT(" phút"):(quartz?wsT("Giây, phút, giờ, ngày, tháng, thứ, năm"):wsT("Phút, giờ, ngày, tháng, thứ"))+" · "+expr)+"\n\n"+(times.join("\n")||wsT("Không còn lần chạy"));
    });
    $("cron-copy").onclick=act(()=>CM.copy($("cron-expr").value));
    initJwt({act,CM});
    CompareEditor.init({act,CM,toast});
    return {select,open:tools.open};
  }
  return {jwt,diff,draw,upcoming,init,encode,verify,cronExpression};
})();
