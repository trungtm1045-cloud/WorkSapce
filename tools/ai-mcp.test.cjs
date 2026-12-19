"use strict";
// No account, network, pairing or tool calls. The server should only return metadata.
const {spawnSync}=require("node:child_process");
const path=require("node:path");
const assert=require("node:assert/strict");
const exe=path.resolve(process.argv[2]||"dist/1.1.0-B/WorkSpace.exe");
const lines=[
 {id:1,method:"initialize",params:{protocolVersion:"2025-06-18",capabilities:{},clientInfo:{name:"test",version:"1"}}},
 {method:"notifications/initialized"},
 {id:2,method:"tools/list",params:{}},
 {id:3,method:"ping"},
 {id:4,method:"unsupported"}
].map(x=>JSON.stringify({jsonrpc:"2.0",...x}));
const p=spawnSync(exe,["--ai-mcp"],{input:lines.join("\n")+"\n",encoding:"utf8",windowsHide:true,timeout:15000});
if(p.error)throw p.error;
assert.equal(p.status,0);
const out=p.stdout.trim().split(/\r?\n/).map(x=>JSON.parse(x));
assert.deepEqual(out.map(x=>x.id),[1,2,3,4]);
assert.equal(out[0].result.protocolVersion,"2025-06-18");
assert.deepEqual(out[1].result.tools.map(t=>t.name),["hub_pair","hub_read","hub_ack","hub_submit"]);
assert.deepEqual(out[2].result,{});
assert.equal(out[3].error.code,-32601);
console.log("PASS packaged MCP stdio",out[0].result.serverInfo);
