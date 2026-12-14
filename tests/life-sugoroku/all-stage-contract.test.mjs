import test from 'node:test';
import assert from 'node:assert/strict';
import {stages} from '../../prototypes/life-sugoroku/stage-registry.mjs';
import {TILE_SCHEMA} from '../../prototypes/life-sugoroku/tiles-v4.mjs';
import {createGame, serialize, restore} from '../../prototypes/life-sugoroku/engine-v4.mjs';
import {journeyVehicle} from '../../prototypes/life-sugoroku/journey-art.mjs';

for (const stage of stages) {
 test(stage.id+' shares tile definitions, initial inventory and stage-safe restore',()=>{
  const game=createGame({seed:7,stageId:stage.id,rounds:10,players:[
   {human:true,character:{id:'dog',label:'いぬ'}},
   {human:false,character:{id:'cat',label:'ねこ'}}
  ]});
  assert.deepEqual(new Set(stage.board.map(n=>n.type)),new Set(Object.keys(TILE_SCHEMA)));
  for (const p of game.players) assert.deepEqual(p.items,['clock']);
  assert.deepEqual(restore(serialize(game)),game);
  assert.equal(game.stageId,stage.id);
 });
}
test('Swiss travel draws the appropriate vehicle on single-mode routes',()=>{
 const ch=stages.find(s=>s.id==='swiss');
 for (const [from,to,mode] of [[3,4,'cable'],[23,24,'rail'],[17,18,'walk'],[4,5,'mixed']]){
  assert.equal(ch.transport(from,to).mode,mode);
  assert.equal(Boolean(journeyVehicle(mode,10,20)),['rail','cable'].includes(mode));
 }
});
