(() => {
  const CM=window.ContextMenu;
  const text=v=>v===null?"NULL":typeof v==="object"?JSON.stringify(v):String(v);
  function names(columns){
    const seen=new Set();
    return columns.map((c,i)=>{
      const base=c||"column_"+(i+1);
      let name=base,n=1;
      while(seen.has(name))name=base+"_"+(++n);
      seen.add(name);return name;
    });
  }
  const xml=s=>String(s).replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu,"\ufffd")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("\r","&#13;");
  function serialize(format,columns,rows,headers=true){
    if(!headers&&format==="json")return JSON.stringify(rows,null,2);
    const keys=names(columns);
    if(format==="json")return JSON.stringify(rows.map(r=>Object.fromEntries(keys.map((k,i)=>[k,r[i]??null]))),null,2);
    if(format==="xml"){
      const lines=rows.map(r=>"  <row>\n"+keys.map((k,i)=>{
        const start=!headers?'    <field':'    <field name="'+xml(k)+'"';
        return r[i]==null?start+' null="true" />':start+'>'+xml(text(r[i]))+'</field>';
      }).join("\n")+"\n  </row>");
      return '<?xml version="1.0" encoding="UTF-8"?>\n<rows>\n'+lines.join("\n")+"\n</rows>";
    }
    const sep=format==="csv"?",":"\t";
    const quote=value=>{
      const raw=text(value);
      const s=/^\s*[=+@-]/.test(raw)&&!/^-\d+(\.\d+)?$/.test(raw)?"'"+raw:raw;
      return s.includes(sep)||/["\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
    };
    return (headers?[keys,...rows]:rows).map(row=>row.map(quote).join(sep)).join("\r\n");
  }
  function printRows(headers,data){
    const table=document.createElement("table");table.id="print-data";
    function add(group,row,tag){
      const line=group.insertRow();
      for(const value of row){
        const cell=document.createElement(tag);cell.textContent=text(value);line.append(cell);
      }
    }
    if(headers)add(table.createTHead(),headers,"th");
    const body=table.createTBody();
    for(const row of data)add(body,row,"td");
    document.body.append(table);
    try{window.print();}finally{table.remove();}
  }
  function resizeColumns(table,widths){
    const heads=Array.from(table.tHead.rows[0].cells);
    const group=document.createElement("colgroup");
    const cols=heads.map(()=>group.appendChild(document.createElement("col")));
    table.prepend(group);
    function apply(){
      table.classList.add("manual-width");
      table.style.width=widths.reduce((sum,w)=>sum+w,0)+"px";
      cols.forEach((c,i)=>c.style.width=widths[i]+"px");
    }
    if(widths.length===heads.length)apply();
    function setWidth(i,value){
      if(!widths.length)widths.push(...heads.map(h=>h.getBoundingClientRect().width));
      widths[i]=Math.max(48,Math.min(3000,Math.round(value)));
      apply();
    }
    heads.forEach((th,i)=>{
      if(!i)return;
      const grip=document.createElement("span");
      grip.className="column-grip";
      grip.title=wsT("Kéo chỉnh độ rộng · Nhấp đúp để vừa nội dung · Dùng phím ← → khi có tiêu điểm");
      grip.tabIndex=0;grip.setAttribute("role","separator");grip.setAttribute("aria-orientation","vertical");
      grip.setAttribute("aria-label",wsT("Độ rộng ")+th.textContent);
      grip.onpointerdown=e=>{
        if(e.button!==0)return;
        e.preventDefault();
        const start=e.clientX,w=th.getBoundingClientRect().width;
        grip.setPointerCapture(e.pointerId);
        grip.onpointermove=m=>setWidth(i,w+m.clientX-start);
      };
      grip.onlostpointercapture=()=>grip.onpointermove=null;
      grip.onkeydown=e=>{
        if(!["ArrowLeft","ArrowRight"].includes(e.key))return;
        e.preventDefault();setWidth(i,th.getBoundingClientRect().width+(e.key==="ArrowLeft"?-10:10));
      };
      grip.ondblclick=()=>{
        const ctx=document.createElement("canvas").getContext("2d");
        let max=0;
        for(const row of table.rows){
          const cell=row.cells[i];
          if(!cell||row.dataset.spacer)continue;
          if(!row.rowIndex||row.rowIndex===1)ctx.font=getComputedStyle(cell).font;
          max=Math.max(max,ctx.measureText(cell.textContent.slice(0,800)).width);
          if(max>=3000)break;
        }
        setWidth(i,max+36);
      };
      th.append(grip);
    });
  }
  function attach(table,columns,original,cut,{base=0,ask,input,jsonView,message,widths=[],server,actions}){
    resizeColumns(table,widths);
    const el=id=>document.getElementById("ex-"+id);
    const body=table.tBodies[0],root=table.parentElement;
    const ids=original.map((_,i)=>i),virtual=ids.length>150;
    let frame=0;
    function render(){
      const height=30;
      const start=virtual?Math.min(Math.max(0,visible.length-1),Math.max(0,Math.floor(root.scrollTop/height)-10)):0;
      const end=virtual?Math.min(visible.length,start+Math.max(40,Math.ceil(root.clientHeight/height)+22)):visible.length;
      const frag=document.createDocumentFragment();
      function gap(count){
        if(!count)return;
        const line=document.createElement("tr");line.dataset.spacer="1";line.setAttribute("aria-hidden","true");
        const cell=line.insertCell();cell.colSpan=columns.length+1;cell.style.cssText="padding:0;border:0;height:"+count*height+"px;pointer-events:none";frag.append(line)
      }
      gap(start);
      for(let n=start;n<end;n++){
        const i=visible[n],tr=document.createElement("tr");
        tr.dataset.index=i;tr.classList.toggle("row-selected",selected.has(i));
        if(virtual)tr.style.height=height+"px";
        tr.insertCell().textContent=base+i+1;
        for(const value of rows[i]){
          const cell=tr.insertCell();cell.textContent=text(value);cell.classList.toggle("is-null",value===null)
        }
        frag.append(tr)
      }
      gap(visible.length-end);body.replaceChildren(frag)
    }
    if(virtual)root.onscroll=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(table.isConnected)render()})};
    const selected=new Set(),collator=new Intl.Collator(undefined,{numeric:true});
    let rows=original.slice(),visible=ids.slice(),anchor=-1,column=0,changed=false;
    table.tabIndex=0;
    el("selected").title=wsT("Ctrl + bấm để chọn thêm · Shift + bấm để chọn khoảng · Ctrl+A chọn tất cả · Ctrl+C sao chép TSV");
    function refresh(){
      for(const tr of body.rows)if(!tr.dataset.spacer)tr.classList.toggle("row-selected",selected.has(+tr.dataset.index));
      el("selected").textContent=(changed?wsT("Bản tạm · "):"")+(selected.size?wsT("Chọn ")+selected.size+" / ":"")+visible.length+wsT(" dòng");
    }
    function show(list,sortIndex=-1,dir=1){
      columns.forEach((name,j)=>table.tHead.rows[0].cells[j+1].firstChild.nodeValue=(name||wsT("(ẩn danh)"))+(sortIndex===j?(dir>0?" ↑":" ↓"):""));
      visible=list;
      const keep=new Set(list);
      for(const i of selected)if(!keep.has(i))selected.delete(i);
      if(!keep.has(anchor))anchor=-1;
      root.scrollTop=0;render();
      refresh();
      message(wsT("Hiển thị ")+list.length+"/"+ids.length+wsT(" dòng · Chuột phải tiêu đề để đặt lại"));
    }
    body.onclick=e=>{
      const cell=e.target.closest("td");if(!cell)return;
      table.focus({preventScroll:true});
      const i=Number(cell.parentNode.dataset.index);
      column=Math.max(0,cell.cellIndex-1);
      if(!e.ctrlKey)selected.clear();
      if(e.shiftKey&&anchor>=0){
        const a=visible.indexOf(anchor),b=visible.indexOf(i);
        for(let n=Math.min(a,b);n<=Math.max(a,b);n++)selected.add(visible[n]);
      }else{
        if(selected.has(i))selected.delete(i);else selected.add(i);
        anchor=i;
      }
      refresh();
    };
    const picked=()=>visible.filter(i=>selected.has(i)).map(i=>rows[i]);
    async function output(action){
      const box=document.createElement("div");box.className="result-options";
      const scope=document.createElement("select"),format=document.createElement("select");
      const groups=[picked(),visible.map(i=>rows[i]),original];
      [wsT("Dòng đã chọn"),wsT("Dòng đang hiển thị"),wsT("Kết quả gốc đã tải")].forEach((name,i)=>{
        const opt=new Option(name+" ("+groups[i].length+")",i);
        opt.disabled=!groups[i].length;scope.add(opt);
      });
      scope.selectedIndex=groups.findIndex(group=>group.length);
      for(const kind of ["tsv","csv","json","xml"])format.add(new Option(kind==="tsv"?"TSV · Excel":kind.toUpperCase(),kind));
      box.append(wsT("Phạm vi"),scope);
      if(action!=="print")box.append(wsT("Định dạng"),format);
      const label=document.createElement("label"),headers=document.createElement("input");
      headers.type="checkbox";headers.checked=true;
      label.append(headers,wsT(" Kèm tên cột"));box.append(label);
      const hideHashes=document.createElement("input");
      if(action==="phone"&&columns.some(k=>/hash/i.test(k))){
        hideHashes.type="checkbox";
        const option=document.createElement("label");
        option.append(hideHashes,wsT(" Che dữ liệu các cột hash"));
        box.append(option);
      }
      box.append((cut?wsT("Đã chạm giới hạn truy vấn. "):"")+wsT("Chỉ gồm bộ kết quả hoặc trang đã tải. Không chạy lại truy vấn."));
      const title={phone:wsT("PhoneLink · Xem trước"),copy:wsT("Sao chép"),export:wsT("Xuất file"),print:wsT("In")}[action];
      if(await ask(title,box,[["cancel",wsT("Hủy")],["ok",title,true]])!=="ok"||!table.isConnected)return;
      const data=groups[scope.selectedIndex],kind=format.value;
      if(action==="print")return printRows(headers.checked?columns:null,data);
      if(action==="phone"){
        const safe=window.PhoneDev.table(columns,data,hideHashes.checked);
        return window.devShare.send("Database · "+data.length+wsT(" dòng · ")+kind.toUpperCase(),serialize(kind,columns,safe,headers.checked),false,true);
      }
      const result=serialize(kind,columns,data,headers.checked);
      if(action==="export")return CM.save(kind,(["tsv","csv"].includes(kind)?"\uFEFF":"")+result);
      await CM.copy(result);message(wsT("Đã sao chép ")+data.length+wsT(" dòng"));
    }
    for(const action of ["copy","export","print","phone"])el(action).onclick=()=>output(action).catch(CM.error);
    el("output").hidden=!rows.length;
    function compare(a,b){
      if(a===b)return 0;
      if(a===null||b===null)return a===null?-1:1;
      const x=text(a),y=text(b);
      if(/^[+-]?\d+$/.test(x)&&/^[+-]?\d+$/.test(y))return Number(BigInt(x)-BigInt(y));
      if(x.trim()&&y.trim()&&Number.isFinite(+x)&&Number.isFinite(+y))return +x-+y;
      return collator.compare(x,y);
    }
    async function find(j){
      const box=document.createElement("div");box.className="result-options";
      const query=document.createElement("input"),replacement=document.createElement("input");
      box.append(wsT("Tìm trong ")+columns[j],query,wsT("Thay bằng"),replacement,wsT("Chỉ thay trên các dòng đang hiển thị. Bản tạm mất khi chuyển tab. Không ghi vào database."));
      const choice=await ask(wsT("Tìm và thay thế"),box,[["cancel",wsT("Hủy")],["find",wsT("Tìm")],["replace",wsT("Thay tất cả"),true]]);
      const q=query.value;
      if(!q||!table.isConnected)return;
      const found=visible.filter(i=>rows[i][j]!=null&&text(rows[i][j]).includes(q));
      if(choice==="find")return show(found);
      if(choice!=="replace")return;
      for(const i of found){
        rows[i]=rows[i].slice();
        rows[i][j]=text(rows[i][j]).replaceAll(q,()=>replacement.value);

      }
      changed ||= !!found.length;render();refresh();message(wsT("Đã thay trên bản tạm · ")+found.length+wsT(" dòng"));
    }
    async function filter(j,initial=""){
      const q=await input(wsT("Lọc ")+columns[j]+wsT(" chứa"),initial);
      if(q!==undefined)show(ids.filter(i=>text(rows[i][j]).toLowerCase().includes(q.toLowerCase())));
    }
    function reset(){
      if(changed){
        rows=original.slice();changed=false;
        render();
      }
      show(ids.slice());
    }
    CM.bind(table,e=>{
      const cell=e.target.closest("td,th");if(!cell)return;
      const j=Math.max(0,cell.cellIndex-1),name=columns[j]||wsT("Cột ")+(j+1);
      column=j;
      const i=cell.tagName==="TD"?Number(cell.parentNode.dataset.index):visible.find(n=>selected.has(n))??visible[0];
      const row=rows[i],value=row?.[j],raw=row?text(value):"";
      const sort=dir=>show(visible.slice().sort((a,b)=>dir*compare(rows[a][j],rows[b][j])),j,dir);
      const operators=source=>["=","<>",">","<"].map(op=>["search",name+" "+op+" "+(source==="cell"?raw.slice(0,48):"…"),async()=>{
        const v=source==="cell"?value:source==="clipboard"?await navigator.clipboard.readText():await input(name+" "+op);
        if(v===undefined)return;
        show(ids.filter(n=>{
          const a=rows[n][j],equal=a===null||v===null?a===v:text(a)===text(v);
          if(op==="="||op==="<>")return op==="="?equal:!equal;
          return a!==null&&v!==null&&(op===">"?compare(a,v)>0:compare(a,v)<0);
        }));
      }]);
      return [name,[
        ...(actions&&row?actions(original[i],j):[]),
        ...(server?[["database",wsT("Lọc / sắp xếp trên server…"),()=>server(name,row?value:undefined)],null]:[]),
        ["up",server?wsT("Trang này · ASC"):wsT("Sắp xếp tăng · ASC"),()=>sort(1)],["down",server?wsT("Trang này · DESC"):wsT("Sắp xếp giảm · DESC"),()=>sort(-1)],
        ["search",wsT("Tìm và thay thế"),()=>find(j),false,"Ctrl+F"],
        ["search",server?wsT("Lọc trong trang"):wsT("Lọc theo giá trị"),()=>filter(j,raw),false,"Ctrl+F11"],null,
        ["grid",wsT("Giá trị ô · ")+raw.slice(0,32),operators("cell"),!row],
        ["settings",wsT("Nhập giá trị"),operators("custom")],["copy",wsT("Clipboard"),operators("clipboard")],
        ["restart",wsT("Bỏ lọc và sắp xếp"),()=>show(ids.slice())],
        ...(changed?[["restart",wsT("Khôi phục dữ liệu gốc"),reset]]:[]),null,
        ["copy",wsT("Sao chép ô"),()=>CM.copy(raw),!row],
        ["copy",wsT("Sao chép dòng"),()=>CM.copy(serialize("tsv",columns,[row],false)),!row],
        ["copy",wsT("Sao chép dòng kèm tên cột"),()=>CM.copy(serialize("tsv",columns,[row])),!row],
        ["logs",wsT("Xem JSON"),()=>jsonView(value),!row],
        ["phone",wsT("Gửi qua PhoneLink…"),()=>output("phone")],["copy",wsT("Sao chép…"),()=>output("copy")],["down",wsT("Xuất file…"),()=>output("export")],["panel",wsT("In…"),()=>output("print")]
      ]];
    });
    table.onkeydown=e=>{
      if(!e.ctrlKey)return;
      const key=e.key.toLowerCase();
      if(!["a","c","f","f11"].includes(key))return;
      e.preventDefault();e.stopPropagation();
      if(key==="a"){visible.forEach(i=>selected.add(i));refresh();}
      if(key==="c"&&selected.size)CM.copy(serialize("tsv",columns,picked())).catch(CM.error);
      if(key==="f")find(column).catch(CM.error);
      if(key==="f11")filter(column).catch(CM.error);
    };
    render();refresh();
  }
  window.DbResults={attach,serialize};
})();
