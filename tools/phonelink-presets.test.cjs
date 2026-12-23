// Synthetic desktop frames only. No window capture, remote control or network access.
const {check}=require("./project-scan.test.cjs");
async function presets(){
  try{
    const results=[];
    for(const [height,fps] of [[360,15],[720,15],[720,30],[1080,30],[1080,60]]){
      const width=height*16/9;
      const codec=height===1080?(fps===60?"avc1.42002a":"avc1.420028"):"avc1.42001f";
      const config={codec,width,height,framerate:fps,bitrate:height===1080?6000000:2000000,
        latencyMode:"realtime",avc:{format:"annexb"}};
      if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error("Unsupported "+codec);
      const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;
      const ctx=canvas.getContext("2d");
      let failure,decoded=0,previous=-1;
      const error=e=>{failure=e};
      const decoder=new VideoDecoder({error,output(frame){
        try{
          if(frame.displayWidth!==width||frame.displayHeight!==height||frame.timestamp<=previous)error(Error("frame order or dimensions"));
          previous=frame.timestamp;decoded++;
        }finally{frame.close()}
      }});
      decoder.configure({codec,optimizeForLatency:true});
      const encoder=new VideoEncoder({error,output(chunk){decoder.decode(chunk)}});
      encoder.configure(config);
      try{
        for(let i=0;i<fps;i++){
          ctx.fillStyle="#171c24";ctx.fillRect(0,0,width,height);
          ctx.fillStyle="#ffba82";ctx.font="20px sans-serif";
          ctx.fillText("WorkSpace · "+height+"p / "+fps+" fps",24,40);
          ctx.fillRect(25+i*4,60,36,40);
          const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/fps)});
          encoder.encode(frame,{keyFrame:i===0});frame.close();
          if(i%4===3)await encoder.flush();
          if(failure)throw failure;
        }
        await encoder.flush();await decoder.flush();
        if(failure||decoded!==fps)throw failure||Error("decoded "+decoded+"/"+fps);
        results.push(height+"p "+decoded+"/"+fps);
      }finally{
        if(encoder.state!=="closed")encoder.close();
        if(decoder.state!=="closed")decoder.close();
      }
    }
    document.body.textContent="PASS synthetic AVC "+results.join(", ");
  }catch(e){document.body.textContent="FAIL "+e}
}
check(960,720,presets,"vi").catch(e=>{console.error(e);process.exitCode=1});
