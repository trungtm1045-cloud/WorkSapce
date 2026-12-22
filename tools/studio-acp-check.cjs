// No prompt. Compare normal ACP with a fresh data directory without copying credentials.
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
const {createInterface}=require('node:readline');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ws-acp-'));
async function probe(separate){
 const args=['acp','--stdio','--disable-telemetry','--include-default-customizations=false'];
 if(separate)args.push('--app-data-dir','workspace-studio-probe-b');
 const env={...process.env};
 for(const k of Object.keys(env))if(/API_KEY|TOKEN|SECRET|PASSWORD|GOOGLE_APPLICATION_CREDENTIALS/i.test(k))delete env[k];
 const proc=spawn(path.join(process.env.LOCALAPPDATA,'agy','bin','agy.exe'),args,{env,cwd:dir,windowsHide:true,stdio:['pipe','pipe','ignore']});
 const lines=createInterface({input:proc.stdout});
 const send=(id,method,params)=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
 const timer=setTimeout(()=>proc.kill(),20000);
 proc.stdin.on('error',()=>{});
 try{
 send(1,'initialize',{protocolVersion:1,clientCapabilities:{},clientInfo:{name:'workspace_probe',version:'1'}});
 for await(const raw of lines){
   let m;try{m=JSON.parse(raw)}catch{continue}
   if(m.method&&m.id!=null)return 'request blocked';
   if(m.id===1&&m.result)send(2,'session/new',{cwd:dir,mcpServers:[]});
   if(m.id===2)return m.result?.sessionId?'session ready':m.error?.code===-32000||/sign in|login|authenticat|credentials/i.test(m.error?.message)?'auth required':'error '+m.error?.code;
 }
 return 'no session';
 }finally{clearTimeout(timer);proc.stdin.end();setTimeout(()=>proc.kill(),700).unref()}
}
(async()=>{for(const isolated of [false,true])console.log(isolated?'isolated':'normal',await probe(isolated))})()
