"use strict";
window.projectTools=({readLocal,writeLocal,ask,toast,call,act,projects,esc,paintTable,active,demo})=>{
  const store=readLocal("projects-extra-v1",{})||{};
  const get=p=>store["p:"+p.path]??={history:[]};
  const save=()=>{if(!demo)writeLocal("projects-extra-v1",store)};
  function record(p,msg){
    const data=get(p);
    data.history.unshift([Date.now(),msg]);data.history.length=Math.min(data.history.length,40);
    save();
  }
  function history(p){
    const data=get(p),box=document.createElement("div");
    box.innerHTML=`<div class="actions"><label>CPU (%) <input type="number" min="0" max="100"></label><label>RAM (MB) <input type="number" min="0"></label></div><small>${wsT("0 để tắt cảnh báo · tối đa một lần mỗi phút")}</small><pre class="output"></pre>`;
    const [cpu,ram]=box.querySelectorAll("input");
    cpu.value=data.cpu||0;ram.value=data.ram||0;
    box.querySelector("pre").textContent=data.history.map(([ts,line])=>new Date(ts).toLocaleString(wsT("vi-VN"))+"  "+line).join("\n")||wsT("Chưa có lịch sử");
    return ask(wsT("Lịch sử & cảnh báo · ")+p.name,box,[["cancel",wsT("Đóng")],["save",wsT("Lưu ngưỡng"),true]]).then(r=>{
      if(r!=="save")return;
      if(!cpu.checkValidity()||!ram.checkValidity())throw Error(wsT("Ngưỡng không hợp lệ"));
      data.cpu=Number(cpu.value);data.ram=Number(ram.value);save();
    });
  }
  function sample(p){
    const d=get(p);
    if((d.cpu&&p.met.cpu>=d.cpu||d.ram&&p.met.memMb>=d.ram)&&Date.now()-(p.alertTime||0)>60000){
      p.alertTime=Date.now();
      const msg="CPU "+Math.round(p.met.cpu)+"% · RAM "+Math.round(p.met.memMb)+" MB";
      toast(p.name+wsT(" vượt ngưỡng · ")+msg,true);record(p,msg);
    }
  }
  async function check(p){
    const since=get(p).built;
    if(!since||demo||p.checkingSource||p.build&&!p.build.done)return;
    p.checkingSource=true;
    try{
      const r=await call("project_changes",{path:p.path,since});
      if(get(p).built===since&&p.needsBuild!==r.changed){p.needsBuild=r.changed;paintTable()}
    }finally{p.checkingSource=false}
  }
  setInterval(()=>{const p=active();if(p)act(check)(p)},30000);
  function finish(p,index,b){
    if(b.color==="good"&&index<3){
      get(p).built=index===2?0:b.start;p.needsBuild=index===2;
    }
    record(p,b.name+" · "+b.result+" · "+b.seconds+"s");
  }
  async function configure(p){
    const d=get(p),box=document.createElement("div");
    box.className="build-config";
    box.innerHTML=`<label>${wsT("Môi trường cho lần Run tiếp theo")} <select><option value="">${wsT("Mặc định project")}</option><option>Local</option><option value="Development">Dev</option><option>Test</option><option>UAT</option></select></label><label>Health Check · HTTP localhost<input placeholder="${wsT("/health · để trống nếu chỉ cần trạng thái Run")}"></label><label>${wsT("Chờ tối đa (giây)")}<input type="number" min="5" max="600"></label><b>${wsT("Cần chạy trước")}</b><div class="scan-list"></div>`;
    const env=box.querySelector("select"),[route,timeout]=box.querySelectorAll("input");
    env.value=d.env||"";route.value=d.route||"";timeout.value=d.timeout||60;
    const candidates=[...projects.values()].filter(q=>p!==q);
    box.lastChild.innerHTML=candidates.map((q,i)=>'<label><input type="checkbox" value="'+i+'" '+(d.deps?.includes(q.id)?"checked":"")+'>'+esc(q.name)+" · "+esc(q.path)+"</label>").join("");
    if(await ask(wsT("Cấu hình · ")+p.name,box,[["cancel",wsT("Hủy")],["save",wsT("Lưu"),true]])!=="save")return;
    const path=route.value.trim();
    if(path&&!/^\/(?!\/)[^\\#?\s]*$/.test(path)||!timeout.checkValidity()||!timeout.value)throw Error(wsT("Kiểm tra đường dẫn và thời gian chờ"));
    const deps=Array.from(box.querySelectorAll(":checked[type=checkbox]"),i=>candidates[i.value].id);
    Object.assign(d,{deps,env:env.value,route:path,timeout:+timeout.value});save();
    p.health=null;p.nextHealth=0;paintTable();
  }
  async function probe(p,portOf){
    const route=get(p).route,port=portOf(p),gen=p.gen;
    if(!route)return true;
    let code=0;
    try{if(port)code=demo?200:await call("project_health",{route,port})}catch{}
    if(gen!==p.gen||get(p).route!==route)return false;
    const ready=code>=200&&code<300;
    const health=ready?"Ready":code?"HTTP "+code:wsT("Chưa sẵn sàng");
    if(p.health!==health){p.health=health;paintTable()}
    return ready;
  }
  function monitor(p,portOf){
    if(!get(p).route||p.st!=="running"||p.nextHealth>Date.now()||p.waitHealth)return;
    p.nextHealth=Date.now()+30000;void probe(p,portOf);
  }
  function label(p){
    const d=get(p),status=p.waitHealth||p.st==="running"&&d.route&&p.health;
    return (d.env?' <small>'+esc(d.env)+'</small>':"")+(status?' <small class="'+(status==="Ready"?"good":"amber")+'">'+esc(status)+'</small>':"");
  }
  async function run(list,start,portOf,sleep,parallel=2){
    const pending=new Map(),visiting=new Set(),failed=new Set();
    function visit(p){
      if(!p)throw Error(wsT("Thiếu project phụ thuộc. Kiểm tra lại cấu hình."));
      if(visiting.has(p))throw Error(wsT("Vòng phụ thuộc tại ")+p.name);
      if(pending.has(p))return;
      visiting.add(p);
      const deps=(get(p).deps||[]).map(id=>projects.get(id));
      deps.forEach(visit);visiting.delete(p);pending.set(p,deps);
    }
    list.forEach(visit);
    if(!pending.size)return;
    const intro=document.createElement("div");
    intro.innerHTML=`<pre class="output"></pre><label>${wsT("Chạy song song")} <select><option>1</option><option selected>2</option><option>3</option></select></label> <label><input type="checkbox"> ${wsT("Tiếp tục nhánh độc lập nếu lỗi")}</label>`;
    if(typeof UI!=="undefined")UI.select(intro.querySelector("select"),[1,2,3,4,6].map(v=>[v,v]),parallel);
    intro.firstChild.textContent=[...pending].map(([p,deps])=>p.name+" · "+(get(p).env||wsT("mặc định"))+(deps.length?" ← "+deps.map(q=>q.name).join(", "):"")).join("\n");
    if(await ask(wsT("Chạy theo phụ thuộc"),intro,[["cancel",wsT("Hủy")],["go",wsT("Chạy"),true]])!=="go")return;
    const results=[];
    while(pending.size){
      const next=[...pending].filter(([,deps])=>deps.every(q=>!pending.has(q))).slice(0,+intro.querySelector("select").value);
      await Promise.all(next.map(async([p,deps])=>{
        try{
          if(deps.some(q=>failed.has(q)||q.st!=="running"))throw Error(wsT("Bỏ qua vì phụ thuộc lỗi"));
          if(projects.get(p.id)!==p)throw Error(wsT("Project đã gỡ"));
          p.waitHealth=wsT("Đang chờ");paintTable();
          if(!["running","starting"].includes(p.st))await start(p);
          const until=Date.now()+1000*(get(p).timeout||60);
          while(Date.now()<until){
            if(p.st==="starting"&&p.iisFailed)throw Error(wsT("Lỗi khởi động")+" · IIS");
            if(p.st==="running"&&await probe(p,portOf)){results.push(p.name+" · Ready");return}
            if(!["starting","running"].includes(p.st))throw Error(wsT("Đã dừng"));
            await sleep(1200);
          }
          throw Error(wsT("Quá thời gian chờ"));
        }catch(e){failed.add(p);results.push(p.name+" · "+e.message)}
        finally{p.waitHealth=null;pending.delete(p);paintTable()}
      }));
      if(failed.size&&!intro.querySelector("input").checked)break;
    }
    await ask(wsT("Kết quả chạy nhóm"),results.concat([...pending.keys()].map(p=>p.name+wsT(" · Chưa chạy"))).join("\n"),[["ok",wsT("Đóng"),true]]);
  }
  async function map(rows,portOf,inspect){
    const all=[...projects.values()],box=document.createElement("div"),hints=new Map();
    if(!rows.length)throw Error(wsT("Danh sách trống"));
    box.innerHTML=`<small>${wsT("Trái cần các project bên phải · nét đứt là gợi ý từ cấu hình, chưa dùng để chạy. Chọn tên để xem chi tiết.")}</small><div class="dep-map"></div>`;
    const area=box.lastChild;
    for(const p of rows.slice(0,80))hints.set(p,demo?[]:await call("project_links",{path:p.path}));
    const node=(p,i)=>'<button data-index="'+all.indexOf(p)+'" class="'+p.st+'" title="'+esc(p.path)+'">'+esc(p.name)+' <small>'+esc(p.st)+'</small></button>';
    for(const p of rows){
      const deps=get(p).deps||[],refs=hints.get(p)||[];
      const matches=q=>refs.includes(q.name.toLowerCase())||refs.includes(":"+portOf(q));
      const edges=all.filter(q=>p!==q&&(deps.includes(q.id)||matches(q)));
      const row=document.createElement("div");
      row.innerHTML='<div>'+node(p)+`<button data-edit title="${wsT("Sửa phụ thuộc")}">✎</button></div><div>`+
        edges.map(q=>'<div class="'+(deps.includes(q.id)?"":"suggested")+'">'+node(q)+'</div>').join("")+
        (refs.includes("[db]")?`<div class="suggested">${wsT("Database · cấu hình")}</div>`:"")+(edges.length||refs.includes("[db]")?"":"—")+'</div>';
      row.querySelector("[data-edit]").onclick=()=>{chosen=p;edit=true;box.closest("dialog").close("open")};
      area.append(row);
    }
    let chosen,edit=false;
    area.onclick=e=>{const b=e.target.closest("[data-index]");if(b){chosen=all[b.dataset.index];box.closest("dialog").close("open")}};
    if(rows.length>80)box.append(wsT("Chỉ gợi ý tự động cho 80 project đầu. Lọc nhóm để thu hẹp."));
    await ask(wsT("Sơ đồ phụ thuộc"),box,[["cancel",wsT("Đóng")]]);
    if(chosen){if(edit)await configure(chosen);else inspect(chosen)}
  }
  return {map,configure,run,label,monitor,record,history,sample,check,finish,get,pin(p){get(p).pin=!get(p).pin;save();paintTable()}};
};
