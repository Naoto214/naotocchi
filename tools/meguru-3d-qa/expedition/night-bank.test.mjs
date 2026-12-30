import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {addMarshFireflies} from '../../../art/coast/marsh-fireflies.mjs';
import {makeFieldNotes} from '../../../art/coast/field-notes.mjs';
import {atlasWorld} from '../../../art/coast/relief.mjs';
import {featureStrokes} from '../../../art/coast/chart-terrain.mjs';
import runtime from '../../../tests/helpers/runtime-harness.cjs';

test('the warm night colony answers a stationary observer on the bank and goes quiet in rain, high wind, winter, daylight or at a distance',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(56,1,.1,3000);
  const inlet={dx:0,dz:0,section:z=>({x:0,w:32,z})},player={x:-60,z:920};
  camera.position.set(-60,90,-700);camera.lookAt(-48,24,-930);camera.updateMatrixWorld(true);
  const swarm=addMarshFireflies(T,scene,x=>x,inlet,()=>0,camera);
  const mesh=scene.getObjectByName('life:marsh-fireflies');
  let t=0;
  const night={season:'summer',time:'night',weather:'sunny'};
  function advance(env,wind,steps=1){
    for(let i=0;i<steps;i++)swarm.update(t+=.125,player,env,{wind});
  }
  advance(night,.2,44);
  assert.equal(mesh.visible,true);assert.ok(mesh.geometry.drawRange.count>10);assert.equal(mesh.material.depthTest,true);
  assert.equal(swarm.watchable(),true);
  const attrs=mesh.geometry.attributes,lit=[];
  for(let i=0;i<mesh.geometry.drawRange.count;i++)lit.push(attrs.strength.getX(i));
  assert.ok(Math.max(...lit)-Math.min(...lit)>.2);
  player.x-=9;advance(night,.2);assert.equal(swarm.watchable(),false);
  camera.lookAt(-60,60,-460);camera.updateMatrixWorld(true);advance(night,.2,48);assert.equal(swarm.watchable(),false);
  for(const [env,wind] of [[{...night,weather:'rain'},0],[night,1.45],[{...night,season:'winter'},0],[{...night,time:'day'},0]]){
    advance(env,wind);assert.equal(mesh.visible,false);assert.equal(mesh.geometry.drawRange.count,0);assert.equal(swarm.watchable(),false);
  }
  player.x=2000;advance(night,.2);assert.equal(mesh.visible,false);
  let value=null;const storage={setItem(k,v){value=v;},getItem(){return value;}};
  makeFieldNotes(storage).record('川辺のホタル');assert.equal(makeFieldNotes(storage).entries()[0].count,1);
});

test('the relief respects discoveries, records vertical transport separately and never gives the memory layer a physical position',()=>{
  const M=runtime.harness({deterministic:true,fullDisplay:true}).api.meguruMod;
  const geo=M.WORLD_GEOGRAPHY,world={regionId:'sea',halfW:100,len:200},player={x:0,z:100};
  const chart=(regions,links=[])=>atlasWorld({world,player,shape:M.worldMapShape,label:s=>s,geo,
    discovery:M.worldMapData({regions,links,label:s=>s})});
  let m=chart(['sea','memory_lake']);
  assert.equal(m.layers.length,0);assert.deepEqual(m.markers.filter(q=>!q.here).map(q=>q.id),['sea']);
  m=chart(['sea','countryside','star_stop','deepsea','memory_lake']);
  assert.equal(m.layers.length,2);assert.ok(m.layers.every(q=>!q.linked));
  const ids=geo.connections.filter(q=>q.b==='star_stop'||q.a==='deepsea').map(q=>q.id);
  m=chart(Object.keys(geo.regions),ids);
  assert.ok(m.layers.every(q=>q.linked && (q.sky?q.marker.h>q.ground:q.marker.h<q.ground)));
  assert.ok(m.markers.every(q=>q.id!=='memory_lake'));
  world.regionId='deepsea';m=chart(['sea','deepsea']);
  assert.equal(m.markers.find(q=>q.here).h,m.layers[0].marker.h);
  world.regionId='memory_lake';assert.equal(chart(['memory_lake']).markers.some(q=>q.here),false);
  const partial=[{kind:'river',points:[{x:0,y:1},{x:0,y:2},{on:false},{x:2,y:3},{x:3,y:3}]}];
  assert.deepEqual(featureStrokes(partial,'river'),[[[0,1],[0,2]],[[2,3],[3,3]]]);
});
