// Only a typed projection leaves the PC. Never forward raw logs, paths or commands.
window.phoneProjects=({api,el,active,act,request})=>{
  const box=el("projects"),list=el("project-list"),shared=el("project-shared"),add=el("project-add");
  const prompt=el("project-request"),allow=el("project-allow"),deny=el("project-deny");
  const grants=new Map(),usable=()=>active()&&!document.hidden;
  let device,session="",pending=null,revision=0,key="",deciding=false;
  const config=p=>JSON.stringify([p.name,p.path,p.runCommand,p.override,api.environment(p)]);
  const uid=()=>crypto.randomUUID().replaceAll("-","");
  const valid=g=>usable()&&session&&grants.get(g.p.id)===g&&api.projects.get(g.p.id)===g.p&&g.config===config(g.p);
  function actions(g){
    const p=g.p;
    if(!g.control||p.external||api.locked(p))return [];
    return p.st==="running"?["stop","restart"]:["stopped","crashed"].includes(p.st)?["start"]:[];
  }
  function snapshot(g){
    if(api.refreshGit&&(!g.checked||Date.now()-g.checked>60000)){
      g.checked=Date.now();
      api.refreshGit(g.p).then(()=>g.failed=false,()=>g.failed=true);
    }
    const p=g.p,ops=actions(g),stamp=JSON.stringify([p.gen,p.st,p.external,ops]);
    if(g.stamp!==stamp){g.id=uid();g.stamp=stamp}
    const logs=[];
    for(let i=0;i<Math.min(p.count,10);i++){
      const z=p.log[(p.seq-1-i)%1500];if(!z)continue;
      const event=/EADDRINUSE/i.test(z.msg)?"port":/ECONNREFUSED/i.test(z.msg)?"connection":/Now listening on/i.test(z.msg)?"listen":/Build failed/i.test(z.msg)?"build":/Process thoát|Process exited/i.test(z.msg)?"exit":"hidden";
      logs.push({event,level:z.level,ts:z.ts});
    }
    const git=!g.failed&&p.git?.isRepo?p.git:null;
    return {id:g.id,name:Array.from(p.name).slice(0,90).join(""),state:p.st,external:!!p.external,actions:ops,logs,
      git:git?{dirty:git.dirty,ahead:git.ahead,behind:git.behind}:null};
  }
  function render(){
    const options=[...api.projects.values()].filter(p=>!grants.has(p.id));
    const next=JSON.stringify([options.map(p=>[p.id,p.name,p.path]),[...grants.keys()]]);
    if(next===key)return;
    key=next;const old=list.value;
    list.replaceChildren(...options.map(p=>new Option(p.name+" · "+p.path,p.id)));
    if(options.some(p=>p.id===old))list.value=old;
    add.disabled=!options.length||grants.size>=12;
    shared.replaceChildren();
    for(const g of grants.values()){
      const row=document.createElement("div"),label=document.createElement("label"),check=document.createElement("input"),remove=document.createElement("button"),name=document.createElement("strong");
      row.className="pl-head";name.textContent=g.p.name;name.title=g.p.path;
      check.type="checkbox";check.checked=g.control;
      check.onchange=()=>{g.control=check.checked;sync()};
      label.append(check,wsT("Cho phép yêu cầu thao tác"));
      remove.textContent=wsT("Thu hồi quyền");
      remove.onclick=()=>{grants.delete(g.p.id);sync()};
      row.append(name,label,remove);shared.append(row);
    }
  }
  add.onclick=()=>{
    const p=api.projects.get(list.value);
    if(!session||!usable()||!p||grants.size>=12||grants.has(p.id))return;
    grants.set(p.id,{p,config:config(p),control:false});sync();
  };
  function reset(){
    const old=session;session="";grants.clear();key="";revision++;pending=null;prompt.hidden=box.hidden=true;
    list.replaceChildren();shared.replaceChildren();
    if(old)request("projects_clear",JSON.stringify({session:old})).catch(()=>{});
  }
  async function sync(){
    if(!session||!usable())return reset();
    const rev=++revision;
    for(const [id,g] of grants)if(!valid(g))grants.delete(id);
    render();
    if(!grants.size){prompt.hidden=true;pending=null;return request("projects_clear",JSON.stringify({session})).catch(()=>{})}
    try{
      const r=await request("projects_sync",JSON.stringify({session,items:[...grants.values()].map(snapshot)}));
      if(rev!==revision)return;
      if(r===false)return reset();
      if(r?.expired)for(const item of grants.values())if(item.id===r.expired)item.stamp=null;
      const g=[...grants.values()].find(x=>x.id===r?.id);
      if(!g||!actions(g).includes(r.op)||deciding){pending=null;prompt.hidden=true;return}
      const first=pending?.ticket!==r.ticket;
      pending={...r,g};prompt.hidden=false;
      el("project-prompt").textContent=wsT("Yêu cầu từ điện thoại")+" · "+wsT({start:"Chạy project",stop:"Dừng project",restart:"Khởi động lại"}[r.op])+" · "+g.p.name+" · "+g.p.path;
      if(first)prompt.scrollIntoView({block:"nearest"});
    }catch{if(rev===revision)reset()}
  }
  async function decide(approve){
    if(!pending||deciding)return;
    const {g,id,ticket,op}=pending,p=g.p;
    pending=null;prompt.hidden=true;deciding=true;
    try{
      const permitted=()=>valid(g)&&g.id===id&&actions(g).includes(op)&&snapshot(g).id===id;
      if(!permitted())return;
      const ok=await request("projects_decide",JSON.stringify({session,id,ticket,op,approve}));
      if(!approve||ok!==true||!permitted())return;
      if(op==="start")await api.start(p);
      else if(await api.stop(p)&&op==="restart"&&valid(g)&&g.control&&!p.external&&!api.locked(p)&&!["running","starting"].includes(p.st))await api.start(p,true);
    }finally{deciding=false;g.stamp=null;if(session)sync()}
  }
  allow.onclick=act(()=>decide(true));deny.onclick=act(()=>decide(false));
  document.addEventListener("visibilitychange",()=>{if(document.hidden)reset()});
  return {draw(s){
    const id=usable()&&s?.approved&&s.android&&s.android.platform!=="ios"?s.session:"";
    if(id!==session||s?.android?.id!==device)reset();
    device=s?.android?.id;
    if(!id)return;
    session=id;box.hidden=false;
    if(grants.size)sync();else render();
  }};
};
