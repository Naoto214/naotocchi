import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../../../vendor/three-0.170.0/three.module.min.js';
import {capeBodyContact,capeSightDistance} from '../../../art/coast/rock-sight.mjs';

test('the camera respects both sides of the nearest rock face and the opening between the walls',()=>{
  const faces=[];
  function wall(depth,left,right){
    faces.push(left,0,depth, right,0,depth, right,30,depth, left,0,depth, right,30,depth, left,30,depth);
  }
  // Put the farther wall first, in a different batch from the near face.
  for(let i=0;i<16;i++)wall(30+i,-20,-5);
  wall(14,-20,-5);
  wall(14,5,20);
  const distance=capeSightDistance(THREE,new THREE.Float32BufferAttribute(faces,3));
  const ray=new THREE.Ray(new THREE.Vector3(-9,12,0),new THREE.Vector3(0,0,1));
  assert.equal(distance(ray,80),14);
  assert.equal(distance(ray,12),12);
  assert.equal(distance(ray,80),14);
  ray.origin.x=0;
  assert.equal(distance(ray,80),80);
  ray.origin.set(8,12,22);ray.direction.z=-1;
  assert.equal(distance(ray,80),8);
  ray.origin.y=31;
  assert.equal(distance(ray,80),80);
});


test('the body follows the sloping limestone toe from either side and can walk beneath a high arch',()=>{
  const faces=[];
  function panel(a,b,c,d){faces.push(...a,...b,...c,...a,...c,...d);}
  // Model Z is reversed relative to walking coordinates.
  panel([0,-20,-160],[0,-20,160],[40,100,160],[40,100,-160]);
  panel([0,135,-160],[140,135,-160],[140,135,160],[0,135,160]);
  const position=new THREE.Float32BufferAttribute(faces,3);
  const contact=capeBodyContact(position,()=>0,94);
  for(const [x,direction] of [[48,1],[-8,-1]]){
    const p={x,z:0};
    assert.ok(contact(x,0,22,p)>0);
    assert.ok((p.x-x)*direction>0);
    assert.ok(contact(p.x,p.z,22)<1e-6);
  }
  assert.equal(contact(73,0,22),0,'high roof with clear floor');
  assert.equal(contact(39,190,22),0,'around the end of the jamb');
});

test('an ordinary shoreline approach stops at the market buttress and leaves the neighbouring strand open',async()=>{
  const {harness}=await import('../../../tests/helpers/runtime-harness.cjs');
  const {terrainGrid}=await import('../../../meguru-3d.mjs');
  const {addHeadland}=await import('../../../art/coast/headland.mjs');
  const h=harness({fullDisplay:true,deterministic:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastLiving=1&coastOuterPort=1';
  const M=h.api.meguruMod,w=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
  const terrain=terrainGrid(w,M,M.worldObjects3d(w).objects);
  addHeadland(THREE,new THREE.Scene(),w,M,terrain,asset=>asset,null,null,new THREE.Texture());
  const radius=M.RULES.bodyRadius;
  assert.ok(M.collidesAt(w,100,4225,radius),'visible rock in the old wading path');
  for(const [x,z,steps,blocked] of [[100,4160,16,true],[350,4110,24,false]]){
    const p={x,z};
    for(let i=0;i<steps;i++){
      M.moveWithCollision(p,p.x,p.z+5,w,radius);
      assert.ok(w.harbour.capeBodyContact(p.x,p.z,radius)<.01);
    }
    if(blocked)assert.ok(p.z>z && p.z<4220);
    else assert.deepEqual(p,{x,z:z+5*steps});
  }
  const shelf=w.harbour.artStudy.reefWalk;
  for(let depth=0;depth<shelf.reach-16;depth+=8){
    const span=shelf.spanAt(depth),z=(span[0]+span[1])/2;
    assert.equal(w.harbour.capeBodyContact(M.shoreX(w,z)-depth,z,radius),0,'existing rock-shelf passage at '+depth);
  }
});
