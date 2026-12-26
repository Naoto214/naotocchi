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
