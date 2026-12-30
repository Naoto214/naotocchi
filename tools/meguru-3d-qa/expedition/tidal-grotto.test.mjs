import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../../../vendor/three-0.170.0/three.module.min.js';
import {terrainGrid} from '../../../meguru-3d.mjs';
import {mountGrotto} from '../../../art/coast/tidal-grotto.mjs';
import {harness} from '../../../tests/helpers/runtime-harness.cjs';

const flags='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
function game(query){
  const h=harness({fullDisplay:true,deterministic:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search=query;
  const M=h.api.meguruMod,sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  return {M,sim,w:sim.world};
}
test('the authored gate is on the solid lip of a water-filled, collision-aware hollow',()=>{
  const {M,sim,w}=game(flags),s=w.tidalGrotto;
  const objects=M.worldObjects3d(w).objects;
  const terr=terrainGrid(w,M,objects);
  const gate=w.spots.find(p=>p.id==='seacave');
  assert.deepEqual([s.x-gate.x,s.z-gate.z],[-78,158]);
  assert.ok(terr.walkY(gate.x,gate.z)>s.waterY && terr.walkY(s.x,s.z)<s.waterY-40);
  assert.ok(!M.collidesAt(w,gate.x,gate.z));
  assert.ok(M.collidesAt(w,s.x,s.z));assert.ok(!M.collidesAt(w,s.x,s.z,1,true));
  assert.equal(s.solids.filter(o=>o.role==='solid').length,6);
  const crossingBoom=objects.filter(o=>o.type==='palm' && o.x>s.x+213 && o.x<s.x+534 && Math.abs(o.z-s.z)<72);
  assert.equal(crossingBoom.length,0,'east-bank framing has room for the ordinary camera');
  sim.setPlayer(gate.x,gate.z);sim.step(.02,{x:0,y:0},true);
  assert.equal(sim.gateHere().to,'deepsea');
  const scene=new T.Scene(),disposables=[];
  const group=mountGrotto(T,scene,s,terr,v=>(disposables.push(v),v),{clock:{value:1}});
  const lip=group.getObjectByName('coast:walkable-limestone');
  const coords=lip.geometry.attributes.position;
  for(let i=0;i<coords.count;i+=13){
    const x=s.x+coords.getX(i),z=s.z-coords.getZ(i),drawn=coords.getY(i);
    assert.ok(Math.abs(drawn-terr.walkY(x,z))<1.34);
  }
  assert.ok(group.getObjectByName('coast:tidal-water-eye').material.depthWrite);
  for(const obj of disposables)obj.dispose();
});
test('ordinary walks and the authored-dive comparison exclude the tidal spring',()=>{
  for(const query of ['?meguru3d=1',flags+'&coastDive=0']){
    const {w}=game(query);assert.equal(w.tidalGrotto,undefined);
    assert.equal(w.obstacles.some(o=>o.kind==='reef:spring-water'),false);
  }
});

test('walk from the sand to the grotto and back along its curved lip without snapping ashore',()=>{
  const {M,sim,w}=game(flags),dt=.02;
  sim.setCameraMotion(false);
  sim.setPlayer(832,6528);
  for(const [x,z] of [[192,7520],[-30,7605],[224,7488],[992,6560]]){
    let reached=false;
    for(let i=0;i<550;i++){
      const actor=sim.player,ox=actor.x,oz=actor.z;
      if(Math.hypot(x-ox,z-oz)<9){reached=true;break;}
      if(i%14===0)sim.step(dt,{x:0,y:0},true);
      sim.camera.yaw=Math.atan2(x-ox,z-oz);
      sim.step(dt,{x:0,y:-1},true);
      const travel=Math.hypot(actor.x-ox,actor.z-oz);
      assert.ok(travel<=actor.speed*M.RULES.playerSpeed*dt+1e-6,
        `uncommanded displacement of ${travel} from (${ox}, ${oz})`);
      assert.equal(sim.world,w);
    }
    assert.ok(reached,`shoreline blocked the route to (${x}, ${z})`);
  }
});

test('both eroded rock edges admit tangential steps and retain offshore footing',()=>{
  const {M,w}=game(flags),shelf=w.harbour.artStudy.reefWalk;
  let probes=0;
  for(const depth of [1,36.1,44.2,122,176,288,442,553]){
    const [south,north]=shelf.spanAt(depth);
    for(const z of [south+13,north-13]){
      const x=M.shoreX(w,z)-depth;
      for(let i=0;i<32;i++){
        const angle=i*Math.PI/16;
        const nx=x+5*Math.cos(angle),nz=z+5*Math.sin(angle);
        if(M.collidesAt(w,x,z)||M.collidesAt(w,nx,nz))continue;
        const p=M.moveWithCollision({x,z},nx,nz,w);
        assert.ok(Math.hypot(p.x-x,p.z-z)<=5.000001);
        if(p.x<M.shoreX(w,p.z))assert.notEqual(M.reefShelfY(w,p.x,p.z),null);
        probes++;
      }
    }
  }
  assert.ok(probes>250);
});
