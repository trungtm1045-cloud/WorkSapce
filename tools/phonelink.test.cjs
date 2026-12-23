// Run with Node on Windows with Chrome installed. Uses a disposable profile.
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),{spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),target=path.join(root,'src-tauri/target');
fs.mkdirSync(target,{recursive:true});
const dir=fs.mkdtempSync(path.join(target,'phonelink-test-'));
function checkPage(html,name,width){
 const file=path.join(dir,name+'.html');
 // These desktop assertions check Vietnamese labels, independent of the host OS locale.
 if(!name.startsWith("phone"))html=html.replace("<script",'<script>localStorage.setItem("workspace.language","vi")</script><script');
 fs.writeFileSync(file,html);
 const child=spawnSync(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless','--no-first-run','--disable-background-networking','--disable-gpu','--user-data-dir='+path.join(dir,name),'--window-size='+width+',720','--virtual-time-budget=54000','--dump-dom',pathToFileURL(file).href+(name.startsWith('phone')?'#test-local-qr':'')],{windowsHide:true,encoding:'utf8',timeout:30000,maxBuffer:4000000});
 const result=child.stdout?.match(/<body[^>]*>([\s\S]{0,1300})/i)?.[1];
 if(!result?.startsWith('PASS')) throw Error(name+': '+(result||child.error||child.stderr?.slice(-300)));
 console.log(name,result.split('<')[0]);
}
async function developer(){
 const $=id=>document.getElementById(id),tick=(n=80)=>new Promise(r=>setTimeout(r,n)),ok=(v,k)=>{if(!v)throw Error(k);log.push(k)},log=[];
 try{
 await tick(600);
 for(const page of ["database","api"]){
   document.querySelector('[data-page="'+page+'"]').click();
   for(let n=0;n<50&&$("page-"+page).hidden;n++)await tick();
 }
 const d=window.PhoneDev;
 ok(!!window.devShare&&!!$('inspect-phone').onclick===false&&!!$('api-phone').onclick,'init');
 const raw='{"safe":"Xin chào","X-Api-Key":"bad","child":{"refreshToken":"bad","password":"bad"}}';
 ok(!d.redact(raw).includes('bad')&&d.redact(raw).includes('Xin chào'),'JSON');
 ok(!d.redact('Authorization: Bearer bad\nSet-Cookie: id=bad; secure\npassword=bad\nx-api-key: bad').includes('bad'),'headers');
 ok(!d.redact('postgres://user:bad@server/db').includes('bad'),'credentials');
 ok(!d.redact('pass=bad').includes('bad'),'pass field');
 ok(!d.cleanUrl('https://example.org/?data=eyJabc.fake.signature','127.0.0.1').search,'JWT query');
 ok(!d.table(['auth','salt','pass'],[['bad','bad','bad']]).flat().includes('bad'),'sensitive columns');
 ok(!d.redact("key: hiddenKey\npin: hiddenPin").includes("hidden"),"plain key and PIN");
 ok(!d.table(["hash"],[["hidden"]],true).flat().includes("hidden"),"optional hash");
 const rows=[['first','bad'],['second','bad']];
 const safe=d.table(['name','access_token'],rows);
 for(const type of ['json','csv','tsv','xml'])ok(!DbResults.serialize(type,['name','access_token'],safe,false).includes('bad'),type);
 ok(rows[0][1]==='bad','original');
 const ip='192.168.1.10';
 ok(d.cleanUrl('https://localhost:7019/swagger?apiKey=bad&ok=42#token',ip).href==='https://192.168.1.10:7019/swagger?ok=42','URL');
 for(const bad of ['javascript:alert(1)','file:///a','https://a:b@host/']){let rejected=false;try{d.cleanUrl(bad,ip)}catch{rejected=true}ok(rejected,'reject')}
 let action="url",confirm=true,last=null,port,preview;
 const mock={approved:true,online:true,session:"sid",android:{text:true,files:true,ip,name:"Phone"}};
 const dev=d.setup({call:async(cmd,{action,value})=>{
   if(action==="status")return mock;
   if(action==="dev_port"){port=value;return true}
   last={action,...JSON.parse(value)};return true;
 },toast:()=>{},defaultsFor:async()=>({routes:["/swagger"],tls:[7019]}),portOf:p=>p.port,
 ask:async(title,box)=>{
    if(box.querySelector?.("select")){box.querySelectorAll('select')[1].value='/swagger/index.html';return action}
    preview=box.querySelector?.("textarea")?.value;return confirm?'yes':'cancel';
 }});
 let p={name:"BFF",id:1,path:"D:/project",port:7019,st:"running"};
 await dev.project(p);ok(port==='7019'&&last.web&&last.text==='https://192.168.1.10:7019/swagger/index.html','Swagger');
 await dev.send("Test","https://example.org/path?ref=opaque",true);
 ok(last.text==="https://example.org/path","query removed by default");
 last=null;confirm=false;await dev.send('API',raw);ok(!last&&!preview.includes('bad'),'cancel');
 confirm=true;action='files';await dev.project(p);ok(last.action==='dev_files','APK');
 action='watch';await dev.project(p);dev.build(p,"Build succeeded token=bad");ok(last.action==='dev_event'&&!last.text.includes('bad'),'build');
 last=null;await dev.project(p);dev.build(p,"Build failed");ok(!last,'unwatch');
 mock.online=false;let rejected=false;try{await dev.send("test","x")}catch{rejected=true}ok(rejected,'offline');
 mock.online=true;mock.android.text=false;rejected=false;try{await dev.send("test","x")}catch{rejected=true}ok(rejected,'permission');
 mock.android.text=true;window.devShare.send=dev.send;
 const t=document.createElement('table');t.innerHTML='<thead><tr><th>#</th><th>name</th><th>token</th></tr></thead><tbody><tr><td>1</td><td>first</td><td>bad</td></tr><tr><td>2</td><td>second</td><td>bad</td></tr></tbody>';
 document.body.append(t);DbResults.attach(t,['name','token'],rows,false,{ask:async()=> 'ok',message:()=>{}});
 t.tBodies[0].rows[0].cells[1].click();$('ex-phone').click();await tick();
 ok(last?.text.includes('first')&&!last.text.includes("bad")&&!last.text.includes("second"),'DB selection');
 $('api-base').value="http://localhost:8080";$('api-path').value="/users?token=bad";$('api-phone').click();await tick();
 document.querySelector('#dialog-actions [data-choice=url]').click();document.getElementById('dialog').dispatchEvent(new Event('close'));await tick(100);
 ok(last?.text==='http://192.168.1.10:8080/users','API button '+last.text+' '+document.querySelector('#dialog').returnValue+' '+document.getElementById('toasts')?.textContent);
 $('notes').hidden=false;$('note-title').value="Note test";$('note-body').innerText="password=bad";
 $('note-body').dispatchEvent(new MouseEvent("contextmenu",{bubbles:true,cancelable:true,clientX:20,clientY:40}));
 Array.from(document.querySelectorAll('#context-menu button')).find(x=>x.textContent.includes('PhoneLink')).click();await tick();
 ok(last?.text.includes("Note test")&&!last.text.includes('bad'),'note');
 document.body.textContent='PASS '+log.join(', ');
 }catch(e){document.body.textContent='FAIL '+log.join(',')+' '+e.stack}
}
async function desktop(){
 const $=id=>document.getElementById('pl-'+id),tick=(ms=80)=>new Promise(resolve=>setTimeout(resolve,ms));
 const log=[],ok=(b,n)=>{if(!b)throw Error(n);log.push(n)};
 try{
 await tick(400);
 window.inbox={paths:["C:/Tài liệu/biên bản & số 1.pdf","C:/Ảnh"],qr:false};
 await window.quick();await tick();
 ok($('stage-send').disabled&&$('stage-list').childElementCount===2&&!window.dropped,"cold");
 window.inbox={paths:["C:/Ảnh","C:/file3"]};
 await window.quick();await tick();
 ok($('stage-list').childElementCount===3,'warm');
 $('stage-list').lastElementChild.querySelector("button").click();await tick();
 ok($('stage-list').childElementCount===2,'remove staged');
 $('shell-toggle').click();await tick();ok(window.shellMode==="on","enable menu");
 $('shell-toggle').click();await tick();ok(window.shellMode==="off","disable menu");
 const nav=document.querySelector('[data-page="phonelink"]');nav.click();await tick();
 ok(!document.getElementById('page-phonelink').hidden,'nav');
 ok($('ip').value==='192.168.1.10','ip');
 ok($('vpn-ip').options.length===2&&$('vpn-ip').options[1].text.includes("Private VPN")&&$('vpn').disabled,'VPN manual');
 $('vpn-ip').value='100.64.2.3';$('vpn-ip').dispatchEvent(new Event("change"));ok(!$('vpn').disabled,'VPN select');
 window.mockRoutes={'100.127.255.254':'Tailscale','100.128.0.1':'Tailscale','10.1.1.1':'Ethernet'};
 $('reload').click();await tick();
 ok($('vpn-ip').options.length===2&&$('vpn').disabled&&$('vpn-status').textContent.includes('Tailscale')&&$('route-summary').textContent.includes('Tailscale'),'VPN adapter changed');
 window.mockRoutes={};$('reload').click();await tick();
 ok($('vpn-ip').options.length===1&&$('vpn').disabled&&!$('route-summary').textContent.includes('Tailscale'),'VPN adapter lost');
 window.mockRoutes=null;
 ok($('ip').options[1].text.includes("Ethernet USB"),"USB");
 $('ip').value='192.168.42.2';$('reload').click();await tick();ok($('ip').value==='192.168.42.2','reload');
 $('ip').value='192.168.1.10';
 $('scan').click();await tick();ok($('devices').textContent.includes('Desk2'),'scan');
 window.onlyLAN=true;window.inbox={qr:true};await window.quick();await tick();window.onlyLAN=false;
 ok($('qr').querySelector('svg')&&$('stage-send').disabled,'tray qr');
 Object.assign(window.sessionTest,{peer:'192.168.1.11',qr:'',code:'123456'});await tick(1300);
 ok(!$('request').hidden&&$('code').textContent==='123456'&&$('share').hidden,'pending');
 $('approve').click();await tick();ok(!$('share').hidden,'approve');
 window.dropCancel=true;$('stage-send').click();await tick();ok(!window.webOffer,'qr cancel');
 window.dropCancel=false;$('stage-send').click();await tick();
 ok(window.webOffer?.session==="web-1"&&window.webOffer.peer==="192.168.1.11"&&window.webOffer.path.includes("biên bản")&&$('stage-list').childElementCount===1,"web file");
 $('name').value='Device A';$('save').click();await tick();ok(!$('history').hidden,'save name');
 $('list').querySelector('button').click();ok($('history').hidden,'forget');
 $('out').value='Hello';$('send').click();await tick();ok(window.sent==='Hello','send');
 $('pick').click();await tick();ok($('file').textContent==='sample.txt','file');
 $('clear').click();await tick();ok($('clear').hidden,'remove file');
 ok($('in').value==='hello mobile','receive');
 ok($('grid').scrollWidth<=$('grid').clientWidth+1,'fit');
 $('stop').click();await tick();ok(!$('setup').hidden&&!$('in').value&&!$('out').value,'close');
 $('profiles').value='2';$('profiles').dispatchEvent(new Event("change"));await tick();ok(window.chosen==='2','devices');
 $('pair').click();await tick();ok(!$('native').hidden,'native');
 Object.assign(window.sessionTest,{peer:'192.168.1.12',qr:'',code:'443322'});await tick(1300);
 ok(!$('grant').hidden&&$('text').checked&&!$('data').checked,'permissions');
 $('approve').click();await tick();ok(!$('share').hidden&&$('pick').style.display==='none'&&$('out').style.display!=='none','text only');
 ok($('transfer').hidden&&$('stage-send').disabled,'file permission');
 ok(!$('live').hidden&&$('alerts-toggle').textContent==='Bật nhận','opt in');
 window.sessionTest.pulse={battery:87,background:true,charging:true,enabled:true,alerts:[{id:'0',app:'<b>Chat</b>',preview:'<img src=x>',time:100},{id:'1',app:'App'}]};
 $('alerts-toggle').click();await tick();
 ok($('power').textContent.includes('87%')&&$('power').textContent.includes('sạc'),'charging');
 ok($('mode').textContent.includes('chạy nền'),'background');
 ok($('alert-list').childElementCount===2&&!$('alert-list').querySelector('img,b'),'safe text');
 ok($('alert-list').textContent.includes('đã ẩn'),'privacy');
 $('find-alert').value='chat';$('find-alert').dispatchEvent(new Event('input'));ok($('alert-list').children.length===1,'search');
 $('read-all').click();$('unread').click();ok(!$('alert-list').childElementCount,'read');
 $('find-alert').value='';$('find-alert').dispatchEvent(new Event('input'));ok($('alert-list').children.length===1,'unread');
 $('unread').click();
 Object.assign(window.sessionTest,{online:true,session:"reply-test",stats:{stream:true},pulse:{enabled:true,alerts:[{id:"a",app:"Chat",time:123,preview:"Hello",reply:true}]}});
 await tick(1300);
 $('alert-list').querySelector("button:last-child").click();await tick();
 ok(!$('compose').hidden,'reply available');
 $('reply-text').value='Hi';$('reply-send').click();await tick();
 ok(window.replyTest.text==='Hi'&&window.replyTest.id==='a'&&$('compose').hidden&&$('reply-status').textContent.includes('Chờ'),'ack pending');
 window.sessionTest.replyStatus='sent';await tick(1300);ok($('reply-status').textContent.includes('đã chuyển'),'ack');
 $('alert-list').querySelector("button:last-child").click();await tick();
 window.sessionTest.pulse.alerts[0].time++;await tick(1300);ok($('compose').hidden,'stale');
 $('alerts-toggle').click();await tick();ok(!$('alert-list').childElementCount,'clear on disable');
 window.sessionTest.stats=null;
 window.sessionTest.pulse={battery:8,enabled:false};
 window.sessionTest.android.files=true;
 window.sessionTest.uploads=[{name:'part',id:'active',offset:32,size:64}];await tick(1300);
 ok($('battery').classList.contains('low'),'low power');
 ok(!$('transfer').hidden&&$('uploads').textContent.includes('50%'),'partial');
 $('uploads').querySelector('button').click();await tick();ok(!$('uploads').childElementCount,'cancel');
 window.inbox={qr:true};await window.quick();await tick();ok(window.sessionTest.session==="reply-test","keep native");
 $('stage-send').click();await tick();ok(window.dropped?.paths[0]==="C:/Ảnh"&&$('staged').hidden,"native staged");window.dropped=null;
 const drop=()=>window.dropEvents["tauri://drag-drop"]({payload:{paths:["test.txt","docs"]}});
 window.dropEvents["tauri://drag-enter"]();ok(!document.querySelector(".pl-quick-drop").hidden,"drag");
 window.dropCancel=true;drop();await tick();ok(!window.dropped&&document.querySelector(".pl-quick-drop").hidden,"drop cancel");
 window.dropCancel=false;drop();await tick();ok(window.dropped?.session==="reply-test"&&window.dropped.paths.length===2,"drop session");
 $('pick').click();await tick();ok($('offers').childElementCount===2,'multi');
 $('offers').querySelector('button').click();await tick();ok($('offers').childElementCount===1,'remove');
 $('dir').click();await tick();ok($('offers').textContent.includes('docs.zip'),'folder');
 $('clear').click();await tick();ok(!$('offers').childElementCount,'clear');
 Object.assign(window.sessionTest,{connection:"sleeping",online:true,lastSeenSeconds:65,pulse:{background:true,sleeping:true,interval:90}});
 await tick(1300);ok($('state').textContent.includes("Đang nghỉ")&&$('last-sync').textContent.includes("1 phút")&&$('mode').textContent.includes("90"),'sleep');
 Object.assign(window.sessionTest,{connection:"reconnecting",online:false,pulse:null});
 await tick(1300);ok($('state').textContent.includes("Chờ nối lại")&&!$('state').classList.contains("good"),'retry');
 window.sessionTest.connection="offline";await tick(1300);ok($('state').textContent.includes('Ngoại tuyến'),'offline');
 Object.assign(window.sessionTest,{connection:'online',online:true,session:'test',stats:{count:8,seconds:180,rtt:42,bytes:4096,initial:80,latest:77,stream:true,connections:1},pulse:{remote:true,battery:77}});
 await tick(1300);ok(!$('standby').hidden&&$('metrics').textContent.includes('42 ms')&&$('metrics').textContent.includes('-3')&&!$('sleep').disabled,'metrics');
 $('sleep').click();await tick(1300);ok(window.sleepSent==='test'&&$('sleep').textContent.includes('Đang hiển thị'),'standby');
 window.sessionTest.stats.stream=false;window.sessionTest.pulse={remote:true};await tick(1300);ok($('transport').textContent==='HTTPS'&&$('sleep').disabled,'fallback');
 Object.assign(window.sessionTest,{liveMode:"studio",receivedBytes:1048576});await tick(1300);
 ok(!$('stop-live').hidden&&$('capacity').value===1048576&&$('sharing').textContent.includes('Camera'),'live status');
 $('stop-live').click();await tick();
 ok($('stop-live').hidden&&$('capacity').value===1048576,'stop live');
 window.sessionTest.pad={id:'request',seconds:0};await tick(1300);
 ok(!$('pad').hidden&&!$('pad-allow').hidden,'pad request');
 $('pad-allow').click();await tick();
 ok(window.sessionTest.pad.seconds===300&&$('pad-allow').hidden,'grant');
 $('pad-stop').click();await tick();ok($('pad').hidden,'revoke pad');
 $('studio').click();await tick();ok(window.studioOpened,'studio');
 Object.assign(window.sessionTest,{mediaEnabled:true,clipsId:1,catalogId:'p'});await tick(1300);
 ok($('clips').textContent.includes('<b>copy</b>')&&!$('clips').querySelector('b'),'clipboard');
 ok(!$('browser').hidden&&$('entries').children.length===2&&!$('entries').querySelector('test'),'library');
 $('filter').value='png';$('filter').dispatchEvent(new Event('input'));ok($('entries').children.length===1,'filter');
 $('entries').firstElementChild.click();await tick();$('get').click();await tick();ok(window.browserReq.op==='get'&&window.browserReq.ids[0]==='i','get');
 $('gallery').click();await tick();ok(window.browserReq.op==='gallery','gallery');
 $('clips').querySelector('div').lastElementChild.click();await tick();ok(window.mobileAction==='clip1','pin');
 $('forward').click();await tick();ok(window.mobileAction==='next','media');
 window.modernPage={id:'p2',browser:2,manage:true,trail:['Gốc','Ảnh'],page:0,total:3,title:'Ảnh',items:[{id:'im',image:true,dir:false,name:'A.jpg',size:100},{id:'im2',image:true,dir:false,name:'B.jpg',size:52},{id:'dir',dir:true,name:'Folder'}]};
 window.sessionTest.catalogId='p2';await tick(1300);
 ok(!$('options').hidden&&$('trail').children.length===2,'browse v2');
 $('filename').value='Album';$('filename').dispatchEvent(new Event('input'));$('mkdir').click();await tick();
 ok(window.browserReq.op==='mkdir'&&window.browserReq.name==='Album','create');
 $('entries').firstElementChild.click();await tick();
 $('target').value='dir';$('target').dispatchEvent(new Event('change'));$('move').click();await tick();
 ok(window.browserReq.op==='move'&&window.browserReq.target==='dir'&&window.browserReq.ids[0]==='im','move');
 $('trash').click();await tick();ok(window.browserReq.op==='trash','trash');
 $('rename').click();await tick();ok(window.browserReq.op==='rename','rename');
 $('trail').firstElementChild.click();await tick();ok(window.browserReq.op==='ancestor'&&window.browserReq.depth===0,'ancestor');
 $('filter').value='Hồ';$('filter').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));await tick();
 ok(window.browserReq.op==='query'&&window.browserReq.query==='Hồ','query');
 $('sort').value='recent';$('sort').dispatchEvent(new Event('change'));await tick();ok(window.browserReq.sort==='recent','sort');
 $('entries').dispatchEvent(new KeyboardEvent('keydown',{ctrlKey:true,key:'a'}));await tick();
 $('get').click();await tick();ok(window.browserReq.ids.join(',')==='im,im2','select files only');
 $('preview').click();await tick();ok(window.browserReq.op==='preview'&&window.browserReq.ids[0]==='im','preview');
 window.modernPage.preview={id:'im',jpeg:'/9j/'};window.modernPage.id=window.sessionTest.catalogId='p3';await tick(1300);
 ok(!$('viewer').hidden&&$('caption').textContent==='A.jpg','preview open');
 $('fwdpic').click();await tick();ok(window.browserReq.ids[0]==='im2','next picture');
 $('original').click();await tick();ok(window.browserReq.op==='get'&&window.browserReq.ids[0]==='im','original');
 window.sessionTest.catalogId=null;await tick(1300);ok($('viewer').hidden&&!$('photo').hasAttribute('src'),'clear preview');ok($('browser').hidden&&!$('entries').children.length,'unshare');
 ok(!$('privacy').hidden&&$('audit').textContent.includes('Ghép thiết bị')&&$('apk-send').hidden,'privacy');
 $('p-apk').click();$('p-files').click();$('p-screen').click();
 ok($('p-apk').disabled&&!$('p-apk').checked&&!$('p-control').checked&&$('p-control').disabled,'dependencies');
 $('privacy-reset').click();ok($('p-files').checked&&$('p-control').checked&&$('privacy-save').disabled,'reset rights');
 window.sessionTest.android.apk=true;await tick(1300);
 $('apk-send').click();await tick();ok(window.apkSession==='test','apk session');
 $('audit-clear').click();await tick();ok($('audit-clear').hidden,'audit clear');
 const saved=structuredClone(window.sessionTest);
 $('p-screen').click();$('privacy-save').click();await tick();
 ok(!window.savedRights.screen&&!window.savedRights.control&&window.savedRights.id==="a1"&&$('session').hidden,"save rights");
 window.sessionTest=saved;document.querySelector('[data-page="phonelink"]').click();await tick();
 window.sessionTest.android.platform="ios";await tick(1300);
 ok($('display').textContent.includes("ReplayKit")&&$('android-info').hidden&&!$('ios').hidden,'iOS');
 $('revoke').click();await tick();ok(!$('setup').hidden,'revoke');
 document.body.textContent='PASS '+log.join(', ');
 }catch(e){document.body.textContent='FAIL '+e.stack}
}
function stub(){
 const setup=window.setupPhoneLink;
 window.setupPhoneLink=opts=>{
 const saved=window.__TAURI__;window.dropEvents={};
 window.__TAURI__={event:{listen:(name,cb)=>{window.dropEvents[name]=cb}}};
 const api=setup({...opts,confirmMenu:async()=>!window.dropCancel,call:async(cmd,{action,value})=>{
 if(cmd==='quick_share'){
    if(action==='take'){const pending=window.inbox;window.inbox=null;return pending}
    if(action!=="status")window.shellMode=action==="enable"?"on":"off";
    return window.shellMode||"off";
 }
 if(cmd!=='phone')throw Error(cmd);
 if(action==='ips'&&window.onlyLAN)return ['192.168.1.10'];
 if(action==='ips')return ['192.168.1.10','192.168.42.2'];
 if(action==='adapters')return {'192.168.1.10':'Wi-Fi','192.168.42.2':'Ethernet USB'};
 if(action==='vpn_routes')return window.mockRoutes||{'100.64.2.3':'Private VPN'};
 if(action==='scan')return {'192.168.1.20:4000':'Desk2'};
 if(action==='pair'||action==='start')window.sessionTest={session:"web-1",url:'https://192.168.1.10:4000',remaining:900,received:[],qr:'<svg xmlns="http://www.w3.org/2000/svg"></svg>'};
 const s=window.sessionTest;
 if(action==='stop_live'&&s.session===value){s.liveMode="";s.pad=null;return structuredClone(s)}
 if(action==='pad_stop'||action==='pad_alive'||action==='pad_allow'){
   window.padAction=action;
   if(action==='pad_stop')s.pad=null;
   if(action==='pad_allow')s.pad.seconds=300;
   return null;
 }
 if(action==='studio'){window.studioOpened=true;return null}
 if(action==='profiles')return [{name:'A',id:'1'},{name:'B',id:'2'}];
 if(action==='choose_device'){window.chosen=value;return []}
 if(action==='pin_clip'||action==='media'){window.mobileAction=value;return null}
 if(action==='clips')return [{id:'clip1',source:'phone',text:'<b>copy</b>'}];
 if(action==='library')return structuredClone(window.modernPage)||{id:'p',title:'Images',page:0,items:[{name:'<test>.png',id:'i',size:33,dir:false},{name:'sub',id:'f',dir:true}]};
 if(action==='browse'){window.browserReq=JSON.parse(value);return null}
 if(action==='standby'){window.sleepSent=value;s.pulse.standby=true;s.pulse.remote=false;}
 if(action==='pair')s.android={id:'a1',name:'Phone',screen:true,control:true,audit:[[1000,'Ghép thiết bị']]};
 if(action==='apk_send')window.apkSession=value;
 if(action==='erase_audit')s.android.audit=[];
 if(action==='privacy'){window.savedRights=JSON.parse(value);window.sessionTest=null;}
 if(action==='approve'&&value==='443322:t'){s.approved=true;s.android.text=true;s.android.files=false}
 if(action==='reply'){window.replyTest=JSON.parse(value);s.replyStatus="pending"}
 if(action==='notifications')s.android.notifications=value==='on';
 if(action==='revoke')window.sessionTest=null;
 if(action==='approve'&&value===s.code)Object.assign(s,{approved:true,incoming:'hello mobile'});
 if(action==='send')window.sent=value;
 if(action==='quick_offer'){window.webOffer=JSON.parse(value);s.file=window.webOffer.path}
 if(action==='pick')s.file='sample.txt';
 if(action==='clear'){s.file=null;s.offers=[]}
 if(action==='drop')window.dropped=JSON.parse(value);
 if(action==='multi')s.offers=['a','b'].map(id=>({id,name:id,size:30,offset:0}));
 if(action==='remove')s.offers=s.offers.filter(f=>f.id!==value);
 if(action==='directory')s.offers.push({id:'z',name:'docs.zip',size:99,offset:0});
 if(action==='cancel')s.uploads=[];

 if(action==='stop')window.sessionTest=null;
 return structuredClone(window.sessionTest);
 }});
 window.__TAURI__=saved;window.quick=api.quick;return api};
}
async function mobile(){
 const en=document.documentElement.lang==='en';
 const $=id=>document.getElementById(id),tick=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 try{
 await tick(100);
 if(en&&($('send').textContent!=='Send text'||$('text').placeholder!=='Type or paste text'))throw Error('English Quick Share');
 if(location.hash||window.joinToken!=='test-local-qr')throw Error('QR history');
 if($('code').textContent!=='123456'||!document.querySelector('main').hidden)throw Error('pending');
 await tick(2600);
 $('shareText').click();await tick(30);
 if($('shareText').hidden||window.shared!=='from PC')throw Error("Web Share");
 if($('received').value!=='from PC'||document.querySelector('main').hidden)throw Error('approved');
 $('text').value='from phone';$('send').click();await tick(50);
 if(window.posted!=='from phone')throw Error('text');
 const dt=new DataTransfer();dt.items.add(new File(['123'],'abc.txt'));$('file').files=dt.files;
 window.dropAck=true;
 $('upload').click();await tick(30);
 if(!window.retryKey||!$('result').textContent.includes(en?'Check':'Kiểm tra'))throw Error('lost upload response');
 $('upload').click();await tick(50);
 if(window.retryKey!==window.lastKey)throw Error('unstable upload key');
 if(window.uploaded!=='abc.txt')throw Error('upload');
 const batch=new DataTransfer();
 for(const name of ['one.txt','two.txt','three.txt'])batch.items.add(new File(['abc'],name));
 $('file').files=batch.files;$('file').dispatchEvent(new Event('change'));
 window.filesSent=[];$('upload').click();$('batch').click();await tick(50);
 if(window.filesSent.join()!=='one.txt'||$('upload').textContent!==(en?'Resume sending':'Gửi tiếp'))throw Error('pause after file');
 $('upload').click();await tick(50);
 if(window.filesSent.join()!=='one.txt,two.txt,three.txt'||$('progress').value!==2)throw Error('batch order');
 $('download').click();await tick(50);$('shareFile').click();await tick(50);
 if(window.sharedName!=='hello.txt')throw Error('Web Share file');
 window.failure=1;await tick(2300);
 if(!document.querySelector('main').hidden||$('received').value)throw Error('suspend');
 await tick(1100);if(document.querySelector('main').hidden)throw Error('reconnect');
 window.failure=403;await tick(2600);
 if(!document.querySelector('main').hidden||$('text').value||$('file').value)throw Error('revoked');
 document.body.textContent='PASS QR history, upload retry, pending, approved, receive, send, upload, Web Share, batch, pause, resume, share file, reconnect, revoked';
 }catch(e){document.body.textContent='FAIL '+e.stack}
}
const desktopHTML=fs.readFileSync(path.join(root,'ui/index.html'),'utf8')
 .replace('<head>','<head><base href="'+pathToFileURL(path.join(root,'ui')).href+'/">')
 .replace('<script defer src="app.js">','<script defer src="'+pathToFileURL(path.join(dir,'stub.js')).href+'"></script><script defer src="app.js">')
 .replace('</body>','<script>window.addEventListener("load",'+desktop+')</script></body>');
fs.writeFileSync(path.join(dir,'stub.js'),'('+stub+')()');
const mobileHTML=fs.readFileSync(path.join(root,'src-tauri/src/phone.html'),'utf8').replace('async function join()',String.raw`let reads=0;Object.defineProperty(navigator,"share",{value:async ({text,files})=>{window.shared=text;window.sharedName=files?.[0]?.name}});Object.defineProperty(navigator,'canShare',{value:()=>true});window.fetch=async(url,options)=>{
 if(url==='/join')window.joinToken=options.headers['X-Phone'];
 if(url==='/state'&&window.failure){const code=window.failure;window.failure=0;if(code===403)return {ok:false,status:403};throw Error("offline")}
 if(url==='/text')window.posted=options.body;
 if(url==='/upload'&&window.dropAck){
   window.dropAck=false;
   window.retryKey=options.headers['X-Upload-Id'];
   throw Error('lost ack');
 }
 if(url==='/upload'){window.lastKey=options.headers['X-Upload-Id'];window.uploaded=options.headers['X-Name'];window.filesSent?.push(window.uploaded)}
 if(url==='/get')return {ok:true,blob:async()=>new Blob(['ok'],{type:'text/plain'})};
 return {ok:true,json:async()=>url==='/join'?{key:'test',code:'123456'}:{approved:++reads>1,text:'from PC',file:'hello.txt'}}
}; async function join()`).replace('</html>','<script>window.onload='+mobile+'</script></html>');
function mockScreen(){
 const c=document.createElement('canvas');c.width=120;c.height=220;
 const ctx=c.getContext('2d');ctx.fillStyle='red';ctx.fillRect(0,0,120,220);
 const jpeg=atob(c.toDataURL("image/jpeg").split(',')[1]);
 const buf=new Uint8Array(jpeg.length+328);
 new DataView(buf.buffer).setUint32(0,320,true);
 for(let i=0;i<jpeg.length;i++)buf[i+328]=jpeg.charCodeAt(i);
 let stopped=false,count=0;
 const sent=[];
 new DataView(buf.buffer).setUint16(6,12,true);
 window.__TAURI__={core:{invoke:async(cmd,{action})=>{
    if(cmd!=='screen_frame')throw Error(cmd);
    if(action==='stop'){stopped=true;return}
    if(action.startsWith('gesture:')){sent.push(JSON.parse(action.slice(8)));return}
    if(action==='cancel'||action==='avc')return;
    if(!window.invalidJPEG){
      window.invalidJPEG=true;
      return buf.slice(0,330).buffer;
    }
    if(++count===1)document.getElementById('sound').click();
    if(count===1)new MutationObserver(function(changes,observer){
      observer.disconnect();
      const v=document.querySelector('canvas');
      const ok=v.width===120&&v.height===220&&!v.hidden&&v.getContext('2d').getImageData(0,0,1,1).data[0]>240&&document.getElementById("audio").textContent==="Âm thanh ứng dụng";
      const button=document.getElementById("control");
      if(window.phoneStudio){
        document.getElementById("mirror").click();document.getElementById("clean").click();
        const clean=document.body.classList.contains('clean');
        window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
        document.getElementById("stop").click();
        document.body.textContent=ok&&clean&&v.style.transform&&button.hidden&&!document.body.classList.contains("clean")&&v.hidden&&stopped?"PASS camera, mic, mirror, clean, stop":"FAIL studio";
        return;
      }
      const box=v.getBoundingClientRect();
      v.setPointerCapture=()=>{};
      const event={button:0,isPrimary:true,pointerId:7,clientX:box.left+box.width/2,clientY:box.top+box.height/2};
      function tap(){v.onpointerdown(event);v.onpointerup(event)}
      tap();
      const speed=document.getElementById("speed");speed.click();
      button.click();tap();
      v.onpointerdown(event);v.onpointerup({...event,clientY:event.clientY+40});
      v.onpointerdown({...event,clientX:box.left-2});v.onpointerup(event);
      const wheel={...event,deltaY:120,preventDefault(){}};
      v.onwheel(wheel);v.onwheel(wheel);
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));tap();v.onwheel(wheel);
      const gestures=sent.length===3&&sent[2][4]===3300&&speed.getAttribute("aria-pressed")==="true"&&sent[0].join()==="12,5000,5000,5000,5000,60"&&sent[1][4]>5000&&button.textContent==="Bật chuột";
      document.getElementById("stop").click();
      document.body.textContent=gestures&&ok&&stopped&&v.hidden&&v.getContext('2d').getImageData(0,0,1,1).data[3]===0&&document.getElementById("audio").textContent==="Tắt tiếng"?"PASS JPEG, PCM, tap, wheel, rapid, drag, outside, Esc, stop, clear, mute":"FAIL screen";
    }).observe(document.querySelector('canvas'),{attributes:true,attributeFilter:['hidden']});
    return buf.buffer;
 }}};
}
const viewer=fs.readFileSync(path.join(root,'ui/screen.html'),'utf8')
 .replace('<title>','<base href="'+pathToFileURL(path.join(root,'ui')).href+'/"><title>')
 .replace('poll();\n</script>',()=> '('+mockScreen+')();poll();\n</script>');
console.log(dir);
checkPage(viewer,"screen",414);
checkPage(viewer.replace("<script>","<script>window.phoneStudio=true;"),"studio",820);
checkPage(desktopHTML.replace(desktop.toString(),()=>developer.toString()),'developer',1120);
checkPage(desktopHTML,'desktop',1280);
checkPage(desktopHTML,'compact',960);
checkPage(mobileHTML,'phone',420);
checkPage(mobileHTML.replace('lang="vi"','lang="en"'),'phone-en',420);
