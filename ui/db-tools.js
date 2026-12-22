// SQL tools never execute text from a result cell as a command.
window.createDbTools=({state,request,ask,quote,details,draft,follow,reload,save})=>{
  const CM=window.ContextMenu;
  const node=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n;};
  const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
  const full=t=>t.slice(0,2).map(quote).join(".");
  const label=t=>t.slice(0,2).join(".");
  const sqlServer=()=>state().session.engine==="sqlserver";
  async function read(op,extra={}){
    const {session}=state();
    const result=await request("browse",{op,id:session.id,...extra});
    if(session!==state().session)throw Error(wsT("Đã chuyển kết nối."));
    return result.sets?.[0];
  }
  async function keys(table){
    const data=await read("relations");
    if(data.cut)throw Error(wsT("Danh sách khóa chưa đầy đủ."));
    const groups=new Map();
    for(const row of data.rows){
      if(!same(table,row))continue;
      const [, ,name,type,col,s,t,ref]=row;
      if(!groups.has(name))groups.set(name,{name,type,fields:[],target:[s,t,"BASE TABLE"],refs:[]});
      const key=groups.get(name);key.fields.push(col);key.refs.push(ref);
    }
    return [...groups.values()];
  }
  async function ddl(table){
    const cols=await read("ddl");
    if(cols.cut)throw Error(wsT("Thông tin cột bị giới hạn. Không thể tạo DDL đầy đủ."));
    const lines=cols.rows.filter(r=>same(r,table)).map(([, ,c,t,n,d])=>quote(c)+" "+t+(d?" DEFAULT "+d:"")+(n||""));
    if(!lines.length)throw Error(wsT("Không có cấu trúc bảng."));
    for(const k of await keys(table)){
      const pk=k.type==="p";
      lines.push("CONSTRAINT "+quote(k.name)+(pk?" PRIMARY":" FOREIGN")+" KEY ("+k.fields.map(quote).join(", ")+")"+
        (pk?"":" REFERENCES "+full(k.target)+" ("+k.refs.map(quote).join(", ")+")"));
    }
    draft(wsT("-- DDL tham khảo. Kiểm tra identity, cột tính toán, index và ràng buộc trước khi dùng.")+"\nCREATE TABLE "+full(table)+" (\n  "+lines.join(",\n  ")+"\n);");
  }
  async function diagram(table){
    const data=await read("relations"),box=node("div");box.className="db-diagram";
    const rows=data.rows.filter(r=>r[3]==="f"&&(same(r,table)||same(r.slice(5),table)));
    if(!rows.length)box.append(wsT("Không thấy liên kết khóa ngoại trực tiếp."));
    for(const row of rows){
      const line=node("div");
      for(const i of [0,5]){
        const card=node("section"),t=row.slice(i,i+2);
        card.classList.toggle("current",same(t,table));
        card.append(node("strong",label(t)),node("code",row[i===0?4:7]));
        if(i)line.append(node("small","N ────→ 1\n"+row[2]));
        line.append(card);
      }
      box.append(line);
    }
    if(data.cut)box.append(wsT("Danh sách bị giới hạn."));
    await ask(wsT("Quan hệ · ")+label(table),box,[["close",wsT("Đóng"),true]]);
  }
  async function related(table,fields,row,j){
    const list=(await keys(table)).filter(k=>k.type==="f"&&k.fields.includes(fields[j]));
    if(!list.length)throw Error(wsT("Cột này không có khóa ngoại khả dụng."));
    let key=list[0];
    if(list.length>1){
      const choice=await ask(wsT("Chọn bảng đích"),wsT("Khóa ngoại"),[["cancel",wsT("Hủy")],...list.map((k,i)=>[String(i),k.name])]);
      key=list[choice];if(!key)return;
    }
    const links=key.fields.map((c,i)=>[key.refs[i],row[fields.indexOf(c)]]);
    if(links.some(([c,v])=>!c||v==null))throw Error(wsT("Khóa liên kết trống."));
    follow(key.target,{links});
  }
  function literal(value){
    if(value===null)return "NULL";
    const s=String(value).replaceAll("'","''");
    if(s.includes("\0"))throw Error(wsT("Giá trị không hợp lệ."));
    return sqlServer()?"N'"+s+"'":"E'"+s.replaceAll("\\","\\\\")+"'";
  }
  async function edit(table,fields,row,j){
    const {space,active,session}=state();
    if(row.some(v=>typeof v==="string"&&v.endsWith("…")))throw Error(wsT("Dòng có thể bị cắt ngắn. Hãy kiểm tra bằng SQL."));
    if(space.locked)throw Error(wsT("Kết nối chỉ đọc."));
    const pk=(await keys(table)).find(k=>k.type==="p");
    if(!pk||pk.fields.includes(fields[j]))throw Error(wsT("Chỉ sửa cột ngoài khóa chính của bảng có khóa chính."));
    const box=node("div"),area=node("textarea"),nullBox=node("input"),check=node("label");
    area.rows=6;area.value=row[j]??"";area.style.width="100%";
    nullBox.type="checkbox";nullBox.checked=row[j]===null;area.disabled=nullBox.checked;
    nullBox.onchange=()=>area.disabled=nullBox.checked;
    check.append(nullBox,wsT(" Đặt NULL"));box.append(area,check);
    if(await ask(wsT("Sửa ")+label(table)+" · "+fields[j],box,[["cancel",wsT("Hủy")],["ok",wsT("Xem SQL"),true]])!=="ok")return;
    const next=nullBox.checked?null:area.value;
    if(next===row[j])return;
    const conditions=[...pk.fields,fields[j]].map(c=>{
      const v=row[fields.indexOf(c)];
      if(v===undefined)throw Error(wsT("Thiếu dữ liệu khóa."));
      return quote(c)+(v===null?" IS NULL":" = "+literal(v));
    });
    const sql="UPDATE "+full(table)+" SET "+quote(fields[j])+" = "+literal(next)+"\nWHERE "+conditions.join(" AND ")+";";
    const pre=node("pre",sql+wsT("\n\nGhi một dòng trên kết nối riêng. Nếu số dòng khác 1, giao dịch sẽ bị hoàn tác."));pre.className="ex-detail";
    if(await ask(wsT("Xác nhận · ")+session.host+" / "+session.database,pre,[["cancel",wsT("Hủy thay đổi")],["ok","Commit",true]])!=="ok")return;
    if(state().active!==active||state().session!==session||space.locked)return;
    await request("browse",{op:"commit",sql,id:session.id});
    if(state().active===active)await reload();
  }
  async function compare(table){
    const {live,session,active}=state();
    const choices=live.filter(x=>x.profile.id!==session.id&&x.profile.engine!=="redis");
    if(!choices.length)throw Error(wsT("Mở thêm kết nối SQL để so sánh cùng bảng."));
    const select=node("select");
    for(const {profile:p} of choices)select.add(new Option(p.name+" · "+p.database,p.id));
    if(await ask(wsT("So sánh theo khóa chính · tối đa 200 dòng mỗi bên"),select,[["cancel",wsT("Hủy")],["ok",wsT("So sánh"),true]])!=="ok")return;
    const pk=(await keys(table)).find(k=>k.type==="p");
    if(!pk||pk.fields.length!==1)throw Error(wsT("So sánh hỗ trợ bảng có khóa chính đơn."));
    const [schema,name,kind]=table;
    const pages=await Promise.all([session.id,select.value].map(async id=>(await request("browse",{op:"page",id,schema,table:name,kind,size:200,sortColumn:pk.fields[0]})).sets[0]));
    if(active!==state().active)return;
    const [a,b]=pages,idx=pk.fields[0];
    if(pages.some(p=>!p.columns.includes(idx)||new Set(p.rows.map(r=>r[p.columns.indexOf(idx)])).size!==p.rows.length))
      throw Error(wsT("Cột khóa bị thiếu hoặc không duy nhất trong mẫu."));
    const [left,right]=pages.map(p=>new Map(p.rows.map(r=>[r[p.columns.indexOf(idx)],r])));
    const lines=[];
    for(const k of new Set([...left.keys(),...right.keys()])){
      if(!left.has(k)||!right.has(k)){lines.push(k+wsT(" · chỉ có trong mẫu ")+(left.has(k)?wsT("nguồn"):wsT("đích")));continue;}
      for(const col of new Set([...a.columns,...b.columns])){
        const x=left.get(k)[a.columns.indexOf(col)],y=right.get(k)[b.columns.indexOf(col)];
        if(x!==y)lines.push(k+" · "+col+" · "+JSON.stringify(x)+" → "+JSON.stringify(y));
      }
    }
    await details(wsT("So sánh ")+label(table),(a.cut||b.cut?wsT("Mẫu giới hạn, có thể thiếu dòng.\n"):"")+idx+" · "+left.size+" / "+right.size+wsT(" dòng\n")+(lines.join("\n")||wsT("Không thấy khác biệt trong mẫu.")));
  }
  async function monitor(){
    const data=await read("monitor");
    const box=node("div");box.className="db-monitor";
    const table=node("table");
    for(const row of [data.columns,...data.rows]){
      const tr=table.insertRow();for(const v of row)tr.insertCell().textContent=v??"—";
    }
    box.append(wsT("Phiên đang thấy · ")+data.rows.length+wsT(" · Ưu tiên truy vấn chạy lâu"),table);
    if(await ask(wsT("Hoạt động database"),box,[["cancel",wsT("Đóng")],["refresh",wsT("Làm mới"),true]])==="refresh")return monitor();
  }
  async function lock(){
    const {space,session}=state();
    if(space.locked&&await ask(wsT("Tắt chế độ chỉ đọc?"),session.host+" / "+session.database,[["cancel",wsT("Hủy")],["ok",wsT("Cho phép SQL"),true]])!=="ok")return;
    const enabled=!space.locked;
    await request("browse",{op:"lock",id:session.id,enabled});
    space.locked=enabled;save();
  }
  return {ddl,diagram,related,edit,compare,monitor,lock};
};
