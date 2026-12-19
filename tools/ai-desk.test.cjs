"use strict";
const fs=require("node:fs"),vm=require("node:vm"),test=require("node:test"),assert=require("node:assert/strict");
const {rank,score,status,valid}=vm.runInNewContext(fs.readFileSync(require.resolve("../ui/ai-desk.js"),"utf8")+"\nAIDesk");
test("Public repo names only",()=>{
 for(const v of ["org/repo","A-1/.github","a/b.c"])assert.ok(valid(v));
 for(const v of ["a/..","a//b","https://github.com/a/b","user:pass@host/a","foo/bar?x=y","a/./..","a/b#"])assert.ok(!valid(v));
});
test("Unknown, archived and complete metadata",()=>{
 assert.equal(score({}).value,0);
 const repo={checked:1,date:new Date().toISOString(),stars:200000,license:"MIT",rights:true,windows:true,tests:true,docs:true,fit:30};
 assert.equal(score(repo).value,100);
 assert.equal(score({...repo,archived:true}).value,0);
 assert.equal(score({...repo,license:null}).value,90);
 assert.equal(score({...repo,tests:false}).value,90);
});
test("Disabled learning ignores history, no provider bias",()=>{
 const bots=[{id:"A"},{id:"B"}],board={tasks:[],learn:false,events:Array.from({length:6},()=>({bot:"B",kind:"Review",returned:0}))};
 const off=rank(board,bots,"Review");
 assert.equal(off[0].score,off[1].score);assert.equal(off[1].count,0);
 board.learn=true;assert.equal(rank(board,bots,"Review")[0].id,"B");
 assert.equal(rank(board,bots,"other")[0].count,0);
 board.events=[];assert.equal(rank(board,bots,"Review")[0].count,0);
});
test("Only available bots are ranked, workload and context are separate",()=>{
 const b={tasks:[{id:"x",status:"work",bot:"A"},{id:"y",status:"done",bot:"A"}]};
 assert.equal(rank(b,[{id:"A"},{id:"B"}],"other")[0].id,"B");
 assert.equal(rank(b,[{id:"A"},{id:"B"}],"other",["y"])[0].id,"A");
 assert.equal(rank(b,[],"other").length,0);
});
test("Expired lease requires verification and does not reassign",()=>{
 const t={bot:"B",status:"work",until:1};
 assert.equal(status(t),"verify");assert.equal(t.bot,"B");
 for(const s of ["ready","draft","done","cancelled"])assert.equal(status({...t,status:s}),s);
});
