// Synthetic viewer benchmark, no network beyond a temporary loopback HTTP server.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const root=path.join(__dirname,'..'),profile=fs.mkdtempSync(path.join(root,'src-tauri','target','phonelink-test-'));
console.log(profile);
function fixture(){
  const source=document.createElement("canvas");source.width=540;source.height=960;
  const paint=source.getContext("2d"),frames=[];
  for(let k=0;k<8;k++){
    paint.fillStyle="#122637";paint.fillRect(0,0,540,960);
    paint.fillStyle="#65dec4";paint.font="24px sans-serif";
    for(let y=0;y<32;y++)paint.fillText("PhoneLink   /   "+k+"   Test "+y,30,y*32-k*4);
    const jpg=atob(source.toDataURL("image/jpeg",.65).split(",")[1]);
    const b=new Uint8Array(jpg.length+8);
    for(let i=0;i<jpg.length;i++)b[i+8]=jpg.charCodeAt(i);
    frames.push(b.buffer);
  }
  let last=0,i=0;
  window.__TAURI__={core:{invoke:async()=>{
    const now=performance.now();
    if(now-last<120)return new ArrayBuffer(0);
    last=now;return frames[i++%8];
  }}};
}
const html=fs.readFileSync(path.join(root,'ui','screen.html'),'utf8')
  .replace(/poll\(\);\s*<\/script>/,()=> '('+fixture+')();poll();</script><img hidden src="/hold">');
const server=http.createServer((req,res)=>{
  if(req.url==='/hold')return setTimeout(()=>res.end(),14000);
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
  if(['/app.css','/appearance.css'].includes(req.url)){
    res.setHeader('Content-Type','text/css');return res.end(fs.readFileSync(path.join(root,'ui',req.url)));
  }
  res.writeHead(404);res.end();
});
server.listen(0,'127.0.0.1',()=>{
 const chrome=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless','--enable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+path.join(profile,'screen'),'--window-size=414,740','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],
  {windowsHide:true,stdio:['ignore','pipe','ignore'],timeout:30000});
 let out='';chrome.stdout.on('data',x=>out+=x);
 chrome.on('exit',()=>{
   const stats=out.match(/id="stats"[^>]*>([^<]+)/)?.[1];
   console.log(stats);if(!stats?.includes('FPS'))process.exitCode=1;
   server.close();
 });
 const ps=`
 Start-Sleep -Seconds 2
 $gpu=Get-CimInstance Win32_Process -Filter "ParentProcessId=${chrome.pid}" | Where-Object {$_.CommandLine -match '--type=gpu-process'} | Select-Object -First 1
 if(!$gpu){throw 'No GPU process'}
 $samples=foreach($i in 1..8){
   $usage=Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine | Where-Object {$_.Name -like "pid_$($gpu.ProcessId)_*"} | Measure-Object -Property UtilizationPercentage -Maximum
   if($usage.Count){$usage.Maximum}
   Start-Sleep -Milliseconds 850
 }
 $samples | Measure-Object -Maximum -Average | Select-Object Count,Average,Maximum
 `;
 cp.execFile('powershell.exe',['-NoProfile','-Command',ps],{windowsHide:true},(e,out,err)=>console.log(out,err));
});
