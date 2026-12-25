window.setupStudioDesk=({preview,call,act,demo,projects,select,request,status,turnControls,usd,count,submit,draft,ai})=>{
const localStorage=preview?.storage??{getItem:k=>window.localStorage.getItem(k),setItem:(k,v)=>window.localStorage.setItem(k,v)};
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
#shell{position:relative;display:flex;height:calc(100% - var(--ws-bar-height,50px));width:100%}aside,main,#pane{display:flex;flex-direction:column;min-width:0;min-height:0}aside{width:var(--rail-width);background:var(--side);border-right:1px solid var(--line);padding:0 10px;flex:none}main{flex:1;position:relative}
.bar{height:var(--ws-bar-height,53px);padding:0 var(--ws-gutter,15px);border-bottom:1px solid var(--line);flex:none}

#new{justify-content:flex-start;width:100%;font-size:15px;padding:9px 10px;margin:9px 0 6px;background:var(--sel);border:1px solid var(--line)}
#new:hover{background:var(--line)}


#assistants,#botChat{width:100%;justify-content:flex-start;padding:8px 10px;margin:0 0 6px;min-height:39px;color:var(--text);border:1px solid transparent}
#assistants:hover,#botChat:hover,#botChat.sel{background:var(--sel);border-color:var(--line)}
#assistants .botCount{font-size:11px;font-variant-numeric:tabular-nums;color:var(--sub)}
#shell.webBotMode>main,#shell.webBotMode>#split,#shell.webBotMode>#pane{display:none!important}
#webChatArea{display:flex;flex-direction:column;flex:1;min-width:0;min-height:0;background:var(--bg);overflow:hidden}
#webChatArea .webBotHeader{min-height:58px;padding:10px 16px;gap:10px;border-bottom:1px solid var(--line);flex:none}
.webBotHeading{display:grid;gap:1px;line-height:1.35}
.webBotHeading b{font-size:17px;font-weight:650}
.webBotHeading small{font-size:11px;color:var(--sub)}
.webBotChip .vendorMark{width:28px;height:28px;border-radius:8px}
.webBotChip .vendorMark svg{width:20px;height:20px}
.webBotChip b{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis}

#webBotWorkspace{display:flex;flex:1;flex-direction:column;min-height:0;margin:0 16px 12px;border:1px solid var(--line);border-radius:13px;overflow:hidden;background:var(--panel)}
#webBotToolbar{display:flex;gap:5px;align-items:center;min-height:44px;padding:6px 10px;flex:none;border-bottom:1px solid var(--line)}
#webBotToolbar .i{width:28px;height:28px}
#webBotToolbar .vendorMark{width:24px;height:24px;border-radius:7px;font-size:9px}
#webBotToolbar .vendorMark svg{width:17px;height:17px}
#webBotCurrent{display:flex;align-items:center;gap:7px;flex:1;min-width:0;font-size:13px;font-weight:600}
#webBotStatus{min-height:32px;display:flex;align-items:center;border-bottom:1px solid var(--line);font-size:11px;color:var(--sub);padding:5px 12px;background:var(--inset);flex:none}
#webBotBox{min-height:0;flex:1;display:grid;place-items:center;position:relative}
#webBotBox .webBotPlaceholder{max-width:400px;text-align:center;color:var(--sub);padding:20px}
.webBotPlaceholder svg{width:32px;height:32px;color:var(--accent)}
.webBotPlaceholder h3{font-size:18px;font-weight:600;color:var(--text);margin:12px 0 6px}
.webBotPlaceholder p{font-size:12px;margin:0}
@container(max-width:650px){#webChatArea .webBotHeader{padding:8px 10px}.webBotHeading small{font-size:10px}}
#botPanel{width:min(450px,94vw);max-height:80vh;padding:18px}
#botPanel .botHeader{gap:12px;justify-content:space-between}
#botPanel h2{font-size:18px;margin:0}
#botPanel .botNote{font-size:13px;color:var(--sub);margin:10px 0}
.agentChoice{display:flex;gap:12px;width:100%;padding:12px;margin:6px 0;text-align:left;border:1px solid var(--line);border-radius:12px}
.agentChoice .grow{display:grid;gap:3px}
.agentChoice small{color:var(--sub)}
#authWait{position:absolute;z-index:9998;left:50%;top:12px;transform:translateX(-50%);max-width:92%;background:var(--panel);color:var(--text);border:1px solid var(--line);padding:10px 16px;border-radius:16px;box-shadow:0 6px 24px #0002;display:flex;align-items:center;gap:9px;pointer-events:none}
#authWait:before{content:"";width:14px;height:14px;flex:none;border:2px solid var(--line);border-top-color:var(--accent);border-radius:50%;animation:authSpin .85s linear infinite}
@keyframes authSpin{to{transform:rotate(1turn)}}
@media(prefers-reduced-motion:reduce){#authWait:before{animation:none}}
#webBotSelect{display:flex;flex:none;overflow-x:auto;gap:6px;padding:10px 14px;scrollbar-width:thin}
#webBotSelect .webBotChip{flex:1 0 auto;justify-content:center;min-width:90px;padding:7px 10px;border:1px solid transparent;border-radius:10px;background:transparent;color:var(--sub)}
#webBotSelect .webBotChip:is(:hover,.sel){color:var(--text);background:var(--sel)}
#webBotSelect .webBotChip.sel{border-color:var(--line);box-shadow:inset 0 -2px var(--accent)}
#webBotSelect .vendorMark{background:var(--side);color:var(--text);font-size:11px}
#webBotWorkspace{margin:0 12px 12px;border-radius:14px}
#webBotCurrent{font-family:Consolas,monospace;font-size:12px}
#webBotStatus{height:auto;padding:5px 12px;line-height:1.4}
#webBotToolbar{background:var(--side)}
#webBotBox .webBotPlaceholder{padding:20px;max-width:450px}
kbd{font:12px "Segoe UI";color:var(--sub)}
#nav{overflow:auto;flex:1;padding:0 0 20px}.cap{color:var(--sub);font-weight:600;font-size:13px;margin:20px 0 5px;padding:0 5px 0 10px;min-height:28px}
.project{display:flex;align-items:center;border-radius:8px}.project:hover{background:var(--panel)}.project>button:first-child,.chatLink{justify-content:flex-start;flex:1;min-width:0;gap:10px;padding:8px 9px;font-weight:500}
.project>button:first-child:hover{background:none}.project .ico{color:var(--gold)}.project .i{opacity:.6}.project:hover .i{opacity:1}
.chatLink{display:flex;width:100%;color:var(--sub);font-size:13.5px;font-weight:400}.chatLink.sub{padding-left:35px}
.chatLink time{font-size:11px;color:var(--mut)}.chatLink.sel{background:var(--sel)}.chatLink.sel time{color:var(--sub)}
#search{border:1px solid var(--line);flex:1;padding:6px 9px;border-radius:8px}
#user{border-top:1px solid var(--line);padding:11px 0 12px}
#account{width:100%;gap:8px;padding:6px;white-space:normal}

.vendorMark{display:grid;place-items:center;width:36px;height:36px;border-radius:10px;color:var(--sub);background:var(--inset);border:1px solid var(--line);font-size:10px;font-weight:650;letter-spacing:.2px;flex:none}
.vendorMark svg{width:24px;height:24px}
#account .vendorMark{width:30px;height:30px}
#account .vendorMark svg{width:21px;height:21px}
#menu .vendorRow{min-height:58px;padding:8px 9px;gap:9px;border-radius:11px}
.vendorText{display:block;overflow:hidden;line-height:1.30}
.vendorText b{display:block;font-size:14px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#menu .vendorText small{font-size:11px;margin-top:3px;color:var(--sub);white-space:normal}
.vendorCount{min-width:27px;text-align:center;border:1px solid var(--line);border-radius:999px;font-size:11px;padding:2px 6px;color:var(--sub);font-variant-numeric:tabular-nums}
.vendorCount:empty{display:none}
#menu .vendorRow>svg{width:14px;height:14px;color:var(--sub)}
#menu .vendorBack,#menu .vendorAdd{min-height:38px;padding:8px 12px;color:var(--sub)}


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
.modozu-icon{display:block;line-height:0}.modozu-icon svg{width:96px;height:96px}.center h1{font-size:26px;letter-spacing:-.6px;margin:15px 0 6px}.suggest{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin-top:22px}.suggest button{border:1px solid var(--line);color:var(--sub)}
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
#studioBar{background:var(--panel);gap:7px;padding-inline:var(--ws-gutter,14px)}
#studioBar h1{flex:none;font-size:var(--ws-title,20px);letter-spacing:-.02em;line-height:1.35;font-weight:650;margin:0 auto 0 0}
#studioBar .studioTopic{min-width:0;max-width:34%;overflow:hidden}
#studioBar #summary{order:0;padding:0;width:auto;min-width:0;max-width:36%;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.studioSideHead{margin:8px 0 6px;gap:4px}
#new{margin-top:0}
#shell:has(>#sidebar[hidden]) :is(#webBotBox,#nativeBox){margin-left:6px}
#studioBar:has(+.webBotMode) :is(.studioTopic,#summary,#right){display:none}
@container(max-width:700px){#studioBar{gap:3px}#studioBar #summary{display:none}}
@container(max-width:430px){#studioBar .studioTopic{display:none}}
</style><link rel="stylesheet" href="components/sidebar.css"><div id="tip" hidden></div>
<header class="bar" id="studioBar"><h1>AI Studio</h1>
<div class="studioTopic"><button id="topic"></button></div><div class="row" id="summary"></div>
<button class="i" id="full" title="Toàn cửa sổ · Esc để thoát" aria-pressed="false" data-icon="wide"></button>
<button class="i" id="right" title="Bật / tắt khung bên phải · Ctrl Alt B" data-icon="panel"></button>
</header>
<div id="shell">
<aside id="sidebar">
<div class="row studioSideHead">
<input id="search" type="search" placeholder="Tìm kiếm" aria-label="Tìm kiếm" aria-keyshortcuts="Control+K" title="Ctrl + K">
<button class="i ws-sidebar" id="hide" aria-controls="sidebar" title="Thu gọn"></button></div>
<button id="new"><span data-icon="edit"></span><span class="grow">New chat</span><kbd>Ctrl Alt N</kbd></button>
<button id="assistants"><span data-icon="user"></span><span id="assistantLabel" class="grow">Trợ lý</span><span class="botCount" id="botCount">0</span></button><button id="botChat"><span data-icon="globe"></span><span class="grow">Bot Chat</span></button>
<div id="nav"></div><div id="user"><button id="account"></button><button id="quota"></button></div>
</aside>
<main>
<div id="thread"></div>
<div id="compose"><div class="box"><div id="attach" class="row"></div><textarea id="prompt" maxlength="8000" rows="2" placeholder="Nhập yêu cầu hoặc hỏi về dự án…"></textarea>
<div class="row" id="tools"><button class="i" id="plus" data-icon="plus" title="Đính kèm"></button><button id="access"></button><div class="grow"></div><button id="model"></button><button class="i" id="send" title="Gửi · Enter" data-icon="up"></button></div></div>
<div id="foot" class="row"><span data-icon="folder"></span><button id="scope" class="grow cut"></button><button id="memo" hidden></button><span class="dot"></span>Chat văn bản</div></div>
</main>
<section id="webChatArea" hidden aria-label="Bot Chat">
<div class="row webBotHeader"><div class="webBotHeading grow"><b>Bot Chat</b><small id="webBotSubtitle"></small></div><button class="i" id="webBotExit" data-icon="logout" title="Quay về AI Studio"></button></div>
<div id="webBotSelect" role="group" aria-label="Bot Chat"></div>
<div id="webBotWorkspace"><div id="webBotToolbar"><div id="webBotCurrent"></div><button class="i" data-bot-web="back" title="Quay lại">←</button><button class="i" data-bot-web="forward" title="Tiến">→</button><button class="i" data-bot-web="reload" title="Tải lại">↻</button><button class="i" id="webBotOutside" data-icon="external" title="Mở trang chính thức ngoài trình duyệt nhúng"></button></div><div id="webBotStatus"></div><div id="webBotBox"></div></div>
</section>
<div id="split"></div><section id="pane"><div class="bar"><div id="tabs" class="row grow"></div><button class="i" id="addTab" title="Mở tab mới" data-icon="plus"></button><button class="i" id="wide" title="Phóng to / thu nhỏ" data-icon="wide"></button><button class="i" id="close" title="Ẩn khung" data-icon="panel"></button></div><div class="row" id="pathbar"></div><div id="view"></div></section>
</div>
<div id="menu" hidden></div><dialog id="modal"></dialog><dialog id="botPanel" aria-label="Trợ lý"></dialog><div id="authWait" role="status" aria-live="polite" hidden></div><div id="toast" role="status" hidden></div><input type="file" id="local" hidden accept=".txt,.md,.js,.ts,.css,.html,.json,.rs,.cs,.py,.sql,.log">
`;
const $=id=>root.getElementById(id),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const icons={
logout:"M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M13 8l4 4-4 4M8 12h13",logo:"M4 6l6 6-6 6m9 0h7M14 6h6",search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",side:"M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M9 3v18",panel:"M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M15 3v18",
edit:"M13 5H6q-3 0-3 3v10q0 3 3 3h10q3 0 3-3v-6M10 11l8-8q1-1 3 1t0 3L13 15l-4 1z",plus:"M5 12h14M12 5v14",up:"M12 20V4m-7 7 7-7 7 7",down:"M6 9l6 6 6-6",arrow:"M9 6l6 6-6 6",folder:"M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2zM3 10h18",open:"M2 17V6q0-2 2-2h5l3 3h7q2 0 2 2M2 19l3-8h17l-3 9H3z",file:"M6 2h8l5 5v15H5V2zM13 2v6h6",copy:"M8 8h12v13H8zM15 5V2H3v13h2",check:"M4 12l5 5L20 6",x:"M6 6l12 12M18 6 6 18",wide:"M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5",globe:"M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20",shield:"M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6",spark:"m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z", modozuagent:"M2.24 18.79C2.89 17.67 3.36 13.41 3.99 9.69C4.34 7.68 4.71 6.2 5.36 5.45C5.76 5 6.56 5.39 7.08 6.39L7.76 7.91C7.28 9.83 6.62 13.06 6.05 15.63C5.47 18.2 4.58 19.44 3.19 19.58C2.34 19.67 2 19.33 2.24 18.79Z M10.09 13.76C10.86 12.18 12.58 8.49 13.49 6.6C14.17 5.17 15.09 4.4 16.29 4.4C16.91 4.4 17.38 4.66 17.61 5.12C16.95 5.78 17.18 6.31 15.93 9C14.9 11.23 13.76 13.9 12.87 15.01C12.07 14.55 11.14 15.15 10.08 13.75L10.09 13.76Z M4.68 6.89C5.03 5.26 5.94 4.37 7.28 4.37C8.74 4.37 9.62 5.3 10.27 7.3C11.02 9.55 11.29 10.45 12.43 12.91C12.82 13.77 13.44 13.89 13.96 13.15C13.84 13.9 13.16 15.04 12.64 15.26C11.61 15.66 10.5 15.12 9.71 13.87C8.96 12.63 7.93 10.26 7.31 8.4C6.73 6.77 6.05 5.8 5.36 6.03C5.02 6.15 4.82 6.48 4.68 6.88L4.68 6.89Z M13.54 6.63C14.15 5.49 15.32 4.33 16.4 4.33C17.61 4.33 18.47 5.02 18.97 6.64C19.72 9.01 20.4 12.93 20.92 15.79C21.24 17.54 21.6 18.57 21.83 19.02C22 19.37 21.6 19.65 20.95 19.54C19.61 19.31 18.57 17.76 17.91 15.36C17.18 12.65 16.26 9.56 15.85 7.33C15.62 6.04 15.35 5.88 14.67 6.17C14.38 6.29 13.68 6.51 13.54 6.63Z",code:"M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18",external:"M13 4h7v7m0-7L9 15m1-9H4v14h14v-6",rotate:"M20 9A8 8 0 1 0 20 16M20 3v6h-6",clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",user:"M12 12a5 5 0 1 0 0-10 5 5 0 1 0 0 10M3 22a9 7 0 0 1 18 0"};
const modozuAgentSvg=()=>'<svg viewBox="0 0 24 24" aria-hidden="true"><defs>'
+'<linearGradient id="modozuGradLeftLeg" x1="15%" y1="90%" x2="32%" y2="35%"><stop offset="0" stop-color="#2f7bff"/><stop offset=".45" stop-color="#255bf2"/><stop offset=".85" stop-color="#3729ba"/><stop offset="1" stop-color="#2b1c8a"/></linearGradient>'
+'<linearGradient id="modozuGradMidRight" x1="48%" y1="70%" x2="66%" y2="33%"><stop offset="0" stop-color="#5408a9"/><stop offset=".323" stop-color="#8b1e9e"/><stop offset=".68" stop-color="#f02f9b"/><stop offset="1" stop-color="#ff5c8a"/></linearGradient>'
+'<linearGradient id="modozuGradMidLeft" x1="28%" y1="30%" x2="55%" y2="75%"><stop offset="0" stop-color="#9a7bff"/><stop offset=".35" stop-color="#8c4fff"/><stop offset=".8" stop-color="#6a3be8"/><stop offset="1" stop-color="#562bd1"/></linearGradient>'
+'<linearGradient id="modozuGradRightLeg" x1="65%" y1="32%" x2="84%" y2="88%"><stop offset="0" stop-color="#ff5c8a"/><stop offset=".38" stop-color="#ff867e"/><stop offset=".78" stop-color="#ffab6b"/><stop offset="1" stop-color="#ffbe66"/></linearGradient>'
+'<linearGradient id="modozuEye" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efeff1"/><stop offset=".52" stop-color="#dee4ee"/><stop offset="1" stop-color="#a3bee0"/></linearGradient>'
+'<linearGradient id="modozuPupil" x1=".16" y1=".06" x2=".78" y2=".94"><stop offset="0" stop-color="#60625f"/><stop offset=".48" stop-color="#303230"/><stop offset="1" stop-color="#08090a"/></linearGradient>'
+'<linearGradient id="modozuGlint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e8edee"/></linearGradient>'
+'<linearGradient id="modozuTerminal" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f70ed"/><stop offset=".48" stop-color="#9867c5"/><stop offset=".72" stop-color="#f16b89"/><stop offset="1" stop-color="#ffbe66"/></linearGradient>'
+'<filter id="modozuShadow" x="-25%" y="-25%" width="160%" height="160%"><feDropShadow dx=".08" dy=".12" stdDeviation=".07" flood-color="#16162d" flood-opacity=".28"/></filter></defs>'
+'<path fill="url(#modozuGradLeftLeg)" d="M2.24 18.79C2.89 17.67 3.36 13.41 3.99 9.69C4.34 7.68 4.71 6.2 5.36 5.45C5.76 5 6.56 5.39 7.08 6.39L7.76 7.91C7.28 9.83 6.62 13.06 6.05 15.63C5.47 18.2 4.58 19.44 3.19 19.58C2.34 19.67 2 19.33 2.24 18.79Z"/>'
+'<path fill="url(#modozuGradMidRight)" d="M10.09 13.76C10.86 12.18 12.58 8.49 13.49 6.6C14.17 5.17 15.09 4.4 16.29 4.4C16.91 4.4 17.38 4.66 17.61 5.12C16.95 5.78 17.18 6.31 15.93 9C14.9 11.23 13.76 13.9 12.87 15.01C12.07 14.55 11.14 15.15 10.08 13.75L10.09 13.76Z"/>'
+'<path fill="url(#modozuGradMidLeft)" d="M4.68 6.89C5.03 5.26 5.94 4.37 7.28 4.37C8.74 4.37 9.62 5.3 10.27 7.3C11.02 9.55 11.29 10.45 12.43 12.91C12.82 13.77 13.44 13.89 13.96 13.15C13.84 13.9 13.16 15.04 12.64 15.26C11.61 15.66 10.5 15.12 9.71 13.87C8.96 12.63 7.93 10.26 7.31 8.4C6.73 6.77 6.05 5.8 5.36 6.03C5.02 6.15 4.82 6.48 4.68 6.88L4.68 6.89Z"/>'
+'<path fill="url(#modozuGradRightLeg)" d="M13.54 6.63C14.15 5.49 15.32 4.33 16.4 4.33C17.61 4.33 18.47 5.02 18.97 6.64C19.72 9.01 20.4 12.93 20.92 15.79C21.24 17.54 21.6 18.57 21.83 19.02C22 19.37 21.6 19.65 20.95 19.54C19.61 19.31 18.57 17.76 17.91 15.36C17.18 12.65 16.26 9.56 15.85 7.33C15.62 6.04 15.35 5.88 14.67 6.17C14.38 6.29 13.68 6.51 13.54 6.63Z"/>'
+'<g transform="matrix(.01039 0 0 .01039 8.07 11.23)"><circle cx="44.635" cy="12.017" r="151" fill="url(#modozuEye)" filter="url(#modozuShadow)"/><circle cx="76.635" cy="-2.983" r="80" fill="url(#modozuPupil)"/><circle cx="103.635" cy="-41.983" r="23" fill="url(#modozuGlint)"/></g>'
+'<g transform="matrix(.01039 0 0 .01039 14.22 11.23)"><circle cx="44.635" cy="12.017" r="151" fill="url(#modozuEye)" filter="url(#modozuShadow)"/><circle cx="76.635" cy="-2.983" r="80" fill="url(#modozuPupil)"/><circle cx="103.635" cy="-41.983" r="23" fill="url(#modozuGlint)"/></g>'
+'<g transform="matrix(.01185 0 0 .01186 9.33 15.55)"><path fill="url(#modozuTerminal)" d="M31 0C20 0 10 5 4 15C-4 30 1 48 16 56L143 123C149 126 149 132 143 135L16 202C1 210-4 228 4 243C12 257 29 263 44 256L209 169C225 161 233 149 233 130C233 111 225 99 209 91L45 4C40 1 36 0 31 0Z"/><rect x="241" y="220" width="227" height="61" rx="30.5" fill="url(#modozuTerminal)"/></g></svg>';
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
root.querySelectorAll("[data-icon]").forEach(b=>{b.innerHTML=icon(b.dataset.icon);if(b.title)b.setAttribute("aria-label",b.title)});
function btn(parent,html,click,cls="",title=""){const b=document.createElement("button");b.className=cls;b.innerHTML=html;b.onclick=click;b.title=title;if(title)b.setAttribute("aria-label",title);parent.append(b);return b}
function line(parent,cls="row"){const d=document.createElement("div");d.className=cls;parent.append(d);return d}
let hideTimer;
function notify(text){clearTimeout(hideTimer);$("toast").textContent=text;$("toast").hidden=false;hideTimer=setTimeout(()=>$("toast").hidden=true,2300)}
async function copy(text){try{await navigator.clipboard.writeText(text)}catch{const t=document.createElement("textarea");document.body.append(t);t.value=text;t.select();const ok=document.execCommand("copy");t.remove();if(!ok)return notify("Trình duyệt không cho phép sao chép")}notify("Đã sao chép")}
const menu=$("menu"),modal=$("modal");
function popup(anchor,label,items,width=295){
 if(webBotMode)leaveWebBot();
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
let sessions=[],s=null,active=false,creating=false,checking=false,webBotMode=false;
const profile=()=>s?.profile||state.profile;
const pathOf=c=>state.links[c?.id]||"";
const action=fn=>act(async(...args)=>{if(!demo)return fn(...args);notify("Mở WorkSpace.exe để dùng AI Studio")});
const task=payload=>call("studio_task",{payload});
$("hide").innerHTML=window.ContextMenu.icon("panel");
const side=UI.sidebar($("hide"),$("sidebar"),()=>{
 if($("shell").classList.contains("wide"))$("wide").click()
});
function create(path="",p=profile(),model="",effort=""){
 if(creating)return;leaveWebBot();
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

state.design??={};state.names??={};

const accountKeyValid=p=>typeof p==="string"&&/^(?:[A-Z]|CXG|G[B-Z]|H[A-Z])$/.test(p);
const legacyAccounts=[...new Set([...(Array.isArray(state.pendingAccounts)?state.pendingAccounts:[]),...(state.accountRegistryVersion===1?[]:(Array.isArray(state.accounts)?state.accounts:[]))])].filter(accountKeyValid);
state.accounts=state.accountRegistryVersion===1&&Array.isArray(state.accounts)?[...new Set(state.accounts.filter(accountKeyValid))]:[];
state.accountRegistryVersion=1;
state.pendingAccounts=legacyAccounts;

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

function nav(){
 $("tip").hidden=true;
 const n=$("nav"),q=$("search").value.trim().toLowerCase();n.replaceChildren();
 const h=line(n,"cap row");h.innerHTML='<span class="grow">Projects</span>';
 const add=btn(h,icon("plus"),()=>popup(add,"Gắn thư mục",[
 ["Chọn thư mục…","",action(async()=>{const path=await call("pick_folder");if(path)link(path)}),false,"folder"],
 ...[...projects.values()].filter(p=>p.path).map(p=>[p.name,p.path,()=>link(p.path),false,"folder"])
 ]),"i","Thêm project");
 function link(path){if(!state.folders.includes(path))state.folders.unshift(path);save();nav();action(()=>create(path))()}
 function item(c){const name=label(c);const b=btn(n,'<span class="cut grow">'+esc(name)+'</span><time>'+esc(baseName(c.profile).at(-1))+'</time>',action(()=>{leaveWebBot();if(host.clientWidth<=650)side(false);return select(c.id)}),"chatLink "+(pathOf(c)?"sub ":"")+(s?.id===c.id?"sel":""),name+" · "+provider(c.profile));decorate(b,name,chatMenu(c))}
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
 line(n,"cap").textContent="Gần đây";
 sessions.filter(c=>!state.folders.includes(pathOf(c))&&matches(c)).forEach(item)
}
$("new").onclick=action(()=>create());
const botPanel=$("botPanel");
const assistantSvg=key=>'<span class="vendorMark" aria-hidden="true">'+(key==="Codex"
 ?'<svg viewBox="56.4835 51.0288 127.5574 127.5617"><path fill="#f4f4f2" d="M99.455 53.469C104.575 51.362 110.15 50.601 115.648 51.258c7.086.815 13.4 3.827 18.942 9.035.071.071.17.121.262.149.101.021.205.021.305 0 7.205-1.857 14.83-1.168 21.586 1.949l.333.156.822.404c7.069 3.586 12.584 9.632 15.505 16.999 1.482 3.615 2.219 7.379 2.233 11.305.106 2.919-.213 5.839-.95 8.666-.072.291.008.598.213.815 4.209 4.302 7.001 9.426 8.383 15.378 2.048 10.099-.05 19.205-6.286 27.312l-.963 1.176c-4.131 4.728-9.552 8.147-15.598 9.837-.268.074-.482.276-.574.538-1.354 3.905-2.714 7.25-5.244 10.587-6.378 8.412-15.747 13.082-26.298 13.026-8.412-.043-15.867-3.118-22.373-9.227-.201-.184-.483-.249-.744-.17-2.749.886-5.527 1.013-8.532.978-4.786-.038-9.5-1.167-13.784-3.303-4.485-2.225-8.391-5.464-11.409-9.46-1.077-1.432-2.147-2.778-2.934-4.373-1.074-2.187-1.952-4.466-2.622-6.81-1.418-5.331-1.452-10.936-.099-16.285.042-.128.057-.263.043-.397-.024-.131-.091-.251-.192-.34-3.273-3.313-5.775-7.308-7.327-11.7-1.032-2.705-1.633-5.555-1.779-8.447-.257-3.808.08-7.634.999-11.338 2.388-7.881 6.959-14.067 13.698-18.553 1.503-.999 2.927-1.779 4.26-2.339 1.495-.619 3.023-1.156 4.577-1.608.221-.071.393-.246.461-.468 1.163-4.174 3.161-8.067 5.875-11.445 3.422-4.343 7.905-7.73 13.018-9.836Z"/><ellipse cx="104" cy="110" rx="7.5" ry="12" fill="#17181a"/><ellipse cx="138" cy="110" rx="7.5" ry="12" fill="#17181a"/></svg>'
 :key==="Claude"
 ?'<svg viewBox="0 0 24 24"><g transform="translate(2.2 2.2) scale(.82)"><path fill="#d97757" d="M12.4 3.1C18.567 3.85 21.545 7.005 21.6 12c.057 5.157-4.561 9.992-9.4 9.8-4.643-.184-9.273-4.285-9.357-9.143C2.75 7.316 6.233 2.35 12.4 3.1Z"/><path d="M2.4 16.2c1.914.7 4.129.2 5.84-1.2-1.308-1-1.711-3.2-.806-4.7.806-1.4 2.762-1.649 3.827-.5 1.05 1.133.073 3.967-2.512 5.296 1.611 1.3 6.922.989 8.836-.111-1.95-.591-4.359-3.754-2.672-5.811 1.136-1.385 4.151-1.633 4.826.539.6 1.932-.287 3.667-2.065 5.255 1.813 1.1 5.066.332 6.677-1.168" fill="none" stroke="#17181a" stroke-width="1.7" stroke-linecap="round"/></g></svg>'
 :'<svg viewBox="0 0 24 24"><defs><linearGradient id="sparkGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#1ba0e2"/><stop offset=".55" stop-color="#8e75ff"/><stop offset="1" stop-color="#d96570"/></linearGradient></defs><path fill="url(#sparkGrad)" d="M12 2c.7 5.8 4.2 9.3 10 10-5.8.7-9.3 4.2-10 10-.7-5.8-4.2-9.3-10-10C7.8 11.3 11.3 7.8 12 2Z"/></svg>')+'</span>';
$("assistants").onclick=()=>{
 leaveWebBot();menu.hidden=true;botPanel.replaceChildren();
 const head=line(botPanel,"row botHeader"),title=document.createElement("h2");
 title.textContent=wsT("Trợ lý");head.append(title);
 btn(head,icon("x"),()=>botPanel.close(),"i",wsT("Đóng"));
 line(botPanel,"botNote").textContent=wsT("Trợ lý dùng tài khoản và hội thoại của Agent. Chọn tài khoản để tiếp tục.");
 for(const p of state.accounts){
   const v=vendors.find(x=>x.key===vendorOf(p));
   const label={Codex:"Dot",Anti:"Spark",Claude:"Duet"}[v.key];
   const b=btn(botPanel,assistantSvg(v.key)+'<span class="grow"><b>'+esc(label+" · "+provider(p))+'</b><small>'+esc(v.desc+" · "+profileLabel(p))+'</small></span>'+icon(profile()===p?"check":"arrow"),action(async()=>{
     botPanel.close();
     if(isClaude(p))return notify(wsT("Chỉ hỗ trợ kết nối"));
     if((await refresh(p))?.status!=="local")return notify(wsT("Kiểm tra đăng nhập trong Tài khoản AI"));
     await switchAccount(p,true);
   }),"agentChoice");
   b.dataset.profile=p;b.disabled=isClaude(p);
 }
 if(!state.accounts.length)line(botPanel,"botNote").textContent=wsT("Chưa có tài khoản Agent");
 btn(botPanel,icon("user")+" "+esc(wsT("Tài khoản AI")),()=>{botPanel.close();side(true);accountHome()},"primary");
 botPanel.showModal()
};


$("search").oninput=nav;
$("search").placeholder=$("search").ariaLabel=wsT("Tìm kiếm");
function focusSearch(){
 if($("shell").classList.contains("wide"))$("wide").click();
 side(true);$("search").focus();$("search").select()
}


const isClaude=p=>/^H[A-Z]$/.test(p),isAnti=p=>/^G[A-Z]?$/.test(p);
const accountKey=(v,c)=>v==="Claude"?"H"+c:v==="Anti"?(c==="A"?"G":"G"+c):c==="G"?"CXG":c;
function baseName(p){return isClaude(p)?"Claude "+p[1]:isAnti(p)?"Anti "+(p[1]||"A"):"Codex "+p.at(-1)}
const provider=p=>state.names[p]||baseName(p);
const vendorOf=p=>isClaude(p)?"Claude":isAnti(p)?"Anti":"Codex";
const vendors=[
 {key:"Codex",name:"GPT",desc:"OpenAI · Codex",label:"GPT"},
 {key:"Claude",name:"Claude",desc:"Anthropic · Claude Code",label:"C"},
 {key:"Anti",name:"Google",desc:"Google · Antigravity",label:"G"},

];
const brandPaths={
 Codex:'M11.217 19.384a3.501 3.501 0 0 0 6.783-1.217V13l-6-3.35 M5.214 15.014a3.501 3.501 0 0 0 4.446 5.266l4.34-2.534V10.8 M6 7.63c-1.391-.236-2.787.395-3.534 1.689a3.474 3.474 0 0 0 1.271 4.745l4.263 2.514 6-3.348 M12.783 4.616a3.501 3.501 0 0 0-6.783 1.217V10.9l6 3.45 M18.786 8.986a3.501 3.501 0 0 0-4.446-5.266l-4.34 2.534v6.946 M18 16.302c1.391.236 2.787-.395 3.534-1.689a3.474 3.474 0 0 0-1.271-4.745l-4.308-2.514-5.955 3.42',
 Claude:'M12 12H3.16 M12 12L4.52 7.14 M12 12L8.05 3.91 M12 12l1.48-8.41 M12 12l5.85-6.72 M12 12l8.69-1.22 M12 12l8.68 2.33 M12 12l6.89 5.79 M12 12l4.12 7.76 M12 12l-.47 8.93 M12 12l-4.96 7.36 M12 12l-7 4.72',
 Anti:'M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715Z',
//  Anti:'M12 3a12 12 0 0 0 9 9 12 12 0 0 0-9 9 12 12 0 0 0-9-9 12 12 0 0 0 9-9',
 Grok:'M3 21c2-1.8 3.69-4.2 2.94-5.5a7 7 0 0 1 7.87-10.26 M21 3c-2 1.8-3.69 4.2-2.94 5.5a7 7 0 0 1-7.87 10.26 M9.7 14.3L21 3',
 DeepSeek:'M33.615 2.598c-.36-.176-.515.16-.726.33-.072.055-.132.127-.193.193-.526.562-1.14.93-1.943.887-1.174-.067-2.176.302-3.062 1.2-.188-1.107-.814-1.767-1.766-2.191-.498-.22-1.002-.441-1.35-.92-.244-.341-.31-.721-.433-1.096-.077-.226-.154-.457-.415-.496-.282-.044-.393.193-.504.391-.443.81-.614 1.702-.598 2.605.04 2.033.898 3.652 2.603 4.803.193.132.243.264.182.457-.116.397-.254.782-.376 1.179-.078.253-.194.308-.465.198-.936-.391-1.744-.97-2.458-1.669-1.213-1.173-2.31-2.467-3.676-3.48a16.254 16.254 0 0 0-.975-.668c-1.395-1.354.183-2.467.548-2.599.382-.138.133-.612-1.102-.606-1.234.005-2.364.42-3.803.97a4.34 4.34 0 0 1-.66.193 13.577 13.577 0 0 0-4.08-.143c-2.667.297-4.799 1.558-6.365 3.712C.116 8.436-.327 11.378.215 14.444c.57 3.233 2.22 5.91 4.755 8.002 2.63 2.17 5.658 3.233 9.113 3.03 2.098-.122 4.434-.403 7.07-2.633.664.33 1.362.463 2.518.562.892.083 1.75-.044 2.414-.182 1.04-.22.97-1.184.593-1.36-3.05-1.421-2.38-.843-2.99-1.311 1.55-1.834 3.918-5.093 4.648-9.531.072-.49.164-1.18.153-1.577-.006-.242.05-.336.326-.364a5.903 5.903 0 0 0 2.187-.672c1.977-1.08 2.774-2.853 2.962-4.978.028-.325-.006-.661-.35-.832ZM16.39 21.73c-2.956-2.324-4.39-3.089-4.982-3.056-.554.033-.454.667-.332 1.08.127.407.293.688.526 1.046.16.237.271.59-.161.854-.952.589-2.607-.198-2.685-.237-1.927-1.134-3.537-2.632-4.673-4.68-1.096-1.972-1.733-4.087-1.838-6.345-.028-.545.133-.738.676-.837A6.643 6.643 0 0 1 5.086 9.5c3.017.441 5.586 1.79 7.74 3.927 1.229 1.217 2.159 2.671 3.116 4.092 1.02 1.509 2.115 2.946 3.51 4.125.494.413.887.727 1.263.958-1.135.127-3.028.154-4.324-.87v-.002Zm1.417-9.114a.434.434 0 0 1 .587-.408c.06.022.117.055.16.105a.426.426 0 0 1 .122.303.434.434 0 0 1-.437.435.43.43 0 0 1-.432-.435Zm4.402 2.257c-.283.116-.565.215-.836.226-.421.022-.88-.149-1.13-.358-.387-.325-.664-.506-.78-1.073-.05-.242-.022-.617.022-.832.1-.463-.011-.76-.338-1.03-.265-.22-.603-.28-.974-.28a.8.8 0 0 1-.36-.11c-.155-.078-.283-.27-.161-.508.039-.077.227-.264.271-.297.504-.286 1.085-.193 1.623.022.498.204.875.578 1.417 1.107.553.639.653.815.968 1.295.25.374.476.76.632 1.2.094.275-.028.5-.354.638Z',
 Muse:'M5.91 3.87C6.78 3.87 7.4 4.55 7.4 5.61 7.4 6.67 7.22 7.63 6.94 9.66 6.74 11.08 6.39 13.26 6.24 14.16 6.52 13.63 7.18 12.38 7.29 12.14 8.67 9.38 10.1 6.9 10.51 6.25 11.05 5.37 11.54 5.02 12.28 5.02 12.66 5.02 13.12 5.22 13.35 5.48 13.66 5.83 13.72 6.4 13.71 7.02 13.7 7.97 13.57 9.49 13.4 11.18 13.33 11.93 13.19 13.47 13.09 14.5 13.96 12.93 15.59 10.04 16.25 9.03 16.82 8.15 17.39 7.58 18.16 7.58 18.83 7.58 19.65 8.05 19.6 9.3 19.53 11.15 19.26 15.17 19.14 16.98 19.96 15.79 21.03 14.03 21.44 13.37 21.84 12.7 22.26 12.16 22.89 12.14 23.54 12.12 23.98 12.56 24 13.24 24.02 13.93 23.61 14.69 23.07 15.56 22.49 16.51 21.83 17.52 21.03 18.47 20.24 19.41 19.5 20.13 18.38 20.13 17.38 20.13 16.68 19.46 16.63 18.25 16.6 17.61 16.72 16.23 16.81 15.16 16.92 13.92 17.05 12.72 17.14 11.92 16.26 13.54 14.4 16.91 13.57 18.23 12.75 19.52 12.36 19.97 11.49 19.98 10.63 19.98 10.25 19.35 10.24 18.42 10.23 17.41 10.99 11.32 11.25 9.3 10.83 10.19 9.8 12.38 9.16 13.69 8.53 14.95 7.49 17.14 6.73 18.39 6.18 19.3 5.57 19.98 4.66 19.98 3.75 19.98 3.24 19.36 3.24 18.38 3.24 17.39 3.52 15.76 3.83 13.72 3.98 12.74 4.16 11.67 4.35 10.53 4.5 9.71 4.75 8.26 4.9 7.37 4.2 8.46 2.94 10.42 2.56 11.01 2.13 11.67 1.75 12.15 1.11 12.15 .42 12.15 0 11.61 0 10.97 0 10.34 .32 9.85 .85 8.99 1.52 7.88 2.73 6.38 3.39 5.59 4.17 4.65 4.95 3.87 5.91 3.87Z'
};
const brandColors={Codex:"currentColor",Claude:"#d97757",Grok:"currentColor",DeepSeek:"#4d6bfe",Muse:"url(#museGrad)"};
const brandDefs=key=>key==="Muse"
 ?'<defs><linearGradient id="museGrad" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0082fb"/><stop offset=".55" stop-color="#7c5cff"/><stop offset="1" stop-color="#ff5c8a"/></linearGradient></defs>'
 :"";
const antigravitySvg=()=>'<svg viewBox="0 0 24 24" aria-hidden="true">'
+'<defs><mask id="agMask" maskUnits="userSpaceOnUse" x="0" y="1" width="24" height="23"><path fill="#fff" d="M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715Z"/></mask>'
+'<filter id="agBlur" x="-20" y="-20" width="64" height="64" filterUnits="userSpaceOnUse"><feGaussianBlur stdDeviation="3.5"/></filter></defs>'
+'<g mask="url(#agMask)"><g filter="url(#agBlur)">'
+'<path fill="#ffe432" d="M-1.018-3.992c-.408 3.591 2.686 6.89 6.91 7.37 4.225.48 7.98-2.043 8.387-5.633.408-3.59-2.686-6.89-6.91-7.37-4.225-.479-7.98 2.043-8.387 5.633Z"/>'
+'<path fill="#fc413d" d="M15.269 7.747c1.058 4.557 5.691 7.374 10.348 6.293 4.657-1.082 7.575-5.653 6.516-10.21-1.058-4.556-5.691-7.374-10.348-6.292-4.657 1.082-7.575 5.653-6.516 10.21Z"/>'
+'<path fill="#00b95c" d="M-12.443 10.804c1.338 4.703 7.36 7.11 13.453 5.378 6.092-1.733 9.947-6.95 8.61-11.652C8.282-.173 2.26-2.58-3.833-.848-9.925.884-13.78 6.1-12.443 10.804Z"/>'
+'<path fill="#3186ff" d="M9.932 27.617c1.04 4.482 5.384 7.303 9.7 6.3 4.316-1.002 6.971-5.448 5.93-9.93-1.04-4.483-5.384-7.304-9.7-6.301-4.316 1.002-6.971 5.448-5.93 9.93Z"/>'
+'<path fill="#fbbc04" d="M2.572-8.185C.392-3.329 2.778 2.472 7.9 4.771c5.122 2.3 11.042.227 13.222-4.63 2.18-4.855-.205-10.656-5.327-12.955-5.122-2.3-11.042-.227-13.222 4.63Z"/>'
+'<path fill="#3186ff" d="M-3.267 38.686c-5.277-2.072 3.742-19.117 5.984-24.83 2.243-5.712 8.34-8.664 13.616-6.592 5.278 2.071 11.533 13.482 9.29 19.195-2.242 5.713-23.613 14.298-28.89 12.227Z"/>'
+'<path fill="#749bff" d="M28.71 17.471c-1.413 1.649-5.1.808-8.236-1.878-3.135-2.687-4.531-6.201-3.118-7.85 1.412-1.649 5.1-.808 8.235 1.878s4.532 6.2 3.119 7.85Z"/>'
+'<path fill="#fc413d" d="M18.163 9.077c5.81 3.93 12.502 4.19 14.946.577 2.443-3.612-.287-9.727-6.098-13.658-5.81-3.931-12.502-4.19-14.946-.577-2.443 3.612.287 9.727 6.098 13.658Z"/>'
+'<path fill="#ffee48" d="M-.915 2.684c-1.44 3.473-.97 6.967 1.05 7.804 2.02.837 4.824-1.3 6.264-4.772 1.44-3.473.97-6.967-1.05-7.804-2.02-.837-4.824 1.3-6.264 4.772Z"/>'
+'</g></g></svg>';
const brandSvg=key=>{if(key==="Anti")return antigravitySvg();const d=brandPaths[key];if(!d)return null;const c=brandColors[key]||"currentColor";
 return key==="DeepSeek"
  ?'<svg viewBox="0 0 35 26" fill="'+c+'" aria-hidden="true"><path d="'+d+'"/></svg>'
  :key==="Muse"
  ?'<svg viewBox="0 0 24 24" fill="'+c+'" aria-hidden="true">'+brandDefs(key)+'<path d="'+d+'"/></svg>'
  :'<svg viewBox="0 0 24 24" fill="none" stroke="'+c+'" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+brandDefs(key)+'<path d="'+d+'"/></svg>'};
const brand=v=>'<span class="vendorMark" aria-hidden="true">'+(brandSvg(v.key)||esc(v.label))+'</span>';

const vendorRow=(v,title,subtitle,badge,fn,chosen=false)=>btn(menu,brand(v)+'<span class="vendorText grow"><b>'+esc(title)+'</b><small>'+esc(subtitle)+'</small></span><span class="vendorCount">'+esc(badge)+'</span>'+(chosen?icon("check"):icon("arrow")),fn,"vendorRow"+(chosen?" chosen":""),title+" · "+subtitle);
function accountPanel(title){
 menu.anchor=$("account");menu.scrollTop=0;menu.innerHTML='<div class="cap">'+esc(wsT(title))+'</div>';
 menu.style.width=Math.min(310,host.clientWidth-16)+"px";menu.hidden=false;
}

const loginErrors={missing:"Chưa cài CLI",launch:"Không khởi chạy được CLI",timeout:"Hết thời gian đăng nhập",uninitialized:"Chưa đăng nhập",signedOut:"Chưa đăng nhập",identity:"Không xác minh được danh tính",profile:"Hồ sơ không hợp lệ",authStore:"Hồ sơ dùng kho xác thực không tương thích",accountType:"Loại tài khoản không được hỗ trợ",busy:"Đang chờ đăng nhập",protocol:"CLI trả phản hồi không tương thích",permission:"Không đủ quyền",denied:"Không đủ quyền",sharedAuthScope:"Chưa xác minh phạm vi xác thực dùng chung",blocked:"Hồ sơ bị chặn",unknown:"Không kiểm tra được hồ sơ"};
function profileCode(value){
 const raw=String(value?.message||value||"").trim();
 if(raw==="local")return raw;
 if(Object.hasOwn(loginErrors,raw))return raw;
 // createIPC prefixes the backend code with a localized command/action label.
 const tail=raw.match(/:\s*([A-Za-z][A-Za-z0-9]*)\s*$/)?.[1];
 return tail&&Object.hasOwn(loginErrors,tail)?tail:"unknown"
}
function loginMessage(e,v){
 const k=profileCode(e);
 if(k==="missing")return wsT("Chưa cài CLI")+" · "+(v==="Anti"?"Antigravity CLI (agy.exe)":v==="Claude"?"Claude Code CLI":"Codex CLI");
 if(["profile","authStore","accountType","identity"].includes(k))return wsT(loginErrors[k])+" · "+wsT("Dùng hồ sơ khác hoặc cấu hình lại bằng CLI chính thức; không ghi đè dữ liệu xác thực.");
 return wsT(loginErrors[k]||loginErrors.unknown)
}
function profileLabel(p){
 const status=infos.get(p)?.status;
 if(status==="local")return wsT(isClaude(p)?"Chỉ hỗ trợ kết nối":"Đã kết nối");if(!status&&!state.accounts.includes(p))return wsT("Chưa đăng nhập");
 return status?wsT(loginErrors[status]||loginErrors.unknown):wsT("Chưa kiểm tra")
}

function accountHome(toggle=false){
 if(toggle&&menu.anchor===$("account")&&!menu.hidden){menu.hidden=true;return}
 accountPanel("Tài khoản AI");
 for(const v of vendors){
  const n=state.accounts.filter(p=>vendorOf(p)===v.key).length;
  vendorRow(v,v.name,v.desc,String(n),()=>accountVendor(v),state.accounts.includes(profile())&&infos.get(profile())?.status==="local"&&vendorOf(profile())===v.key);
 }
 position(menu,$("account"))
}
function accountVendor(v){
 accountPanel(v.name);
 btn(menu,icon("arrow")+'<span class="grow">'+esc(wsT("Quay lại"))+'</span>',()=>accountHome(),"vendorBack",wsT("Quay lại"));
 for(const p of state.accounts.filter(p=>vendorOf(p)===v.key)){
  const description=profileLabel(p);
  const row=vendorRow(v,provider(p),description,"",()=>{menu.hidden=true;action(()=>switchAccount(p))()},profile()===p);
  row.dataset.profile=p;row.oncontextmenu=e=>accountContext(e,p);
 }
 btn(menu,icon("plus")+'<span class="grow">'+esc(wsT("Thêm tài khoản"))+'</span>',()=>{menu.hidden=true;login(v.key)},"vendorAdd",wsT("Thêm tài khoản"));
 position(menu,$("account"))
}

const infos=new Map(),inflight=new Map(),probes=new Map();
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

function accountDisplay(p){return state.accounts.includes(p)?provider(p):(vendors.find(v=>v.key===vendorOf(p))?.name||"GPT")}
let registryCheck=null;
function registerAccount(p){
 if(!state.accounts.includes(p)){state.accounts.push(p);save()}
}
function migrateRegistry(){
 if(demo||registryCheck||!state.pendingAccounts.length)return registryCheck;
 registryCheck=(async()=>{
  const candidates=[...state.pendingAccounts],later=[];
  for(const p of candidates){
   const row=await refresh(p),code=row?.status;
   if(["local","signedOut","authStore","accountType","identity"].includes(code))registerAccount(p);
   else if(code!=="uninitialized"&&(state.names[p]||!["A","B","G"].includes(p)))registerAccount(p);
   else if(["missing","unknown","profile","launch","timeout","protocol"].includes(code))later.push(p);
  }
  state.pendingAccounts=later;save();rings()
 })().finally(()=>registryCheck=null);
 return registryCheck
}

function rings(){
 $("botCount").textContent=String(state.accounts.length);
 const p=profile();
 $("account").innerHTML=''+brand(vendors.find(v=>v.key===vendorOf(p)))+'<span class="grow cut" id="who"><b>'+esc(accountDisplay(p))+'</b><small>'+esc(profileLabel(p))+'</small></span>';
 const rows=[...windowsFor(p).filter(Boolean),...extraWindows(p)];
 const w5=rows.find(w=>w.minutes!==10080);
 const w7=rows.find(w=>w.minutes===10080);
 // Có 2 cửa sổ: lửa = 5h, thân = 1 tuần. Chỉ 1 cửa sổ: đồng bộ cả lửa và thân.
 const a=w5?left(w5):(w7?left(w7):100);
 const b=w7?left(w7):a;
 const used=100-b;
 const bodyH=3+b/100*19, top=33-bodyH;
 const slump=b<25?(25-b)/25*4:0;
 const drip=2+used/100*10, puddle=6+used/100*8;
 const fh=2.5+a/100*8.5, fw=1.6+a/100*2.6;
 const flameCol=a<20?"var(--bad)":a<45?"var(--warn)":"#ffb84d";
 const flame=(a>0&&b>0)
  ?'<path d="M18 '+(top-fh)+' C'+(18+fw)+' '+(top-fh*.45)+' '+(18+fw*.7)+' '+(top-.8)+' 18 '+(top-.8)+' C'+(18-fw*.7)+' '+(top-.8)+' '+(18-fw)+' '+(top-fh*.45)+' 18 '+(top-fh)+'Z" fill="'+flameCol+'"/><circle cx="18" cy="'+(top-2.2)+'" r="'+(.7+a/100*1.1)+'" fill="#fff3d6"/>'
  :'<path d="M18 '+(top-1)+' c-1.6-2 1.6-3 0-5.4" fill="none" stroke="var(--mut)" stroke-width="1.3" stroke-linecap="round"/>';
 const body=b>0
  ?'<g transform="rotate('+slump+' 18 33)">'
   +'<rect x="12.5" y="'+top+'" width="11" height="'+bodyH+'" rx="2" fill="#fff3d6" stroke="#c9b48a"/>'
   +'<path d="M12.5 '+(top+2.2)+' q2.8 2.2 5.5 0 q2.7 2.2 5.5 0 v-2.2 h-11z" fill="#ffe9b8"/>'
   +'<path d="M14 '+(top+1)+' q-.9 '+(drip*.7)+' 0 '+drip+' q.9 1.6 1.8 0 q.9-'+(drip*.8)+' 0-'+drip+'z" fill="#ffe9b8"/>'
   +'<path d="M20.6 '+(top+1)+' q-.8 '+(drip*.5)+' 0 '+(drip*.72)+' q.8 1.4 1.6 0 q.8-'+(drip*.58)+' 0-'+(drip*.72)+'z" fill="#ffe9b8"/>'
   +'<path d="M18 '+top+'v-1.6" stroke="#5b3a00" stroke-width="1.2" stroke-linecap="round"/>'
   +flame+'</g>'
  :'<path d="M18 32.6v-2.2" stroke="#5b3a00" stroke-width="1.2" stroke-linecap="round"/>'
   +'<path d="M18 30.4 c-1.6-2 1.6-3 0-5.4" fill="none" stroke="var(--mut)" stroke-width="1.3" stroke-linecap="round"/>';
 $("quota").innerHTML='<svg viewBox="0 0 36 36">'
  +'<ellipse cx="18" cy="33.6" rx="'+puddle+'" ry="1.9" fill="#ffe9b8" stroke="#c9b48a" stroke-width=".6"/>'
  +body+'</svg>';
 $("quota").setAttribute("aria-label",rows.map(w=>(w.minutes===10080?"1 tuần":w.minutes/60+"h")+" · "+left(w)+"%").join(", ")||"Chưa có hạn mức")
}
async function refresh(p=profile()){
 if(demo)return;
 const ticket=Symbol();probes.set(p,ticket);
 checking=true;rings();
 try{
 const result=await task({op:"profileInfo",profile:p});
 if(probes.get(p)!==ticket)return infos.get(p);
 const checked={...result,status:profileCode(result?.status),windows:result?.status==="local"&&Array.isArray(result.windows)?result.windows:[],at:Date.now()};infos.set(p,checked);if(checked.status==="local")registerAccount(p);return checked
 }catch(e){if(probes.get(p)!==ticket)return infos.get(p);const checked={status:profileCode(e),windows:[],at:Date.now()};infos.set(p,checked);if(checked.status==="local")registerAccount(p);return checked}finally{checking=false;rings()}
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

let loggingIn=false,loggingOut=false;
function authProgress(message=""){
 $("botChat").disabled=!!message;
 const badge=$("authWait");badge.hidden=!message;badge.textContent=message;
 $("account").disabled=!!message;$("account").setAttribute("aria-busy",String(!!message));
 $("assistants").disabled=!!message;
}

async function authenticateSlot(p){
 authProgress(wsT("Đang chờ đăng nhập")+" · "+provider(p));
 const result=await task({op:"loginEmpty",profile:p});
 if(result!==true)throw Error("signedOut");
 const row=await refresh(p);
 if(row?.status!=="local")throw Error(row?.status||"unknown");
 if(!state.accounts.includes(p))state.accounts.push(p);
 save();rings();notify(wsT("Đã kết nối")+" · "+provider(p));
 if(!isClaude(p))loadModels(p).catch(()=>{});
}
function loginExact(p,selectAfter=false){
 if(loggingIn||loggingOut)return notify(wsT("Đang chờ đăng nhập"));
 const original={id:s?.id,from:profile()};
 const hint=wsT("Chưa đăng nhập")+". "+wsT("Đăng nhập bằng CLI chính thức cho đúng hồ sơ này. Không đổi hồ sơ hoặc gửi câu hỏi tự động.");
 form(wsT("Đăng nhập")+" · "+provider(p),hint,"",wsT("Đăng nhập"),action(async()=>{
  if(loggingIn||loggingOut)return;loggingIn=true;authProgress(wsT("Đang chờ đăng nhập")+"…");
  try{
   const row=await refresh(p);
   if(row?.status!=="local"){if(!["signedOut","uninitialized"].includes(row?.status))return notify(loginMessage(row?.status,vendorOf(p)));await authenticateSlot(p)}
   if(selectAfter&&!isClaude(p)&&active&&s?.id===original.id&&profile()===original.from)await switchAccount(p,true)
  }catch(e){notify(loginMessage(e,vendorOf(p)))}finally{loggingIn=false;authProgress()}
 }))
}
async function requestSlotLogin(p){
 if(loggingIn||loggingOut)return;
 loggingIn=true;authProgress(wsT("Đang kiểm tra")+" · "+provider(p));
 let row;try{row=await refresh(p)}finally{loggingIn=false;authProgress()}
 if(row?.status==="local")return notify(wsT(isClaude(p)?"Chỉ hỗ trợ kết nối":"Đã kết nối")+" · "+provider(p));
 if(["signedOut","uninitialized"].includes(row?.status))return loginExact(p,false);
 notify(loginMessage(row?.status,vendorOf(p)))
}
function login(selected="Codex"){
 if(loggingIn||loggingOut)return notify(wsT("Đang chờ đăng nhập"));
 form(wsT("Thêm tài khoản"),wsT("Đăng nhập qua CLI chính thức trong trình duyệt. Claude hiện chỉ hỗ trợ kết nối."),'<select name="vendor">'+vendors.map(v=>'<option'+(v.key===selected?' selected':'')+' value="'+v.key+'">'+v.name+'</option>').join("")+'</select><small id="slot"></small>',wsT("Đăng nhập"),({vendor})=>action(async()=>{
 if(loggingIn||loggingOut)return;loggingIn=true;authProgress(wsT("Đang chờ đăng nhập")+"…");
 try{
 for(const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ"){
 const p=accountKey(vendor,c);
 const row=await refresh(p);
 if(state.accounts.includes(p)||row?.status==="local"||["profile","authStore","accountType","identity"].includes(row?.status))continue;
 if(!["signedOut","uninitialized"].includes(row?.status))throw Error(row?.status||"unknown");
 await authenticateSlot(p);return
 }
 notify(wsT("Đã đủ 26 hồ sơ"))
 }catch(e){notify(loginMessage(e,vendor))}finally{loggingIn=false;authProgress()}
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
async function switchAccount(p,verified=false){
 if(!verified&&(loggingIn||loggingOut))return;
 const row=verified?infos.get(p):await refresh(p);if(["signedOut","uninitialized"].includes(row?.status))return loginExact(p,true);if(row?.status!=="local")return notify(loginMessage(row?.status,vendorOf(p)));
 if(isClaude(p))return notify(wsT("Chỉ hỗ trợ kết nối"));
 if(profile()===p)return rings();
 if(!s){state.profile=p;save();rings();return}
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


function logoutAccount(p){
 if(loggingOut||loggingIn)return notify(wsT("Đang đăng xuất"));
 const warning=wsT("Đăng xuất hồ sơ đã chọn. Giữ nguyên bí danh và lịch sử chat cục bộ.")+(p==="G"?" "+wsT("Đăng xuất Anti có thể ảnh hưởng Antigravity CLI, App/IDE và các phiên dùng chung."):"");
 form(wsT("Đăng xuất")+" · "+provider(p),warning,"",wsT("Đăng xuất"),action(async()=>{
  if(loggingOut||loggingIn)return;loggingOut=true;authProgress(wsT("Đang đăng xuất")+" · "+provider(p));
  try{
   const result=await task({op:"logoutProfile",profile:p,...(p==="G"?{confirmShared:true}:{})});
   if(result!==true){notify(wsT("Chưa xác minh được đăng xuất"));return}
   if(p==="G")for(const slot of state.accounts)if(isAnti(slot)){infos.delete(slot);probes.delete(slot)}
   probes.delete(p);
   infos.set(p,{status:"signedOut",windows:[],at:Date.now()});rings();
   notify(wsT("Đã đăng xuất")+" · "+provider(p));
  }catch(e){const reason=String(e?.message||e);notify(reason==="sharedAuthScope"?wsT("Chưa xác minh được phạm vi đăng xuất riêng cho hồ sơ Anti. Hãy đăng xuất trong client chính thức."):wsT("Không đăng xuất được")+": "+reason)}finally{loggingOut=false;authProgress()}
 }))
}

function accountContext(e,p){
 if(loggingIn||loggingOut){e.preventDefault();return}
 e.preventDefault();e.stopPropagation();leaveWebBot();menu.hidden=true;
 popup($("account"),accountDisplay(p),state.accounts.includes(p)?[[wsT("Đổi tên tài khoản"),"",()=>renameAccount(p),false,"edit"],[wsT("Đăng xuất"),"",()=>logoutAccount(p),false,"logout",true],[wsT("Đăng nhập"),"",action(()=>requestSlotLogin(p)),false,"user"]]:[[wsT("Đăng nhập"),"",action(()=>requestSlotLogin(p)),false,"user"]])
}
$("account").oncontextmenu=e=>accountContext(e,profile());
$("account").onclick=()=>{leaveWebBot();accountHome(true)};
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
 const value=$("prompt").value;if(configuring||!value.trim())return; const p=profile();const accountInfo=infos.get(p)?.status==="local"?infos.get(p):await refresh(p);if(["signedOut","uninitialized"].includes(accountInfo?.status))return loginExact(p,false);if(accountInfo?.status!=="local")return notify(loginMessage(accountInfo?.status,vendorOf(p)));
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
 if(changed&&active&&!infos.has(profile()))act(()=>refresh())();
 if(changed&&!webBotMode){menu.hidden=true;pane(false);if(view().tab&&host.clientWidth>930)pane(true)}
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
 const d=line(body,"center");d.innerHTML='<span class="modozu-icon">'+modozuAgentSvg()+"</span><h2>"+esc(pathOf(s)?.split(/[\\/]/).pop()||"Bạn muốn bắt đầu từ đâu?")+"</h2><p>"+(demo?"Mở WorkSpace.exe để dùng AI Studio":pathOf(s)?"Chọn file và chèn đoạn cần hỏi. Không tự gửi source.":"Chat không gắn project · Lịch sử lưu trên máy")+"</p>";}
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
const browser=preview?preview.browser(webNodes):window.setupStudioWeb({call,act,demo,lookup:id=>webNodes[id]});
let webOrigin="",webDeadline;
const webBotPlatforms=[
 {key:"gpt",name:"GPT",subtitle:"ChatGPT · OpenAI",label:"GPT",url:"https://chatgpt.com/"},
 {key:"claude",name:"Claude",subtitle:"Anthropic",label:"C",iconKey:"Claude",url:"https://claude.ai/"},
 {key:"gemini",name:"Gemini",subtitle:"Google",label:"G",url:"https://gemini.google.com/"},
 {key:"grok",name:"Grok",subtitle:"xAI",label:"X",iconKey:"Grok",url:"https://grok.com/"},
 {key:"deepseek",name:"DeepSeek",subtitle:"DeepSeek",label:"DS",iconKey:"DeepSeek",url:"https://chat.deepseek.com/"},
 {key:"muse",name:"Muse",subtitle:"Muse",label:"M",url:"https://muse.ai/"}
];
const webBotKey="studio.botWeb.v1",findWebBot=k=>webBotPlatforms.find(v=>v.key===k);
let webBotCurrent="",webBotId="",webBotReady=false,webBotFrame=0,restoreWebPane=false;
try{const state=JSON.parse(localStorage.getItem(webBotKey)||"{}");webBotCurrent=findWebBot(state.current)?.key||"";}catch{}
const webBotBox=$("webBotBox"),webBotStatus=$("webBotStatus");
function webBotIcon(v){
 const key=v.iconKey||({gpt:"Codex",gemini:"Anti",muse:"Muse"})[v.key];
 return key?brand({key,label:v.label}):'<span class="vendorMark" aria-hidden="true">'+esc(v.label)+'</span>'
}
function webBotRemember(key){
 webBotCurrent=key;
 try{localStorage.setItem(webBotKey,JSON.stringify({current:key}))}catch{}
}
function webBotControls(){
 const v=findWebBot(webBotCurrent);
 $("webBotSubtitle").textContent=wsT("Mỗi nền tảng giữ một phiên đăng nhập riêng trên máy");
 $("webBotExit").title=wsT("Quay về AI Studio");$("webBotExit").setAttribute("aria-label",$("webBotExit").title);

 $("webBotOutside").title=wsT("Mở trang ngoài");$("webBotOutside").setAttribute("aria-label",$("webBotOutside").title);
 const current=$("webBotCurrent");current.innerHTML=v?icon(webOrigin?"shield":"globe")+'<span class="cut">'+esc(webOrigin||v.name)+'</span>':esc(wsT("Chọn nền tảng"));
 const select=$("webBotSelect");select.replaceChildren();
 for(const platform of webBotPlatforms){
  const b=btn(select,webBotIcon(platform)+'<b>'+esc(platform.name)+'</b>',()=>openWebBot(platform.key),"webBotChip"+(platform.key===webBotCurrent?" sel":""),platform.name);
  b.dataset.platform=platform.key;b.setAttribute("aria-pressed",String(platform.key===webBotCurrent))
 }
 select.querySelector(".sel")?.scrollIntoView({block:"nearest",inline:"nearest"});
 for(const button of $("webBotToolbar").querySelectorAll("[data-bot-web]")){button.disabled=!webBotId||!webBotReady||demo;button.title=wsT(({back:"Quay lại",forward:"Tiến",reload:"Tải lại"})[button.dataset.botWeb]);button.setAttribute("aria-label",button.title)}
 $("webBotOutside").disabled=!v||demo;
}
function webBotPlaceholder(title,desc){
 webBotBox.innerHTML='<div class="webBotPlaceholder">'+icon("globe")+'<h3>'+esc(wsT(title))+'</h3><p>'+esc(wsT(desc))+'</p></div>'
}
function webBotBounds(){
 const r=webBotBox.getBoundingClientRect();
 return [r.left,r.top,r.right,r.bottom].map(n=>Math.round(n*devicePixelRatio))
}
function webBotCall(op,id=webBotId,provider){
 return call("studio_web",{op,id,url:"",bounds:webBotBounds(),...(provider?{provider}:{})})
}
function closeWebBot(){
 clearTimeout(webDeadline);
 cancelAnimationFrame(webBotFrame);
 webOrigin="";const old=webBotId;webBotId="";webBotReady=false;
 if(old&&!demo)webBotCall("close",old).catch(()=>{});
}
function webBotFailure(id){
 if(id!==webBotId)return;
 closeWebBot();webBotControls();
 webBotStatus.textContent=wsT("Không mở được trang nhúng. Có thể mở trang chính thức ngoài ứng dụng.");
 webBotPlaceholder("Không mở được trang nhúng","Thử chọn lại nền tảng hoặc mở trang ngoài. Tài khoản trình duyệt ngoài có thể khác.")
}
function resizeWebBot(){
 cancelAnimationFrame(webBotFrame);
 webBotFrame=requestAnimationFrame(()=>{
  if(!webBotMode||!webBotId||!webBotReady||demo||!webBotBox.clientWidth||!webBotBox.clientHeight)return;
  const id=webBotId;webBotCall("resize",id).catch(()=>webBotFailure(id))
 })
}
async function openWebBot(key){
 const v=findWebBot(key);if(!v||!webBotMode)return;
 if(webBotId&&webBotCurrent===key)return;
 closeWebBot();webBotRemember(key);webBotControls();
 if(preview){
  webBotId=crypto.randomUUID();webOrigin=new URL(v.url).hostname;webBotReady=true;webBotControls();
  preview.bot(v,webBotBox,webBotStatus);return
 }
 if(demo){webBotStatus.textContent=wsT("Mở WorkSpace trên Windows để dùng trang Chat thật.");webBotPlaceholder("Bot Chat", "Đăng nhập tại trang chính thức. WorkSpace không tự gửi tin nhắn.");return}
 const id=crypto.randomUUID();webBotId=id;webBotReady=false;
 webDeadline=setTimeout(()=>{if(webBotId===id&&!webBotReady)webBotFailure(id)},45000);
 webBotStatus.textContent=wsT("Đang mở trang chính thức…");
 webBotPlaceholder("Đang mở trang chính thức…","Đăng nhập tại trang chính thức. WorkSpace không tự gửi tin nhắn.");
 try{
  await webBotCall("open",id,key);
  if(webBotId===id&&!window.__TAURI__?.event){webBotReady=true;webBotControls();webBotStatus.textContent=wsT("Phiên web riêng · lịch sử do nền tảng quản lý");resizeWebBot()}
 }catch{webBotFailure(id)}
}
function enterWebBot(){
 if(webBotMode||loggingIn||loggingOut)return;
 if($("shell").classList.contains("wide"))setWide(false);
 restoreWebPane=!$("pane").hidden;
 browser.close();$("split").hidden=$("pane").hidden=true;
 menu.hidden=true;webBotMode=true;$("shell").classList.add("webBotMode");$("webChatArea").hidden=false;
 $("botChat").classList.add("sel");$("botChat").setAttribute("aria-pressed","true");
 if(host.clientWidth<=650)side(false);webBotControls();
 webBotStatus.textContent=wsT("Chọn nền tảng để bắt đầu");
 webBotPlaceholder("Chọn nền tảng để bắt đầu","Lịch sử thực nằm trong trang của nhà cung cấp. WorkSpace không đọc hoặc đồng bộ nội dung chat.");
 if(webBotCurrent)openWebBot(webBotCurrent)
}
function leaveWebBot(){
 if(!webBotMode)return;
 closeWebBot();webBotMode=false;$("shell").classList.remove("webBotMode");$("webChatArea").hidden=true;
 $("botChat").classList.remove("sel");$("botChat").setAttribute("aria-pressed","false");
 if(restoreWebPane&&view().tab&&host.clientWidth>930)pane(true);
 restoreWebPane=false;
}
$("botChat").onclick=enterWebBot;$("botChat").setAttribute("aria-pressed","false");
$("webBotExit").onclick=leaveWebBot;
$("webBotToolbar").onclick=async e=>{
 const op=e.target.closest("[data-bot-web]")?.dataset.botWeb;
 if(!["back","forward","reload"].includes(op)||!webBotReady)return;
 const id=webBotId;try{await webBotCall(op,id)}catch{webBotFailure(id)}
};
$("webBotOutside").onclick=action(()=>{
 const v=findWebBot(webBotCurrent);if(!v)return;
 // Explicit normal-browser fallback, not a copy of the isolated profile.
 closeWebBot();webBotControls();webBotStatus.textContent=wsT("Trang ngoài có thể sử dụng tài khoản khác.");
 webBotPlaceholder("Mở trang ngoài","Trang ngoài có thể sử dụng tài khoản khác.");
 return call("open_external",{target:v.url})
});
if(!demo&&window.__TAURI__?.event){
 const listen=window.__TAURI__.event.listen;
 listen("studio-bot-origin",e=>{const [id,host]=e.payload;if(id!==webBotId||!id)return;webOrigin=host;webBotControls()}).catch(()=>{});
 listen("studio-bot-blocked",e=>{if(e.payload===webBotId)webBotStatus.textContent=wsT("Đã chặn chuyển hướng ngoài phạm vi nền tảng")}).catch(()=>{});
 listen("studio-bot-web-ready",e=>{if(e.payload!==webBotId)return;clearTimeout(webDeadline);webBotReady=true;webBotStatus.textContent=wsT("Phiên web riêng · lịch sử do nền tảng quản lý");webBotControls();resizeWebBot()}).catch(()=>{});
 listen("studio-web-error",e=>{if(e.payload===webBotId)webBotFailure(e.payload)}).catch(()=>{});
 listen("studio-bot-web-popup",e=>{if(e.payload===webBotId)webBotStatus.textContent=wsT("Trang yêu cầu cửa sổ đăng nhập mới. Mở trang ngoài nếu không thể đăng nhập tại đây.")}).catch(()=>{});
}
new ResizeObserver(resizeWebBot).observe(webBotBox);
window.addEventListener("pagehide",closeWebBot);

function pane(show){
 browser.close();
 $("split").hidden=$("pane").hidden=!show;
 if(!show)setWide(false);else draw()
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
let restoreSide=false;
function setWide(on){
 if(on===$("shell").classList.contains("wide"))return;
 if(on)restoreSide=!$("sidebar").hidden;
 $("shell").classList.toggle("wide",on);
 side(!on&&restoreSide&&host.clientWidth>650);
}
$("wide").onclick=()=>{setWide(!$("shell").classList.contains("wide"));browser.resize()};
$("split").onpointerdown=e=>{e.preventDefault();$("split").setPointerCapture(e.pointerId)};
$("split").onpointermove=e=>{if($("split").hasPointerCapture(e.pointerId))$("shell").style.setProperty("--right",Math.max(310,Math.min(host.getBoundingClientRect().right-e.clientX,host.clientWidth-$("sidebar").offsetWidth-420))+"px")};
root.addEventListener("keydown",e=>{
 e.stopPropagation();
 if(e.key==="Escape"){if(!menu.hidden)menu.hidden=true;else if(webBotMode)leaveWebBot();else if($("shell").classList.contains("wide"))$("wide").click();else if(!modal.open)full(false);return}
 if(e.ctrlKey&&!e.altKey&&e.code==="KeyK"){e.preventDefault();focusSearch();return}
 if(e.ctrlKey&&e.altKey){const id=({KeyN:"new",KeyB:"right"})[e.code];if(id){e.preventDefault();$(id).click()}}
});
let last=0;
new ResizeObserver(()=>{
 const width=host.clientWidth;if(!width)return;
 if(width<=930&&last>930&&!webBotMode)pane(false);
 if(!last||(width<=650)!==(last<=650))side(width>650&&!$("shell").classList.contains("wide"));
 if(width!==last)$("shell").style.removeProperty("--right");
 last=width;browser.resize();resizeWebBot()
}).observe(host);
pane(false);
preview?.mount(root,notify);
function appendDelta(id,text){
 if(!stream||stream.id!==id)return false;
 if(text){
   const t=$("thread"),follow=t.scrollHeight-t.scrollTop-t.clientHeight<50;
   stream.el.append(text);
   if(follow)t.scrollTo({top:t.scrollHeight,behavior:"instant"})
 }
 return true
}
return {render,appendDelta,suspend(){active=false;menu.hidden=true;closeWebBot();pane(false);full(false)},resume(){active=true;if(!infos.has(profile()))act(refresh)();migrateRegistry();if(webBotMode&&webBotCurrent)openWebBot(webBotCurrent)}}
};
