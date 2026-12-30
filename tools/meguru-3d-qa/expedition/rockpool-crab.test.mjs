import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {addRockpoolCrab,crabRefuge,crabRoutine,roughCrabShore} from '../../../art/coast/rockpool-crab.mjs';
import {addShoreLife} from '../../../art/coast/shore-life.mjs';
import {makeFieldNotes} from '../../../art/coast/field-notes.mjs';

const bank=z=>300+.19*z;
const ground=(x,z)=>Math.min(.6,(x-bank(z))*.20-3);
const z=4450,habitat=crabRefuge(bank,ground,z);
const at=(n,a)=>{const [x,z]=habitat.point(n,a);return {x,z};};
const calm={time:'evening',weather:'sunny'},storm={...calm,weather:'storm'};

test('the crab takes one continuous path under the ledge, waits for calm, then feeds on the same mussel band',()=>{
  const step=crabRoutine(habitat),near=at(55,9),watch=at(142,9);
  let t=0,pose=step(0,watch,calm),maxStep=0,clawMax=0,clawMin=1;
  function tick(observer,weather){
    const previous={...pose};pose=step(t+=1/30,observer,weather);
    maxStep=Math.max(maxStep,Math.hypot(pose.x-previous.x,pose.z-previous.z,pose.y-previous.y));
  }
  assert.equal(pose.phase,'feed');
  for(let i=0;i<60;i++)tick(near,calm);
  assert.equal(pose.visible,false);assert.equal(pose.phase,'shelter');
  // Moving only an arm's length from the hiding animal cannot flush it into
  // a new retreat, even if half a minute of the weather clock has passed.
  for(let i=0;i<840;i++)tick(at(90,9),calm);
  assert.equal(pose.phase,'shelter');
  for(let i=0;i<440;i++)tick(watch,storm);
  assert.equal(pose.phase,'shelter');
  const phases=new Set();
  for(let i=0;i<650;i++){tick(watch,calm);phases.add(pose.phase);if(pose.phase==='feed'){clawMax=Math.max(clawMax,pose.claw);clawMin=Math.min(clawMin,pose.claw);}}
  assert.deepEqual([...phases],['shelter','emerge','feed']);assert.ok(maxStep<2.3);
  assert.ok(clawMax-clawMin>.7);assert.ok(Math.hypot(pose.x-near.x,pose.z-near.z)<.01);
  for(let i=0;i<120;i++)tick(watch,{weather:'snow'});
  assert.equal(pose.phase,'shelter');
  assert.equal(roughCrabShore({weather:'rain'},{wind:1.6}),true);
  assert.equal(roughCrabShore({weather:'rain'},{wind:.6}),false);
});

test('the articulated crab uses one opaque mesh and the sheltered stone stays out of the walking strip',()=>{
  const scene=new T.Scene(),life=addRockpoolCrab(T,scene,x=>x,z,bank,ground);
  const rock=scene.getObjectByName('life:crab-crevice'),crab=scene.getObjectByName('life:shore-crab');
  assert.equal(crab.material.transparent,false);assert.equal(rock.material,crab.material);
  assert.ok(crab.geometry.morphAttributes.position.every(a=>a.isFloat16BufferAttribute));
  assert.ok(crab.geometry.getAttribute('normal').normalized);
  assert.equal(crab.geometry.morphAttributes.position.length,2);assert.equal(crab.geometry.groups.length,0);
  let points=0;const pos=rock.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=rock.position.x+pos.getX(i),y=pos.getY(i),z=-rock.position.z-pos.getZ(i);
    if(y-ground(x,z)>12 && x>bank(z)+30)assert.fail(`Tall stone in the walking strip at ${x},${z}`);
    if(y>14)points++;
  }
  assert.ok(points>10);life.update(0,at(142,9),calm);assert.ok(crab.visible&&rock.visible);
  assert.equal(life.near(at(142,9)),'crab');
  life.update(1,at(2200,9),calm);assert.ok(!rock.visible&&!crab.visible);assert.equal(life.near(at(142,9)),null);
});

test('the hatch conversation recognises an observed crab, keeps clues independent of awards and cannot reach through its wall',()=>{
  const scene=new T.Scene(),visit={tickets:2,caught:3,meals:1},stored=new Map([['pet-save','existing']]);
  const store={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)};
  visit.notes=makeFieldNotes(store);
  const stall={x:100,z:800,yaw:0,seller:{across:31,depth:51}},study={x:210,z,
    marketStall:stall,counterFront:{x:37,z:696},fishing:{x:-900,z:200}};
  const life=addShoreLife(T,scene,{harbour:{artStudy:study,dock:{height:50}}},{shoreX:(_,z)=>bank(z)},{surfaceY:ground},x=>x,{marketVisit:visit});
  const atCook={x:197,z:953};
  assert.equal(life.near(atCook),null,'a resident still loading cannot speak');
  const actor=new T.Group();actor.name='market:quay-cook';scene.add(actor);
  assert.equal(life.near({x:197,z:854}),null,'interior wall blocks the hatch conversation');
  assert.equal(life.near(atCook)?.life,'cook');
  life.update(0,atCook,calm,{});assert.match(life.act('cook'),/釣り桟橋/);assert.equal(actor.userData.greet,true);
  assert.equal(life.notes.entries().length,0);life.update(.1,atCook,storm,{});
  assert.match(life.act('cook'),/穏やか/);assert.match(life.act('crevice'),/穏やか/);assert.equal(life.notes.entries().length,0);
  life.update(.2,at(142,9),calm,{});const find=life.near(at(142,9));assert.equal(find.life,'crab');life.act(find.life);life.act(find.life);
  assert.deepEqual(life.notes.entries().map(e=>[e.name,e.count]),[['イソガニ',1]]);
  assert.match(life.act('cook'),/食卓/);assert.deepEqual([visit.tickets,visit.caught,visit.meals],[2,3,1]);
  assert.equal(stored.get('pet-save'),'existing');assert.equal(stored.size,2);
});

test('all three pre-existing shell pickups on the surveyed shore retain their own prompt',async()=>{
  const {default:runtime}=await import('../../../tests/helpers/runtime-harness.cjs');
  const h=runtime.harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastOuterPort=1';
  const M=h.api.meguruMod,w=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()}).world;
  const scene=new T.Scene(),study=w.harbour.artStudy,bank=z=>M.shoreX(w,z);
  const life=addRockpoolCrab(T,scene,x=>x,study.z,bank,()=>0);
  for(const [dx,dz] of [[-56,-79],[96,26],[-123,45]]){
    const z=study.z+dz,here={x:Math.max(study.x+dx,bank(z)+50),z};
    life.update(0,here,calm);
    assert.equal(life.near(here),null,'the new watching action does not mask this shell');
  }
});

test('the wading trial matches the rendered crevice underfoot and leaves the old pier approach clear',()=>{
  const scene=new T.Scene(),life=addRockpoolCrab(T,scene,v=>v,z,bank,ground,true);
  const site=crabRefuge(bank,ground,z,true),reef=scene.getObjectByName('life:crab-crevice');
  assert.equal(life.walkHeight(habitat.x,habitat.z),null);
  const ray=new T.Raycaster();reef.updateMatrixWorld(true);let samples=0;
  for(let dx=-47;dx<=49;dx+=4.7)for(let dz=-36;dz<=37;dz+=4.3){
    const x=site.x+dx,pz=site.z+dz;
    ray.set(new T.Vector3(x,128,-pz),new T.Vector3(0,-1,0));
    const hit=ray.intersectObject(reef,false)[0],y=life.walkHeight(x,pz);
    if(!hit){assert.equal(y,null);continue;}
    assert.ok(Math.abs(hit.point.y-y)<1e-4);assert.ok(y-ground(x,pz)<24);
    samples++;
  }
  assert.ok(samples>75);
  const [x,pz]=site.point(140,9);life.update(0,{x,z:pz},calm);assert.equal(life.near({x,z:pz}),'crab');
});
