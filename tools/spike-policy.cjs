"use strict";
// Spike 0 test oracle only. Does not dispatch turns or give permission to bill.
function available(snapshot){
  const rate=snapshot?.rateLimits;
  return snapshot?.ordinaryUsageAllowed===true && !!rate && !rate.spendControlReached &&
    ![rate.primary,rate.secondary].some(w=>w?.usedPercent>=100);
}
function recover(previous,event){
  if(event.run!==previous.run||event.seq<=previous.seq)return previous;
  const state={...previous,seq:event.seq};
  if(event.kind==="ack")return {...state,checkpoint:event.checkpoint};
  if(event.kind==="disconnect"||event.kind==="missingAck"){
    return {...state,phase:"verify",writeLocked:true};
  }
  if(previous.phase!=="running")return previous;
  const phases={usageLimitExceeded:"quota",rateLimitExceeded:"wait",unauthorized:"login",
    contextWindowExceeded:"context",httpConnectionFailed:"verify"};
  return {...state,phase:Object.hasOwn(phases,event.code)?phases[event.code]:"verify",
    writeLocked:true};
}
module.exports={available,recover};
