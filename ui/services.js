"use strict";
window.setupServices=({$,call,CM,confirmMenu,toast,esc,ask,act})=>{
  const kinds={
    rabbit:["RabbitMQ","http://127.0.0.1:15672","Virtual host","Dùng HTTP Management API. Để trống virtual host để xem các vhost được phép.",{queues:"Queues",exchanges:"Exchanges",bindings:"Bindings"}],
    kafka:["Kafka","kafka://127.0.0.1:9092","Topic","Dùng một bootstrap broker. Dùng kafkas:// cho TLS. Nếu nhập tài khoản, broker cần hỗ trợ SASL/PLAIN qua TLS.",{topics:"Topics",brokers:"Brokers"}],
    minio:["MinIO","http://127.0.0.1:9000","Bucket","Dùng cổng API S3. Nhập bucket nếu tài khoản chỉ được liệt kê object trong bucket đó.",{buckets:"Buckets"}],
    elastic:["Elasticsearch","http://127.0.0.1:9200","Index","Nhập index để tìm trực tiếp nếu tài khoản không có quyền xem danh sách index.",{indices:"Indices"}],
    opensearch:["OpenSearch","https://127.0.0.1:9200","Index","Dùng REST API của OpenSearch. Nhập index nếu cần giới hạn phạm vi.",{indices:"Indices"}]
  };
  const el=id=>$("svc-"+id), request=(op,args={})=>call("service_browser",{request:{op,...args}});
  const set=(id,value)=>el(id).textContent=value;
  let profiles=[],current=null,resource="",rows=[],selected=null,revision=0,history=[],cursor="",next="",loaded=false;
  const isIndex=()=>["elastic","opensearch"].includes(current?.kind);
  const canOpen=()=>!resource&&(isIndex()||current?.kind==="minio");
  function paintProfiles(){
    el("profiles").innerHTML=profiles.map((p,i)=>'<button data-p="'+i+'" aria-pressed="'+(current?.name===p.name)+'"><b>'+esc(p.name)+'</b><small>'+esc(kinds[p.kind][0])+'</small></button>').join("")||'<p class="pad">Chưa có kết nối đã lưu.</p>';
  }
  async function show(){
    if(loaded)return;
    profiles=await request("list");loaded=true;paintProfiles();
    set("status","Chọn kết nối đã lưu hoặc tạo kết nối mới.");
    el("items").innerHTML='<div class="pad"><h2>Chọn dịch vụ</h2><p>Chỉ truy cập khi chọn kết nối. Mật khẩu lưu trên máy bằng Windows DPAPI.</p><div class="svc-types">'+Object.entries(kinds).map(([key,[title,,,,views]])=>'<button data-new="'+key+'"><b>'+title+'</b><small>'+Object.values(views).join(" · ")+'</small></button>').join("")+'</div></div>';
  }
  async function edit(old,kind=old?.kind||"rabbit"){
    const form=document.createElement("div");
    form.className="svc-form";
    const field=(id,label,type="text")=>'<label><span>'+label+'</span><input type="'+type+'" name="'+id+'" autocomplete="off"></label>';
    form.innerHTML='<label>Loại dịch vụ<select name="kind">'+Object.entries(kinds).map(([key,[title]])=>'<option value="'+key+'">'+title+'</option>').join("")+'</select></label>'+
      field("name","Tên kết nối")+field("endpoint","Địa chỉ máy chủ")+field("scope","Phạm vi")+field("user","Tài khoản")+field("secret","Mật khẩu","password")+field("region","Region")+
      '<small></small><p role="status"></p>';
    const f=id=>form.querySelector('[name="'+id+'"]');
    const msg=form.querySelector("p");
    function update(k){
      const s3=k==="minio";
      f("kind").value=k;
      f("endpoint").value=kinds[k][1];
      f("scope").previousElementSibling.textContent=kinds[k][2]+" (tùy chọn)";
      f("scope").value=f("secret").value=f("user").value="";
      f("user").previousElementSibling.textContent=s3?"Access key":"Tài khoản";
      f("secret").previousElementSibling.textContent=s3?"Secret key":"Mật khẩu";
      f("region").parentElement.hidden=!s3;
      f("region").value=s3?"us-east-1":"";
      form.querySelector("small").textContent=kinds[k][3]+" Kết nối từ xa cần TLS. Hồ sơ lưu trên máy bằng Windows DPAPI.";
    }
    update(kind);
    if(old){
      for(const id of ["name","endpoint","scope","user","region"])f(id).value=old[id];
      if(old.user)f("secret").placeholder="Để trống để giữ nguyên nếu cùng máy và tài khoản";
    }
    f("kind").onchange=()=>{update(f("kind").value);f("secret").placeholder=""};
    const buttons=[["cancel","Hủy"],["test","Kiểm tra quyền đọc"],["save","Lưu"],["connect","Lưu và mở",true]];
    try{
      while(true){
        const choice=await ask(old?"Sửa kết nối":"Kết nối dịch vụ",form,buttons);
        if(!["test","save","connect"].includes(choice))return;
        const draft=Object.fromEntries([...form.querySelectorAll("[name]")].map(input=>[input.name,input.name==="secret"?input.value:input.value.trim()]));
        const args={name:old?.name||"",draft};
        try{
          if(choice==="test"){
            toast("Đang kiểm tra quyền đọc "+kinds[draft.kind][0]+"…");
            const data=await request("read",args);
            msg.textContent="Đọc thành công · "+data.items.length+" mục trong trang đầu.";
            msg.className="good";continue;
          }
          await request("save",args);
        }catch(e){msg.textContent=e.message;msg.className="danger-text";continue}
        if(old&&current?.name===old.name)disconnect();
        loaded=false;
        profiles=await request("list");loaded=true;paintProfiles();
        if(choice==="connect")await connect(profiles.find(p=>p.name===draft.name));
        else toast("Đã lưu "+draft.name);
        return;
      }
    }finally{f("secret").value="";form.remove();}
  }
  function select(r){
    selected=r;
    el("detail").hidden=el("json").hidden=!r;
    set("json",r?JSON.stringify(r.data,null,2):"");
    el("json").scrollTop=0;
    el("open").hidden=!canOpen();
    set("open",isIndex()?"Tìm tài liệu":"Xem object");
    for(const b of el("items").querySelectorAll("[data-row]"))b.setAttribute("aria-pressed",String(rows[b.dataset.row]===r));
  }
  function disconnect(){
    ++revision;current=null;resource="";rows=[];select(null);
    el("controls").hidden=el("tools").hidden=el("prev").hidden=el("next").hidden=true;
    set("title","Chưa kết nối");set("endpoint","");set("status","Đã ngắt.");set("items","");paintProfiles();
  }
  async function connect(p){
    current=p;paintProfiles();
    el("controls").hidden=el("tools").hidden=false;
    el("view").innerHTML=Object.entries(kinds[p.kind][4]).map(([id,title])=>'<option value="'+id+'">'+title+'</option>').join("");
    set("endpoint",kinds[p.kind][0]+" · "+p.endpoint+(p.scope?" · "+p.scope:""));
    await navigate(isIndex()||p.kind==="minio"?p.scope:"");
  }
  async function navigate(target){
    resource=target;el("q").value="";
    set("title",current.name+(resource?" / "+resource:""));
    el("view").hidden=!!resource;
    el("back").hidden=!resource||!!current.scope;
    el("q").placeholder=resource?(isIndex()?"Tìm nội dung tài liệu…":"Tiền tố object, ví dụ logs/"):"Tìm theo tên…";
    await load();
  }
  let applied="";
  async function load(direction=0){
    const rev=++revision;
    if(direction===1){history.push(cursor);cursor=next}
    else if(direction===-1)cursor=history.pop()||"";
    else{history=[];cursor="";applied=el("q").value}
    el("q").value=applied;
    rows=[];select(null);set("items","");set("status","Đang đọc…");
    el("go").disabled=el("next").hidden=el("prev").hidden=true;
    try{
      const view=resource&&isIndex()?"search":el("view").value;
      const result=await request("read",{name:current.name,view,resource,query:applied,cursor});
      if(rev!==revision)return;
      rows=result.items;next=result.next;
      set("status","Trang "+(history.length+1)+" · "+rows.length+" mục · "+new Date().toLocaleTimeString("vi-VN"));
      el("items").innerHTML=rows.map((r,i)=>'<button data-row="'+i+'"><b>'+esc(r.name)+'</b><small>'+esc(r.info)+'</small></button>').join("")||'<p class="pad">Không có kết quả trong phạm vi được phép.</p>';
      el("items").scrollTop=0;
      el("next").hidden=!next;
      if(rows.length)select(rows[0]);
    }catch(e){if(rev===revision){set("status","Không đọc được");set("items",e.message)}}
    finally{if(rev===revision){el("go").disabled=false;el("prev").hidden=!history.length}}
  }
  async function remove(p){
    if(!await confirmMenu("Gỡ "+p.name+"?","Chỉ xóa hồ sơ kết nối trên máy. Dữ liệu trên server được giữ nguyên."))return;
    await request("remove",{name:p.name});
    if(p===current||p.name===current?.name)disconnect();
    profiles=profiles.filter(x=>x.name!==p.name);paintProfiles();
  }
  el("add").onclick=act(()=>edit());
  el("edit").onclick=act(()=>edit(current));
  el("remove").onclick=act(()=>remove(current));
  el("close").onclick=disconnect;
  el("profiles").onclick=act(e=>{const b=e.target.closest("[data-p]");if(b)return connect(profiles[b.dataset.p])});
  el("items").onclick=act(e=>{
    const b=e.target.closest("button");
    if(b?.dataset.new)return edit(null,b.dataset.new);
    if(b)select(rows[b.dataset.row]);
  });
  el("items").ondblclick=e=>{if(e.target.closest("[data-row]")&&canOpen()&&selected)navigate(selected.name)};
  el("tools").onsubmit=e=>{e.preventDefault();if(!el("go").disabled)load()};
  el("view").onchange=()=>navigate("");
  el("back").onclick=()=>navigate("");
  el("open").onclick=()=>navigate(selected.name);
  el("next").onclick=()=>load(1);
  el("prev").onclick=()=>load(-1);
  el("copy").onclick=act(async()=>{await CM.copy(el("json").textContent);toast("Đã sao chép JSON.")});
  CM.bind(el("profiles"),e=>{
    const p=profiles[e.target.closest("[data-p]")?.dataset.p];
    if(p)return [p.name,[["play","Mở",()=>connect(p)],["settings","Sửa",()=>edit(p)],["trash","Gỡ",()=>remove(p)]]];
  });
  CM.bind(el("items"),e=>{
    const r=rows[e.target.closest("[data-row]")?.dataset.row];
    if(r)return [r.name,[...(canOpen()?[["folder","Mở",()=>navigate(r.name)]]:[]),["copy","Sao chép tên",()=>CM.copy(r.name)],["copy","Sao chép JSON",()=>CM.copy(JSON.stringify(r.data,null,2))]]];
  });
  return {show};
};
