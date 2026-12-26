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

import {toSeaChart,fromSeaChart,voyageNavigation} from '../../../art/coast/offshore-passage.mjs';
import {relief} from '../../../art/coast/voyage-relief.mjs';

test('surveyed bearings, optional outer port, boat position and navigation paper share coordinates',()=>{
  for(const outer of [true,false]){
    const nav=voyageNavigation(outer);
    for(const id of ['sea','jungle']){
      const berth=outer && id==='sea'?relief.sea.outerBerth:relief[id].berth;
      const origin=nav.position(id==='jungle',0);
      assert.ok(Math.hypot(nav.local(id,origin).x-berth.x,nav.local(id,origin).z-berth.z)<1e-8);
      assert.ok(nav.chart.includes(id==='jungle'?'島の港':outer?'本土の外港':'本土の港'));
      for(const p of [.05,.18,.47,.5,.53,.82,.95]){
        const point=nav.position(id==='jungle',p),back=nav.position(id!=='jungle',1-p);
        assert.ok(Math.hypot(point.x-back.x,point.z-back.z)<1e-8);
        const local=fromSeaChart(id,point),recovered=toSeaChart(id,local.x,local.z);
        assert.ok(Math.hypot(point.x-recovered.x,point.z-recovered.z)<1e-8);
        assert.deepEqual(nav.paper(point),{x:241+point.x*.015,y:73+point.z*.015});
      }
    }
  }
});

import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {openSeaPassage} from '../../../art/coast/offshore-passage.mjs';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';

test('the far coast follows the actual walkable shore at every baked cross section',()=>{
  const h=harness({fullDisplay:true,deterministic:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
  const M=h.api.meguruMod,registry=M.buildRegistry();
  for(const id of ['sea','jungle']){
    const world=M.createSimulation({world3d:true,regionId:id,registry}).world;
    const lod=relief[id];
    assert.deepEqual({...world.harbour.berth},lod.berth);
    for(const [z,x] of lod.rows)assert.ok(Math.abs(x-M.shoreX(world,z))<=.501);
    assert.ok(lod.crowns.length>85);
  }
});

test('a view away from the sea submits no nautical mesh while land keeps true three-dimensional bearings',()=>{
  for(const id of ['sea','jungle']){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,10,7800);
    const update=openSeaPassage(T,scene,obj=>obj),land=scene.getObjectByName('voyage:surveyed-shores');
    const local=relief[id].berth,view={world:{regionId:id},env:{time:'evening',weather:'sunny'}};
    camera.position.set(local.x,150,-local.z);
    camera.lookAt(local.x-3000,220,-local.z);
    camera.updateMatrixWorld();
    update(view,camera,{body:[0,1,0]},{});
    assert.ok(land.visible && land.geometry.drawRange.count<land.geometry.index.count);
    camera.lookAt(local.x+3000,220,-local.z);
    camera.updateMatrixWorld();
    update(view,camera,{body:[0,1,0]},{});
    assert.equal(land.visible,false);
  }
});

test('both deck cameras and hulls fit within the charted channel at every crossing',()=>{
  for(const outer of [false,true]){
    const nav=voyageNavigation(outer);
    let closest=Infinity;
    for(let i=0;i<=500;i++){
      const p=nav.local('sea',nav.position(false,i/1000));
      for(const ridge of relief.sea.islets)for(const row of ridge)for(const [x,,z] of row){
        closest=Math.min(closest,Math.hypot(x-p.x,z-p.z));
      }
    }
    // 4.2 actor heights of camera boom plus the breadth of the promenade.
    assert.ok(closest>650,'insufficient clearance from offshore land: '+closest);
  }
});
