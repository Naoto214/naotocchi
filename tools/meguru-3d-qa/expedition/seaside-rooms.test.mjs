import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {settleOnBed,coastBedPortrait,applyCoastActivityPose} from '../../../art/coast/bed-rest.mjs';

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


test('the coastal trial prepares the current player’s bed portrait and mealtime reaction locally',()=>{
  assert.equal(coastBedPortrait('shiba:0'),'assets/characters/expressions/shiba/01-sleeping.png');
  assert.equal(coastBedPortrait('frog:4'),'assets/characters/expressions/frog/05-sleeping.png');
  for(const invalid of [null,'shiba','shiba:8','../shiba:2'])assert.equal(coastBedPortrait(invalid),null);
  const initial={moving:true,cue:'walk',emotion:'neutral',accent:true,dt:1};
  const pose={...initial};
  const actor=Object.freeze({coastBedRest:Object.freeze({began:100}),coastMealUntil:2500});
  applyCoastActivityPose(pose,actor,1100);
  assert.deepEqual(pose,{moving:false,cue:null,emotion:'sleeping',accent:false,dt:.13});
  const meal={...initial};
  applyCoastActivityPose(meal,{coastMealUntil:1700},1500);
  assert.deepEqual(meal,{...initial,cue:null,emotion:'positive'});
  const free={...initial};
  applyCoastActivityPose(free,{coastMealUntil:1700},1700);
  assert.deepEqual(free,initial);
});
