import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';
import {addVillage} from '../../../art/coast/village.mjs';
import {quayCookShift} from '../../../art/coast/market-pavilion.mjs';
import {fish,houseMenu} from '../../../art/coast/beach-pantry.mjs';

const day={time:'day',season:'summer',weather:'sunny'},night={time:'night',season:'winter',weather:'snow'};

test('a landing fills the carry basket once and a traveller can stop and release the bearer on her way',()=>{
  const shift=quayCookShift();let t=0,s=shift(t,day,{phase:'returning'}),maxStep=0;
  function advance(seconds,round,env=day,point){
    const route=[];
    for(let i=0;i<seconds*20;i++){
      const x=s.x,z=s.z;s=shift(t+=.05,env,round,point?.x,point?.z);
      maxStep=Math.max(maxStep,Math.hypot(s.x-x,s.z-z));route.push({...s});
    }
    return route;
  }
  advance(4,{phase:'returning'});assert.equal(s.x,51);assert.equal(s.loaded,false);
  advance(.75,{phase:'landing',delivery:.3});assert.equal(s.loaded,false);
  advance(2,{phase:'landing',delivery:.55});assert.equal(s.loaded,true);
  const visitor={x:s.x,z:s.z-53},before=[s.x,s.z];
  advance(2,{phase:'berthed'},day,visitor);
  assert.deepEqual([s.x,s.z],before);assert.ok(s.loaded && s.attending);
  const carry=advance(4,{phase:'berthed'});
  assert.ok(carry.some(s=>s.loaded && s.walk>.5));
  assert.ok(carry.some(s=>s.x>95 && !s.loaded),'the fish is left at the preparation sill');
  advance(9,{phase:'berthed'},night);assert.ok(s.resting);assert.equal(s.x,7);
  assert.ok(maxStep<=21*.05+1e-8);
});

test('the body follows the real cook, vacates her old station, and service uses a single plate for all twelve catches',()=>{
  const host=harness({deterministic:true,fullDisplay:true});
  host.sandbox.URLSearchParams=URLSearchParams;
  host.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastLiving=1&coastOuterPort=1';
  const M=host.api.meguruMod,world=M.createSimulation({world3d:true,regionId:'sea'}).world;
  const site=world.harbour.artStudy.marketStall,table=world.harbour.artStudy.supper.table;
  const loc=(x,z)=>({x:site.x+x*Math.cos(site.yaw)+z*Math.sin(site.yaw),z:site.z+x*Math.sin(site.yaw)-z*Math.cos(site.yaw)});
  const scene=new T.Scene(),keep=o=>o;
  const update=addVillage({...T,TextureLoader:class{load(){return new T.Texture();}}},scene,world,M,{surfaceY:()=>0},keep);
  const worker=scene.getObjectByName('market:quay-cook'),body=site.cookBody;
  const far={x:10000,z:14000},old=loc(97,-114);
  assert.ok(world.obstacles.includes(body));
  for(let i=0;i<=35;i++){
    update({wind:4},i*.25,night,far);
    const at=loc(worker.position.x,worker.position.z);
    assert.ok(Math.hypot(at.x-body.x,at.z-body.z)<.001);
    assert.ok(M.collidersAt(world,at.x,at.z).includes(body),'grid contains the actual moving collider');
    assert.ok(M.collidesAt(world,at.x,at.z,8));
  }
  assert.equal(worker.position.x,7,'the routine continues while the walker is away');
  assert.equal(M.collidesAt(world,old.x,old.z,8),false,'the old location is walkable after the cook leaves');
  const kit=scene.userData.coastKitchen,profiles=new Set();
  for(const name of Object.keys(fish)){
    kit.plate(name,table);
    const dinner=scene.getObjectByName('coast:plated-fish'),source=scene.getObjectByName('coast:worktop-'+name);
    assert.equal(source.geometry,dinner.geometry);assert.equal(source.visible,false);
    assert.equal(dinner.userData.species,name);assert.equal(dinner.visible,true);
    assert.ok(dinner.scale.x>0&&Number.isFinite(dinner.scale.x));profiles.add(dinner.geometry.uuid);
    kit.clearPlate();assert.equal(dinner.visible,false);
  }
  assert.equal(profiles.size,12);assert.equal(scene.children.filter(m=>m.name==='coast:plated-fish').length,1);
  kit.plate(houseMenu[0].species,table);kit.clear();
  assert.ok(scene.getObjectByName('coast:plated-fish').visible,'closing the preparation sheet does not clear dinner');
});
