// Run the built-in demo in a temporary Chrome profile. No real folders are scanned.
const fs=require("node:fs"),path=require("node:path"),{pathToFileURL}=require("node:url");
const {spawnSync}=require("node:child_process");
async function run(){
  const wait=()=>new Promise(resolve=>setTimeout(resolve,200));
  const ok=(condition,message)=>{if(!condition)throw Error(message)};
  const find=s=>document.querySelector(s);
  const open=async()=>{find("#pick").click();await wait()};
  const apply=()=>find('#dialog-actions [data-choice="apply"]');
  try{
    await wait();
    const panel=find("#inspector"),split=find("#inspect-split"),fold=find("#inspect-fold");
    const table=find("#table-wrap"),start=panel.offsetHeight,available=table.offsetHeight;
    ok(start>100&&available>0&&split.offsetHeight>0&&!find("#projects-panel .panel-foot"),"initial layout");
    fold.click();await Promise.resolve();
    ok(panel.offsetHeight<80&&table.offsetHeight>available&&!split.offsetHeight,"collapse");
    find(".port-edit").click();await wait();
    ok(find("#inspect-process").offsetHeight>0&&panel.offsetHeight===start,"port opens inspector");
    const key=key=>split.dispatchEvent(new KeyboardEvent("keydown",{key,cancelable:true}));
    key("ArrowUp");
    ok(panel.offsetHeight>start&&table.offsetHeight<available,"resize");
    const resized=panel.offsetHeight;
    fold.click();await Promise.resolve();fold.click();await Promise.resolve();
    ok(panel.offsetHeight===resized,"restore height");
    key("End");
    ok(table.offsetHeight>=75&&document.documentElement.scrollHeight<=innerHeight,"keep projects visible");
    split.dispatchEvent(new MouseEvent("dblclick"));
    ok(panel.offsetHeight===start,"reset height");
    find("#expand").click();await Promise.resolve();
    ok(!table.offsetHeight&&!split.offsetHeight&&panel.offsetHeight>start,"maximize");
    fold.click();await Promise.resolve();
    ok(table.offsetHeight>available,"collapse from maximized");
    fold.click();await Promise.resolve();
    await open();
    const [all,existing]=document.querySelectorAll(".scan-controls input");
    const rows=[...document.querySelectorAll(".scan-item input")];
    ok(rows.length===6&&all.checked&&existing.checked,"initial selection");
    const center=el=>{const r=el.getBoundingClientRect();return r.y+r.height/2};
    for(const input of rows){
      ok(Math.abs(center(input)-center(input.parentElement.querySelector("b")))<2,"alignment");
    }
    rows[0].click();
    ok(existing.indeterminate&&all.indeterminate&&!rows[0].checked,"individual");
    existing.click();existing.click();
    ok(rows.every((row,i)=>row.checked===(i===5))&&apply().textContent==="Thêm 1","existing only");
    const hide=find(".scan-controls button");
    hide.click();
    ok(!rows[0].offsetWidth&&rows[5].offsetWidth,"hide");
    hide.click();
    ok(rows[0].offsetWidth&&!rows[0].checked,"show preserves selection");
    all.click();all.click();
    ok(apply().disabled&&rows.every(row=>!row.checked),"clear all");
    all.click();
    ok(apply().textContent==="Thêm 1 · Cập nhật 5","select all");
    const closed=new Promise(resolve=>find("#dialog").addEventListener("close",resolve,{once:true}));
    existing.click();apply().click();await closed;await wait();
    ok(!find("#pick").disabled,"scan still busy after close");
    await open();
    ok(find("#dialog").open&&apply().textContent==="Cập nhật 6","rescan "+apply()?.textContent);
    find(".scan-controls label:nth-child(2) input").click();
    ok(apply().disabled,"unselect all existing");
    document.body.textContent="PASS projects and inspector "+innerWidth+"x"+innerHeight;
  }catch(e){document.body.textContent="FAIL "+e.message}
}
const ui=path.resolve(__dirname,"../ui");
const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"workspace-scan-"));
try{
  const file=path.join(dir,"test.html");
  const html=fs.readFileSync(path.join(ui,"index.html"),"utf8")
    .replace("<head>",'<head><base href="'+pathToFileURL(ui).href+'/">')
    .replace("</body>",'<script>window.addEventListener("load",'+run.toString()+')</script></body>');
  fs.writeFileSync(file,html);
  for(const size of ["1000,720","1680,1050"]){
  const result=spawnSync(process.env.CHROME_PATH||"C:/Program Files/Google/Chrome/Application/chrome.exe",
    ["--headless","--disable-background-networking","--disable-gpu","--no-first-run","--user-data-dir="+path.join(dir,"profile"),
      "--window-size="+size,"--virtual-time-budget=4000","--dump-dom",pathToFileURL(file).href],
    {windowsHide:true,encoding:"utf8",timeout:30000,maxBuffer:4000000});
  const message=result.stdout?.match(/<body[^>]*>((?:PASS|FAIL)[^<]*)/i)?.[1];
  if(!message?.startsWith("PASS"))throw Error(message||result.error||result.stderr?.slice(-300)||"Missing test result");
  console.log(message);
  }
}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3})}
