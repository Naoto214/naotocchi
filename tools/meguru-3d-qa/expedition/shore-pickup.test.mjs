import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {lifeLayout,mountBeachLife} from '../../../art/coast/beach-activities.mjs';
import {sampleCoastGesture,markCoastGestureDrawn} from '../../../art/coast/action-pose.mjs';
import {privatePantry} from '../../../art/coast/beach-pantry.mjs';

test('a collected shore find stays in place until contact, with one reward and one gesture',async t=>{
  const saved=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>saved.get(key),setItem:(key,val)=>saved.set(key,val)
  }});
  t.after(()=>{delete globalThis.localStorage;});
  const h=harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1&coastLiving=1';
  const M=h.api.meguruMod,sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  const layout=lifeLayout(sim.world,M),pantry=privatePantry(),terrain={surfaceY:()=>1},scope=new AbortController();
  const calls=[],trial={},legacy={notes:{entries:()=>[],record:name=>calls.push(name)}};
  const beach=mountBeachLife(T,new T.Scene(),terrain,v=>v,sim.world,layout,[],trial,legacy,scope.signal,M);
  const environment={season:'spring',time:'day',weather:'sunny'},player=sim.player;
  for(const point of [layout.beach[0],layout.shells[0]]){
    player.x=point.x-12;player.z=point.z-5;
    beach.update(0,player,environment,{wind:0});
    const found=beach.near(player);
    assert.equal(found.point.spot,point.spot);
    beach.act(found,player);beach.act(found,player);
    await new Promise(resolve=>setImmediate(resolve));
    const gesture=player.coastGesture;
    assert.equal(gesture?.kind,'pickup',pantry.fault || JSON.stringify(pantry.current));
    assert.ok(Math.abs(gesture.heading-Math.atan2(12,5))<.001);
    assert.equal(found.point.mesh.visible,true);
    assert.notEqual(beach.near(player)?.point,found.point);
    assert.equal(pantry.current.items[point.id],1);
    // A slow first render is the reported failure: the ledger already holds
    // the find, but this update runs before the character's GPU submission.
    gesture.began-=1611;
    beach.update(1.611,player,environment,{wind:0});
    assert.equal(found.point.mesh.visible,true);
    const contact=sampleCoastGesture(player,performance.now());
    assert.equal(contact.age,380);
    beach.update(1.612,player,environment,{wind:0});
    assert.equal(found.point.mesh.visible,true);
    markCoastGestureDrawn(contact);
    beach.update(1.629,player,environment,{wind:0});
    assert.equal(found.point.mesh.visible,false);
    beach.act(found,player);
    assert.equal(pantry.current.items[point.id],1);
    assert.equal(player.coastGesture,gesture);
  }
  assert.equal(calls.length,1);
  const meal=sim.world.harbour.artStudy.eatBeachMeal;
  assert.equal(meal(player,'いただきます'),true);
  assert.equal(player.coastGesture.kind,'eat');
  player.coastBedRest={kind:'bed',began:0};
  assert.equal(meal(player,'いただきます'),true);
  assert.equal(player.coastBedRest,undefined);
  assert.equal(player.coastBedRise.rest.kind,'bed');
  const wakeDelay=player.coastGesture.began-player.coastBedRise.began;
  assert.ok(Math.abs(wakeDelay-360)<1e-6,'the meal gesture waits for the 360 ms rise');
  scope.abort();
  assert.equal(sim.world.harbour.artStudy.eatBeachMeal,undefined);
  assert.equal(meal(player,'いただきます'),false);
});
