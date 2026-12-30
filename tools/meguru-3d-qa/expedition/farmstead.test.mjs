import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {farmShell,placeFarmShell,farmerDay} from '../../../art/coast/farmstead.mjs';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';

function watershed(){
  const h=harnessModule.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
  const M=h.api.meguruMod;
  const {world}=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  return {world,M};
}

test('all three roofs retain the same silhouette at distance and align their long axis with the simulated walls',()=>{
  const {world,M}=watershed();
  const buildings=M.worldObjects3d(world).objects.filter(o=>o.type==='house' && world.props[o.pi]?.hinterlandProp);
  assert.equal(buildings.length,3);
  let usedKitchen=false;
  for(const house of buildings){
    const style=house.kind==='barn'?'barn':usedKitchen?'drying':'kitchen';
    usedKitchen ||= style==='kitchen';
    const close=farmShell(T,style),far=farmShell(T,style,true);
    close.computeBoundingBox();far.computeBoundingBox();
    assert.ok(far.attributes.position.count<close.attributes.position.count*.45);
    assert.ok(Math.abs(close.boundingBox.max.y-far.boundingBox.max.y)<1e-4);
    assert.ok(far.attributes.hearth.array.some(value=>value>0));
    const mesh=new T.Mesh(close);
    placeFarmShell(mesh,house,5);mesh.updateMatrixWorld(true);
    const center=mesh.localToWorld(new T.Vector3());
    const a=mesh.localToWorld(new T.Vector3(.5,0,0)).sub(center);
    const b=mesh.localToWorld(new T.Vector3(0,0,.5)).sub(center);
    const {ang,hw,hd}=house.collision;
    assert.ok(Math.abs(a.x-hw*Math.sin(ang))<1e-6);
    assert.ok(Math.abs(a.z+hw*Math.cos(ang))<1e-6);
    assert.ok(Math.abs(b.x-hd*Math.cos(ang))<1e-6);
    assert.ok(Math.abs(b.z-hd*Math.sin(ang))<1e-6);
    close.dispose();far.dispose();mesh.material.dispose();
  }
});

test('the grower carries harvest on a collision-free route and walks into the covered work bay when rain starts',()=>{
  const {world,M}=watershed(),farm=world.hinterland.farm,scene=new T.Scene(),resources=[];
  const solid=(x,z,r)=>M.collidesAt(world,x,z,r);
  const update=farmerDay(T,scene,{surfaceY:()=>0},r=>{resources.push(r);return r;},farm,solid);
  const worker=scene.getObjectByName('farm:grower');
  const env={time:'day',season:'summer',weather:'sunny'},observer={x:farm.x-300,z:farm.z-100};
  let travelled=0,previous=null;
  const seen=new Set();
  for(let frame=0;frame<1700;frame++){
    const t=frame*.05;
    if(frame===810)env.weather='rain';
    if(frame===1340){env.weather='sunny';env.time='evening';}
    update(observer,env,t);
    const x=worker.position.x,z=-worker.position.z;
    assert.equal(solid(x,z,13),false);
    assert.ok(Math.abs(x-farm.x-29)>54 || Math.abs(z-farm.z-18)>33,'worktable clearance');
    if(previous){
      const distance=Math.hypot(x-previous[0],z-previous[1]);assert.ok(distance<=3.01,'no teleport when the job changes');travelled+=distance;
    }
    previous=[x,z];seen.add(worker.userData.activity);
    if(frame>1250)assert.ok(Math.hypot(x-farm.x-209,z-farm.z+91)<.4,'covered work bay');
  }
  assert.ok(travelled>550);
  for(const activity of ['畑の葉を選る','収穫を運ぶ','軒下で籠を手入れする','納屋に収める'])assert.ok(seen.has(activity),activity);
  const player={x:worker.position.x,z:-worker.position.z};
  update(player,env,85.05);
  assert.ok(Math.hypot(worker.position.x-player.x,-worker.position.z-player.z)>38);
  assert.equal(solid(worker.position.x,-worker.position.z,13),false);
  resources.forEach(r=>r.dispose?.());
});
