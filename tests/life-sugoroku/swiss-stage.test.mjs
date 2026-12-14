import test from 'node:test';
import assert from 'node:assert/strict';
import {stageFor} from '../../prototypes/life-sugoroku/stage-registry.mjs';
import {TYPES,branchChoices} from '../../prototypes/life-sugoroku/tiles-v4.mjs';
import {createGame,restore,serialize,dispatch} from '../../prototypes/life-sugoroku/engine-v4.mjs';
import {eligibleEvents} from '../../prototypes/life-sugoroku/events-v4.mjs';
const ch=stageFor('swiss'), board=ch.board;
const make=()=>createGame({stageId:'swiss',seed:45,rounds:15,players:['dog','cat'].map(id=>({character:{id,label:id},human:true}))});
test('Swiss topology, tile budget and geographic paths',()=>{
 assert.deepEqual(board.map(n=>n.type).sort(),[...TYPES].sort());
 assert.deepEqual(board.filter(n=>n.next.length===2).map(n=>n.id),[2,7,21,26,35,41]);
 for(const n of board){
  assert.ok(n.next.includes((n.id+1)%48));
  for(const {to,label} of branchChoices(n.id,board)){
   assert.ok(label.includes(board[to].label));const path=ch.route(n.id,to);
   assert.equal(path[0],n);assert.equal(path.at(-1),board[to]);
   const s=make(),p=s.players[0];p.pos=n.id;p.walkPath=[n.id];
   s.phase=n.next.length===1?'moving':'branch';s.pending={staged:true,dice:[1],remaining:1,path:[n.id]};
   const after=dispatch(restore(serialize(s)),{type:s.phase==='branch'?'branch':'step',to,revision:s.revision});
   assert.equal(after.players[0].pos,to);assert.deepEqual(after.lastMove.path,[n.id,to]);assert.deepEqual(restore(serialize(after)),after);
  }
 }
});
test('Stage content, companion requirements and save migration',()=>{
 const s=make(),p=s.players[0];p.pos=12;p.walkPath=[12];
 assert.deepEqual(['daily','friend','partner','work','adventure','fate'].map(k=>ch.events.filter(e=>e.category===k).length),[12,8,6,6,10,4]);
 assert.equal(ch.events.length,46);assert.equal(new Set(ch.events.map(e=>e.title)).size,46);
 for(const [type,rows] of Object.entries(ch.texts)){
  const regions=new Set(board.filter(n=>n.type===type).map(n=>n.region));
  assert.equal(rows.length,15);
  assert.ok(rows.every(r=>r.regions.some(region=>regions.has(region))));
 }
 assert.ok(eligibleEvents(s,p).every(e=>!['friend','partner'].includes(e.category)));
 delete s.stageId;assert.equal(restore(serialize(s)).stageId,'meguru-japan');
 s.stageId='unknown';assert.throws(()=>restore(serialize(s)));
});
