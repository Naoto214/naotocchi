import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {fishingRounds,quayService} from '../../../art/coast/harbor-day.mjs';
import {voyageNavigation} from '../../../art/coast/offshore-passage.mjs';
import {addHeadland} from '../../../art/coast/headland.mjs';

const host=harness({deterministic:true,fullDisplay:true});
host.sandbox.URLSearchParams=URLSearchParams;
host.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1';
const M=host.api.meguruMod,world=M.createSimulation({world3d:true,regionId:'sea'}).world;
const pier=world.harbour.fishingPier,summer={time:'day',season:'summer',weather:'sunny'};

test('the full fishing round clears the surveyed stone, dry strand, passenger sailing lane and jetty',()=>{
  const scene=new T.Scene(),resources=[];
  const headlandKit={...T,TextureLoader:class{load(){return new T.Texture();}}};
  addHeadland(headlandKit,scene,world,M,{},v=>(resources.push(v),v));scene.updateMatrixWorld(true);
  const rock=scene.getObjectByName('far-beach:arch-and-stacks');assert.ok(rock);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1010);
  const trip=voyageNavigation(true),crossing=Array.from({length:121},(_,i)=>trip.local('sea',trip.position(false,i/240)));
  const rounds=fishingRounds(T,pier),phases=new Set();
  let smallestFerry=Infinity,smallestShore=Infinity,smallestPier=Infinity,previous;
  for(let sec=0;sec<165;sec+=.5){
    const state=rounds.update(sec,{...summer,time:'morning'});
    phases.add(state.phase);
    if(previous)assert.ok(state.position.distanceTo(previous)<40,'no jump or warp at the end of a circuit');
    previous=state.position.clone();
    const xx=state.position.x,zz=-state.position.z;
    for(const point of crossing)smallestFerry=Math.min(smallestFerry,Math.hypot(xx-point.x,zz-point.z));
    const s=Math.sin(state.yaw),c=Math.cos(state.yaw);
    for(const [u,v] of [[0,114],[-34,32],[34,32],[-34,-70],[34,-70],[-15,-113],[15,-113],[0,0]]){
      const x=xx+u*c+v*s,z=zz+u*s-v*c;
      smallestShore=Math.min(smallestShore,M.shoreX(world,z)-x);
      if(x>=pier.end && x<=pier.land)smallestPier=Math.min(smallestPier,z-pier.z-pier.halfWidth);
      ray.ray.origin.set(x,1000,-z);
      assert.equal(ray.intersectObject(rock).length,0,'hull must not clip the eroded market arch or its outcrops');
    }
  }
  assert.deepEqual([...phases],['rigging','outbound','fishing','returning','landing','berthed']);
  assert.ok(smallestPier>0,'hull must stay outside the planks');
  assert.ok(smallestFerry>Math.hypot(4,1.35)*M.ACTOR_SIZE+118);
  assert.ok(smallestShore>220);
  console.log(JSON.stringify({passengerShipCentreGap:smallestFerry,workboatHullToShore:smallestShore,workboatHullToPier:smallestPier}));
  for(const resource of resources)resource.dispose?.();
});

test('weather and supper keep their own clocks and every weather can be waited out at the quay',()=>{
  const storm={time:'evening',season:'winter',weather:'storm'};
  const rounds=fishingRounds(T,pier);
  let boat=rounds.update(0,summer),atSea=boat.position.clone();
  assert.equal(boat.phase,'fishing');
  boat=rounds.update(0,storm,7);assert.ok(boat.position.equals(atSea));assert.equal(boat.phase,'returning');
  const arrivals=[];
  for(let s=1;s<180;s++){
    boat=rounds.update(s,storm,7);
    if(boat.phase==='landing')arrivals.push(boat.delivery);
  }
  assert.equal(arrivals.length,14);
  assert.ok(arrivals.some(d=>d===.5),'there is time to tip the net onto the landing tray');
  assert.equal(boat.activity,'しけ待ち');assert.equal(boat.position.x,rounds.x);assert.equal(-boat.position.z,rounds.z);
  assert.equal(quayService(storm,boat).menu,'broth');
  assert.equal(quayService({...summer,time:'morning'},boat).menu,'rice');
  assert.equal(quayService(summer,boat).menu,'grill');
  assert.match(quayService({...summer,time:'night'},boat).market,/選んで/);
  assert.match(quayService(summer,{phase:'landing'}).market,/氷/);
  assert.match(quayService(summer,{phase:'landing'}).dining,/水揚げ/);
  for(let s=180;s<202;s++)boat=rounds.update(s,summer);
  assert.equal(boat.phase,'outbound');
});
