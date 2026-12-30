const test=require('node:test');
const assert=require('node:assert/strict');
const {harness}=require('./helpers/runtime-harness.cjs');

function trial(withSurvey) {
  const h=harness({deterministic:true,fullDisplay:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1'+(withSurvey?'&coastHinterland=1':'');
  const M=h.api.meguruMod,sim=M.createSimulation({world3d:true,regionId:'sea',registry:M.buildRegistry()});
  sim.setCameraMotion(false);
  return {M,sim,world:sim.world};
}

function walk(sim,to,reference) {
  for(let i=0;i<620;i++){
    const dx=to.x-sim.player.x,dz=to.z-sim.player.z;
    if(Math.hypot(dx,dz)<12)return;
    if(i%14===0)sim.step(.02,{x:0,y:0},true);
    sim.camera.yaw=Math.atan2(dx,dz);
    assert.ok(!sim.step(.02,{x:0,y:-1},true).some(e=>e.type==='gate'));
    assert.equal(sim.world,reference);
  }
  assert.fail(`Blocked approaching ${to.id}: ${sim.player.x},${sim.player.z}`);
}
test('two broad coast–inland entrances, the native fishmarket and the operating ship share one simulation', async ()=>{
  const {M,sim,world:w}=trial(true),h=w.hinterland;
  assert.ok(h);
  sim.setPlayer(900,5290);
  const point=id=>w.spots.find(s=>s.id===id);
  for(const id of ['inland-marketbend','inland-dune','inland-hedge','inland-grove','inland-edgecamp',
    'inland-reedbridge','inland-fieldpath','inland-farmyard','inland-lakeinlet','inland-lakerise','inland-gaugebeach',
    'inland-shorecurve','inland-driftbay','inland-springhead','inland-moraineseat','inland-snowtracks',
    'inland-ptarmigan','inland-highsummit','inland-ptarmigan','inland-snowtracks','inland-moraineseat',
    'inland-treeline','inland-westshore','inland-grove','inland-edgecamp','inland-reedbridge','inland-fieldpath','inland-reedbridge',
    'inland-edgecamp','inland-south','inland-netroad','inland-sealane','port'])walk(sim,point(id),w);
  walk(sim,{x:860,z:4520},w);walk(sim,point('quay'),w);
  const berth=w.harbour.landing;
  walk(sim,berth,w);
  assert.equal(sim.gateHere()?.to,'jungle');
  const {terrainGrid,BRIDGE_DECK_Y}=await import('../meguru-3d.mjs');
  const terrain=terrainGrid(w,M,M.worldObjects3d(w).objects);
  const bridge=h.brook.crossings.find(c=>c.kind==='bridge');
  assert.equal(terrain.walkY(bridge.x,bridge.z),BRIDGE_DECK_Y);
  assert.equal(bridge.spot,'inland-reedbridge');
  const nativeTerrain=terrainGrid(h.survey,M,[]);
  const local=M.buildWorld('forest',M.buildRegistry(),{landscape:true,expeditionLand:true,world3d:true});
  for(const name of ['edgecamp','grove','farmyard','reedbridge','reedbed','gaugebeach','moraineseat','highsummit']){
    const native=local.spots.find(s=>s.id===name),joined=point('inland-'+name);
    assert.equal(joined.x-native.x,h.dx);assert.equal(joined.z-native.z,h.dz);
    assert.ok(Math.abs(terrain.walkY(joined.x,joined.z)-nativeTerrain.walkY(native.x,native.z))<22);
  }
  // Two off-road crossings of the old x=2500 border, over 500 units apart.
  for(const z of [4170,4695]){
    sim.setPlayer(2440,z);
    walk(sim,{x:2610,z},w);
    walk(sim,{x:2440,z},w);
  }
  const md=sim.mapData(),extent=M.mapLayout(md,370,360,1,0,0);
  assert.ok(extent.toX(h.farm.x)<370 && extent.toX(h.farm.x)>0);
  assert.ok(Math.abs(extent.fromX(extent.toX(h.farm.x))-h.farm.x)<1e-8);
  const {shoreWalkingRoute}=await import('../art/coast/relief.mjs');
  const route=shoreWalkingRoute(w,point('inland-apron'),'inland-farmyard');
  sim.setPlayer(point('inland-apron').x,point('inland-apron').z);
  for(const dest of route.waypoints)walk(sim,dest,w);
  // A player trying the guide from the original shop or dock has to pass
  // actual walls and stalls. Surveyed bends take them round the back.
  for(const start of ['fishmarket','quay']){
    sim.setPlayer(point(start).x,point(start).z);
    const walkInland=shoreWalkingRoute(w,sim.player,'inland-highsummit');
    assert.ok(walkInland.waypoints.some(q=>q.id==='inland-yardturn'));
    for(const dest of walkInland.waypoints)walk(sim,dest,w);
  }
});
test('the coastal survey is opt-in; the old shore profile, pier and market stay aligned',()=>{
  const old=trial(false).world,next=trial(true).world;
  assert.equal(old.hinterland,undefined);
  assert.equal(old.spots.some(s=>s.id.startsWith('inland-')),false);
  assert.equal(old.maxX,2500);
  const coords=pts=>Array.from(pts,q=>[q[0],q[1]]);
  assert.deepEqual(coords(old.terrain.pts),coords(next.terrain.pts));
  assert.deepEqual([old.harbour.landing.x,old.harbour.landing.z],[next.harbour.landing.x,next.harbour.landing.z]);
  const fp=w=>w.harbour.facilities.map(f=>[f.x,f.z,f.width,f.depth]);
  assert.equal(JSON.stringify(fp(old)),JSON.stringify(fp(next)));
});

test('the lake blocks deep-water walking in the shared coast, and the trip journal survives the ferry',()=>{
  const {M,world,sim}=trial(true),h=world.hinterland;
  const z=h.dz+2910,lake=h.section(z);
  for(const sign of [-1,1]){
    const p=M.clampToWorld({x:lake.x+sign*8,z},world);
    assert.ok(Math.abs(p.x-lake.x)>lake.w*.9);
  }
  const nearCoast=M.clampToWorld({x:850,z:9000},world);
  assert.ok(nearCoast.z<8000);
  const peak=world.spots.find(q=>q.id==='inland-highsummit');
  assert.equal(M.clampToWorld({x:peak.x,z:peak.z},world).z,peak.z);
  const wet=h.survey.expeditionWetland;
  wet.inspect('snowtracks',{season:'summer',time:'day'});
  wet.inspect('ptarmigan',{season:'summer',time:'day'});
  assert.equal(wet.entries().length,2);
  sim.enterRegion('jungle');sim.enterRegion('sea');
  assert.equal(sim.world.hinterland.survey.expeditionWetland.entries().length,2);
  assert.equal(trial(true).world.hinterland.survey.expeditionWetland.entries().length,0);
});

test('the northern dune saddle can be crossed off trail from the cape to the west shore and back', async ()=>{
  const {M,sim,world}=trial(true);
  const {terrainGrid}=await import('../meguru-3d.mjs');
  const ground=terrainGrid(world,M,M.worldObjects3d(world).objects);
  const route=[[900,5550],[1224,6018],[2070,6520],[2790,6412],
    [2826,6484],[2940,6520],[3070,6540],[3215,5700]];
  sim.setPlayer(...route[0]);
  for(const [x,z] of [...route.slice(1),...route.slice(0,-1).reverse()])walk(sim,{x,z},world);
  // Four transects clear the visibly raised sand, well away from mapped paths.
  for(const z of [6360,6440,6520,6600]){
    const p=M.nearestPath({x:2500,z},world);
    assert.ok(p.dist-p.half>300);
    assert.ok(world.hinterland.duneSaddle(2200,z)>40);
    sim.setPlayer(2110,z);
    walk(sim,{x:2940,z},world);
    for(let x=2110;x<=2850;x+=50)
      assert.ok(Math.abs(ground.walkY(x+20,z)-ground.walkY(x,z))<20);
  }
  assert.ok(world.props.some(p=>p.struct==='searock' && p.z>7000 && p.x>2300));
  const umbrellas=world.props.filter(p=>M.objectType3d(p)==='parasol');
  assert.ok(umbrellas.length>0);
  assert.equal(umbrellas.some(p=>p.z>5740 && p.z<7100 && p.x-M.shoreX(world,p.z)>680),false);
});
