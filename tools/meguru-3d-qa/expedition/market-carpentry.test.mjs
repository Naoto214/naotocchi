import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import harnessModule from '../../../tests/helpers/runtime-harness.cjs';
import { addVillage } from '../../../art/coast/village.mjs';

test('the occupied fish hall retains an opaque floor and the receiving counter leaves the trading aisle open',()=>{
  const h=harnessModule.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
  const M=h.api.meguruMod,sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  const {world}=sim,site=world.harbour.artStudy.marketStall,hall=world.harbour.facilities.find(f=>f.use==='fish');
  const scene=new T.Scene(),terrain=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshLambertMaterial());
  terrain.name='terrain';
  terrain.material.onBeforeCompile=shader=>{shader.uniforms.beachLighting={value:1};};
  const sun=new T.DirectionalLight();sun.position.set(.35,.57,-.66);scene.add(terrain,sun);
  class Loader{load(){return new T.Texture();}}
  const update=addVillage({...T,TextureLoader:Loader},scene,world,M,{surfaceY:()=>0},item=>item);
  const room=scene.getObjectByName('coast:market-hall-timber'),cook=scene.getObjectByName('market:quay-cook');
  const probe=material=>{
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',fragmentShader:'#include <color_fragment>'};
    material.onBeforeCompile(shader);return shader.uniforms;
  };
  const wood=probe(room.material),beach=probe(terrain.material);
  assert.equal(room.material.transparent,false);
  assert.equal(beach.beachLighting.value,1);
  assert.equal(wood.hallUnderfoot,beach.hallBeachUnderfoot);
  update({},0,{time:'evening',weather:'sunny'},hall);
  assert.equal(wood.hallUnderfoot.value,1);assert.equal(wood.hallWarmth.value,1);
  assert.ok(wood.hallSun.value.dot(sun.position.clone().normalize())>.999);
  update({},1,{time:'night',weather:'rain'},site);
  assert.equal(wood.hallUnderfoot.value,0);assert.equal(wood.hallWarmth.value,0);
  assert.deepEqual(cook.position.toArray(),[97,0,-114]);
  assert.ok(cook.visible && cook.userData.activity.includes('待つ'));
  const body=cook.getObjectByName('coast:market-quay-cook');
  assert.equal(body.geometry.morphAttributes.position[0].count,body.geometry.attributes.position.count);
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  const at=(x,z)=>({x:site.x+c*x+s*z,z:site.z+s*x-c*z});
  const customer=at(97,-114);
  assert.ok(world.obstacles.some(o=>o.shape==='box' && Math.hypot(o.x-customer.x,o.z-customer.z)<.01));
  const actor=at(79,146),end=at(79,10);
  for(let v=144;v>=10;v-=2){const p=at(79,v);M.moveWithCollision(actor,p.x,p.z,world);}
  assert.ok(Math.hypot(actor.x-end.x,actor.z-end.z)<2);
});
