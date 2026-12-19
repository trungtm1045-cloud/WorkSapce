"use strict";
const AISide={
 init({req,ask,toast,esc,opt,context,load,call}){
  const box=()=>{const x=document.createElement("div");x.className="side-form";return x};
  const cancel=["cancel","Hủy"];
  const asText=(x,text)=>{const pre=document.createElement("pre");pre.className="chat-preview";pre.textContent=text;x.append(pre)};
  function recipient(ctx,b){
   const a=ctx.data.accounts.find(a=>a.id===b.account);
   return a.alias+" / "+b.name+" · "+(a.auth==="manual"?"Ngoài Hub":a.id.slice(0,6));
  }
  async function fork(source,last,excerpt){
   const ctx=context(),form=box(),pick=k=>form.querySelector('[name="'+k+'"]');
   const bots=ctx.data.bots.filter(b=>ctx.data.accounts.some(a=>a.id===b.account&&a.enabled&&(a.auth==="manual"||a.checked)));
   if(!bots.length)throw Error("Chưa có người nhận.");
   const fields=[["title","Tên nhánh"],["goal","Mục tiêu"],["summary","Tóm tắt hoặc đoạn đã chọn"],["checkpoint","Đã làm đến đâu"],["next","Bước tiếp theo"],["decisions","Quyết định"],["attempts","Đã thử"],["checks","Kiểm tra"],["constraints","Ràng buộc"]];
   form.innerHTML=`<p>Nguồn · ${esc(source.title)} · ${esc(source.model)}. Chỉ chuyển phần tự nhập hoặc bôi đen. Không kèm tệp và lịch sử.</p>
    <label>Đích<select name="bot">${bots.map(b=>opt(b.id,recipient(ctx,b))).join("")}</select></label>
    <label>Model<select name="model"></select></label><small></small>
    ${fields.map(([k,t],i)=>`<label>${t}${i<5?" *":""}<textarea rows="${k==="summary"?4:1}" name="${k}"></textarea></label>`).join("")}`;
   const choose=()=>{
    const b=bots.find(b=>b.id===pick("bot").value),a=ctx.data.accounts.find(a=>a.id===b.account);
    pick("model").innerHTML=(a.health?.models||[]).map(m=>opt(m,m)).join("");
    if(a.health?.models.includes(a.model))pick("model").value=a.model;
    pick("model").parentElement.hidden=a.auth==="manual";
    form.querySelector("small").textContent=a.auth==="manual"?"Giao thủ công qua hộp thư. Chưa có chat trong Hub.":"Chat mới riêng tư · Chưa gửi đến Codex · Tối đa 3.000 byte cả gói";
   };
   if(!bots.some(b=>b.id===source.bot))throw Error("Hồ sơ nguồn không khả dụng. Hãy kiểm tra lại trong AI Hub.");
   pick("bot").value=source.bot;pick("bot").onchange=choose;choose();
   pick("title").value=("Nhánh · "+source.title).slice(0,65);
   pick("summary").value=excerpt;
   if(last?.reason?.includes("QUOTA"))form.querySelector("p").textContent+=" Hết hạn mức. Chỉ chuyển nếu được phép.";
   const pkg=crypto.randomUUID();
   while(await ask("Tách nhánh và bàn giao",form,[cancel,["preview","Xem gói",true]])==="preview"){
    const b=bots.find(b=>b.id===pick("bot").value);
    const args={chat:source.id,package:pkg,account:b.account,bot:b.id,model:pick("model").value,...Object.fromEntries(fields.map(([k])=>[k,pick(k).value.trim()]))};
    let review;
    try{review=await req("side_preview",args)}catch(e){form.querySelector("small").textContent=e.message;continue}
    const view=box();
    view.innerHTML=`<strong>${esc(recipient(ctx,b))} · ${esc(args.model||"Thủ công")}</strong><p>${review.bytes} byte · ${review.seq} lượt nguồn. Kiểm tra quyền chia sẻ, tổ chức nhận và dữ liệu nhạy cảm. Không tự gửi hoặc đổi tài khoản.</p>`;
    asText(view,JSON.stringify(review.package,null,2));
    const answer=await ask("Duyệt bàn giao",view,[cancel,["edit","Sửa"],["accept",args.model?"Tạo nhánh":"Lưu vào hộp thư",true]]);
    if(answer==="edit")continue;
    if(answer!=="accept")return;
    const done=await req("side_accept",{...args,digest:review.digest});
    if(done.target)await load(done.target);
    else await inbox(done.id);
    return;
   }
  }
  async function inbox(id){
   const ctx=context();
   for(;;){
    const all=await req("side_list");
    if(!all.length){toast("Phòng này chưa có gói bàn giao.");return}
    const panel=box();
    panel.innerHTML=`<select aria-label="Bàn giao">${all.map(h=>opt(h.id,h.package.goal+" · "+new Date(h.created).toLocaleString("vi-VN"))).join("")}</select><div></div>`;
    const sel=panel.querySelector("select"),info=panel.querySelector("div");
    if(id&&all.some(x=>x.id===id))sel.value=id;
    const choice=()=>all.find(h=>h.id===sel.value);
    const draw=()=>{
     const h=choice(),b=ctx.data.bots.find(b=>b.id===h.bot);
     info.innerHTML=`<p>${b?esc(recipient(ctx,b)):"Bot đã gỡ"} · ${esc(h.model||"Giao thủ công")}</p>`;
     if(!h.target){
      const state=document.createElement("p");
      state.textContent=[h.copied?"Đã sao chép":"",h.received?"Đã nhận · "+h.via:"Chưa xác nhận nhận việc",h.results.length+" kết quả"].filter(Boolean).join(" · ");
      info.append(state);
     }
     asText(info,JSON.stringify(h.package,null,2));
     for(const r of h.results)asText(info,r.outcome+" · Chưa kiểm chứng\n"+r.summary);
    };
    sel.onchange=draw;draw();
    const action=await ask("Hộp thư và lịch sử bàn giao",panel,[["cancel","Đóng"],["source","Chat gốc"],["mcp","MCP"],["copy","Sao chép"],["ack","Đã nhận"],["next","Nhánh / Kết quả",true]]);
    if(action==="cancel")return;
    const h=choice();id=h.id;
    if(action==="source")return load(h.source);
    if(action==="ack"){
     if(h.target){toast("Chỉ xác nhận thủ công cho bot ngoài.",true);continue}
     if(await ask("Xác nhận thủ công","Anh đã kiểm tra bot ngoài nhận được đúng gói này?",[cancel,["ok","Đã kiểm tra",true]])==="ok")await req("side_received",{package:id});
     continue;
    }
    if(action==="mcp"){
     if(h.target){toast("Chọn gói dành cho hồ sơ ngoài.",true);continue}
     await AIConnect.pair({ask,call,ctx,h,esc,toast});continue;
    }
    if(action==="copy"){
     if(h.target){toast("Chỉ sao chép gói dành cho bot ngoài.",true);continue}
     const pack=await req("side_copy",{package:id});
     await navigator.clipboard.writeText(JSON.stringify(pack));await req("side_copied",{package:id});toast("Đã sao chép gói. Chưa gửi cho bot.");continue
    }
    if(h.target)return load(h.target);
    const result=box();
    result.innerHTML='<p>Dán kết quả dạng văn bản. Hub không thực thi nội dung hoặc tự cập nhật memo.</p><select><option value="submitted">Đã trả kết quả</option><option value="blocked">Bị chặn</option><option value="needs_input">Cần bổ sung</option><option value="failed">Lỗi</option><option value="cancelled">Đã hủy</option></select><textarea rows="8" placeholder="Nội dung kết quả"></textarea>';
    if(await ask("Kết quả từ bot ngoài",result,[cancel,["save","Lưu",true]])==="save"){
     await req("side_result",{package:id,result:crypto.randomUUID(),body:result.querySelector("textarea").value,outcome:result.querySelector("select").value});
    }
   }
  }
  return {fork,inbox};
 }
};
