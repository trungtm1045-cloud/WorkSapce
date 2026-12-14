import {build} from "esbuild";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
const out="../../ui/vendor/sql-editor";
const bundle=await build({absWorkingDir:process.cwd(),entryPoints:["./editor.js"],bundle:true,minify:true,target:"es2021",outfile:out+".js",metafile:true});
const packages=new Set(Object.keys(bundle.metafile.inputs).filter(x=>x.startsWith("node_modules/")).map(x=>x.split("/").slice(0,x.startsWith("node_modules/@")?3:2).join("/")));
const notices=[...packages].sort().map(dir=>{
  const name=fs.readdirSync(dir).find(f=>/^licen[cs]e(\..*)?$/i.test(f));
  if(!name)throw Error("Missing license "+dir);
  return dir.slice(13)+"\n"+fs.readFileSync(dir+"/"+name,"utf8");
});
fs.writeFileSync(out+".LICENSE.txt",notices.join("\n\n"));
