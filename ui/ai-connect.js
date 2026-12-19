"use strict";
const AIConnect={
 async credential(ask,existing){
  const form=document.createElement("div");
  form.className="side-form";
  form.innerHTML=`<p>Claude Haiku 4.5 dùng khóa Anthropic riêng. Không sử dụng thuê bao Claude Code. Khóa chỉ giữ trong phiên WorkSpace, kể cả khi thu xuống khay.</p>
   <label>Tên hồ sơ<input maxlength="80" value="Claude API"></label>
   <label>API key<input type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-api…"></label>
   <label>Ngân sách phiên (USD)<input type="number" step="0.01" min="0.01" max="100" placeholder="0.00"></label>
   <p>Đơn giá tham chiếu mỗi triệu token là 1 USD đầu vào và 5 USD đầu ra. Ngân sách cục bộ dựa trên ước lượng, không thay thế giới hạn của Anthropic. Mỗi lượt cần duyệt riêng.</p>
   <label><input type="checkbox"> Tôi muốn bật API tính phí và kiểm tra khóa với Anthropic.</label>`;
  const [name,key,limit,consent]=form.querySelectorAll("input");
  if(existing){name.value=existing.alias;name.readOnly=true}
  try{
   if(await ask("Kết nối Claude API",form,[["cancel","Hủy"],["connect","Kiểm tra và bật",true]])!=="connect")return;
   if(!name.value.trim()||!key.value.trim()||!limit.value||!limit.checkValidity()||!consent.checked)throw Error("Cần nhập đủ thông tin, ngân sách và xác nhận.");
   return {name:name.value.trim(),account:existing?.id,key:key.value.trim(),cents:Math.round(limit.valueAsNumber*100),consent:true}
  }finally{key.value=""}
 },
 async channels({call,ask,request,act,toast,esc}){
  const form=document.createElement("div");form.className="side-form";
  const links=[["Dot · ChatGPT","https://chatgpt.com/"],["Duet · Claude","https://claude.ai/"],["Gemini","https://gemini.google.com/"],["Grok","https://grok.com/"]];
  form.innerHTML=`<p>Chat trong Hub dùng Codex hoặc Claude API. Với trợ lý ngoài, tạo hồ sơ thủ công và bàn giao từ chat. Các liên kết chỉ mở trang chủ, không gửi dữ liệu.</p><div>${links.map(([label],i)=>`<button data-link="${i}">${label} ↗</button>`).join(" ")}</div>
   <p>Muse dùng sao chép gói và nhập kết quả thủ công. Chưa xác định ứng dụng để mở tự động.</p>
   <h3>MCP cục bộ</h3><p>Chọn một gói thủ công trong Hộp thư → MCP để ghép với một tiến trình riêng. Không thêm vào hai hồ sơ Codex của Hub. Nếu ứng dụng dùng chung tiến trình giữa các chat, thu hồi trước khi chuyển chat.</p>
   <button data-revoke>Thu hồi phiên MCP</button>`;
  for(const b of form.querySelectorAll("[data-link]"))b.onclick=act(()=>call("open_external",{target:links[+b.dataset.link][1]}));
  form.querySelector("[data-revoke]").onclick=act(async()=>{await request("mcp_revoke");toast("Đã tắt quyền MCP.")});
  await ask("Kênh kết nối",form,[["cancel","Đóng"]]);
 },
 async pair({ask,call,ctx,h,esc,toast}){
  const rpc=(op,extra={})=>call("ai_hub",{input:{op:"mcp_"+op,project:ctx.project,room:ctx.room,package:h.id,...extra}});
  for(;;){
   const info=await rpc("status"),g=info.state;
   const panel=document.createElement("div");panel.className="side-form";
   panel.innerHTML=`<strong>${esc(ctx.title)} · ${esc(h.package.goal)}</strong>
    <p>Chỉ đọc gói ${esc(h.id)} và nộp kết quả chưa kiểm chứng. Phiên được cấp cho toàn bộ tiến trình MCP trong 15 phút. Không dùng tiến trình chung giữa nhiều chat.</p>
    <label>Mẫu cấu hình stdio<textarea readonly rows="5"></textarea></label>
    <p>${!g?(info.active?"Đang ghép gói khác.":"Khởi động client MCP riêng rồi chọn Bắt đầu ghép."):g.approved?"Đã cấp quyền. Gọi hub_read và hub_submit.":g.paired?"Nhập mã 6 số nhận từ hub_pair. Chỉ xác nhận khi phòng và gói trùng khớp.":"Gọi hub_pair từ client rồi bấm Làm mới."}
    ${g?" Hết hạn "+new Date(g.until).toLocaleTimeString("vi-VN"):""}</p>
    ${g?.paired&&!g.approved?'<input inputmode="numeric" maxlength="6" placeholder="Mã đối chiếu">':""}
    <small>${info.logs.map(([action,outcome,t])=>esc(new Date(t).toLocaleTimeString()+" · "+action+" · "+outcome)).join("<br>")}</small>`;
   panel.querySelector("textarea").value=JSON.stringify({mcpServers:{"workspace-hub":{command:info.exe,args:["--ai-mcp"]}}},null,2);
   const choices=[["cancel","Đóng"],["refresh","Làm mới"]];
   if(info.active)choices.push(["revoke","Thu hồi"]);
   else choices.push(["start","Bắt đầu ghép",true]);
   if(g?.paired&&!g.approved)choices.push(["approve","Cấp quyền 15 phút",true]);
   const op=await ask("MCP · Phạm vi một gói",panel,choices);
   if(op==="cancel")return;
   if(op==="refresh")continue;
   try{await rpc(op,{code:panel.querySelector("input")?.value,session:g?.session})}
   catch(e){toast(e.message,true)}
  }
 }
};
