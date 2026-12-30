import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import harness from '../../../tests/helpers/runtime-harness.cjs';
import {addShoreLife} from '../../../art/coast/shore-life.mjs';

test('a fish reaches the rendered float even when the weather animation clock is stopped', t => {
  const search = '?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastFishing=shoal';
  const h = harness.harness({deterministic:true, fullDisplay:true});
  h.sandbox.URLSearchParams = URLSearchParams;
  h.sandbox.location.search = search;
  Object.defineProperty(globalThis,'location',{configurable:true,value:{search}});
  t.after(() => { delete globalThis.location; });
  let wallTime = 2000;
  t.mock.method(performance,'now',() => wallTime);
  const M = h.api.meguruMod;
  const world = M.createSimulation({world3d:true, regionId:'sea', registry:M.buildRegistry()}).world;
  const pier = world.harbour.artStudy.fishing;
  const scene = new THREE.Scene();
  const visit = {caught:0, tickets:0, meals:0};
  const life = addShoreLife(THREE,scene,world,M,{surfaceY:() => 0},v => v,{marketVisit:visit});
  const fish = scene.getObjectByName('life:pier-visitor');
  const env = {season:'summer',time:'day',weather:'sunny'};
  const update = p => life.update(0,p,env,{wind:0});
  update(pier);
  life.act('fish');
  update(pier);
  const first = fish.position.clone();
  assert.equal(life.near(pier).label,'糸を巻き戻す');
  wallTime += 800;
  update(pier);
  assert.ok(fish.position.distanceTo(first)>5,'the visible body approaches the float');
  assert.equal(life.act('fish'),'そっと糸を巻き戻した。');
  assert.equal(visit.caught,0);
  for (const [time,weather,season,name] of [
    ['day','sunny','summer','アジ'],['night','sunny','summer','アオリイカ'],
    ['day','rain','summer','スズキ'],['day','sunny','winter','メバル']
  ]) {
    Object.assign(env,{time,weather,season});
    update(pier);
    life.act('fish');
    wallTime += 8000;
    update(pier);
    assert.equal(life.near(pier).label,'魚を引き上げる');
    assert.ok(fish.visible);
    assert.ok(life.act('fish').startsWith(name+'が釣れた'));
  }
  assert.equal(visit.caught,4);
  life.act('fish');
  update({x:pier.x+180,z:pier.z});
  wallTime += 10000;
  update(pier);
  assert.equal(life.near(pier).label,'釣り糸をたらす');
  assert.equal(visit.caught,4);
});

test('the private catch rises out of the water and lands at the actual fishing position',async t=>{
  const {pierVisitor}=await import('../../../art/coast/pier-visitor.mjs');
  let tick=2000;t.mock.method(performance,'now',()=>tick);
  const scene=new THREE.Scene(),pier={x:248,z:4672},angler={x:239,z:4661};
  const visitor=pierVisitor(THREE,scene,v=>v,pier,55);
  visitor.cast('スズキ',0,{x:195,z:4520},1.2);visitor.update(0,true,8);
  const body=scene.getObjectByName('life:pier-visitor'),water=body.position.clone();
  assert.equal(visitor.bite,true);visitor.lift(angler);
  tick+=520;visitor.update(0,true,0);
  assert.ok(body.position.y>water.y+60);
  assert.ok(Math.abs(body.position.z+angler.z)<Math.abs(water.z+angler.z));
  tick+=620;visitor.update(0,true,0);assert.ok(body.visible);
  assert.ok(Math.hypot(body.position.x-angler.x,body.position.z+angler.z)>40);
  tick+=400;visitor.update(0,true,0);assert.equal(body.visible,false);assert.equal(visitor.reeling,false);
});
