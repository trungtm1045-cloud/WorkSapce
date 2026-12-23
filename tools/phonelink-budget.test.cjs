const {check}=require("./project-scan.test.cjs");
async function scenario(){
  try{
    const ok=(v,m)=>{if(!v)throw Error(m)};
    const sample=window.phoneStreamBudget();
    let v={id:"123",sent:0,bytes:0,dropped:0,writeMs:0,quality:0},time=0;
    const step=(rtt,drop=0,write=100,idle=false)=>{
      time+=1000;v.sent+=30;v.bytes+=500000;v.writeMs+=write;v.dropped+=drop;
      return sample(v,rtt,time,idle);
    };
    ok(step(30).level===3,"balanced");
    const normal=step(30);ok(normal.fps===30&&normal.mbps===4,"counters");
    step(30);step(30);ok(step(30).level===4,"stable upgrade");
    ok(step(30,10).level===3,"drop");
    ok(step(30,0,900).level===2,"backpressure");
    ok(step(160).level===1,"high RTT");
    for(let i=0;i<8;i++)ok(step(20,0,20,true).level===1,"idle");
    const el=k=>document.getElementById("pl-"+k),wait=ms=>new Promise(r=>setTimeout(r,ms));
    // Stress the adaptive controller for 300 one-second windows.
    for(let i=0;i<300;i++){
      const r=step(i%51<5?135:30,i%11===0?6:0,i%7===0?910:90);
      ok(r.level>=1&&r.level<=5&&Number.isFinite(r.mbps),"bounded level");
    }
    const encode=[],original=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(cb,...args){
      const at=performance.now();
      return original.call(this,b=>{encode.push(performance.now()-at);cb(b)},...args);
    };
    let bytes=0,count=0,source,stream;
    source=document.createElement("canvas");source.width=1280;source.height=720;
    const ctx=source.getContext("2d");
    function draw(i){
      ctx.fillStyle="#222";ctx.fillRect(0,0,1280,720);
      ctx.font="18px monospace";ctx.fillStyle="white";
      for(let j=0;j<25;j++)ctx.fillText("Project • build status "+(j+i)+" • line "+j,20,30+j*26);
    }
    Object.defineProperty(navigator.mediaDevices,"getDisplayMedia",{configurable:true,value:async()=>{
      stream=source.captureStream(30);draw(0);return stream;
    }});
    const view=phoneDesktop({active:()=>true,el,toast:()=>{},request:async(a,data)=>{
      if(a==="desktop_frame"){count++;bytes+=atob(data.split(":")[1]).length}return true;
    }});
    view.draw({desktop:{id:"a".repeat(32),ready:true,quality:3,seconds:0},android:{name:"demo"}});
    await el("desktop-allow").onclick();
    const measure=async()=>{const before=count,b=bytes,start=performance.now();await wait(2300);
      const ms=performance.now()-start;return {fps:+((count-before)*1000/ms).toFixed(1),mbps:+((bytes-b)*.008/ms).toFixed(2)}};
    await wait(1300);const idle=await measure();let i=1;
    const timer=setInterval(()=>draw(++i),35);const moving=await measure();clearInterval(timer);
    view.stop();ok(stream.getTracks()[0].readyState==="ended","release track");
    ok(idle.fps>0&&idle.fps<=6&&moving.fps>idle.fps,"cadence "+JSON.stringify({idle,moving}));
    encode.sort((a,b)=>a-b);
    const percentile=x=>+encode[Math.ceil(x*encode.length)-1].toFixed(1);
    document.body.textContent="PASS synthetic JPEG 720p30 "+JSON.stringify({idle,moving,samples:encode.length,encodeMsP50:percentile(.5),encodeMsP95:percentile(.95)});
  }catch(e){document.body.textContent="FAIL "+e.stack}
}
check(1280,800,scenario,"vi").catch(e=>{console.error(e);process.exitCode=1});
