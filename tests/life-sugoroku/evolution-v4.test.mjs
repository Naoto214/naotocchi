import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,dispatch,restore,serialize} from '../../prototypes/life-sugoroku/engine-v4.mjs';
import {evolutionPresentation} from '../../prototypes/life-sugoroku/evolution-v4.mjs';

function game(){
 return createGame({seed:31,rounds:10,stageId:'swiss',players:['dog','cat'].map((id,i)=>({character:{id},human:i===0}))});
}
test('all seats start with an independent clock and restore preserves a spent clock',()=>{
 const s=game();
 assert.deepEqual(s.players.map(p=>p.items),[['clock'],['clock']]);
 assert.throws(()=>dispatch(s,{type:'item',id:'clock',revision:0}));
 s.players[0].stage=3;
 const command={type:'item',id:'clock',revision:0},next=dispatch(s,command);
 assert.deepEqual(restore(serialize(next)).players.map(p=>p.items),[[],['clock']]);
 const change=evolutionPresentation(s,next,command);
 assert.equal(change.title,'若返り');
 assert.match(change.reason,/ときもどし時計/);
 assert.equal(change.before.image,'assets/characters/dog/03.png');
 assert.equal(change.after.image,'assets/characters/dog/01.png');
});
test('natural growth shows the seat that just finished and its scheduled round',()=>{
 const s=game();s.round=2;s.phase='result';s.active=1;
 const command={type:'continue',revision:0},next=dispatch(s,command);
 assert.equal(next.active,0);
 const change=evolutionPresentation(s,next,command);
 assert.equal(change.seat,2);assert.equal(change.before.stage,1);assert.equal(change.after.stage,2);
 assert.match(change.reason,/第2ターン.*自然/);
 assert.equal(evolutionPresentation(s,next,{type:'skip-cpu'}),null);
});
test('stepping into a Swiss time tile uses the new history entry for the reason',()=>{
 const s=game(),p=s.players[0];p.pos=3;p.walkPath=[3];p.stage=4;
 s.phase='moving';s.pending={staged:true,dice:[1],remaining:1,path:[3]};
 const command={type:'step',revision:0},next=dispatch(s,command);
 const change=evolutionPresentation(s,next,command);
 assert.equal(change.before.stage,4);assert.equal(change.after.stage,next.players[0].stage);
 assert.match(change.reason,/時間の扉/);
});
test('skipping a visible result retains the finishing CPU’s natural growth reason after rollover',()=>{
 const s=game();s.round=2;s.phase='result';s.active=1;
 s.players[0].turns=2;s.players[1].turns=1;
 const next=dispatch(s,{type:'skip-cpu',revision:0});
 assert.equal(next.active,0);
 assert.equal(next.cpuPresentation.player,1);
 assert.equal(next.cpuPresentation.round,2);
 assert.match(next.cpuPresentation.text,/自然の成長：第1段階 → 第2段階/);
 assert.deepEqual(restore(serialize(next)).cpuPresentation,next.cpuPresentation);
});
