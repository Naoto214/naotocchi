import test from 'node:test';
import assert from 'node:assert/strict';
import {naturalGrowthProgress,naturalGrowthGauge} from '../../prototypes/life-sugoroku/evolution-v4.mjs';
import {naturalGrowthDue} from '../../prototypes/life-sugoroku/data.mjs';

const player={stage:1,turns:0,history:[],suppressUntil:0,evolvedRound:0};
test('counts the displayed seat’s completed turns even when another seat already finished',()=>{
 for(const [rounds,target] of [[10,2],[15,3],[20,3]]){
  for(let turns=0;turns<target;turns++){
   const p={...player,turns};
   assert.deepEqual(naturalGrowthProgress(p,rounds),{status:'growing',target,elapsed:turns,total:target,remaining:target-turns});
   assert.equal(naturalGrowthDue(p,target,rounds),true);
  }
 }
});
test('natural growth starts the next interval at turn end for old and new history',()=>{
 for(const source of [undefined,'natural']){
  const history=[{round:2,type:'day'},{round:2,type:'evolve',source}];
  assert.deepEqual(naturalGrowthProgress({...player,stage:2,turns:2,evolvedRound:2,history},10),
   {status:'growing',target:4,elapsed:0,total:2,remaining:2});
 }
});
test('mid-turn evolution excludes that round; rewind excludes it and the following round',()=>{
 const p={...player,stage:3,turns:3,evolvedRound:4,history:[{type:'evolve',round:4,source:'time'}]};
 assert.deepEqual(naturalGrowthProgress(p,10),{status:'growing',target:5,elapsed:0,total:2,remaining:2});
 const rewound={...p,evolvedRound:0,suppressUntil:5,history:[{type:'rewind',round:4,source:'time'}]};
 assert.deepEqual(naturalGrowthProgress(rewound,10),{status:'growing',target:7,elapsed:0,total:4,remaining:4});
 assert.deepEqual(naturalGrowthProgress({...rewound,turns:5},10),{status:'growing',target:7,elapsed:2,total:4,remaining:2});
});
test('cap, final interval, and suppression past the final scheduled date have no countdown',()=>{
 assert.deepEqual(naturalGrowthProgress({...player,stage:8},15),{status:'maximum'});
 for(const p of [{...player,turns:13},{...player,turns:12,suppressUntil:14}]){
  assert.deepEqual(naturalGrowthProgress(p,15),{status:'finished'});
  assert.doesNotMatch(naturalGrowthGauge(p,15),/<progress/);
 }
});
