import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {settleOnBed} from '../../../art/coast/bed-rest.mjs';

function floorPlan(trial){
  const game=harness({deterministic:true,fullDisplay:true});
  game.sandbox.URLSearchParams=URLSearchParams;
  game.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1'+(trial?'&coastLiving=1':'');
  const M=game.api.meguruMod;
  const sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  return sim.world.harbour;
}

test('the fish hall, kitchen, counter and door move together beyond the auction eave',()=>{
  const old=floorPlan(false),living=floorPlan(true),hall=h=>h.facilities.find(f=>f.use==='fish');
  const a=hall(old),b=hall(living),s=living.artStudy.marketStall;
  const offset=b.x-a.x;
  for(const [before,after] of [...a.fixtures.map((v,i)=>[v,b.fixtures[i]]),...a.walls.map((v,i)=>[v,b.walls[i]])]){
    assert.equal(after.x-before.x,offset);assert.equal(after.z,before.z);
  }
  assert.equal(b.doorX-a.doorX,offset);
  const roofEast=s.x+Math.abs(Math.cos(s.yaw))*174+Math.abs(Math.sin(s.yaw))*203;
  assert.ok(roofEast>a.x-a.width/2);
  assert.ok(b.x-b.width/2-roofEast>45);
  assert.ok(living.artStudy.rack.x+living.artStudy.rack.width/2<b.x-b.width/2);
  assert.deepEqual({...living.landing},{...old.landing});
});

test('the posed body rests on top of the quilt, and waking returns the rig to the aisle',()=>{
  const holder=new T.Group(),root=new T.Group(),body=new T.Mesh(new T.SphereGeometry(12,12,8));
  root.add(body);holder.add(root);body.position.y=16;
  const actor={x:30,z:100};
  const inst={holder,root,bones:{body},locomotion:'swimHover',accent:{visible:true}};
  const rest={fixture:{x:70,z:114},began:0};
  settleOnBed(T,inst,rest,actor,1000,false);
  holder.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(root,true),center=box.getCenter(new T.Vector3());
  assert.ok(Math.abs(box.min.y-49.5)<.001);
  assert.ok(Math.abs(center.x-70)<.001);assert.ok(Math.abs(center.z+114)<.001);
  assert.equal(inst.accent.visible,false);
  settleOnBed(T,inst,rest,actor,1400,false,1000);
  assert.deepEqual(holder.position.toArray(),[30,0,-100]);
  assert.deepEqual(actor,{x:30,z:100});
});
