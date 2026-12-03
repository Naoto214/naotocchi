import test from 'node:test';
import assert from 'node:assert/strict';
import {birdSpecies, birdLift, insectVisit, schoolSpread} from '../home-environment/v14/wildlife-motion.mjs';

test('swallows visit lowland sky in warm seasons; gulls and mountain birds keep their silhouettes', () => {
  assert.equal(birdSpecies('countryside','summer'), 'swallow');
  assert.equal(birdSpecies('city','spring'), 'swallow');
  assert.equal(birdSpecies('countryside','winter'), 'songbird');
  assert.equal(birdSpecies('mountain','summer'), 'soarer');
  assert.equal(birdSpecies('sea','summer'), 'soarer');
});

test('glide transition is continuous, with a held wing and a full flap', () => {
  let min=1, max=0, previous=birdLift(0,2,'soarer');
  for(let t=.01;t<10;t+=.01) {
    const lift=birdLift(t,2,'soarer');
    assert.ok(Math.abs(previous-lift)<.055);
    min=Math.min(lift,min); max=Math.max(lift,max); previous=lift;
  }
  assert.ok(min<.1 && max>.95);
});

test('insects slow to investigate before continuing; different visits pause at different positions', () => {
  for(const phase of [.1,1,2,4,6]) {
    const path=Array.from({length:101},(_,i)=>insectVisit(i/100,phase));
    assert.equal(path[0],0); assert.equal(path.at(-1),1);
    assert.ok(path.every((v,i)=>i===0 || v>=path[i-1]));
    assert.ok(path.some((v,i)=>i>30 && i<75 && v-path[i-1]<.001));
  }
  assert.notEqual(insectVisit(.5,.1),insectVisit(.5,4));
});

test('a school opens and closes while individual fish respond with a delay', () => {
  const spacing=Array.from({length:100},(_,i)=>schoolSpread(i/10,.4,0));
  assert.ok(Math.max(...spacing)-Math.min(...spacing)>.25);
  assert.notEqual(schoolSpread(1,.4,0),schoolSpread(1,.4,1));
});

test('autumn flock crosses city sky in phases, yields to the quality budget and stays hidden in rain', async () => {
  const {createWildlife} = await import('../home-environment/v14/wildlife.mjs');
  const previousPath = globalThis.Path2D;
  globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
  try {
    const rect = {left:0,top:0,width:1024,height:1536};
    const sky = {region:'city',season:'autumn',time:'day',weather:'sunny'};
    const placements = (seed,tier,weather) => {
      const positions = [];
      const noop = () => {};
      const ctx = new Proxy({globalAlpha:1,translate(x,y) {
        if (x || y) positions.push([x,y]);
      }}, {get(target,key) { return target[key] ?? noop; }});
      const paint = createWildlife(seed);
      const env = {...sky,weather};
      paint(ctx,rect,env,0,tier);
      paint(ctx,rect,env,3,tier);
      return positions;
    };
    let seed=1;
    while (seed<256 && placements(seed,0,'sunny').length!==3) seed++;
    assert.ok(seed<256);
    const members=placements(seed,0,'sunny');
    assert.ok(members.every(([x,y])=>x>470 && x<837 && y>35 && y<142));
    assert.equal(new Set(members.map(([x])=>x)).size,3);
    assert.equal(placements(seed,2,'sunny').length,2);
    assert.equal(placements(seed,3,'sunny').length,0);
    assert.equal(placements(seed,0,'rain').length,0);
  } finally {
    if (previousPath) globalThis.Path2D = previousPath;
    else delete globalThis.Path2D;
  }
});
