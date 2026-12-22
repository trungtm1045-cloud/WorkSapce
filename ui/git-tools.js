"use strict";
window.gitTools=({$,call,ask,act,projects,esc,toast,confirmMenu,repoProject,locked})=>{
 const box=html=>{const b=document.createElement("div");b.className="work-form";b.innerHTML=html;return b};
 const show=(title,data)=>{const b=box('<pre class="output"></pre>');b.firstChild.textContent=data||wsT("Không có dữ liệu");return ask(title,b,[["ok",wsT("Đóng"),true]])};
 const prompt=async(title,html)=>{
   const b=box(html);
   if(await ask(title,b,[["cancel",wsT("Hủy")],["ok",wsT("Tiếp tục"),true]])!=="ok")return;
   return b;
 };
 const tool=(path,action,value="",detail="")=>call("git_tools",{path,action,value,detail});
 const git=(path,action,value="")=>call("git_action",{path,action,value});
 $("git-many").onclick=act(async()=>{
   const roots=await call("git_roots",{paths:[...projects.values()].map(p=>p.path)});
   const repos=[...new Map(roots.filter(Boolean).map(s=>[s.toLowerCase(),s])).values()];
   if(!repos.length)throw Error(wsT("Chưa có kho Git"));
   const b=box(`<div class="actions"><label><input type="checkbox"> ${wsT("Tất cả")}</label><select><option value="fetch">Fetch</option><option value="pull">Pull --ff-only</option><option value="create">${wsT("Tạo nhánh")}</option><option value="switch">${wsT("Chuyển nhánh")}</option></select><input placeholder="${wsT("Tên nhánh")}" hidden></div><div class="scan-list"></div>`);
   const action=b.querySelector("select"),name=b.querySelector("input[placeholder]");
   action.onchange=()=>name.hidden=!["create","switch"].includes(action.value);
   const list=b.lastChild;
   list.innerHTML=repos.map((r,i)=>'<label class="scan-item"><input type="checkbox" value="'+i+'"><span>'+esc(r)+`<small>${wsT("Đang đọc…")}</small></span></label>`).join("");
   b.querySelector("input").onchange=e=>list.querySelectorAll("input").forEach(c=>c.checked=e.target.checked);
   let closed=false;
   void (async()=>{
     for(const [i,path] of repos.entries()){
       if(closed)break;
       const g=await call("git_summary",{path}).catch(()=>null);
       list.children[i].querySelector("small").textContent=g?(g.branch||"HEAD")+" · "+g.dirty+wsT(" thay đổi · ↓ ")+(g.behind??"—"):wsT("Không đọc được Git");
     }
   })();
   const answer=await ask(wsT("Thao tác nhiều kho"),b,[["cancel",wsT("Hủy")],["ok",wsT("Xem trước"),true]]);
   closed=true;
   if(answer!=="ok")return;
   const chosen=[...list.querySelectorAll(":checked")].map(c=>repos[c.value]),op=action.value,branch=name.value.trim();
   if(!chosen.length||!name.hidden&&!branch)throw Error(wsT("Chọn kho và nhập nhánh nếu cần"));
   if(!await confirmMenu(action.selectedOptions[0].text+" "+(name.hidden?"":branch),chosen.join("\n")+wsT("\n\nKho có thay đổi sẽ chỉ cho phép Fetch. Không tự stash.")))return;
   await locked(async()=>{
     const result=[];
     for(const path of chosen)try{
       const g=await call("git_summary",{path});
       if(!g||op!=="fetch"&&g.dirty)throw Error(wsT("Bỏ qua · kiểm tra trạng thái hoặc thay đổi chưa commit"));
       if(op==="pull")await call("git_pull",{path});else await git(path,op,branch);
       result.push("✓ "+path);
     }catch(e){result.push("× "+path+" · "+e.message)}
     await show(wsT("Kết quả Git"),result.join("\n"));
   });
 });
 async function choose(title,items){
   if(!items.length)throw Error(wsT("Không có dữ liệu phù hợp"));
   const b=box(`<input type="search" placeholder="${wsT("Lọc danh sách")}"><div class="scan-list"></div>`);
   let choice;
   items.forEach(([id,label])=>{
     const button=document.createElement("button");button.textContent=label;
     button.onclick=()=>{choice=id;b.closest("dialog").close("open")};b.lastChild.append(button);
   });
   b.firstChild.oninput=()=>{for(const row of b.lastChild.children)row.hidden=!row.textContent.toLowerCase().includes(b.firstChild.value.toLowerCase())};
   await ask(title,b,[["close",wsT("Đóng")]]);return choice;
 }
 async function inspect(path,mode){
   const run=(op,v,d)=>tool(path,op,v,d);
   if(mode==="worktree"){
     const list=await run("worktrees");
     const b=box(`<pre class="output"></pre><input placeholder="${wsT("Tên nhánh mới")}"><input placeholder="${wsT("Đường dẫn tuyệt đối tới thư mục mới")}">`);
     b.firstChild.textContent=list;
     const op=await ask("Git worktree",b,[["close",wsT("Đóng")],["add",wsT("Tạo từ HEAD")],["remove",wsT("Gỡ worktree…")]]);
     if(op==="add"){
       const [branch,dir]=[...b.querySelectorAll("input")].map(i=>i.value.trim());
       if(await confirmMenu(wsT("Tạo nhánh và thư mục?"),branch+"\n"+dir))await show("Worktree",await run("worktree-add",branch,dir)||wsT("Đã tạo"));
     }else if(op==="remove"){
       const paths=list.split("\n").filter(s=>s.startsWith("worktree ")).slice(1).map(s=>s.slice(9));
       const dir=await choose(wsT("Chọn worktree phụ"),paths.map(s=>[s,s]));
       if(dir&&await confirmMenu(wsT("Xóa thư mục worktree? Nhánh vẫn được giữ."),dir))await show("Worktree",await run("worktree-remove",dir)||wsT("Đã gỡ"));
     }
   }else if(mode==="blame"||mode==="conflict"){
     const blame=mode==="blame",files=(await run(blame?"tracked":"conflicts")).split("\0").filter(Boolean);
     const file=await choose(blame?wsT("Blame · chọn file"):wsT("Chọn file xung đột"),files.map(s=>[s,s]));
     if(!file)return;
     if(blame)return show(file,await run("blame",file));
     const [ours,theirs,original]=await run("conflict",file);
     const b=box(`<div class="actions"><button>${wsT("Dùng toàn bộ Current")}</button><button>${wsT("Dùng toàn bộ Incoming")}</button><button>${wsT("Đặt lại")}</button></div><div></div><label>Result<textarea spellcheck="false"></textarea></label>`);
     Support.draw(b.children[1],ours,theirs);
     const result=b.querySelector("textarea");result.value=original;
     b.querySelectorAll("button").forEach((button,i)=>button.onclick=()=>result.value=[ours,theirs,original][i]);
     if(await ask("Current ↔ Incoming · "+file,b,[["cancel",wsT("Hủy")],["save",wsT("Lưu Result"),true]])==="save"&&await confirmMenu(wsT("Ghi kết quả vào file? Chưa tự stage."),file)){
       const merged=original.includes("\r\n")?result.value.replace(/\n/g,"\r\n"):result.value;
       await show("Conflict",await run("resolve",file,JSON.stringify({ours,theirs,original,merged})));
     }
   }else if(mode==="search"){
     const form=await prompt(wsT("Tìm commit · tối đa 300 kết quả"),`<input placeholder="${wsT("Nội dung hoặc hash")}"><input placeholder="${wsT("Tác giả")}"><label>${wsT("Từ")} <input type="date"></label><label>${wsT("Đến")} <input type="date"></label>`);
     if(!form)return;
     const [q,author,since,date]=[...form.querySelectorAll("input")].map(i=>i.value.trim());
     const data=await run("search",q,JSON.stringify({author,since,until:date?date+" 23:59:59":""}));
     const id=await choose("Commit",data.trim().split("\n").filter(Boolean).map(l=>[l.split("\t")[0],l.slice(0,9)+" "+l.slice(l.indexOf("\t")+1)]));
     if(id)await show(id,await git(path,"commit",id));
   }else if(mode==="stash"){
     const list=await run("stash-list");
     const form=box(`<input placeholder="${wsT("Tên stash · gồm file untracked")}"><select></select><pre class="output"></pre>`);
     const select=form.querySelector("select");
     for(const line of list.trim().split("\n").filter(Boolean)){
       const [hash,...label]=line.split("\t");select.add(new Option(label.join(" "),hash));
     }
     select.onchange=act(async()=>{const id=select.value;const data=await run("stash-show",id);if(id===select.value)form.lastChild.textContent=data});
     if(select.value)select.onchange();
     const action=await ask("Stash",form,[["close",wsT("Đóng")],["save",wsT("Save")],...(list?[["apply",wsT("Apply")],["pop","Pop"],["drop","Drop"]]:[])]);
     if(!["save","apply","pop","drop"].includes(action))return;
     const id=action==="save"?form.firstChild.value.trim()||"WorkSpace":select.value;
     if(await confirmMenu("Stash · "+action,path+"\n"+id+(action==="save"?wsT("\nCất cả tệp chưa theo dõi và dọn thay đổi khỏi cây làm việc."):"")))await show("Git Stash",await run("stash-"+action,id)||wsT("Hoàn tất"));
   }else if(mode==="visual"){
     const files=(await run("changes")).split("\0").filter(Boolean);
     const file=await choose(wsT("HEAD ↔ thư mục làm việc"),files.map(l=>[l.slice(3),l]));
     if(!file)return;
     const [a,b]=await run("visual",file);
     const host=box('<label><input type="checkbox"> Inline</label><div></div>');
     const render=()=>Support.draw(host.lastChild,a,b,{inline:host.querySelector("input").checked});
     host.onchange=render;render();await ask(file,host,[["close",wsT("Đóng")]]);
   }
 }
 $("git-more").onclick=act(async()=>{
   const project=repoProject();if(!project)throw Error(wsT("Chọn kho Git"));
   const mode=await choose(wsT("Công cụ Git · ")+project.name,[["visual",wsT("So sánh thay đổi")],["search",wsT("Tìm commit")],["stash",wsT("Stash Manager")],["conflict",wsT("Conflict Editor")],["worktree","Worktree"],["blame","Blame"]]);
   if(mode)await locked(()=>inspect(project.path,mode));
 });
};
