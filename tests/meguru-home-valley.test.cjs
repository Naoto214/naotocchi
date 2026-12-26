const test=require('node:test');
const assert=require('node:assert/strict');
const {harness}=require('./helpers/runtime-harness.cjs');
function survey(flags){
  const h=harness({fullDisplay:true,deterministic:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?'+flags;
  const M=h.api.meguruMod,registry=M.buildRegistry(),sim=M.createSimulation({world3d:true,regionId:'sea',registry});
  sim.setCameraMotion(false);return {sim,w:sim.world,M,registry};
}
function walk(sim,target,w){
  for(let i=0;i<440;i++){
    const dx=target.x-sim.player.x,dz=target.z-sim.player.z;
    if(Math.hypot(dx,dz)<10)return;
    if(i%14===0)sim.step(.02,{x:0,y:0},true);
    sim.camera.yaw=Math.atan2(dx,dz);
    assert.ok(!sim.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate'));
    assert.equal(sim.world,w);
  }
  assert.fail('blocked at '+Math.round(sim.player.x)+','+Math.round(sim.player.z)+' toward '+target.id+' '+[target.x,target.z]);
}
const base='coastArt=B&harborLife=1&seaScenery=1&coastHinterland=1';
test('native neighbourhood dimensions, walk, spring and occupied veranda share the lake survey',async()=>{
  const {w,sim,M,registry}=survey(base+'&coastCity=1&coastRainshadow=1&coastValley=1'),v=w.hinterland.valley;
  const home=M.buildWorld('home',registry,{world3d:true});
  assert.equal(w.hinterland.extent(0),2500);
  assert.equal(v.sites.length,home.spots.length);
  for(const q of home.spots)for(const t of home.spots){
    const a=v.point(q.id),b=v.point(t.id);
    assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(q.x-t.x,q.z-t.z))<1e-8);
  }
  assert.equal(v.plots.length,4);
  const terrain=(await import('../meguru-3d.mjs')).terrainGrid(w,M,M.worldObjects3d(w).objects);
  for(let i=1;i<v.channel.length;i++)assert.ok(v.channel[i][3]<v.channel[i-1][3]);
  const mouth=v.channel.at(-1),lake=w.hinterland.section(mouth[1]);
  assert.ok(Math.abs(mouth[0]-lake.x)<lake.w);
  for(const [x,z,,surface] of v.channel)assert.ok(terrain.sample(x,z)<surface+1.5,'creek bed above water at '+[x,z,terrain.sample(x,z),surface]);
  assert.ok(v.frogs.awake({season:'summer',time:'evening',weather:'sunny'}));
  assert.ok(v.frogs.awake({season:'spring',time:'noon',weather:'rain'}));
  assert.equal(v.frogs.awake({season:'winter',time:'evening',weather:'rain'}),false);
  const parcel=v.plots.find(p=>p.kind==='engawa');
  assert.ok(Math.abs(terrain.walkY(parcel.x,parcel.z)-parcel.floor-15)<1e-8);
  const {shoreWalkingRoute}=await import('../art/coast/relief.mjs');
  const start=w.spots.find(s=>s.id==='inland-grove');sim.setPlayer(start.x,start.z);
  for(const key of ['inland-home-bigtree','inland-home-pond','inland-home-house','inland-home-yard','inland-home-bench','inland-shorecurve','inland-grove']){
    const route=shoreWalkingRoute(w,sim.player,key);assert.ok(route,key);
    for(const goal of route.waypoints)walk(sim,goal,w);
    if(key==='inland-home-pond'){
      const bend={x:v.pool.x-111,z:v.pool.z+54};
      walk(sim,bend,w);walk(sim,v.frogs,w);walk(sim,v.pool,w);
    }
    if(key==='inland-home-house'){
      const porch={x:parcel.x,z:parcel.z-parcel.d*.5-75};
      const lane={x:v.point('house').x,z:porch.z};
      walk(sim,lane,w);walk(sim,porch,w);walk(sim,{x:parcel.x,z:parcel.z-18},w);
      assert.equal(v.porch(sim.player.x,sim.player.z),parcel);
      walk(sim,porch,w);walk(sim,lane,w);walk(sim,v.point('house'),w);
    }
  }
});
test('the valley activates specifically within the private harbour watershed',()=>{
  const previous=survey(base).w.hinterland,trial=survey(base+'&coastValley=1').w.hinterland;
  for(const z of [0,2600,3050,4330,5300,7820,8600])assert.equal(trial.extent(z),previous.extent(z));
  assert.ok(trial.extent(6100)>previous.extent(6100));
  for(const config of ['coastValley=1',base.replace('coastArt=B','coastArt=A')+'&coastValley=1']){
    assert.equal(survey(config).w.hinterland?.valley,undefined);
  }
});
