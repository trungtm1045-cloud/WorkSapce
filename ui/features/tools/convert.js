window.ToolConvert=(()=>{
 function calc(input){
  const s=input.replace(/\s+/g,"");
  if(!s||s.length>300)throw Error(wsT("Biểu thức không hợp lệ"));
  let i=0;
  function expr(min=0){
   let x;
   if(s[i]==="("){i++;x=expr();if(s[i++]!==")")return NaN}
   else if(s[i]==="-"||s[i]==="+"){x=(s[i++]==="-"?-1:1)*expr(3)}
   else{
    const m=/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(s.slice(i));
    if(!m)return NaN;
    i+=m[0].length;x=Number(m[0])
   }
   while(i<s.length){
    const op=s[i],p={"+":1,"-":1,"*":2,"/":2,"%":2,"^":3}[op];
    if(!p||p<min)break;
    i++;const y=expr(op==="^"?p:p+1);
    x=op==="+"?x+y:op==="-"?x-y:op==="*"?x*y:op==="/"?x/y:op==="%"?x%y:x**y
   }
   return x
  }
  const result=expr();
  if(i!==s.length||!Number.isFinite(result))throw Error(wsT("Biểu thức không hợp lệ"));
  return String(+result.toPrecision(15))
 }
 function time(raw,unit="auto"){
  const n=raw.trim(),d=/^-?\d+$/.test(n)?new Date(+n*(unit==="s"||unit==="auto"&&n.replace("-","").length<=10?1000:1)):new Date(n);
  if(!Number.isFinite(+d))throw Error(wsT("Ngày giờ không hợp lệ"));
  return ["Unix (s)    "+Math.floor(+d/1000),"Unix (ms)   "+(+d),"UTC         "+d.toISOString(),Intl.DateTimeFormat().resolvedOptions().timeZone+"    "+d.toLocaleString(document.documentElement.lang)].join("\n")
 }
 function classes(input,lang){
  const defs=[],seen=new Set(),ts=lang==="TypeScript",go=lang==="Go",java=lang==="Java",rust=lang==="Rust";
  const types={Go:["any","int64","float64","bool","string"],Java:["Object","Long","Double","Boolean","String"],Rust:["serde_json::Value","i64","f64","bool","String"],TypeScript:["unknown","number","number","boolean","string"]}[lang]||["object","long","double","bool","string"];
  function type(value,name){
   if(value==null)return types[0];
   if(Array.isArray(value)){
    const of=type(value.find(x=>x!=null),name+"Item");
    return ts?of+"[]":go?"[]"+of:(rust?"Vec<":"List<")+of+">"
   }
   if(typeof value!=="object")return types[typeof value==="number"?Number.isInteger(value)?1:2:typeof value==="boolean"?3:4];
   while(seen.has(name))name+="Dto";seen.add(name);
   const used=new Set([name]);
   const fields=Object.entries(value).map(([key,v])=>{
    let prop=key.replace(/[^a-zA-Z0-9]+/g," ").trim().split(" ").map(s=>s.slice(0,1).toUpperCase()+s.slice(1)).join("")||"Value";
    if(/^\d/.test(prop))prop="Field"+prop;
    while(used.has(prop))prop+="_";used.add(prop);
    const t=type(v,prop+"Model");
    if(go)return "    "+prop+" "+t+" "+JSON.stringify("json:"+JSON.stringify(key));
    if(java)return "    @JsonProperty("+JSON.stringify(key)+")\n    public "+t+" "+prop+";";
    if(rust)return "    #[serde(rename = "+JSON.stringify(key)+")]\n    pub field_"+prop+": "+t+",";
    return ts?"  "+JSON.stringify(key)+": "+t+";":"    [JsonPropertyName("+JSON.stringify(key)+")]\n    public "+t+" "+prop+" { get; set; }"
   });
   defs.push((ts?"export interface ":go?"type ":rust?"#[derive(serde::Deserialize, serde::Serialize)]\npub struct ":java?"class ":"public class ")+name+(go?" struct":"")+" {\n"+fields.join("\n")+"\n}");
   return name
  }
  const root=type(input,"Root");
  return (java?"import java.util.List;\nimport com.fasterxml.jackson.annotation.JsonProperty;\n\n":ts||rust||go?"":"using System.Collections.Generic;\nusing System.Text.Json.Serialization;\n\n")+defs.reverse().join("\n\n")+(root==="Root"?"":"\n// "+root)
 }
 function detect(s){
  const t=s.trim();
  if(/^[{[]/.test(t))return "json";
  if(/^-?(\d{10}|\d{13})$|^\d{4}-\d\d-\d\d/.test(t))return "time";
  if(/^eyJ[\w-]*\.[\w-]+\.[\w-]*$/.test(t))return "jwt";
  if(/^[0-9eE+*%./^()\s-]+$/.test(t))return "calc";
  if(t.split(/\s+/).length>=5&&/[*?]/.test(t))return "cron";
  return ""
 }
 return {calc,time,classes,detect}
})();
