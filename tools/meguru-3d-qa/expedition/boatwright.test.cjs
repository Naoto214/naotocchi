const test = require('node:test');
const assert = require('node:assert/strict');
const {harness} = require('../../../tests/helpers/runtime-harness.cjs');
const coast='coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
const enable='coastShipyard=1';
function setup(query) {
  const h=harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?'+query;
  const M=h.api.meguruMod, sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  sim.setCameraMotion(false);
  return {sim,M,w:sim.world};
}
test('only the dedicated outer-harbour variant builds the repair cradle',()=>{
  for(const q of [coast+'&'+enable,coast+'&coastOuterPort=1',enable]){
    const {w}=setup(q);assert.ok(!w.harbour.artStudy?.shipyard);
    assert.ok(!w.obstacles.some(o=>o.kind.startsWith('slipway:')));
  }
});
test('walk from the boarding gate to the open workbench and back around the solid cradle',()=>{
  const {sim,M,w}=setup(coast+'&coastOuterPort=1&'+enable);
  const h=w.harbour,yard=h.artStudy.shipyard,entry=h.landing;
  const samples=w.hinterland.observations.filter(p=>p.spot==='repair-workbench');
  assert.equal(samples.length,1);
  const point=samples[0];
  assert.equal(yard.solids.length,14);
  assert.ok(M.collidesAt(w,yard.x,yard.z,10));
  assert.ok(!M.collidesAt(w,point.x,point.z,10));
  sim.setPlayer(entry.x,entry.z);
  const path=[[h.dock.land-15,h.dock.z],[yard.x+276,yard.z-115],[yard.x+278,yard.z+76],[point.x,point.z]];
  for(const [x,z] of [...path,...path.slice(0,-1).reverse(),[entry.x,entry.z]]){
    for(let i=0;Math.hypot(sim.player.x-x,sim.player.z-z)>=11;i++){
      assert.ok(i<550,'blocked at '+[sim.player.x,sim.player.z]+' toward '+[x,z]);
      sim.camera.yaw=Math.atan2(x-sim.player.x,z-sim.player.z);
      if(i%14===0)sim.step(.02,{x:0,y:0},true);
      assert.ok(!sim.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate'));
      assert.equal(sim.world,w);
    }
  }
});
