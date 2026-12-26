import test from 'node:test';
import assert from 'node:assert/strict';
import {createPloverWalk, ploverPatches, spendsDayOnStrand} from '../../../art/coast/strand-plovers.mjs';
import {makeFieldNotes, fishmongerStory} from '../../../art/coast/field-notes.mjs';

test('strand birds move continuously to the other beach when approached and resume feeding',()=>{
  const patches=ploverPatches(z=>z*.1);
  const walk=createPloverWalk(patches,0), distant={x:-8000,z:0};
  let t=0;
  let p=walk(t,distant);
  for(let i=0;i<90;i++) p=walk(t+=1/60,distant);
  const start={...p};
  p=walk(t+=1/60,start);
  assert.ok(p.flying);
  let height=0, largestStep=0;
  for(let i=0;i<190;i++) {
    const prior={...p};
    p=walk(t+=1/60,distant);
    largestStep=Math.max(largestStep,Math.hypot(p.x-prior.x,p.z-prior.z,p.height-prior.height));
    height=Math.max(height,p.height);
  }
  assert.ok(height>57);
  assert.ok(largestStep<4);
  assert.equal(p.flying,false);
  assert.ok(Math.hypot(p.x-patches[1].x,p.z-patches[1].z)<25);
});

test('an observation is possible at dusk, tracks outlast the birds, and only the field journal is written',()=>{
  assert.ok(spendsDayOnStrand({time:'evening',weather:'sunny'}));
  assert.equal(spendsDayOnStrand({time:'night',weather:'sunny'}),false);
  assert.equal(spendsDayOnStrand({time:'day',weather:'snow'}),false);
  const values=new Map([['naotocchi-save-v1','old']]);
  const storage={getItem:k=>values.get(k), setItem:(k,v)=>values.set(k,v)};
  makeFieldNotes(storage).record('シロチドリ');
  assert.equal(makeFieldNotes(storage).entries()[0].name,'シロチドリ');
  assert.equal(values.get('naotocchi-save-v1'),'old');
});

test('the fishmonger recognises either order of exploring the cave and watching shorebirds',()=>{
  const night={time:'night',weather:'sunny'};
  const cave={name:'海食洞の貝層'}, bird={name:'シロチドリ'};
  assert.match(fishmongerStory([],night),/明るい日/);
  assert.match(fishmongerStory([cave],night),/三つ指/);
  assert.match(fishmongerStory([bird],night),/洞の北壁/);
  assert.equal(fishmongerStory([bird,cave],night),fishmongerStory([cave,bird],night));
  assert.match(fishmongerStory([cave,bird],night),/今日の浜/);
});
