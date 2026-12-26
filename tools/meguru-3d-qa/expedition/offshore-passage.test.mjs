import assert from 'node:assert/strict';
import test from 'node:test';
import {chartAtSea} from '../../../art/coast/offshore-passage.mjs';

test('the actual two coastal surveys share one reversible sea track and horizon',()=>{
  let last=chartAtSea(false,0);
  assert.equal(Math.hypot(last.x,last.z),0);
  assert.equal(last.cover,0);
  assert.deepEqual(chartAtSea(false,1),{x:-13000,z:-1040,cover:0});
  assert.deepEqual(chartAtSea(false,.5),{x:-6500,z:-520,cover:1});
  for(let step=1;step<=1000;step++){
    const p=step/1000,forward=chartAtSea(false,p),reverse=chartAtSea(true,1-p);
    assert.ok(forward.x<=last.x && forward.z<=last.z);
    assert.ok(Math.hypot(forward.x-last.x,forward.z-last.z)<25);
    for(const key of ['x','z','cover'])assert.ok(Math.abs(forward[key]-reverse[key])<1e-9);
    assert.ok(forward.cover>=0 && forward.cover<=1 && Math.abs(forward.cover-last.cover)<.009);
    if(p>=.45 && p<=.55)assert.equal(forward.cover,1);
    last=forward;
  }
});

test('the shared mid-ocean position and the velocity agree at the shore handoff',()=>{
  const dt=.00001,mid=chartAtSea(false,.5),before=chartAtSea(false,.5-dt),after=chartAtSea(false,.5+dt);
  assert.ok(Math.abs((after.x-mid.x)-(mid.x-before.x))<1e-7);
  assert.ok(Math.abs(after.x-before.x)<.27);
  assert.equal(after.z,before.z);
  assert.equal(after.cover,before.cover);
});
