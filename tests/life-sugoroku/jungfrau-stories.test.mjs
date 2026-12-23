import assert from 'node:assert/strict';
import test from 'node:test';
import {stageFor} from '../../prototypes/life-sugoroku/stage-registry.mjs';
import {applyEvent,eligibleEvents} from '../../prototypes/life-sugoroku/events-v4.mjs';
import {chooseText} from '../../prototypes/life-sugoroku/numeric-text-v4.mjs';

const stage = stageFor('jungfrau');
test('all six chapters can actually be encountered in the valley and both choices resolve',()=>{
 const counts = new Map();
 assert.equal(new Set(stage.events.map(event=>event.id)).size,46);
 for (const event of stage.events) {
  counts.set(event.category,(counts.get(event.category)||0)+1);
  for (const pos of event.tiles) {
   assert.equal(stage.board[pos].type,'event',event.title);
   for (const choice of [0,1]) {
    const player={stage:1,sodachi:20,money:20,pos,friends:['owl'],partner:'cat',seen:[],history:[]};
    const state={stageId:stage.id,recent:[],round:1};
    assert.ok(eligibleEvents(state,player).includes(event));
    const result=applyEvent(state,player,{kind:'event',eventId:event.id},choice);
    assert.equal(result.text,event.choices[choice].text);
    assert.equal(player.seen[0],event.id);
   }
  }
 }
 assert.deepEqual(Object.fromEntries(counts),{daily:12,friend:8,partner:6,work:6,adventure:10,fate:4});
});

test('each of the sixty captions has a real stopping place and can be selected there',()=>{
 for (const [type,rows] of Object.entries(stage.texts)) {
  assert.equal(new Set(rows.map(row=>row.text)).size,15);
  for (const row of rows) {
   const stop=stage.board.find(n=>n.type===type&&row.regions.includes(n.worldRegion));
   assert.ok(stop,row.id);
   const pool=rows.filter(candidate=>candidate.regions.includes(stop.worldRegion));
   const recent={};
   assert.equal(chooseText(type,stop.worldRegion,recent,()=>pool.indexOf(row),stage.texts),row);
   assert.notEqual(chooseText(type,stop.worldRegion,recent,()=>0,stage.texts),row);
  }
 }
});
