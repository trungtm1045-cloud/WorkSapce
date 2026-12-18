"use strict";
window.Support=(()=>{
  const $=id=>document.getElementById(id);
  function field(s,min,max){
    const set=new Set();
    for(const group of s.split(",")){
      const match=/^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(group);
      if(!match)throw Error("Trường Cron không hợp lệ: "+group);
      const [,start,end,interval]=match,lo=start==="*"?min:+start,hi=end?+end:start==="*"||interval?max:lo,step=interval?+interval:1;
      if(lo<min||hi>max||lo>hi||!step||start==="*"&&end)throw Error("Giá trị ngoài phạm vi: "+group);
      for(let i=lo;i<=hi;i+=step)set.add(i);
    }
    return [...set].sort((a,b)=>a-b);
  }
  function upcoming(expr,quartz,count,offset,now=Date.now()){
    const parts=expr.trim().toUpperCase().split(/\s+/);
    if(quartz?![6,7].includes(parts.length):parts.length!==5)throw Error(quartz?"Quartz cần 6 hoặc 7 trường":"Cron cần 5 trường");
    if(!quartz)parts.unshift("0");
    let [s,m,h,d,mo,w,y="*"]=parts;
    if(quartz?((d==="?")===(w==="?")):parts.includes("?"))throw Error("Quartz cần dấu ? tại ngày hoặc thứ");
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
    if(parts.length!==3)throw Error("Cần JWT gồm 3 phần");
    return parts.slice(0,2).map(s=>{
      if(!/^[a-zA-Z0-9_-]+$/.test(s))throw Error("Base64url không hợp lệ");
      const raw=new TextDecoder("utf8",{fatal:true}).decode(Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/")),c=>c.charCodeAt(0)));
      const obj=JSON.parse(raw,(_,v,ctx)=>typeof v==="number"&&Number.isInteger(v)&&!Number.isSafeInteger(v)?ctx?.source||String(v):v);
      if(!obj||typeof obj!=="object"||Array.isArray(obj))throw Error("JWT không hợp lệ");
      return obj;
    });
  }
  function diff(a,b,normalize=s=>s){
    const x=a.split(/\r?\n/),y=b.split(/\r?\n/),n=x.length,m=y.length;
    if(n*m>6000000||n+m>10000||a.length+b.length>2000000)throw Error("Nội dung quá lớn để so sánh trực tiếp.");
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
  function draw(host,a,b,{space=false,fold=false,inline=false}={}){
    const rows=diff(a,b,s=>{if(space)s=s.replace(/\s+/g,"");return fold?s.toLowerCase():s});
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
  function init({act,CM,toast}){
    let timer;
    function select(name){
      clearInterval(timer);
      for(const b of document.querySelectorAll("[data-helper]")){
        const hit=b.dataset.helper===name;b.setAttribute("aria-pressed",hit);
        $("helper-"+b.dataset.helper).hidden=!hit;
      }
    }
    for(const b of document.querySelectorAll("[data-helper]"))b.onclick=()=>select(b.dataset.helper);
    $("cron-generate").onclick=()=>{
      if(!$("cron-min").value||!$("cron-min").reportValidity())return;
      const quartz=$("cron-type").value==="quartz";
      $("cron-expr").value=(quartz?"0 ":"")+"*/"+$("cron-min").value+" * * * "+(quartz?"?":"*");$("cron-run").click();
    };
    $("cron-run").onclick=act(()=>{
      const expr=$("cron-expr").value,quartz=$("cron-type").value==="quartz";
      $("cron-out").textContent="";
      const times=upcoming(expr,quartz,+$("cron-count").value,+$("cron-zone").value);
      const every=/^(?:0 )?\*\/(\d+) \* \* \* [*?]$/.exec(expr.trim());
      $("cron-out").textContent=(every?"Mỗi "+every[1]+" phút":(quartz?"Giây, phút, giờ, ngày, tháng, thứ, năm":"Phút, giờ, ngày, tháng, thứ")+" · "+expr)+"\n\n"+(times.join("\n")||"Không còn lần chạy");
    });
    $("cron-copy").onclick=act(()=>CM.copy($("cron-expr").value));
    $("jwt-read").onclick=act(()=>{
      clearInterval(timer);$("jwt-time").textContent=$("jwt-json").textContent="";
      const [header,data]=jwt($("jwt-input").value);
      const render=()=>{
        const q=$("jwt-find").value.toLowerCase();
        $("jwt-json").textContent=JSON.stringify({header,payload:Object.fromEntries(Object.entries(data).filter(([k,v])=>(k+JSON.stringify(v)).toLowerCase().includes(q)))},null,2);
      };
      $("jwt-find").oninput=render;render();
      const update=()=>{
        const remain=Math.floor(data.exp-Date.now()/1000);
        $("jwt-time").textContent=(typeof data.exp!=="number"?"Không có exp":remain>0?"Còn "+remain+" giây":"Hết hạn")+" · Chưa xác minh chữ ký\n"+
          ["iat","nbf","exp"].filter(k=>typeof data[k]==="number").map(k=>k+" · "+new Date(data[k]*1000).toLocaleString("vi-VN")).join("\n");
      };
      update();timer=setInterval(update,1000);
    });
    $("jwt-clear").onclick=()=>{clearInterval(timer);$("jwt-find").oninput=null;$("jwt-input").value=$("jwt-find").value=$("jwt-time").textContent=$("jwt-json").textContent=""};
    for(const side of ["a","b"]){
      const field=$("cmp-"+side);
      const read=async file=>{if(!file)return;if(file.size>1000000)throw Error("Tối đa 1 MB mỗi file");field.value=await file.text()};
      $("file-"+side).onchange=act(e=>read(e.target.files[0]));
      field.ondragover=e=>e.preventDefault();
      field.ondrop=e=>{e.preventDefault();act(read)(e.dataTransfer.files[0])};
      $("copy-"+side).onclick=act(()=>CM.copy(field.value));
    }
    let cursor=-1;
    $("cmp-go").onclick=act(()=>{
      const parse=id=>{
        const value=$(id).value;
        if(!$("cmp-json").checked)return value;
        return JSON.stringify(JSON.parse(value,(_,v)=>{if(typeof v==="number"&&Number.isInteger(v)&&!Number.isSafeInteger(v))throw Error("Số lớn, hãy bỏ chuẩn hóa JSON");return v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v}),null,2);
      };
      cursor=-1;
      $("cmp-total").textContent=draw($("cmp-view"),parse("cmp-a"),parse("cmp-b"),{inline:$("cmp-inline").checked,space:$("cmp-space").checked,fold:$("cmp-case").checked})+" dòng khác";
    });
    for(const step of [-1,1])$(step===1?"cmp-next":"cmp-prev").onclick=()=>{
      const rows=$("cmp-view").querySelectorAll(".changed");if(!rows.length)return;
      cursor=cursor<0?(step>0?0:rows.length-1):(cursor+step+rows.length)%rows.length;
      rows[cursor].scrollIntoView({block:"center"});
    };
    return {select};
  }
  return {jwt,diff,draw,upcoming,init};
})();
