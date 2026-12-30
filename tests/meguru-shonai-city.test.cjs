const test=require('node:test');
const assert=require('node:assert/strict');
const {harness}=require('./helpers/runtime-harness.cjs');

function trial(enable=true){
  const h=harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1'+(enable?'&coastCity=1':'');
  const M=h.api.meguruMod,registry=M.buildRegistry();
  const sim=M.createSimulation({world3d:true,regionId:'sea',registry});
  sim.setCameraMotion(false);return {M,sim,w:sim.world,registry};
}
function walk(sim,p,w){
  for(let i=0;i<500;i++){
    const dx=p.x-sim.player.x,dz=p.z-sim.player.z;
    if(Math.hypot(dx,dz)<11)return;
    if(i%14===0)sim.step(.02,{x:0,y:0},true);
    sim.camera.yaw=Math.atan2(dx,dz);
    assert.ok(!sim.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate'));
    assert.equal(sim.world,w);
  }
  assert.fail('blocked at '+sim.player.x.toFixed(1)+','+sim.player.z.toFixed(1)+' toward '+p.id+' '+[p.x,p.z]);
}
test('native station, shopping streets and Shonai are part of the same physical coastal survey',async()=>{
  const {M,sim,w,registry}=trial(),t=w.hinterland.city,native=M.buildWorld('city',registry,{world3d:true});
  assert.equal(t.spots.length,native.spots.length);
  assert.ok(t.parcels.length>=25);
  for(const q of native.spots)assert.equal(t.point(q.id).label,q.label);
  assert.equal(t.point('arcade').x-t.point('station').x,-700*.67);
  const {shoreWalkingRoute,atlasLocal}=await import('../art/coast/relief.mjs');
  const point=id=>w.spots.find(p=>p.id===id);
  sim.setPlayer(point('inland-apron').x,point('inland-apron').z);
  for(const id of ['inland-city-bakery','inland-city-station','inland-city-eastbank','inland-city-tower','inland-grove']){
    const route=shoreWalkingRoute(w,sim.player,id);assert.ok(route,id);
    for(const p of route.waypoints)walk(sim,p,w);
    if(id==='inland-city-bakery'){
      const exhibit=w.hinterland.observations.find(p=>p.spot===id);
      walk(sim,exhibit,w);walk(sim,t.point('bakery'),w);
    }
  }
  for(const z of [4060,5410,6900]){
    sim.setPlayer(6110,z);walk(sim,{x:6280,z},w);walk(sim,{x:6105,z},w);
  }
  const {terrainGrid}=await import('../meguru-3d.mjs'),ter=terrainGrid(w,M,M.worldObjects3d(w).objects);
  const z=t.bridgeZ,x=t.riverX(z);
  assert.ok(ter.walkY(x,z)-ter.sample(x,z)>15);
  assert.ok(Math.abs(ter.walkY(t.point('bakery').x,t.point('bakery').z)-t.elevation(t.point('bakery').x,t.point('bakery').z))<3);
  const atlas=atlasLocal({world:w,player:sim.player,ground:ter.sample,shore:M.shoreX});
  assert.ok(atlas.townBanks.length>80);
  assert.ok(atlas.markers.some(m=>m.id==='inland-city-bakery'));
});
test('the previous private comparison keeps its original terrain extent',()=>{
  const {w}=trial(false);assert.equal(w.maxX,6170);assert.equal(w.hinterland.city,undefined);
});
