import test from 'node:test';
import assert from 'node:assert/strict';
import { act, createGame } from '../src/game/engine.ts';
import { actionState } from '../src/ui/action-state.ts';
function paused(){const s=createGame(undefined,42);s.status='paused';s.lit=true;s.resources.wood=20;return s;}
test('manual pause permits an announced valid action without mutating state',()=>{
 const s=paused(), before=JSON.stringify(s);
 assert.deepEqual(actionState(s,{type:'gather',id:'wood'}),{reason:null,wake:true,announce:true});
 assert.equal(JSON.stringify(s),before);
});
test('paused actions expose real costs, cooldowns and events before continuing time',()=>{
 const s=paused();s.resources.wood=0;
 assert.equal(actionState(s,{type:'fire'}).wake,false);
 s.cooldowns.wood=s.seconds+8;
 assert.match(actionState(s,{type:'gather',id:'wood'}).reason,/8秒/);
 assert.equal(actionState(s,{type:'gather',id:'wood'}).wake,false);
 s.event='visitor';
 assert.equal(actionState(s,{type:'gather',id:'stone'},true).wake,false);
});
test('management keeps manual pause; owned reading pause can temporarily wake an action',()=>{
 const s=paused();s.buildings.shelter=1;
 assert.deepEqual(actionState(s,{type:'care',enabled:true}),{reason:null,wake:false,announce:false});
 assert.deepEqual(actionState(s,{type:'upgrade',id:'strength'}),{reason:null,wake:false,announce:false});
 assert.deepEqual(actionState(s,{type:'care',enabled:true},true),{reason:null,wake:true,announce:false});
});
test('cancelling a paused task preserves the clock and pause, with the existing refund and event guard',()=>{
 const s=paused();s.task={kind:'research',id:'tools',remaining:12,total:12};
 const before={seconds:s.seconds,wood:s.resources.wood,stone:s.resources.stone};
 assert.deepEqual(actionState(s,{type:'cancel'}),{reason:null,wake:false,announce:false});
 s.event='visitor';
 assert.match(actionState(s,{type:'cancel'}).reason,/事件/);
 act(s,{type:'cancel'});
 assert.ok(s.task);
 s.event=null;
 act(s,{type:'cancel'});
 assert.equal(s.task,null);
 assert.equal(s.status,'paused');
 assert.equal(s.seconds,before.seconds);
 assert.equal(s.resources.wood,before.wood+6);
 assert.equal(s.resources.stone,before.stone+4);
});
