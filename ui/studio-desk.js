window.setupStudioDesk=({call,act,demo,projects,select,request,status,turnControls,usd,count,submit,draft,ai})=>{
const host=ai("desk"),root=host.attachShadow({mode:"open"});
root.innerHTML=`<style>
*{box-sizing:border-box;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
:host{--muted:var(--mut);--active:var(--sel);--gold:var(--warn);--green:var(--good);--rail-width:clamp(232px,17vw,305px);--right:34vw}
:host{display:block;position:relative;transform:translateZ(0);flex:1;min-height:0;container-type:inline-size;margin:0;background:var(--bg);color:var(--text);font:inherit;line-height:1.55;overflow:hidden}
button,input,textarea,select{font:inherit;color:inherit;border:0;background:none;min-width:0}
button{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:9px;padding:7px 10px;cursor:pointer;white-space:nowrap;transition:background .12s;text-align:left}
button:hover,button.sel{background:var(--active);color:var(--text)}
button:disabled{opacity:.4;cursor:default}
button:focus-visible,select:focus-visible{outline:2px solid var(--blue)}
input,textarea{outline:none}svg{width:17px;height:17px;flex:none;vertical-align:middle}button.i{width:32px;height:32px;flex:none;padding:0;color:var(--sub)}
button.i:hover{color:var(--text)}button.i svg{width:16px;height:16px}
[hidden]{display:none!important}.row,.bar{display:flex;align-items:center;gap:6px;min-width:0}.grow{flex:1;min-width:0}.cut{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.muted,small{color:var(--sub)}small{font-size:12px}
#shell{display:flex;height:100%;width:100%}aside,main,#pane{display:flex;flex-direction:column;min-width:0;min-height:0}aside{width:var(--rail-width);background:var(--side);border-right:1px solid var(--line);padding:0 10px;flex:none}main{flex:1;position:relative}
.bar{height:53px;padding:0 15px;border-bottom:1px solid var(--line);flex:none}
aside>.bar{padding:0 5px;border:none;gap:4px}.brand{display:flex;gap:9px;align-items:center;font-weight:650;font-size:17px;letter-spacing:-.5px}
.logo{display:grid;place-items:center;background:var(--accent);color:var(--ink);border-radius:8px;width:26px;height:26px}
.logo svg{width:19px;height:19px;stroke-width:2}
#new{justify-content:flex-start;width:100%;font-size:15px;padding:9px 10px;margin:9px 0 6px;background:var(--sel);border:1px solid var(--line)}
#new:hover{background:var(--line)}kbd{font:12px "Segoe UI";color:var(--sub)}
#nav{overflow:auto;flex:1;padding:0 0 20px}.cap{color:var(--sub);font-weight:600;font-size:13px;margin:20px 0 5px;padding:0 5px 0 10px;min-height:28px}
.project{display:flex;align-items:center;border-radius:8px}.project:hover{background:var(--panel)}.project>button:first-child,.chatLink{justify-content:flex-start;flex:1;min-width:0;gap:10px;padding:8px 9px;font-weight:500}
.project>button:first-child:hover{background:none}.project .ico{color:var(--gold)}.project .i{opacity:.6}.project:hover .i{opacity:1}
.chatLink{display:flex;width:100%;color:var(--sub);font-size:13.5px;font-weight:400}.chatLink.sub{padding-left:35px}
.chatLink time{font-size:11px;color:var(--mut)}.chatLink.sel{background:var(--sel)}.chatLink.sel time{color:var(--sub)}
#search{border:1px solid var(--line);display:block;width:100%;padding:7px;border-radius:8px;margin:5px 0}
#user{border-top:1px solid var(--line);padding:11px 0 12px}
#account{width:100%;gap:8px;padding:6px;white-space:normal}
.avatar{flex:none;border-radius:50%;width:30px;height:30px;display:grid;place-items:center;color:var(--ink);background:var(--accent);font-weight:600;font-size:13px}
.ring{background:conic-gradient(var(--c) calc(1% * var(--n)),var(--line) 0);width:32px;height:32px;padding:3px;border-radius:50%;display:grid;place-items:center;flex:none}
.ring b{background:var(--inset);border-radius:50%;display:grid;place-items:center;width:100%;height:100%;font:600 10px "Segoe UI"}
.ringCol{display:grid;justify-items:center;font-size:10px;color:var(--muted);gap:2px}
#who{display:grid;gap:1px;line-height:1.4}#who b{font-weight:600}
#summary{font-size:12px;color:var(--sub);font-variant-numeric:tabular-nums;gap:10px}
#summary span+span{padding-left:10px;border-left:1px solid var(--line)}
#topic{font-weight:600;overflow:hidden;max-width:100%;justify-content:flex-start;padding:5px}.head{gap:10px}
#thread{flex:1;overflow:auto;scroll-behavior:smooth}.inner{max-width:830px;margin:auto;padding:20px clamp(16px,3vw,48px) 10px}
.msg{margin:10px 0 24px;min-width:0;overflow-wrap:anywhere;font-size:15px;line-height:1.7}
.me{display:flex;align-items:flex-end;flex-direction:column}
.bubble{padding:12px 18px;white-space:pre-wrap;border-radius:20px 20px 5px 20px;background:var(--panel);max-width:88%}
.by{gap:9px;font-size:13px;font-weight:600;margin-bottom:8px;color:var(--text)}
.by svg{color:var(--green);height:19px;width:19px}
.meta{gap:9px;font-size:12px;color:var(--mut);margin-top:5px;font-variant-numeric:tabular-nums}.meta .i{height:25px;width:25px}.meta .i svg{width:14px;height:14px}
.msg p{margin:9px 0}.msg h3{font-size:16px;font-weight:630;margin:17px 0 6px}.checks{display:grid;gap:5px;margin:8px 0 16px}
.checks .row{align-items:baseline;gap:10px}.checks svg{color:var(--green);position:relative;top:3px}
code,.mono{font: .91em/1.6 Consolas,monospace;color:var(--text);background:var(--panel);border-radius:5px;padding:2px 5px}

.fileCard .badge{padding:10px;background:var(--panel);border-radius:9px;color:var(--sub)}
.fileCard small{display:block}.good{color:var(--green)}.bad{color:var(--bad)}
#compose{padding:6px clamp(12px,2vw,28px) 12px;max-width:850px;align-self:center;width:100%}
.box{background:var(--panel);border:1px solid var(--line);border-radius:21px;box-shadow:0 5px 18px #0003;padding:13px 12px 10px}
.box:focus-within{border-color:var(--accent)}#prompt{display:block;width:100%;resize:none;line-height:1.6;max-height:185px;padding:0 5px 8px;font-size:15px}
#tools{gap:2px;flex-wrap:wrap}#tools button:not(.i){padding:6px 7px;gap:5px;font-size:13px}#tools button:not(.i) svg:last-child{width:13px}
#tools #access{background:var(--sel);color:var(--sub);border-radius:18px;padding-inline:10px}#access svg:first-child{color:var(--accent)}
#tools #send{border-radius:50%;background:var(--accent);color:var(--ink);width:34px;height:34px;margin-left:5px}#send svg{width:19px;height:19px}
#foot{font-size:12px;color:var(--sub);padding:8px 5px 0;gap:8px}#foot svg{width:14px}#foot .dot{background:var(--warn);width:6px;height:6px;border-radius:50%}
#attach{flex-wrap:wrap}.chip{padding:4px 8px;background:var(--line);font-size:12px;margin-bottom:8px}
#split{width:5px;border-left:1px solid var(--line);cursor:col-resize;touch-action:none}#split:hover,#split.drag{background:var(--accent)}
#pane{width:var(--right);background:var(--panel);flex:none}#pane>.bar{padding:0 9px 0 4px;gap:3px}
#tabs{overflow:auto;scrollbar-width:none;gap:3px}.tab{border-radius:9px;flex:none;max-width:205px;gap:0}.tab.sel{background:var(--sel)}.tab button{font-size:13px;color:var(--sub)}.tab.sel button{color:var(--text)}.tab .i{width:26px}.tab .i svg{width:13px}
#pathbar{padding:9px 12px;gap:4px;border-bottom:1px solid var(--line);font-size:12px;color:var(--sub)}
#pathbar input{flex:1;border:1px solid var(--line);border-radius:16px;padding:5px 11px;background:var(--inset)}
#view{overflow:auto;flex:1;overflow-wrap:anywhere}.doc{max-width:810px;margin:auto;padding:22px clamp(17px,2vw,35px) 45px;font-size:15px;line-height:1.7}
pre{margin:0;padding:18px;white-space:pre-wrap;font:13px/1.8 Consolas,monospace;user-select:text}.line{color:var(--mut);display:inline-block;width:33px;user-select:none}
#menu,dialog{background:var(--panel);border:1px solid var(--line);color:var(--text);border-radius:16px;box-shadow:0 14px 65px #000a;padding:6px}
#menu{position:fixed;z-index:8;max-height:75vh;overflow:auto;max-width:calc(100vw - 16px);min-width:210px}
#menu button{width:100%;justify-content:flex-start;white-space:normal;padding:9px;gap:10px}
#menu button:hover{background:var(--sel)}#menu small{display:block;line-height:1.4;margin-top:2px}
#menu .cap{margin:2px 0;padding:5px 10px}#menu .chosen{color:var(--accent)}#menu .warn{color:var(--warn)}
dialog{width:min(470px,94vw);padding:20px}dialog::backdrop{background:#0009;backdrop-filter:blur(3px)}
dialog h2{font-size:18px;margin:0}dialog p{color:var(--muted)}dialog input,dialog select{width:100%;padding:10px;border-radius:9px;background:var(--inset);border:1px solid var(--line);margin:6px 0 14px}
.primary{background:var(--accent);color:var(--ink);font-weight:600;padding:8px 14px}.primary:hover{background:var(--sel);color:var(--text)}
#toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);border-radius:15px;background:var(--text);color:var(--bg);padding:9px 16px;z-index:12}
#full[aria-pressed=true]{color:var(--accent);background:var(--sel)}.center{display:flex;flex-direction:column;align-items:center;justify-content:center;height:100%;padding:25px;text-align:center}
.center h1{font-size:26px;letter-spacing:-.6px;margin:15px 0 6px}.suggest{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:22px}.suggest button{border:1px solid var(--line);color:var(--sub)}
#shell.wide main,#shell.wide aside,#shell.wide #split{display:none}#shell.wide #pane{width:100%}

@container(max-width:1150px){#shell{--rail-width:212px;--right:31vw}.inner{padding-inline:20px}.head{flex-wrap:wrap;height:auto;padding:9px 12px;gap:5px}#summary{order:3;width:100%;padding-left:6px}.bar{padding-inline:8px}#tools .grow{flex-basis:0}#who small{font-size:11px}.ring{width:28px;height:28px}.doc h1{font-size:21px}}
@container(max-width:930px){#pane{position:absolute;right:0;top:0;bottom:0;z-index:3;width:min(94vw,510px);box-shadow:-18px 0 90px #0009}#split{display:none}aside{width:225px}}
@container(max-width:650px){aside{position:absolute;inset:0 auto 0 0;z-index:4;box-shadow:15px 0 65px #000a;width:min(85vw,280px)}.msg{font-size:14px}#tools .grow{display:none}#tools #send{margin-left:auto}#tools button:not(.i){font-size:12px}#foot{font-size:11px}}

#thread .msg p,.bubble{white-space:pre-wrap;overflow-wrap:anywhere}
#thread .meta{flex-wrap:wrap}
#scope{justify-content:start;padding:1px}
#view pre{white-space:pre-wrap;overflow-wrap:anywhere}
#account{overflow:hidden}#who b{overflow:hidden;text-overflow:ellipsis}
#menu,#toast{z-index:9999}
#view.browser{display:flex;flex-direction:column}
#nativeBox{flex:1;min-height:0}
#address{display:flex;gap:3px;width:100%}
#address input{flex:1;min-width:0}
#address button{padding:4px}
#sidebar .bar{padding-inline:0}
#summary{cursor:pointer}

#attach{flex-wrap:wrap}
#attach button{max-width:100%;white-space:normal}
@container(max-width:1170px){#tools{flex-wrap:wrap}#tools button{padding-inline:5px}}

#shell,main{background:var(--bg);color:var(--text)}
#sidebar{background:var(--side)}
#view,#nativeBox{color:var(--text);background:var(--panel)}
#nativeBox{display:grid;place-items:center;padding:12px;color:var(--sub);text-align:center}
#thread,.msg,#prompt,pre{user-select:text}
#model{overflow:hidden;text-overflow:ellipsis;max-width:190px}
#prompt::placeholder,#address input::placeholder{color:var(--mut)}
#address button:hover,.suggest:hover{background:var(--sel)}
.suggest{background:var(--inset);border:1px solid var(--line);margin-top:10px}
#tools #send:hover{filter:brightness(1.08)}
#menu{max-height:min(75vh,100% - 16px)}

#new{font-size:13.5px;font-weight:400;padding:8px 9px}
#user{display:flex;align-items:center}
#account{flex:1}
#quota{width:40px;height:40px;flex:none;padding:3px;color:var(--sub)}
#quota svg{width:34px;height:34px}
#tip{position:absolute;z-index:9;max-width:320px;background:var(--panel);color:var(--text);padding:6px 10px;border:1px solid var(--line);border-radius:8px;pointer-events:none;box-shadow:0 4px 15px #0003;overflow-wrap:anywhere}
#nav .cut{display:block;text-align:left}
#nav .cut span{display:block;width:max-content}#nav .cut{flex-shrink:1;min-width:0}
@keyframes marquee{0%,15%{transform:none}85%,100%{transform:translateX(var(--shift))}}
@media(prefers-reduced-motion:reduce){#nav .cut span{animation:none!important}}
#colors,#symbols{display:grid;grid-template-columns:repeat(8,1fr);gap:8px;margin-bottom:16px}
#colors button{width:26px;height:26px;border-radius:50%;margin:auto}
#colors .sel{outline:2px solid var(--text);outline-offset:3px}
#symbols button{padding:8px}
#symbols svg{width:21px;height:21px}
#symbols .sel{box-shadow:inset 0 0 0 1px currentColor}
#menu .cap{overflow-wrap:anywhere}#menu button{overflow-wrap:anywhere}#who b{white-space:nowrap}
#menu .modelHead{padding-left:30px}
#menu .modelHead button{display:block;text-align:center;width:auto}
#menu .modelHead b{font-size:16px}
#menu .modelHead small{overflow-wrap:anywhere}
#menu .modelHead .i{padding:5px}
.modelChoices{max-height:190px;overflow:auto}
.levels{padding:4px 8px}#menu .modelChoices button.chosen{background:var(--sel)}

.levelTrack{--knob:28px;--value:0;position:relative;margin:4px 0 8px;height:var(--knob);border-radius:99px;background:var(--sel)}
.levelTrack::before{content:"";position:absolute;inset:0 auto 0 0;border-radius:99px 0 0 99px;width:calc(var(--knob)/2 + (100% - var(--knob))*var(--value));background:#0878fa}
.levelTrack input{appearance:none;position:absolute;inset:0;margin:0;width:100%;height:100%;padding:0;border:none;background:transparent;cursor:pointer;border-radius:99px}
.levelTrack input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.levelTrack input::-webkit-slider-runnable-track{height:var(--knob);background:transparent}
.levelTrack input::-webkit-slider-thumb{appearance:none;width:var(--knob);height:var(--knob);border-radius:50%;background:#fff;box-shadow:0 1px 4px #0004}
.ticks{position:absolute;inset:0 calc(var(--knob)/2);display:flex;align-items:center;justify-content:space-between}
.ticks i{width:0;position:relative}
.ticks i::before{content:"";display:block;position:absolute;left:-2.5px;top:-2.5px;border-radius:50%;width:5px;height:5px;background:var(--mut)}
.ticks i.passed::before{background:#ffffff80}
.memoText{display:block;background:var(--inset);margin:7px 0 14px;width:100%;height:17vh;resize:vertical;padding:10px;border-radius:9px;border:1px solid var(--line);user-select:text}
.memoText:focus{border-color:var(--accent)}
#memo{color:var(--accent);padding:2px 7px;font-size:12px}
#model span{overflow:hidden;text-overflow:ellipsis}
#menu .applyModel{justify-content:center;background:var(--sel)}

.secHead{display:flex;align-items:center;width:100%;gap:8px;padding:8px 9px;font-weight:600;font-size:13.5px;border-radius:8px}
.secHead:hover{background:var(--panel)}
.secHead .chev{margin-left:auto;color:var(--mut);transition:transform .15s}
.secHead.open .chev{transform:rotate(90deg)}
.assist,.botRow{display:flex;align-items:center;gap:10px;width:100%;padding:7px 9px;border-radius:8px;text-align:left}
.assist:hover,.botRow:hover{background:var(--panel)}
.assist .ava,.botRow .ava{width:28px;height:28px;border-radius:8px;flex:none;display:grid;place-items:center;background:var(--inset);border:1px solid var(--line);overflow:hidden}
.assist .ava svg,.botRow .ava svg{width:22px;height:22px}
.assist .ava img{width:100%;height:100%;object-fit:cover}
.assist b,.botRow b{font-weight:550;font-size:13.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.assist small,.botRow small{display:block;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.onDot{width:7px;height:7px;border-radius:50%;background:var(--green);flex:none}
.offDot{width:7px;height:7px;border-radius:50%;background:var(--mut);flex:none}
.assist .ren{opacity:0;padding:4px}
.assist:hover .ren{opacity:.75}
.vendorRow{display:flex;align-items:center;gap:10px;width:100%;padding:9px;border-radius:8px;text-align:left}
.vendorRow:hover{background:var(--sel)}
.vendorRow .ava{width:26px;height:26px;border-radius:7px;flex:none;display:grid;place-items:center;background:var(--inset);border:1px solid var(--line);overflow:hidden}
.vendorRow .ava svg{width:18px;height:18px}
.vendorRow .ava img{width:100%;height:100%;object-fit:cover}
.accCount{margin-left:auto;font-size:11.5px;color:var(--sub);background:var(--sel);border-radius:99px;padding:1px 8px;white-space:nowrap}
.accRow{display:flex;align-items:center;gap:9px;width:calc(100% - 18px);margin-left:18px;padding:7px 9px;border-radius:8px;text-align:left}
.accRow:hover{background:var(--sel)}
.accRow.sel{background:var(--sel)}
</style><div id="tip" hidden></div>
<div id="shell">
<aside id="sidebar">
<div class="bar"><div class="brand grow"><span class="logo" data-icon="logo"></span>AI Studio</div><button class="i" id="find" title="Tìm hội thoại · Ctrl K" data-icon="search"></button><button class="i" id="hide" title="Thu gọn" data-icon="side"></button></div>
<button id="new"><span data-icon="edit"></span><span class="grow">New chat</span><kbd>Ctrl Alt N</kbd></button>
<input id="search" placeholder="Tìm dự án, hội thoại…" hidden>
<div id="nav"></div><div id="user"><button id="account"></button><button id="quota"></button></div>
</aside>
<main>
<div class="bar head"><button class="i" id="expand" title="Hiện danh sách" data-icon="side" hidden></button><div class="grow"><button id="topic"></button></div><div class="row" id="summary"></div><button class="i" id="full" title="Toàn cửa sổ · Esc để thoát" aria-pressed="false" data-icon="wide"></button><button class="i" id="right" title="Bật / tắt khung bên phải · Ctrl Alt B" data-icon="panel"></button></div>
<div id="thread"></div>
<div id="compose"><div class="box"><div id="attach" class="row"></div><textarea id="prompt" maxlength="8000" rows="2" placeholder="Nhập yêu cầu hoặc hỏi về dự án…"></textarea>
<div class="row" id="tools"><button class="i" id="plus" data-icon="plus" title="Đính kèm"></button><button id="access"></button><div class="grow"></div><button id="model"></button><button class="i" id="send" title="Gửi · Enter" data-icon="up"></button></div></div>
<div id="foot" class="row"><span data-icon="folder"></span><button id="scope" class="grow cut"></button><button id="memo" hidden></button><span class="dot"></span>Chat văn bản</div></div>
</main>
<div id="split"></div><section id="pane"><div class="bar"><div id="tabs" class="row grow"></div><button class="i" id="addTab" title="Mở tab mới" data-icon="plus"></button><button class="i" id="wide" title="Phóng to / thu nhỏ" data-icon="wide"></button><button class="i" id="close" title="Ẩn khung" data-icon="panel"></button></div><div class="row" id="pathbar"></div><div id="view"></div></section>
</div>
<div id="menu" hidden></div><dialog id="modal"></dialog><div id="toast" hidden></div><input type="file" id="local" hidden accept=".txt,.md,.js,.ts,.css,.html,.json,.rs,.cs,.py,.sql,.log">
`;
const $=id=>root.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icons={
logo:"M4 6l6 6-6 6m9 0h7M14 6h6",search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",side:"M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M9 3v18",panel:"M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M15 3v18",
edit:"M13 5H6q-3 0-3 3v10q0 3 3 3h10q3 0 3-3v-6M10 11l8-8q1-1 3 1t0 3L13 15l-4 1z",plus:"M5 12h14M12 5v14",up:"M12 20V4m-7 7 7-7 7 7",down:"M6 9l6 6 6-6",arrow:"M9 6l6 6-6 6",folder:"M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18",open:"M2 17V6q0-2 2-2h5l3 3h7q2 0 2 2M2 19l3-8h17l-3 9H3z",file:"M6 2h8l5 5v15H5V2zM13 2v6h6",copy:"M8 8h12v13H8zM15 5V2H3v13h2",check:"M4 12l5 5L20 6",x:"M6 6l12 12M18 6 6 18",wide:"M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5",globe:"M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20",shield:"M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6",spark:"M11 3q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9M19 2v6m-3-3h6",code:"M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18",external:"M13 4h7v7m0-7L9 15m1-9H4v14h14v-6",rotate:"M20 9A8 8 0 1 0 20 16M20 3v6h-6",clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",user:"M12 12a5 5 0 1 0 0-10 5 5 0 1 0 0 10M3 22a9 7 0 0 1 18 0"};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
root.querySelectorAll("[data-icon]").forEach(b=>{b.innerHTML=icon(b.dataset.icon);if(b.title)b.setAttribute("aria-label",b.title)});
function btn(parent,html,click,cls="",title=""){const b=document.createElement("button");b.className=cls;b.innerHTML=html;b.onclick=click;b.title=title;if(title)b.setAttribute("aria-label",title);parent.append(b);return b}
function line(parent,cls="row"){const d=document.createElement("div");d.className=cls;parent.append(d);return d}
let hideTimer;
function notify(text){clearTimeout(hideTimer);$("toast").textContent=text;$("toast").hidden=false;hideTimer=setTimeout(()=>$("toast").hidden=true,2300)}
async function copy(text){try{await navigator.clipboard.writeText(text)}catch{const t=document.createElement("textarea");document.body.append(t);t.value=text;t.select();const ok=document.execCommand("copy");t.remove();if(!ok)return notify("Trình duyệt không cho phép sao chép")}notify("Đã sao chép")}
const menu=$("menu"),modal=$("modal");
function popup(anchor,label,items,width=295){
 if(menu.anchor===anchor&&!menu.hidden){menu.hidden=true;return}
 menu.scrollTop=0;menu.anchor=anchor;menu.innerHTML='<div class="cap">'+esc(label)+'</div>';menu.style.width=Math.min(width,host.clientWidth-16)+"px";
 for(const [name,desc,fn,chosen,sym,warning] of items)btn(menu,(sym?icon(sym):"")+'<span class="grow">'+esc(name)+(desc?'<small>'+esc(desc)+'</small>':'')+'</span>'+(chosen?icon("check"):""),()=>{menu.hidden=true;fn()},warning?"warn":chosen?"chosen":"");
 menu.hidden=false;position(menu,anchor)
}
function position(menu,anchor){const r=anchor.getBoundingClientRect(),m=menu.getBoundingClientRect();
 const bounds=host.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(bounds.width-m.width-8,r.left-bounds.left))+"px";
 menu.style.top=Math.max(8,(r.bottom+7+m.height<bounds.bottom?r.bottom+7:r.top-m.height-7)-bounds.top)+"px";
}
document.addEventListener("pointerdown",e=>{if(!menu.contains(e.composedPath()[0])&&!menu.anchor?.contains(e.composedPath()[0]))menu.hidden=true});
function form(title,hint,fields,ok,fn){
 modal.innerHTML='<form><div class="row"><h2 class="grow">'+esc(title)+'</h2><button type="button" class="i" title="Đóng">'+icon("x")+'</button></div><p>'+esc(hint)+'</p>'+fields+'<div class="row"><span class="grow"></span><button class="primary">'+esc(ok)+'</button></div></form>';
 modal.querySelector(".i").onclick=()=>modal.close();modal.querySelector("form").onsubmit=e=>{e.preventDefault();if(fn(Object.fromEntries(new FormData(e.target)))!==false)modal.close()};modal.showModal()
}


let ctrl=false,blocked=false;
try{ctrl=localStorage.getItem("studio.ctrl")==="1"}catch{}
const key="studio.desk.v3";
let state={folders:[],links:{},profile:"A"};
try{Object.assign(state,JSON.parse(localStorage.getItem(key)||"{}"))}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{notify("Không lưu được tùy chọn")}}
const folded=new Set(), catalogs=new Map(), views=new Map();
let sessions=[],s=null,active=false,creating=false,checking=false;
const profile=()=>s?.profile||state.profile;
const pathOf=c=>state.links[c?.id]||"";
const action=fn=>act(async(...args)=>{if(!demo)return fn(...args);notify("Mở WorkSpace.exe để dùng AI Studio")});
const task=payload=>call("studio_task",{payload});
function side(show){$("sidebar").hidden=!show;$("expand").hidden=show}
function create(path="",p=profile(),model="",effort=""){
 if(creating)return;
 const id=crypto.randomUUID();
 creating=true;
 if(path)state.links[id]=path;
 $("search").value="";folded.delete(path);
 return request("create",id,true,{profile:p,model,effort,title:"Chat · "+new Date().toLocaleString()}).then(()=>{
 if(s?.id!==id){delete state.links[id];return}
 state.profile=p;save();$("prompt").focus();if(host.clientWidth<=650)side(false)
 }).finally(()=>creating=false)
}
function label(c){return state.links["title:"+c.id]||c.title}

state.design??={};state.names??={};state.accounts??=["A","B","G"];
const colors=["#9ca3af","#fa6969","#ff914c","#ffcb33","#33bf78","#4594fa","#b790ff","#fc8cbc"];
Object.assign(icons,{
 pin:"M8 3h8l-1 7 4 4H5l4-4zM12 14v8",
 trash:"M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
 book:"M5 4h14v16H5Q2 18 5 16h14M5 4v12M8 8h7",
 heart:"M12 21 3 12C-2 4 7 0 12 7c5-7 14-3 9 5z",
 terminal:"M3 4h18v16H3zM6 9l3 3-3 3m6 0h5",
 phone:"M6 2h12v20H6zM11 19h2",
 music:"M9 17V5l11-3v12M9 17a3 3 0 1 1-3-3h3M20 14a3 3 0 1 1-3-3h3",
 box:"M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 12v10",
 briefcase:"M2 7h20v14H2zM8 7V3h8v4M2 12h20m-11 0v2h2v-2",
 star:"M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z",
 chart:"M3 20h18M6 16V9m6 7V3m6 13v-5",
 flask:"M9 3h6m-5 0v7L4 20h16l-6-10V3M8 14h8",
 branch:"M6 3v14M18 7q0 6-12 6M6 17a2 2 0 1 0 .1 0M18 3a2 2 0 1 0 .1 0",
 cap:"M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v9",
 cloud:"M6 18a4 4 0 0 1 0-8 6 6 0 0 1 12 0 4 4 0 0 1 0 8z",
 db:"M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0",
 mail:"M2 5h20v14H2zM2 5l10 8L22 5",bolt:"M14 2 4 14h7l-1 8 10-13h-7z"
});
const symbols="folder book edit code terminal globe db briefcase star chart flask branch heart cap cloud box phone music mail bolt shield user clock spark".split(" ");
const projectName=path=>state.design[path]?.name||path.split(/[\\/]/).filter(Boolean).pop()||path;
function editProject(path){
 let {symbol="folder",color=colors[3]}=state.design[path]||{};
 form("Sửa project",path,'<input name="name" required maxlength="100" value="'+esc(projectName(path))+'"><div id="colors"></div><div id="symbols"></div>',"Lưu",d=>{
 if(!d.name.trim())return false;
 state.design[path]={name:d.name.trim(),symbol,color};save();nav()
 });
 const paint=()=>{
 $("colors").replaceChildren();$("symbols").replaceChildren();
 colors.forEach(c=>{const b=btn($("colors"),"",()=>{color=c;paint()},c===color?"sel":"",c);b.type="button";b.style.background=c});
 symbols.forEach(k=>{const b=btn($("symbols"),icon(k),()=>{symbol=k;paint()},symbol===k?"sel":"",k);b.type="button";b.style.color=color})
 };paint()
}
function projectMenu(path){
 return [
 ["Sửa project","Tên, biểu tượng và màu",()=>editProject(path),false,"edit"],
 [state.pin===path?"Bỏ ghim":"Ghim lên đầu","Chỉ ghim một project",()=>{state.pin=state.pin===path?"":path;save();nav()},false,"pin"],
 ["Gỡ project","Giữ thư mục và hội thoại",()=>form("Gỡ project?",projectName(path)+" · Chat sẽ chuyển sang Gần đây. Thư mục trên máy được giữ nguyên.","","Gỡ",()=>{
 state.folders=state.folders.filter(p=>p!==path);if(state.pin===path)state.pin="";
 delete state.design[path];for(const c of sessions)if(pathOf(c)===path)delete state.links[c.id];
 save();nav();if(!pathOf(s))$("scope").textContent="Ẩn danh · Không gắn project"
 }),false,"trash",true]
 ]
}
function chatMenu(c){
 return [
 ["Đổi tên","",()=>form("Tên phiên","",'<input name="name" required maxlength="100" value="'+esc(label(c))+'">',"Lưu",d=>{
 if(!d.name.trim())return false;state.links["title:"+c.id]=d.name.trim();save();nav();if(s?.id===c.id)$("topic").innerHTML='<span class="cut">'+esc(label(c))+'</span>'+icon("down")
 }),false,"edit"],
 ["Xóa đoạn chat","",()=>form("Xóa đoạn chat?",label(c)+" · Xóa lịch sử trên máy. Không thể hoàn tác.","","Xóa",action(async()=>{
 await request("delete",c.id,true);
 if(sessions.some(x=>x.id===c.id))return;
 delete state.links[c.id];delete state.links["title:"+c.id];views.delete(c.id);save();notify("Đã xóa đoạn chat")
 })),false,"trash",true]
 ]
}
function decorate(b,name,items){
 b.title="";b.setAttribute("aria-label",name);
 const cut=b.querySelector(".cut"),span=document.createElement("span");span.textContent=name;cut.replaceChildren(span);
 const hide=()=>{$("tip").hidden=true;span.style.animation="none"};
 b.onmouseleave=hide;b.onblur=hide;
 b.onmouseenter=()=>{
 const diff=span.scrollWidth-cut.clientWidth;
 if(diff<1)return;
 span.style.setProperty("--shift",-diff+"px");span.style.animation="marquee "+Math.max(3,diff/40)+"s ease-in-out infinite alternate";
 const tip=$("tip"),r=b.getBoundingClientRect(),h=host.getBoundingClientRect();tip.textContent=name;tip.hidden=false;
 tip.style.left=r.right-h.left+6+"px";tip.style.top=Math.min(r.top-h.top,h.height-tip.offsetHeight-5)+"px"
 };
 b.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();hide();menu.hidden=true;popup(b,name,items,235)}
}


// ---- Trợ lý / Bot chat / Tài khoản theo hãng (Kuma, branch Kuma) ----
state.assistants??={};state.openSec??={assist:true,bots:true};state.openVendor??={};
const KUMA_IMG="data:image/jpeg;base64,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";
const rawIcon=(inner,extra="")=>'<svg viewBox="0 0 24 24" aria-hidden="true" '+extra+'>'+inner+'</svg>';
const brandIcons={
 dot:rawIcon('<path fill="#f4f4f6" d="M12 2.6c1.7-1.5 4.4-1.1 5.8.6 1.9-.3 3.9 1 4.2 2.9 1.6.8 2.3 2.8 1.4 4.4.9 1.6.2 3.7-1.4 4.5-.3 1.9-2.3 3.2-4.2 2.9-1.4 1.7-4.1 2.1-5.8.6-1.7 1.5-4.4 1.1-5.8-.6-1.9.3-3.9-1-4.2-2.9-1.6-.8-2.3-2.8-1.4-4.5C1.7 8.9 2.4 6.9 4 6.1 4.3 4.2 6.3 2.9 8.2 3.2 9.6 1.5 12.3 1.1 12 2.6z"/><ellipse cx="9.4" cy="10.6" rx="1.05" ry="1.65" fill="#141414"/><ellipse cx="14.6" cy="10.6" rx="1.05" ry="1.65" fill="#141414"/>'),
 duet:rawIcon('<circle cx="12" cy="12" r="9.5" fill="#d97757"/><path d="M2.5 15.5c2.8-5.6 5.2-5.4 5.2-1.8 0 2.8-2.9 3.6-1.2 4.6 1.8 1 4.8-.6 4.8-4.4 0-3.2 3.4-4.2 3.9-1.2.4 2.6-1.8 4.6 1 4.8 2 .2 4-1.4 5.3-3" fill="none" stroke="#1a1a1a" stroke-width="1.9" stroke-linecap="round"/>'),
 grokbot:rawIcon('<circle cx="12" cy="12" r="10" fill="#101010" stroke="#3a3a3a"/><rect x="13.2" y="6.4" width="2.1" height="4.6" rx="1.05" fill="#fff" transform="rotate(18 14.2 8.7)"/><rect x="16.6" y="5.6" width="2.1" height="4.6" rx="1.05" fill="#fff" transform="rotate(18 17.6 7.9)"/>'),
 gemini:rawIcon('<defs><linearGradient id="gmG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4796e3"/><stop offset=".55" stop-color="#9177c7"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs><path fill="url(#gmG)" d="M12 1.8c.8 5.9 4.3 9.4 10.2 10.2-5.9.8-9.4 4.3-10.2 10.2C11.2 16.3 7.7 12.8 1.8 12 7.7 11.2 11.2 7.7 12 1.8z"/>'),
 gpt:rawIcon('<g fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 3.2 19.6 7.6v8.8L12 20.8 4.4 16.4V7.6z"/><path d="M12 3.2v8.8m0 0 7.6-4.4M12 12 4.4 7.6M12 12v8.8m0-8.8 7.6 4.4M12 12l-7.6 4.4"/></g>'),
 claude:rawIcon('<g stroke="#d97757" stroke-width="2.4" stroke-linecap="round">'+[0,30,60,90,120,150].map(a=>'<path d="M12 3.5v17" transform="rotate('+a+' 12 12)"/>').join("")+'</g>'),
 google:rawIcon('<path fill="#4285f4" d="M21.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.1h5.4a4.6 4.6 0 0 1-2 3v2.6h3.2c1.9-1.7 3-4.3 3-7.5z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.6c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#fbbc05" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9z"/><path fill="#ea4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6z"/>'),
 grok:rawIcon('<rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#101010" stroke="#3a3a3a"/><path d="M7 17.5 17.5 7M13.5 6.5h4v4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
 deepseek:rawIcon('<circle cx="12" cy="12" r="9.5" fill="#4d6bfe"/><path d="M6 15.5c2.5 1.8 6 2 9 .4 1.8-1 3-2.6 3.4-4.6-1 .8-2.2 1-3.4.6.4-1.2.2-2.6-.6-3.7C12.6 6.4 9.7 6 7.4 7.2 5.3 8.3 4.6 10.8 5.4 13c-.8.2-1.6 0-2.2-.6.4 1.3 1.4 2.4 2.8 3.1z" fill="#fff"/>'),
 muse:'<img src="'+KUMA_IMG+'" alt="">'
};
const vendorOf=p=>isClaude(p)?"claude":isAnti(p)?"google":"gpt";
const VENDORS=[
 {id:"gpt",name:"GPT",logo:brandIcons.gpt},
 {id:"claude",name:"Claude",logo:brandIcons.claude},
 {id:"google",name:"Google",logo:brandIcons.google},
 {id:"muse",name:"Muse",logo:brandIcons.muse},
 {id:"grok",name:"Grok",logo:brandIcons.grok}
];
const ASSISTANT_DEF={gpt:{icon:brandIcons.dot,name:"Dot"},claude:{icon:brandIcons.duet,name:"Duet"},google:{icon:brandIcons.gemini,name:"Agent"}};
function assistantRows(){
 const rows=state.accounts.map(p=>{
  const v=vendorOf(p),def=ASSISTANT_DEF[v],key=p;
  return {key,profile:p,icon:def.icon,title:provider(p).replace(/\s+/g,"")+" - "+(state.assistants[key]||def.name),sub:VENDORS.find(x=>x.id===v).name+" · "+provider(p),online:true};
 });
 rows.push({key:"muse",profile:null,icon:brandIcons.muse,title:"Muse - "+(state.assistants.muse||"Kuma"),sub:"Muse AI",online:true});
 rows.push({key:"grok",profile:null,icon:brandIcons.grokbot,title:"Grok - "+(state.assistants.grok||"GrokBot"),sub:"xAI",online:false});
 return rows;
}
const BOTS=[
 {name:"ChatGPT",url:"https://chatgpt.com",logo:brandIcons.gpt,sub:"chatgpt.com"},
 {name:"Claude",url:"https://claude.ai",logo:brandIcons.claude,sub:"claude.ai"},
 {name:"Gemini",url:"https://gemini.google.com",logo:brandIcons.google,sub:"gemini.google.com"},
 {name:"Grok",url:"https://grok.com",logo:brandIcons.grok,sub:"grok.com"},
 {name:"DeepSeek",url:"https://chat.deepseek.com",logo:brandIcons.deepseek,sub:"chat.deepseek.com"}
];
function sectionHead(n,key,label){
 const b=btn(n,'<span class="grow">'+label+'</span><span class="chev">'+icon("arrow")+'</span>',()=>{state.openSec[key]=!state.openSec[key];save();nav()},"secHead"+(state.openSec[key]?" open":""));
 return state.openSec[key];
}
function renderAssistants(n){
 if(!sectionHead(n,"assist","Trợ lý"))return;
 for(const a of assistantRows()){
  const row=line(n,"row");
  const b=btn(row,'<span class="ava">'+a.icon+'</span><span class="grow" style="min-width:0"><b>'+esc(a.title)+'</b><small>'+esc(a.sub)+'</small></span><span class="'+(a.online?"onDot":"offDot")+'"></span>',
   action(async()=>{if(!a.profile)return notify(a.title+" chưa kết nối trong WorkSpace");await create("",a.profile);notify("Đã mở chat với "+a.title)}),"assist grow",a.title);
  btn(row,icon("edit"),()=>form("Đổi tên trợ lý",a.title,'<input name="name" required maxlength="40" value="'+esc(state.assistants[a.key]||a.title.split(" - ")[1])+'">',"Lưu",d=>{
   if(!d.name.trim())return false;state.assistants[a.key]=d.name.trim();save();nav()
  }),"i ren","Đổi tên trợ lý");
 }
}
function renderBots(n){
 if(!sectionHead(n,"bots","Bot chat"))return;
 for(const bot of BOTS){
  btn(n,'<span class="ava">'+bot.logo+'</span><span class="grow" style="min-width:0"><b>'+esc(bot.name)+'</b><small>'+esc(bot.sub)+' · nhúng trong app</small></span><span class="onDot"></span>',
   action(()=>{openTab({name:bot.name,web:true,url:bot.url});notify("Đã mở "+bot.name+" trong app")}),"botRow",bot.name);
 }
}

function nav(){
 $("tip").hidden=true;
 const n=$("nav"),q=$("search").value.trim().toLowerCase();n.replaceChildren();
 renderAssistants(n);renderBots(n);
 const h=line(n,"cap row");h.innerHTML='<span class="grow">Projects</span>';
 const add=btn(h,icon("plus"),()=>popup(add,"Gắn thư mục",[
 ["Chọn thư mục…","",action(async()=>{const path=await call("pick_folder");if(path)link(path)}),false,"folder"],
 ...[...projects.values()].filter(p=>p.path).map(p=>[p.name,p.path,()=>link(p.path),false,"folder"])
 ]),"i","Thêm project");
 function link(path){if(!state.folders.includes(path))state.folders.unshift(path);save();nav();action(()=>create(path))()}
 function item(c){const name=label(c);const b=btn(n,'<span class="cut grow">'+esc(name)+'</span><time>'+esc(baseName(c.profile).at(-1))+'</time>',action(()=>{if(host.clientWidth<=650)side(false);return select(c.id)}),"chatLink "+(pathOf(c)?"sub ":"")+(s?.id===c.id?"sel":""),name+" · "+provider(c.profile));decorate(b,name,chatMenu(c))}
 const matches=c=>label(c).toLowerCase().includes(q);
 for(const path of [...state.folders].sort((a,b)=>Number(b===state.pin)-Number(a===state.pin))){
 const name=projectName(path),match=(path+name).toLowerCase().includes(q);
 const items=sessions.filter(c=>pathOf(c)===path&&(match||matches(c)));
 if(!match&&!items.length)continue;
 const row=line(n,"project");row.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();menu.hidden=true;popup(row,name,projectMenu(path),235)};
 const style=state.design[path]||{};
 const b=btn(row,'<span class="ico">'+icon(symbols.includes(style.symbol)?style.symbol:"folder")+'</span><span class="cut grow"></span>'+(state.pin===path?icon("pin"):""),()=>{folded.has(path)?folded.delete(path):folded.add(path);nav()});
 if(colors.includes(style.color))b.querySelector(".ico").style.color=style.color;
 decorate(b,name,projectMenu(path));
 btn(row,icon("plus"),action(()=>create(path)),"i","Chat mới trong "+name);
 if(q||!folded.has(path))items.forEach(item)
 }
}
$("new").onclick=action(()=>create());
$("hide").onclick=()=>side(false);$("expand").onclick=()=>side(true);
$("search").oninput=nav;
$("find").onclick=()=>{side(true);const f=$("search");f.hidden=!f.hidden;f.value="";nav();f.focus()};


const isClaude=p=>/^H[A-Z]$/.test(p),isAnti=p=>/^G[A-Z]?$/.test(p);
const accountKey=(v,c)=>v==="Claude"?"H"+c:v==="Anti"?(c==="A"?"G":"G"+c):c==="G"?"CXG":c;
function baseName(p){return isClaude(p)?"Claude "+p[1]:isAnti(p)?"Anti "+(p[1]||"A"):"Codex "+p.at(-1)}
const provider=p=>state.names[p]||baseName(p);
const infos=new Map(),inflight=new Map();
function limits(p){return infos.get(p)?.windows||[]}
const windowsFor=p=>[300,10080].map(minutes=>limits(p).filter(w=>w.minutes===minutes).sort((a,b)=>b.used-a.used)[0]);
const extraWindows=p=>limits(p).filter(w=>w.minutes!==300&&w.minutes!==10080);
const left=w=>w?Math.max(0,Math.min(100,Math.round(100-w.used))):null;
function reset(w){
 const at=w?.resetIso?Date.parse(w.resetIso):Number(w?.reset)*1000;
 if(!Number.isFinite(at)||at<=0)return "Chưa có giờ đặt lại";
 const n=Math.ceil((at-Date.now())/60000);
 const text=n>0?"Còn "+(n>=1440?Math.floor(n/1440)+" ngày ":"")+(n>=60?Math.floor(n%1440/60)+"h ":"")+n%60+" phút":"Đã đến hạn · Cần làm mới";
 return text+" · "+new Date(at).toLocaleString()
}
function rings(){
 const p=profile();
 $("account").innerHTML='<span class="avatar" style="background:var(--inset);border:1px solid var(--line);overflow:hidden">'+(VENDORS.find(v=>v.id===vendorOf(p))?.logo||"")+'</span><span class="grow cut" id="who"><b>'+esc(provider(p))+'</b></span>';
 const rows=[...windowsFor(p).filter(Boolean),...extraWindows(p)];
 const parts=rows.length>1?[[215,28,rows[0]],[-35,48,rows[1]]]:[[-90,100,rows[0]]];
 $("quota").innerHTML='<svg viewBox="0 0 36 36"><path fill="currentColor" opacity=".4" d="M18 11l7 7-7 7-7-7z"/>'+parts.map(([angle,size,w])=>{
 const arc=n=>'<circle cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="'+n+' 100"/>';
 return '<g transform="rotate('+angle+' 18 18)" fill="none" stroke-width="2.5" stroke-linecap="round"><g stroke="var(--line)">'+arc(size)+'</g><g stroke="currentColor">'+(left(w)>0?arc(left(w)*size/100):"")+'</g></g>'
 }).join("")+'</svg>';
 $("quota").setAttribute("aria-label",rows.map(w=>(w.minutes===10080?"1 tuần":w.minutes/60+"h")+" · "+left(w)+"%").join(", ")||"Chưa có hạn mức")
}
async function refresh(p=profile()){
 if(demo)return;
 checking=true;rings();
 try{
 const result=await task({op:"profileInfo",profile:p});
 infos.set(p,{...result,at:Date.now()});return result
 }finally{checking=false;rings()}
}
function usage(details){
 const p=profile(),q=$("quota");
 if(menu.anchor===q)menu.hidden=true;
 const items=windowsFor(p).map((w,i)=>w&&[(i?"1 tuần":"5 giờ")+"    ·    "+(w?"Còn "+left(w)+"%":"Chưa có dữ liệu"),details?reset(w):"",()=>usage(true)]).filter(Boolean);
 for(const w of extraWindows(p))items.push([(w.minutes===1440?"1 ngày":w.minutes?w.minutes+" phút":"Chu kỳ khác")+" · Còn "+left(w)+"%",details?reset(w):"",()=>usage(true)]);
 if(!items.length)items.push(["Chưa có dữ liệu","",()=>usage(true)]);
 if(details)items.push(["Làm mới hạn mức",infos.get(p)?.at?"Kiểm tra lúc "+new Date(infos.get(p).at).toLocaleTimeString():"",action(async()=>{await refresh(p);if(profile()===p)usage(true)}),false,"rotate"]);
 popup(q,provider(p),items,details?330:238);menu.detail=details
}
$("quota").onmouseenter=()=>{if(menu.hidden)usage(false)};
$("quota").onmouseleave=()=>{if(menu.anchor===$("quota")&&!menu.detail)menu.hidden=true};
$("quota").onclick=()=>{if(menu.anchor===$("quota")&&menu.detail&&!menu.hidden)menu.hidden=true;else usage(true)};
function renameAccount(p){
 form("Đổi tên tài khoản",baseName(p),'<input name="name" required maxlength="60" value="'+esc(provider(p))+'">',"Lưu",d=>{
 if(!d.name.trim())return false;state.names[p]=d.name.trim();save();rings();nav()
 })
}
let loggingIn=false;
function login(){
 if(loggingIn)return notify("Đang chờ đăng nhập");
 form("Thêm tài khoản","Đăng nhập qua CLI chính thức trong trình duyệt. Claude hiện chỉ hỗ trợ kết nối.",'<select name="vendor"><option>Codex</option><option>Anti</option><option>Claude</option></select><small id="slot"></small>',"Đăng nhập",({vendor})=>action(async()=>{
 loggingIn=true;
 try{
 for(const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ"){
 const p=accountKey(vendor,c);
 if(state.accounts.includes(p)){
 const row=await refresh(p).catch(()=>null);
 if(row?.status==="local")continue;
 if(row&&!["signedOut","profile"].includes(row.status))throw Error("Chưa xác định được trạng thái "+baseName(p))
 }
 notify("Đang kết nối "+baseName(p));
 await task({op:"loginEmpty",profile:p});
 const row=await refresh(p);
 if(row.status!=="local")throw Error("Chưa xác nhận đăng nhập");
 if(!state.accounts.includes(p))state.accounts.push(p);
 save();rings();notify("Đã kết nối "+baseName(p));if(!isClaude(p))loadModels(p).catch(()=>{});return
 }
 notify("Đã đủ 26 hồ sơ")
 }finally{loggingIn=false}
 })())
}

let stream=null,history=[],note="",pending="",configuring=false;
const writable=()=>!configuring&&!s?.archive&&!history.some(t=>["running","queued","uncertain","scheduled","paused"].includes(t.state));
function canConfigure(){
 if(writable())return true;
 notify(s?.archive?"Phiên lưu trữ chỉ đọc":"Hãy hoàn tất hoặc hủy lượt đang chờ trước khi đổi cấu hình.");
 return false
}
async function configure(op,expected,payload){
 if(!active||s?.id!==expected.id||profile()!==expected.profile||s.count!==expected.count||!canConfigure())return;
 configuring=true;
 $("send").disabled=true;
 try{
   await request(op,"",false,{from:expected.profile,count:expected.count,...payload});
 }finally{
   configuring=false;
   $("send").disabled=demo||blocked||$("prompt").disabled||!$("prompt").value.trim()
 }
}
function editMemo(){
 if(!s||!canConfigure())return;
 const current=s;
 form("Memo của cuộc trò chuyện","Ghi chú này đi kèm mỗi câu hỏi trong chat này, kể cả khi đổi tài khoản. Xóa nội dung rồi lưu để bỏ ghim.",
 '<textarea name="note" class="memoText" maxlength="4000" placeholder="Mục tiêu, quy ước, quyết định cần nhớ…">'+esc(note)+'</textarea>'+
 (pending?'<label>Ngữ cảnh chờ gửi một lần<textarea name="pending" class="memoText" maxlength="8000">'+esc(pending)+'</textarea></label>':""),
 "Lưu",action(d=>configure("saveMemo",current,d)))
}
function contextFor(p){
 // Only completed turns in this side chat since the destination last participated.
 const messages=history.filter(t=>t.session===s.id&&t.state==="completed");
 const recent=messages.slice(messages.findLastIndex(t=>t.profile===p)+1);
 const clip=t=>{const text=window.PhoneDev.redact(t||"");return text.length>3200?text.slice(0,1600)+"\n[…]\n"+text.slice(-1500):text};
 const chunks=[];let size=0;
 for(const t of recent.slice(-12).reverse()){
   const block="User: "+clip(t.text)+"\nAssistant: "+clip(t.reply);
   if(size+block.length+2>7950)break;
   chunks.unshift(block);size+=block.length+2
 }
 return {value:chunks.join("\n\n"),omitted:recent.length-chunks.length}
}
async function switchAccount(p){
 if(isClaude(p))return notify("Claude hiện chỉ hỗ trợ kết nối");
 if(profile()===p)return refresh(p);
 if(!s){const row=await refresh(p);if(row.status==="local"){state.profile=p;save();rings()}else notify("Hồ sơ chưa đăng nhập");return}
 if(!canConfigure())return;
 const current=s;
 const change=async context=>{
   await configure("switchProfile",current,{profile:p,context});
   if(s?.id!==current.id||profile()!==p)return;
   state.profile=p;save();notify("Đã chuyển sang "+provider(p));
   if(!cached(p).length)loadModels(p).catch(()=>{});
   await refresh(p)
 };
 const transfer=contextFor(p);
 if(!transfer.value&&!note)return change("");
 form("Chuyển sang "+provider(p),
 "Giữ nguyên chat. Nội dung dưới đây chỉ được gửi cùng câu hỏi tiếp theo. Kiểm tra thông tin nhạy cảm trước khi chuyển.",
 (note?'<label>Memo ghim · Dùng cho mọi lượt<textarea class="memoText" readonly>'+esc(note)+'</textarea></label>':"")+
 '<label>Ngữ cảnh gửi một lần · Có thể sửa hoặc xóa<textarea class="memoText" name="context" maxlength="8000">'+esc(transfer.value)+'</textarea></label>'+
 (transfer.omitted?'<small>Đã lược bớt '+transfer.omitted+' lượt cũ để giới hạn độ dài.</small>':""),
 "Chuyển tài khoản",action(d=>change(d.context)))
}

function accountContext(e,p){
 e.preventDefault();e.stopPropagation();menu.hidden=true;
 popup($("account"),provider(p),[["Đổi tên tài khoản","",()=>renameAccount(p),false,"edit"]])
}
$("account").oncontextmenu=e=>accountContext(e,profile());
function accountPanel(anchor){
 if(menu.anchor===anchor&&!menu.hidden){menu.hidden=true;return}
 menu.anchor=anchor;menu.replaceChildren();menu.style.width=Math.min(320,host.clientWidth-16)+"px";
 line(menu,"cap").textContent="Tài khoản theo hãng";
 for(const v of VENDORS){
  const accs=state.accounts.filter(p=>vendorOf(p)===v.id);
  const open=!!state.openVendor[v.id];
  btn(menu,'<span class="ava">'+v.logo+'</span><span class="grow"><b>'+v.name+'</b></span><span class="accCount">'+accs.length+' acc</span><span class="chev" style="transform:rotate('+(open?90:0)+'deg)">'+icon("arrow")+'</span>',
   ()=>{state.openVendor[v.id]=!open;save();accountPanel(anchor);menu.hidden=false;position(menu,anchor)},"vendorRow",v.name);
  if(!open)continue;
  if(!accs.length)line(menu,"cap").textContent="Chưa kết nối tài khoản "+v.name;
  for(const p of accs){
   const b=btn(menu,'<span class="'+(profile()===p?"onDot":"offDot")+'"></span><span class="grow">'+esc(provider(p))+(isClaude(p)?'<small>Chỉ hỗ trợ kết nối</small>':"")+'</span>'+(profile()===p?icon("check"):""),
    action(()=>{menu.hidden=true;return switchAccount(p)}),"accRow"+(profile()===p?" sel":""),provider(p));
   b.oncontextmenu=ev=>accountContext(ev,p);
  }
 }
 btn(menu,icon("plus")+'<span class="grow">Thêm tài khoản</span>',()=>{menu.hidden=true;login()},"vendorRow","Thêm tài khoản");
 menu.hidden=false;position(menu,anchor);
}
$("account").onclick=e=>accountPanel(e.currentTarget);
const auto=document.getElementById("studio-auto-models");
try{auto.checked=localStorage.getItem("studio.autoModels")==="1"}catch{}
auto.onchange=()=>{try{localStorage.setItem("studio.autoModels",auto.checked?"1":"0")}catch{}};
function cached(p){
 if(!catalogs.has(p))try{
 const list=JSON.parse(localStorage.getItem("studio.models.v1."+p));
 if(Array.isArray(list)&&list.length)catalogs.set(p,list)
 }catch{}
 return catalogs.get(p)||[]
}
function loadModels(p,force=false){
 if(!force&&cached(p).length)return Promise.resolve(cached(p));
 if(inflight.has(p))return inflight.get(p);
 const promise=task({op:"models",profile:p}).then(list=>{
 if(!Array.isArray(list)||!list.length)throw Error("CLI chưa trả danh sách model");
 catalogs.set(p,list);
 try{localStorage.setItem("studio.models.v1."+p,JSON.stringify(list))}catch{}
 return list
 }).finally(()=>inflight.delete(p));
 inflight.set(p,promise);return promise
}
if(!demo)setTimeout(async()=>{
 for(const p of [...state.accounts]){
 if(isClaude(p)||(!auto.checked&&cached(p).length))continue;
 try{await loadModels(p,auto.checked)}catch{}
 }
},1800);
function modelGroups(p,raw){
 if(!isAnti(p))return raw;
 const levels=["none","minimal","low","medium","high","xhigh","max"];
 const groups=new Map(),result=[];
 for(const m of raw){
   const match=m.name.match(/^(.+?)\s*\((none|minimal|low|light|medium|high|x[- ]?high|extra high|max)\)$/i);
   if(!match){result.push(m);continue}
   const name=match[1].trim(),key=name.toLowerCase();
   if(!groups.has(key)){
     const group={name,id:m.id,variants:[]};groups.set(key,group);result.push(group)
   }
   const reasoningEffort=match[2].toLowerCase().replace("light","low").replace(/^(extra |x[- ]?)high$/,"xhigh");
   groups.get(key).variants.push({reasoningEffort,id:m.id})
 }
 for(const g of groups.values())g.variants.sort((a,b)=>levels.indexOf(a.reasoningEffort)-levels.indexOf(b.reasoningEffort));
 return result
}
const matchesModel=(m,id)=>m.id===id||m.variants?.some(v=>v.id===id);
function modelMenu(anchor,selected){
 const p=profile(),id=s?.id,current=s;
 let list=modelGroups(p,cached(p));
 menu.hidden=true;popup(anchor,"",[],288);menu.replaceChildren();
 const head=line(menu,"modelHead row");
 const toggle=btn(head,"","", "grow");
 const reload=btn(head,icon("rotate"),action(async()=>{
 reload.disabled=true;
 try{
 list=await loadModels(p,true);
 if(s?.id===id&&menu.anchor===anchor&&!menu.hidden)modelMenu(anchor,selected)
 }finally{reload.disabled=false}
 }),"i","Tải lại model");
 const choices=line(menu,"modelChoices");
 const levels=line(menu,"levels");
 function show(m){
 const options=(isAnti(p)?m?.variants||[]:(m?.efforts||[])).filter(e=>["none","minimal","low","medium","high","xhigh","max"].includes(e.reasoningEffort));
 let index=options.findIndex(e=>e.id&&e.id===s?.model);
 if(index<0)index=Math.max(0,options.findIndex(e=>e.reasoningEffort===(s?.effort||"medium")));
 let track,ticks,slider;
 levels.replaceChildren();
 const update=(position=index)=>{
 const effort=options[index]?.reasoningEffort||"";
 toggle.innerHTML="<b>"+esc(({low:"Light",medium:"Medium",high:"High",xhigh:"Extra high",minimal:"Minimal",none:"None"})[effort]||"Mặc định")+"</b><small>"+esc(m?.name||"Model mặc định")+" ›</small>";
 toggle.title=options[index]?.description||"Chọn model";
 if(track){
   track.style.setProperty("--value",position/(options.length-1));
   slider.setAttribute("aria-valuetext",toggle.querySelector("b").textContent);
   [...ticks.children].forEach((dot,i)=>dot.classList.toggle("passed",i<position));
 }
 };
 toggle.onclick=()=>choices.hidden=!choices.hidden;
 if(options.length>1){
 track=line(levels,"levelTrack");ticks=line(track,"ticks");
 ticks.setAttribute("aria-hidden","true");
 for(const _ of options)ticks.append(document.createElement("i"));
 slider=document.createElement("input");slider.type="range";slider.min=0;slider.step="any";slider.max=options.length-1;slider.value=index;slider.setAttribute("aria-label","Mức suy luận");

 const move=()=>{const x=Number(slider.value);index=Math.round(x);update(x)};
 const snap=()=>{index=Math.round(Number(slider.value));slider.value=index;update()};
 slider.oninput=move;
 slider.onchange=slider.onpointerup=slider.onpointercancel=slider.onblur=snap;
 slider.onkeydown=e=>{
   const i=({ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:options.length-1})[e.key];
   if(i!=null){e.preventDefault();slider.value=Math.max(0,Math.min(options.length-1,i));snap()}
 };
 track.append(slider)
 }
 update();
 if(!list.length)line(levels,"cap").textContent=inflight.has(p)?"Đang tải…":"Chưa có danh sách · Nhấn ↻ để tải";
 btn(levels,"Áp dụng",action(()=>{
   menu.hidden=true;
   if(profile()!==p||s?.id!==id)return;
   const model=m?.variants?.[index]?.id||m?.id||"",effort=isAnti(p)?"":options[index]?.reasoningEffort||"";
   if(!current)return create("",p,model,effort);
   return configure("setModel",current,{model,effort})
 }),"applyModel")
 }
 for(const m of [{name:"Mặc định",id:""},...list])btn(choices,esc(m.name),()=>{choices.hidden=true;show(m);position(menu,anchor)},matchesModel(m,s?.model||"")?"chosen":"");
 choices.hidden=!!s?.model&&list.some(m=>matchesModel(m,s.model));
 show(list.find(m=>matchesModel(m,selected||s?.model)));
 const observer=new ResizeObserver(()=>{if(!menu.contains(head)||menu.hidden)return observer.disconnect();position(menu,anchor)});
 observer.observe(menu);position(menu,anchor);
 if(inflight.has(p))inflight.get(p).then(()=>{if(menu.contains(head)&&!menu.hidden)modelMenu(anchor,selected)}).catch(()=>{if(menu.contains(head))show()})
}
$("model").onclick=e=>modelMenu(e.currentTarget);
$("access").innerHTML=icon("shield")+" Cần duyệt";
$("access").onclick=e=>popup(e.currentTarget,"Quyền · Chat văn bản",[
 ["Cần duyệt","Xem lại nội dung trước khi gửi. Không chạy lệnh.",()=>{},true,"shield"],
 ["Auto approve","Chưa hỗ trợ trong phiên văn bản",()=>notify("Chưa cấp quyền tự động"),false,"bolt"],
 ["Full action","Chưa hỗ trợ thực thi toàn quyền",()=>notify("Không thay đổi quyền"),false,"star",true]
]);
$("topic").onclick=e=>popup(e.currentTarget,"Hội thoại",[
 ...(s?[["Memo của chat","Ghi chú chung cho các tài khoản",editMemo,false,"book"],...chatMenu(s)]:[]),

 ["Ctrl + Enter để gửi","",()=>{ctrl=!ctrl;try{localStorage.setItem("studio.ctrl",ctrl?"1":"0")}catch{}},ctrl]
]);
$("scope").onclick=action(()=>pathOf(s)?call("open_external",{target:pathOf(s)}):notify("Không gắn thư mục"));
$("prompt").oninput=()=>{
 draft($("prompt").value);
 $("send").disabled=demo||blocked||$("prompt").disabled||!$("prompt").value.trim()
};
$("send").onclick=action(async()=>{
 const value=$("prompt").value;if(configuring||!value.trim())return;
 if(!s){await create();if(!s)return;$("prompt").value=value}
 $("prompt").oninput();
 if(!$("send").disabled){$("send").disabled=true;await submit()}
});
$("prompt").onkeydown=e=>{
 if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&!e.repeat&&(!ctrl||e.ctrlKey)){e.preventDefault();$("send").click()}
};

function render(data,session,turns,force,ui){
 history=turns;note=data.note||"";pending=data.pending||"";
 $("memo").hidden=!note&&!pending;
 $("memo").textContent=pending?"Memo · Chờ gửi":"Memo";
 $("memo").onclick=editMemo;
 const changed=s?.id!==session?.id;
 sessions=data.sessions;s=session;
 for(const c of sessions)if(!state.accounts.includes(c.profile))state.accounts.push(c.profile);
 if(changed&&active&&!infos.has(profile()))act(()=>refresh())();
 if(changed){menu.hidden=true;pane(false);if(view().tab&&host.clientWidth>930)pane(true)}
 nav();rings();
 $("topic").innerHTML='<span class="cut">'+esc(s?label(s):"Chat ẩn danh")+'</span>'+icon("down");
 $("scope").textContent=pathOf(s)||"Ẩn danh · Không gắn project";
 $("scope").title=pathOf(s)?"Mở thư mục · Không tự gửi source":"Lịch sử vẫn lưu trên máy";
 $("summary").textContent=ui.summary||"— tokens · USD —";
 $("summary").title="Ước tính theo giá API Models.dev cho các lượt có đơn giá. Không phải phí thuê bao.";
 const modelName=modelGroups(profile(),cached(profile())).find(m=>matchesModel(m,s?.model))?.name||s?.model||"Model mặc định";
 $("model").innerHTML='<span>'+esc(modelName)+'</span>'+icon("down");
 $("model").title=modelName;
 if((changed||s)&&$("prompt").value!==ui.draft)$("prompt").value=ui.draft;
 $("prompt").disabled=demo||ui.locked;
 blocked=ui.blocked;
 $("send").disabled=demo||blocked||ui.locked||!$("prompt").value.trim();
 const t=$("thread"),offset=t.scrollTop,end=force||changed||t.scrollHeight-offset-t.clientHeight<50;
 t.replaceChildren();const body=line(t,"inner");
 if(!turns.length){
 const d=line(body,"center");d.innerHTML=icon("spark")+"<h2>"+esc(pathOf(s)?.split(/[\\/]/).pop()||"Bạn muốn bắt đầu từ đâu?")+"</h2><p>"+(demo?"Mở WorkSpace.exe để dùng AI Studio":pathOf(s)?"Chọn file và chèn đoạn cần hỏi. Không tự gửi source.":"Chat không gắn project · Lịch sử lưu trên máy")+"</p>";
 btn(d,icon("file")+" Mở file",action(pick),"suggest");
 btn(d,icon("globe")+" Mở web",web,"suggest")
 }
 stream=null;
 for(const turn of turns){
 const u=turn.usage;
 for(const me of [true,false]){
 const text=me?turn.text:turn.reply,d=line(body,me?"msg me":"msg");
 if(!me)line(d,"by row").innerHTML=icon("spark")+esc(provider(turn.profile||s.profile)+(u?.model?" · "+u.model:""));
 if(text||(!me&&turn.state==="running")){
   const el=document.createElement(me?"div":"p");el.className=me?"bubble":"";el.textContent=text||"";d.append(el);
   if(!me&&turn.state==="running")stream={id:turn.id,el}
 }
 const meta=line(d,"meta row");
 if(text)btn(meta,icon("copy"),()=>copy(text),"i","Sao chép");
 if(!me){
 meta.append(status(turn.state)+(u?" · "+count(u.input)+" in / "+count(u.output)+" out":"")+" · "+usd(turn.pico));
 meta.title="Giá API tham khảo · Models.dev. Dấu — khi chưa đủ dữ liệu.";
 turnControls(meta,turn)
 }
 }
 }


 t.scrollTop=end?t.scrollHeight:offset
}
const view=()=>{
 const k=s?.id||"";
 if(!views.has(k))views.set(k,{tabs:[],tab:null});
 return views.get(k)
};
const webNodes={browser:document.createElement("div"),address:document.createElement("form")};
webNodes.browser.id="nativeBox";webNodes.address.id="address";
webNodes.address.innerHTML='<button type="button" data-web="back" title="Quay lại">←</button><button type="button" data-web="forward" title="Tiến">→</button><button type="button" data-web="reload" title="Tải lại">↻</button><input placeholder="https://… / localhost:7019" aria-label="URL" autocomplete="off" spellcheck="false" required><button type="submit">Mở</button>';
webNodes.url=webNodes.address.querySelector("input");
const browser=window.setupStudioWeb({call,act,demo,lookup:id=>webNodes[id]});
function pane(show){
 browser.close();
 $("split").hidden=$("pane").hidden=!show;
 if(!show)$("shell").classList.remove("wide");else draw()
}
function openTab(a){
 const v=view(),i=v.tabs.findIndex(t=>t.name===a.name&&t.folder===a.folder&&t.web===a.web);
 if(i>=0)v.tabs[i]=a;else v.tabs.push(a);
 v.tab=a;pane(true)
}
function web(){openTab(view().tabs.find(t=>t.web)||{name:"Web",web:true})}
async function pick(){
 const id=s?.id,f=await task({op:"pickText"});
 if(f&&id===s?.id)openTab(f)
}
function insert(f){
 if(!f||f.web)return notify("Hãy mở file văn bản trước");
 const el=$("prompt"),selection=root.getSelection?.();
 const text=selection?.anchorNode&&$("view").contains(selection.anchorNode)&&selection.toString()||f.text;
 const block="\n"+f.name+"\n"+text+"\n";
 if(el.value.length+block.length>8000)return notify("Tối đa 8.000 ký tự. Bôi đen đoạn ngắn hơn trong file.");
 el.setRangeText(block);el.oninput();el.focus();notify("Kiểm tra nội dung nhạy cảm trước khi gửi")
}
function draw(){
 const v=view(),t=v.tab,tabs=$("tabs"),bar=$("pathbar"),box=$("view");
 for(const el of [tabs,bar,box])el.replaceChildren();
 for(const a of v.tabs){
 const r=line(tabs,"tab row"+(a===t?" sel":""));
 btn(r,icon(a.web?"globe":"file")+'<span class="cut">'+esc(a.name)+'</span>',()=>{if(v.tab!==a){v.tab=a;pane(true)}},"grow",a.name);
 btn(r,icon("x"),()=>{v.tabs.splice(v.tabs.indexOf(a),1);if(a===t)v.tab=v.tabs.at(-1);pane(!!v.tab)},"i","Đóng tab")
 }
 tabs.querySelector(".sel")?.scrollIntoView({block:"nearest",inline:"nearest"});
 box.classList.toggle("browser",!!t.web);
 if(t.web){
 bar.append(webNodes.address);box.append(webNodes.browser);
 browser.show();
 if(t.url){webNodes.url.value=t.url;webNodes.address.requestSubmit()}
 return
 }
 bar.innerHTML='<span class="grow cut">'+esc(t.name)+'</span>';
 btn(bar,icon("copy"),()=>copy(t.text),"i","Sao chép");
 btn(bar,icon("plus"),()=>insert(t),"i","Chèn văn bản vào câu hỏi");
 btn(bar,icon("open")+" Open in folder",action(()=>call("open_external",{target:t.folder})));
 const pre=document.createElement("pre");pre.textContent=t.text;line(box,"doc").append(pre)
}
webNodes.address.addEventListener("submit",()=>{if(view().tab?.web)view().tab.url=webNodes.url.value});
$("plus").onclick=e=>popup(e.currentTarget,"Thêm ngữ cảnh",[
 ["Mở file","Chỉ xem trên máy",action(pick),false,"file"],
 ["Chèn văn bản","Đoạn đã chọn hoặc toàn bộ file đang mở",()=>insert(view().tab),false,"plus"],

]);
$("addTab").onclick=e=>popup(e.currentTarget,"Tab mới",[["Mở file","UTF-8 · Tối đa 2 MB",action(pick),false,"file"],["Website","",web,false,"globe"]]);
$("close").onclick=()=>pane(false);
$("right").onclick=e=>{if(!$("pane").hidden)pane(false);else if(view().tab)pane(true);else $("addTab").onclick(e)};
function full(on){
 host.classList.toggle("full",on);
 $("full").setAttribute("aria-pressed",String(on));
 $("full").title=on?"Thu về cửa sổ WorkSpace":"Toàn cửa sổ · Esc để thoát";
 browser.resize()
}
$("full").onclick=()=>full(!host.classList.contains("full"));
$("wide").onclick=()=>{$("shell").classList.toggle("wide");browser.resize()};
$("split").onpointerdown=e=>{e.preventDefault();$("split").setPointerCapture(e.pointerId)};
$("split").onpointermove=e=>{if($("split").hasPointerCapture(e.pointerId))$("shell").style.setProperty("--right",Math.max(310,Math.min(host.getBoundingClientRect().right-e.clientX,host.clientWidth-$("sidebar").offsetWidth-420))+"px")};
root.addEventListener("keydown",e=>{
 e.stopPropagation();
 if(e.key==="Escape"){if(!menu.hidden)menu.hidden=true;else if($("shell").classList.contains("wide"))$("wide").click();else if(!modal.open)full(false);return}
 if(e.ctrlKey){const id=e.altKey?({KeyN:"new",KeyB:"right"})[e.code]:e.code==="KeyK"?"find":null;if(id){e.preventDefault();$(id).click()}}
});
let last=0;
new ResizeObserver(()=>{
 const width=host.clientWidth;if(!width)return;
 if(width<=930&&last>930)pane(false);
 if(!last||(width<=650)!==(last<=650))side(width>650);
 if(width!==last)$("shell").style.removeProperty("--right");
 last=width;browser.resize()
}).observe(host);
pane(false);
function appendDelta(id,text){
 if(!stream||stream.id!==id)return false;
 if(text){
   const t=$("thread"),follow=t.scrollHeight-t.scrollTop-t.clientHeight<50;
   stream.el.append(text);
   if(follow)t.scrollTo({top:t.scrollHeight,behavior:"instant"})
 }
 return true
}
return {render,appendDelta,suspend(){active=false;menu.hidden=true;pane(false);full(false)},resume(){active=true;if(!infos.has(profile()))act(refresh)()}}
};
