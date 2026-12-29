import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {catchMaterial,mountCatchEffects,closeWaterFish} from '../../../art/coast/tideline-catch.mjs';
import {fish} from '../../../art/coast/beach-pantry.mjs';

function scene(){
  const world=new T.Scene(),skin=catchMaterial(T,x=>x),animal=new T.Mesh(new T.BufferGeometry(),skin.mat);
  const trial={},controller=new AbortController(),terrain={surfaceY:(x,z)=>x<0?-15:2};
  const effect=mountCatchEffects(T,world,x=>x,animal,skin,terrain,trial,controller.signal,(x,z)=>x<0?17.2:0);
  const player={x:12,z:0,heading:-Math.PI/2},env={time:'night'};
  return {effect,world,skin,animal,trial,player,env,controller};
}

test('one pool serves the whole fight and stops drawing after the catch',()=>{
  const {effect,world,skin,animal,trial,player,env,controller}=scene();
  const meshes=world.children.length,cast={x:-80,z:0,float:{x:-70,z:4},phase:'bite'};
  for(const [id,{cm:[lo,hi]}] of Object.entries(fish)){
    effect.choose(id,hi);animal.position.set(-76,2,-4);
    assert.ok(animal.geometry.attributes.position.count>150);
    const large=animal.scale.x,g=animal.geometry;
    effect.choose(id,lo);assert.ok(large>animal.scale.x);assert.equal(g,animal.geometry);
    effect.castView(cast,4400);effect.swimming(cast,player,env,4400);
    assert.equal(world.getObjectByName('coast:hooked-fish-shadow').position.y,-14.1);
    assert.equal(skin.night.value,1);assert.ok(world.getObjectByName('coast:fish-whitewater').count>0);
    assert.equal(meshes,world.children.length);
    effect.clear();
    assert.ok(world.children.every(o=>!o.visible));
  }
  controller.abort();assert.equal(trial.fishingFrame,undefined);
});

test('the fish stays at the creature’s changing grip during the photo, then releases only into real water',()=>{
  const {effect,trial,animal,player}=scene(),now=performance.now();
  effect.choose('suzuki',65);animal.position.set(-85,2,23);
  player.coastGesture={kind:'land'};effect.rise('suzuki',65,player,0,2,now,{first:true,best:true});
  const lens=new T.PerspectiveCamera();
  assert.equal(effect.portraitReady,false);
  // Even a very long delay cannot expose the photo control on the first
  // submitted frame. The fish must reach the grip and actually be drawn there.
  for(const offset of [1100,1250]){
    effect.awardFrame(now+offset);
    animal.onAfterRender(null,null,lens);
    assert.equal(effect.portraitReady,false);
  }
  effect.awardFrame(now+1470);const grip=new T.Vector3(17,81,4);
  effect.socket(grip);const first=animal.position.clone();
  assert.equal(effect.portraitReady,false);
  animal.onAfterRender(null,null,new T.OrthographicCamera());
  assert.equal(effect.portraitReady,false);
  animal.onAfterRender(null,null,lens);assert.equal(effect.portraitReady,true);
  // Move the posed jaw. The whole held fish must follow that real mesh attachment.
  effect.socket(grip.clone().addScalar(5));assert.ok(animal.position.distanceTo(first.clone().addScalar(5))<1e-6);
  assert.equal(player.coastGesture.showCatch,true);
  const base={x:12,z:0,yaw:0,pitch:.21};
  const view=trial.fishingFrame(base,player,now+1500);assert.ok(view.fishDistance<350);
  effect.clear();assert.equal(player.coastGesture.showCatch,undefined);
  assert.equal(effect.releaseWater({...player,x:500}),null);
  assert.ok(effect.releaseWater(player).x<0);effect.release('aji',player,2);
  effect.swimAway(performance.now()+2850);assert.equal(animal.visible,false);
});

test('the three nearest free-swimmers retain their measured species and size when approached by the lure',()=>{
  const {effect,animal,world,player,env}=scene(),draw=closeWaterFish(T,world,x=>x);
  const swimmers=['aji','iwashi','suzuki','kisu','ika','mebaru'].map((id,i)=>({
    x:player.x-42*(i+1),y:-5-i,z:0,roll:.01,yaw:1,pitch:.1,id,cm:fish[id].cm[0],spot:{phase:0}
  }));
  draw(swimmers,player,env,1);
  assert.equal(swimmers.filter(f=>f.detailed).length,3);
  assert.equal(world.children.filter(m=>m.name.startsWith('coast:near-swimmer-')&&m.visible).length,3);
  const f=swimmers[0],swimming=world.getObjectByName('coast:near-swimmer-0');
  effect.choose(f.id,f.cm);
  assert.equal(swimming.geometry,animal.geometry);assert.equal(swimming.scale.x,animal.scale.x);
  const material=swimming.material;
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <emissivemap_fragment>'};
  material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/surfaceClip/);
  assert.doesNotMatch(shader.vertexShader,/instanceMatrix/);
  draw(swimmers,{x:2800,z:0},env,2);
  assert.equal(world.children.filter(m=>m.name.startsWith('coast:near-swimmer-')&&m.visible).length,0);
});
