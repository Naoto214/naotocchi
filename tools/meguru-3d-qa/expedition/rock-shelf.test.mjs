import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import {raisedBeachGeometry} from '../../../meguru-3d.mjs';
import {shores} from '../../../art/coast/basin-survey-data.mjs';

test('the two seaside bluffs have bounded, independent silhouettes and outward shaded walls',()=>{
  const forms=[0,1].map(v=>raisedBeachGeometry(THREE,v));
  assert.notDeepEqual(forms[0].attributes.position.array,forms[1].attributes.position.array);
  for(const g of forms){
    const {position,normal,uv,color}=g.attributes;
    assert.equal(uv.count,position.count);
    assert.equal(color.count,position.count);
    assert.ok(g.index.count/3<500 && g.boundingSphere.radius<1.6);
    assert.ok([...uv.array,...normal.array].every(Number.isFinite));
    for(let i=0;i<19;i++){
      assert.ok(position.getX(i)*normal.getX(i)+position.getZ(i)*normal.getZ(i)>.25);
    }
    assert.ok(normal.getY(position.count-1)>.2);
    g.dispose();
  }
});

test('the chart preserves the lifted offshore shelf and the two banks of the tidal pool',()=>{
  const s=shores.sea;
  assert.equal(s.shelf.length,26);
  assert.ok(s.shelf.at(-1)[1][0]<s.shelf[0][1][0]-400);
  for(const [south,mid,north] of s.shelf){
    assert.ok(south[1]<mid[1] && mid[1]<north[1]);
    assert.ok(mid[2]>5);
  }
  const pool=s.water.at(-1),middle=pool[Math.floor(pool.length/2)];
  assert.deepEqual(pool[0][0],pool[0][1]);
  assert.deepEqual(pool.at(-1)[0],pool.at(-1)[1]);
  assert.ok(Math.abs(middle[0][1]-middle[1][1])>190);
  assert.ok(pool.flat().every(p=>p[2]===1));
});
