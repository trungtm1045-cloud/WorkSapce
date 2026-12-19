"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {available,recover}=require("./spike-policy.cjs");
const rateLimits={primary:{usedPercent:0,resetsAt:1},secondary:{usedPercent:98}};
test("Only explicit included-usage permission allows the trial",()=>{
  for(const ordinaryUsageAllowed of [false,null,undefined]){
    assert.equal(available({ordinaryUsageAllowed,rateLimits}),false);
  }
  assert.equal(available({ordinaryUsageAllowed:true,rateLimits}),true);
  for(const blocked of [{secondary:{usedPercent:100}},{primary:{usedPercent:100}},{spendControlReached:true}]){
    assert.equal(available({ordinaryUsageAllowed:true,rateLimits:{...rateLimits,...blocked}}),false);
  }
});
const base=Object.freeze({run:"A1",profile:"A",phase:"running",seq:7,checkpoint:"old",writeLocked:false});
for(const [code,phase] of Object.entries({usageLimitExceeded:"quota",rateLimitExceeded:"wait",
  contextWindowExceeded:"context",unauthorized:"login",httpConnectionFailed:"verify",429:"verify"})){
  test("No profile switch on "+code,()=>{
    const after=recover(base,{run:"A1",seq:8,kind:"error",code});
    assert.deepEqual(after,{...base,seq:8,phase,writeLocked:true});
  });
}
test("Missing acknowledgement keeps committed checkpoint and blocks writes",()=>{
  const saved=recover(base,{run:"A1",seq:8,kind:"ack",checkpoint:"saved"});
  const after=recover(saved,{run:"A1",seq:9,kind:"missingAck"});
  assert.deepEqual(after,{...saved,seq:9,phase:"verify",writeLocked:true});
  for(const [run,seq] of [["B1",10],["A1",9],["A1",8]]){
    assert.equal(recover(after,{run,seq,kind:"ack",checkpoint:"stale"}),after);
  }
});
