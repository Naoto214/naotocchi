const test=require('node:test');
const assert=require('node:assert/strict');
const {harness}=require('./helpers/runtime-harness.cjs');

function trial(enabled){
  const h=harness({deterministic:true,fullDisplay:true});h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1&coastCity=1'+(enabled?'&coastRainshadow=1':'');
  const M=h.api.meguruMod,sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  sim.setCameraMotion(false);return {M,sim,w:sim.world};
}
function walk(sim,to,world){
  for(let j=0;j<550;j++){
    const dx=to.x-sim.player.x,dz=to.z-sim.player.z;
    if(Math.hypot(dx,dz)<11)return;
    if(j%14===0)sim.step(.02,{x:0,y:0},true);
    sim.camera.yaw=Math.atan2(dx,dz);
    assert.ok(!sim.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate'));assert.ok(sim.world===world);
  }
  assert.fail('blocked walking from '+[sim.player.x,sim.player.z]+' to '+to.id+' '+[to.x,to.z]);
}
test('desert wadi and aquifer join the mountain and city in physical coordinates',async()=>{
  const {M,sim,w}=trial(true),land=w.hinterland.dry,point=id=>w.spots.find(s=>s.id===id);
  assert.equal(land.spots.length,22);assert.ok(land.palms.length>6);assert.ok(land.tents.length>=2);
  const {shoreWalkingRoute}=await import('../art/coast/relief.mjs');
  sim.setPlayer(point('inland-springhead').x,point('inland-springhead').z);
  for(const id of ['inland-dry-windnotch','inland-dry-well','inland-dry-oasis','inland-dry-caravan','inland-city-lookout','inland-dry-caravan','inland-dry-gate','inland-springhead']){
    const route=shoreWalkingRoute(w,sim.player,id);assert.ok(route,id);
    for(const p of route.waypoints)walk(sim,p,w);
  }
  for(const x of [5600,7350]){
    sim.setPlayer(x,9150);walk(sim,{x,z:9390},w);walk(sim,{x,z:9150},w);
  }
  const {terrainGrid}=await import('../meguru-3d.mjs'),ter=terrainGrid(w,M,M.worldObjects3d(w).objects);
  const [cx,cz]=land.mesas[4];
  assert.ok(land.rock(cx,cz)>100);
  assert.ok(ter.walkY(cx,cz)-ter.walkY(land.pool.x,land.pool.z)>95);
  assert.ok(land.poolRadius(...Object.values(M.clampToWorld({x:land.pool.x,z:land.pool.z},w)))>=.839);
});
test('the new reach is absent in the city comparison trial',()=>{
  const {w}=trial(false);assert.equal(w.hinterland.dry,undefined);assert.equal(w.len,9260);
});
