// Browser loopback only. Generate our own Annex B frames without a camera or a phone.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const root=path.join(__dirname,'..'),profile=fs.mkdtempSync(path.join(root,'src-tauri','target','phonelink-test-'));
console.log(profile);
async function test(){
  const wait=n=>new Promise(r=>setTimeout(r,n));
  const check=(x,m)=>{if(!x)throw Error(m)};
  const report=msg=>fetch("/result",{method:"POST",body:msg});
  try{
    let fail=null,queue=[],count=0,switched=false,drawn=0;
    const draw=ctx.drawImage.bind(ctx);ctx.drawImage=(...args)=>{draw(...args);drawn++};
    const actions=[];
    window.__TAURI__={core:{invoke:async(_,args)=>{
      actions.push(args.action);
      if(args.action==="jpeg")switched=true;
      if(args.action!=="read")return;
      return queue.shift()||new ArrayBuffer(0);
    }}};
    let grant=0;
    function packet(data,kind){
      if(grant){const b=new Uint8Array(12+data.length);b.set([2,0,0,128,6,0,kind,3,123,0,grant,0]);b.set(data,12);return b.buffer}
      const bytes=new Uint8Array(8+data.length);
      bytes[3]=128;bytes[4]=6;bytes[6]=kind;bytes.set(data,8);return bytes.buffer;
    }
    const source=document.createElement('canvas'),brush=source.getContext('2d');
    async function run(width,height,n,color){
      const prior=drawn;
      source.width=width;source.height=height;
      const enc=new VideoEncoder({error:e=>fail=e,output(chunk){
        const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);
        queue.push(packet(data,chunk.type==="key"?1:2));count++;
      }});
      enc.configure({codec:width===1920?"avc1.420028":"avc1.42001f",width,height,bitrate:2400000,framerate:30,latencyMode:"realtime",avc:{format:"annexb"}});
      for(let i=0;i<n;i++){
        brush.fillStyle=color;brush.fillRect(0,0,width,height);
        brush.fillStyle="white";brush.fillRect(i*5,30,14,50);
        const frame=new VideoFrame(source,{timestamp:i*33333});
        enc.encode(frame,{keyFrame:i%30===0});frame.close();
        await wait(33);if(fail)throw fail;
        for(let step=0;step<50&&enc.encodeQueueSize>2;step++)await wait(10);
      }
      await enc.flush();enc.close();
      for(let i=0;i<60&&(queue.length||canvas.width!==width||timings.size);i++)await wait(20);
      check(drawn===prior+n,"painted "+(drawn-prior)+" of "+n+" encoded "+count+" drops "+drops+" jpeg "+switched+" queue "+queue.length+" pending "+timings.size);
      const rgb=ctx.getImageData(20,10,1,1).data;
      check(canvas.width===width&&canvas.height===height&&!canvas.hidden&&!switched&&rgb[color==="red"?0:2]>190,"decode "+width+" "+rgb+" "+$("stats").textContent);
    }
    check(typeof VideoEncoder!=="undefined"&&typeof VideoDecoder!=="undefined","missing WebCodecs");
    poll();
    await run(1280,720,60,"red");
    const stats=$("stats").textContent;
    check(actions.includes("avc")&&stats.includes("FPS")&&count===60,`negotiation or timing: ${stats} count ${count} drawn ${drawn} actions ${actions.slice(0,5)}`);
    check(control.disabled,"view only");
    grant=7;
    await run(720,1280,6,"blue");
    check(!enabled&&!control.disabled&&epoch===7,"grant requires click");
    control.click();
    const box=canvas.getBoundingClientRect(),event={clientX:box.left+box.width/2,clientY:box.top+box.height/2,button:0,isPrimary:true,pointerId:9};
    canvas.setPointerCapture=()=>{};
    canvas.onpointerdown(event);canvas.onpointerup(event);
    check(actions.some(x=>x.startsWith("gesture:[7,")),"HD gesture missing");
    grant=8;
    await run(1920,1080,6,"red");
    check(!enabled&&epoch===8&&actions.includes("cancel"),"rotation");
    grant=0;
    await run(720,1280,6,"blue");
    check(control.disabled&&!enabled,"revoke");
    queue.push(packet(new Uint8Array([1,2,3]),1));await wait(200);
    check(switched,"no JPEG fallback");
    const jpg=atob(source.toDataURL("image/jpeg").split(",")[1]),data=new Uint8Array(8+jpg.length);
    for(let i=0;i<jpg.length;i++)data[8+i]=jpg.charCodeAt(i);
    queue.push(data.buffer);await wait(300);
    check(!canvas.hidden&&ctx.getImageData(20,10,1,1).data[2]>190,"JPEG fallback failed");
    stop();check(canvas.hidden&&!decoder&&actions.includes("stop"),"stop failed");
    await report("PASS "+stats+" | "+drawn+" draws including JPEG, 1080p, HD gesture, rotate, revoke, invalid SPS, JPEG, stop");
  }catch(e){await report("FAIL "+e+" "+e.stack)}
}
const html=fs.readFileSync(path.join(root,"ui/screen.html"),"utf8").replace(/poll\(\);\s*<\/script>/,()=>"("+test+")();</script><img hidden src='/hold'>");
let release,result='';
const server=http.createServer((req,res)=>{
  if(['/core/i18n.js','/locales/vi.js','/locales/en.js','/locales/zh.js','/locales/ja.js','/app.css','/appearance.css'].includes(req.url)){
    res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript; charset=utf-8':'text/css');
    return res.end(fs.readFileSync(path.join(root,'ui',req.url)));
  }
  if(req.url==='/hold'){release=()=>res.end();setTimeout(release,26000).unref();return}
  if(req.url==='/result'){req.on('data',b=>result+=b);req.on('end',()=>{res.end();release?.()});return}
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
  res.writeHead(404);res.end();
});
server.listen(0,'127.0.0.1',()=>{
 const child=cp.spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless','--no-first-run','--disable-background-networking','--user-data-dir='+path.join(profile,'avc'),'--window-size=414,740','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],
  {windowsHide:true,stdio:'ignore',timeout:65000});
 child.on('exit',()=>{console.log(result||"No result");if(!result.startsWith('PASS'))process.exitCode=1;server.close()});
});