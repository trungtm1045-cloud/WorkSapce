require("../ui/locales/vi.js");require("../ui/locales/en.js");require("../ui/core/i18n.js");
"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {createHmac}=require("node:crypto");
global.window=global;
require("../ui/support.js");require("../ui/compare.js");

test("diff groups adjacent changes including insertions and gaps",()=>{
  const rows=Support.diff("a\nb\nsame\nlast","one\nsame\nlast\nextra\n");
  const blocks=CompareEditor.blocks(rows);
  assert.deepEqual(blocks,[{start:0,end:2},{start:4,end:6}]);
  assert.equal(CompareEditor.transfer(rows,0,0,2),"a\nb\nsame\nlast\nextra\n");
  assert.equal(CompareEditor.transfer(rows,1,0,2),"one\nsame\nlast");
  assert.equal(CompareEditor.transfer(rows,1,4,6),"a\nb\nsame\nlast\nextra\n");
  assert.equal(CompareEditor.transfer(rows,0,4,6),"one\nsame\nlast");
  assert.equal(CompareEditor.transfer(rows,1,1,2),"a\nsame\nlast");
});
test("merge preserves ignored whitespace outside selected lines",()=>{
  const rows=Support.diff("a \nleft\nz","a\nright\nz",v=>v.trim());
  assert.equal(CompareEditor.transfer(rows,0,1,2),"a\nleft\nz");
  assert.deepEqual(CompareEditor.blocks(Support.diff("","")),[]);
  assert.equal(CompareEditor.transfer(Support.diff("","one\ntwo"),1,1,2),"two");
  assert.equal(CompareEditor.transfer(Support.diff("one\ntwo",""),0,0,1),"one");
});
test("custom Unix and Quartz schedules",()=>{
  const parts=["5","15","8","*","1,3","MON-FRI","2030"];
  assert.equal(Support.cronExpression(parts,false),"15 8 * 1,3 MON-FRI");
  assert.equal(Support.cronExpression(parts,true),"5 15 8 ? 1,3 MON-FRI 2030");
  const expr=Support.cronExpression(["0","0","12","L","*","*",""],true);
  assert.equal(Support.upcoming(expr,true,1,0,Date.UTC(2028,1,1))[0],"2028-02-29 12:00:00");
  assert.throws(()=>Support.cronExpression(["0","","0","*","*","*",""],true));
});
for(const bits of [256,384,512])test("JWT HS"+bits+" interoperates with Node HMAC",async()=>{
  const alg="HS"+bits,key="k".repeat(bits/8);
  const token=await Support.encode({alg,typ:"JWT"},{msg:"Xin chào"},alg,key);
  const [h,p,s]=token.split(".");
  assert.equal(s,createHmac("sha"+bits,key).update(h+"."+p).digest("base64url"));
  assert.equal(Support.jwt(token)[1].msg,"Xin chào");
  assert.equal(await Support.verify("Bearer "+token,alg,key),true);
  assert.equal(await Support.verify(token,alg,"x".repeat(bits/8)),false);
  await assert.rejects(Support.verify(token,"none",key));
  await assert.rejects(Support.encode({alg},{},alg,"short"));
});
