import {EditorState,Prec,Compartment} from "@codemirror/state";
import {EditorView,keymap,lineNumbers,highlightActiveLine,highlightActiveLineGutter,drawSelection} from "@codemirror/view";
import {defaultKeymap,history,historyKeymap,indentWithTab} from "@codemirror/commands";
import {autocompletion,acceptCompletion,closeCompletion,completionStatus,closeBrackets,closeBracketsKeymap,snippet,snippetCompletion,startCompletion,nextSnippetField} from "@codemirror/autocomplete";
import {HighlightStyle,syntaxHighlighting,bracketMatching,syntaxTree} from "@codemirror/language";
import {tags as t} from "@lezer/highlight";
import {sql,PostgreSQL,MSSQL,MySQL,SQLite} from "@codemirror/lang-sql";

const theme=HighlightStyle.define([
  {tag:t.keyword,color:"var(--accent)",fontWeight:"600"},
  {tag:[t.string,t.special(t.string)],color:"var(--good)"},
  {tag:[t.number,t.bool,t.null],color:"var(--ram)"},
  {tag:t.comment,color:"var(--mut)",fontStyle:"italic"},
  {tag:[t.typeName,t.standard(t.name),t.operator],color:"var(--blue)"}
]);
const base={
  sel:"SELECT #{1:*} FROM #{2}#{0}",ssf:"SELECT * FROM #{1}#{0}",
  sll:"SELECT * FROM #{1}#{0}",ssw:"SELECT * FROM #{1}\nWHERE #{2}#{0}",
  scf:"SELECT COUNT(*) FROM #{1}#{0}",sdf:"SELECT DISTINCT #{1} FROM #{2}#{0}",
  wh:"WHERE #{1}#{0}",ob:"ORDER BY #{1} DESC#{0}",gb:"GROUP BY #{1}#{0}",
  ij:"INNER JOIN #{1} ON #{2}#{0}",lj:"LEFT JOIN #{1} ON #{2}#{0}",
  rj:"RIGHT JOIN #{1} ON #{2}#{0}",cte:"WITH #{1:source} AS (\n\t#{2}\n)\nSELECT * FROM #{1:source}#{0}",
  ins:"INSERT INTO #{1} (#{2}) VALUES (#{3})#{0}",
  upd:"UPDATE #{1} SET #{2} WHERE #{3}#{0}",del:"DELETE FROM #{1} WHERE #{2}#{0}",
  cas:"CASE WHEN #{1} THEN #{2} ELSE #{3} END#{0}",
  st100:"SELECT * FROM #{1} LIMIT 100#{0}"
};
const defaults={mysql:base,mariadb:base,sqlite:base,mongodb:base,
  sqlserver:{...base,sll:"SELECT * FROM #{1} WITH (NOLOCK)#{0}",st100:"SELECT TOP (100) * FROM #{1}#{0}",st10:"SELECT TOP (10) * FROM #{1}#{0}",nol:"WITH (NOLOCK)#{0}",getd:"GETDATE()#{0}"},
  postgres:{...base,st10:"SELECT * FROM #{1} LIMIT 10#{0}",ret:"RETURNING #{1:*}#{0}",exp:"EXPLAIN #{1}#{0}",now:"NOW()#{0}"}
};
const sn=id=>document.getElementById("sn-"+id);
function templates(){
  let engine,overrides,selected="";
  const store=()=>"workspace-snippets-v1-"+engine;
  function setEngine(type){
    engine=type;overrides={};
    try{overrides=JSON.parse(localStorage.getItem(store()))||{};}catch{}
  }
  const entries=()=>Object.entries({...defaults[engine],...overrides}).filter(([,v])=>typeof v==="string"&&v.length);
  function list(){
    sn("list").replaceChildren();
    const filter=sn("filter").value.toLowerCase();
    for(const [key,body] of entries().sort()){
      if(!(key+" "+body).toLowerCase().includes(filter))continue;
      const button=document.createElement("button");
      button.type="button";button.classList.toggle("active",key===selected);
      button.textContent=key;button.title=body;
      const small=document.createElement("small");small.textContent=body.split("\n")[0];button.append(small);
      button.onclick=()=>edit(key);sn("list").append(button);
    }
  }
  function edit(key=""){
    selected=key;sn("key").value=key;sn("body").value=entries().find(([k])=>k===key)?.[1]||"";
    sn("delete").disabled=!key;sn("note").textContent="";list();
  }
  function persist(next,key){
    try{localStorage.setItem(store(),JSON.stringify(next));}catch{sn("note").textContent=globalThis.wsT("Không lưu được trên máy.");return;}
    overrides=next;sn("filter").value="";edit(key);sn("note").textContent=globalThis.wsT("Đã lưu trên máy.");
  }
  sn("form").onsubmit=e=>{
    e.preventDefault();
    const key=sn("key").value.toLowerCase(),body=sn("body").value;
    if(!body.trim())return;
    if(selected!==key&&entries().some(([k])=>k===key)){sn("note").textContent=globalThis.wsT("Mã đã tồn tại. Chọn mã trong danh sách để sửa.");return;}
    const next={...overrides,[key]:body};
    if(selected&&selected!==key)next[selected]=null;
    persist(next,key);
  };
  sn("new").onclick=()=>{edit();sn("key").focus();};
  sn("filter").oninput=list;
  sn("delete").onclick=()=>persist({...overrides,[selected]:null},"");
  sn("reset").onclick=()=>{
    const next={...overrides};
    for(const key of Object.keys(defaults[engine]))delete next[key];
    persist(next,"sll");
  };
  sn("reset").title=globalThis.wsT("Khôi phục bộ lệnh mặc định, giữ các mã tự thêm");
  sn("close").onclick=()=>sn("dialog").close();
  document.getElementById("ex-snippets").onclick=()=>{
    sn("title").textContent=globalThis.wsT("Lệnh tắt · ")+({mysql:"MySQL",mariadb:"MariaDB",sqlite:"SQLite",postgres:"PostgreSQL",sqlserver:"SQL Server"})[engine];
    sn("filter").value="";edit(entries().some(([k])=>k==="sll")?"sll":"");sn("dialog").showModal();
  };
  return {setEngine,entries};
}

window.createSqlEditor=(parent,run)=>{
  const tpl=templates(),language=new Compartment();
  let engine="postgres";
  tpl.setEngine(engine);
  const ignored=(state,pos)=>/String|Comment/.test(syntaxTree(state).resolveInner(pos,-1).name);
  function snippets(ctx){
    const word=ctx.matchBefore(/[\w]+/);
    if(!word&&!ctx.explicit||ignored(ctx.state,ctx.pos))return null;
    const from=word?.from??ctx.pos;
    if(from&&ctx.state.sliceDoc(from-1,from)===".")return null;
    return {from,options:tpl.entries().map(([label,body])=>snippetCompletion(body,{
      label,detail:body.replace(/#\{\d+(?::([^}]*))?\}/g,(_,v)=>v||"…").slice(0,58),type:"snippet",boost:40
    }))};
  }
  function tab(view){
    const {state}=view,pos=state.selection.main.head;
    if(state.selection.main.empty&&!ignored(state,pos)){
      const word=state.sliceDoc(Math.max(0,pos-33),pos).match(/\b[a-z_]\w*$/i)?.[0];
      const pair=tpl.entries().find(([key])=>key===word?.toLowerCase());
      if(pair&&state.sliceDoc(Math.max(0,pos-word.length-1),pos-word.length)!=="."){
        closeCompletion(view);
        snippet(pair[1])(view,null,pos-word.length,pos);
        if(/\b(from|join|into|update)\s+$/i.test(view.state.sliceDoc(0,view.state.selection.main.head)))startCompletion(view);
        return true;
      }
    }
    return (completionStatus(state)==="active"&&acceptCompletion(view))||nextSnippetField(view);
  }
  const dialect=()=>engine==="sqlserver"?MSSQL:engine==="sqlite"?SQLite:["mysql","mariadb"].includes(engine)?MySQL:PostgreSQL;
  function support(schema){
    return [sql({dialect:dialect(),schema,defaultSchema:engine==="sqlserver"?"dbo":"public",upperCaseKeywords:true}),
      dialect().language.data.of({autocomplete:snippets})];
  }
  function state(doc){
    return EditorState.create({doc,extensions:[
      language.of(support({})),history(),lineNumbers(),drawSelection(),highlightActiveLine(),highlightActiveLineGutter(),
      bracketMatching(),closeBrackets(),syntaxHighlighting(theme),
      EditorView.contentAttributes.of({"aria-label":globalThis.wsT("Câu lệnh SQL"),spellcheck:"false"}),
      Prec.highest(keymap.of([{key:"Mod-Enter",run:view=>{closeCompletion(view);run();return true;}},{key:"Tab",run:tab}])),
      autocompletion({activateOnTypingDelay:100,maxRenderedOptions:40}),
      keymap.of([...closeBracketsKeymap,...defaultKeymap,...historyKeymap,indentWithTab]),
      EditorView.updateListener.of(update=>{
        if(update.docChanged)parent.dispatchEvent(new Event("draftchange"));
        if(update.selectionSet||update.docChanged)document.getElementById("ex-scope").textContent=update.state.selection.main.empty?globalThis.wsT("Ctrl + Enter · Toàn bộ SQL"):globalThis.wsT("Ctrl + Enter · Đoạn đã chọn");
      })
    ]});
  }
  const view=new EditorView({parent,state:state("")});
  sn("dialog").addEventListener("close",()=>requestAnimationFrame(()=>view.focus()));
  return {
    capture(){
      closeCompletion(view);
      return {state:view.state,scroll:view.scrollSnapshot()};
    },
    restore(type,saved,text=""){
      engine=type;tpl.setEngine(engine);
      view.setState(saved?.state??state(text));
      if(saved)view.dispatch({effects:saved.scroll});
      document.getElementById("ex-scope").textContent=view.state.selection.main.empty?globalThis.wsT("Ctrl + Enter · Toàn bộ SQL"):globalThis.wsT("Ctrl + Enter · Đoạn đã chọn");
    },
    schema(tables,columns){
      const schema=Object.create(null);
      for(const [s,t] of tables)(schema[s]??=Object.create(null))[t]=[];
      for(const [s,t,label,detail] of columns)schema[s]?.[t]?.push({label,detail,type:"property"});
      view.dispatch({effects:language.reconfigure(support(schema))});
    },
    text:()=>view.state.doc.toString(),
    selection:()=>view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to),
    comment(){toggleSqlComment(view);view.focus();},
    format(){
      const range=view.state.selection.main;
      const from=range.empty?0:range.from,to=range.empty?view.state.doc.length:range.to;
      const insert=formatSql(view.state.sliceDoc(from,to),{language:({sqlserver:"transactsql",mysql:"mysql",mariadb:"mariadb",sqlite:"sqlite"})[engine]||"postgresql",keywordCase:"upper"});
      view.dispatch({changes:{from,to,insert}});view.focus();
    },
    query(){const {from,to}=view.state.selection.main;return (from===to?view.state.doc.toString():view.state.sliceDoc(from,to)).trim();},
    focus(){view.requestMeasure();view.focus();},
    insert(name){view.dispatch(view.state.replaceSelection(name));view.focus();}
  };
};
import {format as formatSql} from "sql-formatter";
import {toggleLineComment as toggleSqlComment} from "@codemirror/commands";
