"use strict";
window.setupUtilities=({$,call,CM,confirmMenu,toast,esc,act,projects,clock,levelOf,getCurrent,active,openPort,stopMany,assign,inspect})=>{
  const el=k=>$("ut-"+k),value=k=>el(k).value,txt=(k,s)=>el(k).textContent=s;
  let tab="dev",follow=true,file=null,timer,snapshot=[],shown=[],loading=false,logText="";
  const utf=s=>new TextEncoder().encode(s);
  const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");
  function base64(s){
    const data=utf(s);let raw="";
    for(let i=0;i<data.length;i+=16384)raw+=String.fromCharCode(...data.subarray(i,i+16384));
    return btoa(raw);
  }
  const unbase=s=>new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
  const json=(s,n)=>JSON.stringify(JSON.parse(s,(_,v,c)=>{
    if(typeof v!=="number")return v;
    if(c?.source&&JSON.rawJSON)return JSON.rawJSON(c.source);
    if(!Number.isSafeInteger(v))throw Error(wsT("WebView hiện tại có thể làm mất độ chính xác của số này."));
    return v;
  }),null,n);
  const formats=[
    ["JSON · Định dạng",s=>json(s,2)],["JSON · Thu gọn",s=>json(s,0)],
    ["Base64 · Mã hóa",base64],["Base64 · Giải mã",unbase],
    ["URL · Mã hóa",encodeURIComponent],["URL · Giải mã",decodeURIComponent],
    ["Unix → ISO 8601",s=>{if(!/^-?\d+$/.test(s.trim()))throw Error(wsT("Nhập giây hoặc mili giây Unix."));return new Date(Number(s)*(Math.abs(Number(s))<1e11?1000:1)).toISOString()}],
    ["ISO 8601 → Unix (ms)",s=>{const t=Date.parse(s);if(!Number.isFinite(t))throw Error(wsT("Ngày giờ không hợp lệ."));return String(t)}],
    ["SHA-256",async s=>hex(await crypto.subtle.digest("SHA-256",utf(s)))],
    ["UUID v4",()=>crypto.randomUUID()],
    ["Loại dòng trùng",s=>[...new Set(s.split(/\r?\n/))].join("\n")]
  ];
  function formatLabels(){
    formats.forEach(([name],i)=>{
      const label=["{ }","}{","64↑","64↓","%↑","%↓","◷→","←◷","#","◇","≠"][i]+"  "+wsT(name);
      if(el("op").options[i])el("op").options[i].textContent=label;
      else el("op").add(new Option(label,i));
    });
  }
  formatLabels();window.addEventListener("workspace-language",formatLabels);
  async function convert(){
    const input=value("input"),op=+value("op");
    el("output").value="";
    try{
      if(input.length>2000000)throw Error(wsT("Giới hạn 2 triệu ký tự."));
      const result=await formats[op][1](input);
      if(input!==value("input")||op!==+value("op"))return;
      el("output").value=result;txt("info",input.length+" → "+result.length+wsT(" ký tự · xử lý cục bộ"));
    }catch(e){txt("info",e.message)}
  }
  el("op").onchange=()=>{el("swap").disabled=+value("op")>=8;el("output").value="";txt("info",wsT("Xử lý cục bộ trong WorkSpace"))};
  el("swap").onclick=()=>{if(!value("output"))return;el("input").value=value("output");el("op").value=+value("op")^1;convert()};
  el("clear").onclick=()=>{el("input").value=el("output").value="";txt("info",wsT("Đã xóa"))};
  el("run").onclick=convert;
  el("input").onkeydown=e=>{if(e.ctrlKey&&e.key==="Enter"){e.preventDefault();convert()}};
  const copy=async s=>{if(!s)throw Error(wsT("Không có dữ liệu."));await CM.copy(s);toast(wsT("Đã sao chép."))};
  el("copy").onclick=act(()=>copy(value("output")));
  function sources(){
    const old=value("src"),p=value("project")||getCurrent()?.id;
    el("src").replaceChildren(new Option(wsT("Tất cả project"),""));
    if(file)el("src").add(new Option(file.name,"@file"));
    el("project").replaceChildren();
    for(const item of projects.values()){
      el("src").add(new Option(item.name,item.id));
      el("project").add(new Option(item.name,item.id));
    }
    if((file&&old==="@file")||projects.has(old))el("src").value=old;
    if(projects.has(p))el("project").value=p;
    el("assign").disabled=!projects.size;
  }
  function logs(){
    const src=value("src"),level=value("level"),q=value("find").toLowerCase();
    const matches=(s,l)=>(!level||level===l)&&(!q||s.toLowerCase().includes(q));
    let rows=[];
    const view=el("lines"),previous=view.scrollTop;
    if(src==="@file"&&file){
      for(const line of file.lines)if(matches(line,levelOf(line,"out")))rows.push(line);
    }else{
      for(const p of projects.values()){
        if(src&&p.id!==src)continue;
        for(let n=p.seq-p.count+1;n<=p.seq;n++){
          const z=p.log[(n-1)%1500];
          if(z&&matches(z.msg,z.level))rows.push({z,p});
        }
      }
      rows.sort((a,b)=>a.z.ts-b.z.ts);
      rows=rows.map(({p,z})=>clock(z.ts)+" ["+p.name+"] "+z.level.toUpperCase()+" ["+z.stream+"] "+z.msg);
    }
    logText=rows.join("\n");
    txt("lines",rows.slice(-3000).join("\n")||wsT("Không có dòng phù hợp."));
    txt("count",rows.length+wsT(" dòng khớp")+(rows.length>3000?wsT(" · hiển thị 3.000 dòng cuối"):""));
    view.scrollTop=follow&&src!=="@file"?view.scrollHeight:previous;
    el("follow").disabled=src==="@file";
  }
  function changed(){
    if(!active()||tab!=="logs"||!follow||timer||value("src")==="@file")return;
    timer=setTimeout(()=>{timer=null;if(active()&&tab==="logs"&&follow)logs()},600);
  }
  el("follow").onclick=()=>{follow=!follow;txt("follow",follow?wsT("Tạm dừng"):wsT("Tiếp tục"));if(follow)logs()};
  el("import").onclick=()=>el("file").click();
  el("file").onchange=act(async()=>{
    const f=el("file").files[0];el("file").value="";if(!f)return;
    if(f.size>10*1024*1024)throw Error(wsT("Chọn file log tối đa 10 MiB."));
    const text=await f.text();
    if(text.includes("\0"))throw Error(wsT("Chọn log văn bản UTF-8."));
    file={name:f.name,lines:text.replace(/\r?\n$/,"").split(/\r?\n/)};
    sources();el("src").value="@file";logs();el("lines").scrollTop=0;
  });
  el("level").onchange=el("src").onchange=logs;
  let filterTimer;
  el("find").oninput=()=>{clearTimeout(filterTimer);filterTimer=setTimeout(logs,180)};
  el("log-copy").onclick=act(()=>copy(logText));
  el("log-save").onclick=act(()=>CM.save("log",logText));
  CM.bind(el("lines"),()=>[wsT("Log Viewer"),[
    ["copy",wsT("Sao chép phần chọn"),()=>copy(getSelection().toString()),!getSelection().toString()],
    ["copy",wsT("Sao chép tất cả dòng khớp"),()=>copy(logText),!logText],
    ["down",wsT("Xuất log đã lọc"),()=>CM.save("log",logText),!logText],
    ["search",wsT("Tìm trong log"),()=>el("find").focus()]
  ]]);
  function ports(){
    const q=value("search").toLowerCase();
    const byPort=new Map();
    for(const p of projects.values())for(const port of p.ports){
      if(!byPort.has(port))byPort.set(port,[]);
      byPort.get(port).push(p);
    }
    shown=snapshot.map(r=>{
      const candidates=byPort.get(r.port)||[];
      const p=candidates.find(p=>p.met.pid===r.pid)||(candidates.length===1?candidates[0]:null);
      return {...r,p,fields:[r.port,r.pid,r.name||"—",r.cpu==null?"—":r.cpu.toFixed(1)+"%",r.ram==null?"—":r.ram+" MiB",p?.name||"—"]};
    }).filter(r=>r.fields.join(" ").toLowerCase().includes(q));
    el("table").innerHTML=shown.map((r,i)=>'<tr data-i="'+i+'">'+r.fields.map(f=>"<td>"+esc(f)+"</td>").join("")+"</tr>").join("");
    txt("state",shown.length+" / "+snapshot.length+wsT(" cổng · CPU/RAM theo PID"));
  }
  async function refresh(){
    if(loading)return;
    loading=true;el("refresh").disabled=true;txt("state",wsT("Đang lấy mẫu…"));
    try{snapshot=await call("port_snapshot");ports()}
    catch(e){txt("state",e.message)}
    finally{loading=false;el("refresh").disabled=false}
  }
  el("search").oninput=ports;el("refresh").onclick=refresh;
  el("port-copy").onclick=act(()=>copy(shown.map(r=>r.fields.join("\t")).join("\n")));
  const at=e=>shown[e.target.closest("tr")?.dataset.i];
  el("table").onclick=e=>{if(at(e))el("number").value=at(e).port};
  CM.bind(el("table"),e=>{
    const r=at(e);if(!r)return;
    return ["TCP "+r.port,[
      ["copy",wsT("Sao chép cổng"),()=>copy(String(r.port))],["copy",wsT("Sao chép dòng"),()=>copy(r.fields.join("\t"))],
      ["link",wsT("Mở localhost"),()=>r.p?openPort(r.p,r.port,""):call("open_external",{target:"http://localhost:"+r.port})],
      ["grid",wsT("Xem project"),()=>inspect(r.p),!r.p],
      ["stop",wsT("Dừng project"),async()=>{
        if(!await confirmMenu(wsT("Dừng ")+r.p.name+"?",wsT("Các cổng của project này sẽ bị đóng.")))return;
        await refresh();
        if(!shown.some(x=>x.pid===r.pid&&x.port===r.port&&x.p===r.p))throw Error(wsT("Tiến trình đã thay đổi. Kiểm tra lại cổng."));
        await stopMany([r.p]);await refresh();
      },!r.p||!["running","starting"].includes(r.p.st)]
    ]];
  });
  async function check(){
    const port=el("number").valueAsNumber;
    if(!Number.isInteger(port)||port<1||port>65535)throw Error(wsT("Nhập cổng 1–65535."));
    const free=await call("port_available",{port});
    txt("state",port+(free?wsT(" · Không có TCP listener"):wsT(" · Đang sử dụng")));
    return free?port:null;
  }
  el("check").onclick=act(check);
  el("assign").onclick=act(async()=>{
    const p=projects.get(value("project")),port=await check();if(!p||!port)return;
    if(await confirmMenu(wsT("Lưu cổng ")+port+" cho "+p.name+"?",wsT("Áp dụng vào lần chạy tiếp theo nếu lệnh hỗ trợ đổi cổng."))){
      assign(p,port);toast(wsT("Đã lưu cổng ")+port);
    }
  });
  function show(){
    sources();
    for(const b of el("tabs").children){
      const on=tab===b.dataset.ut;
      el(b.dataset.ut).hidden=!on;b.setAttribute("aria-pressed",String(on));
    }
    if(tab==="logs")logs();
    if(tab==="ports")refresh();
  }
  el("tabs").onclick=e=>{if(e.target.dataset.ut){tab=e.target.dataset.ut;show()}};
  return {show,changed};
};
