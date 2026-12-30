const test = require('node:test');
const assert = require('node:assert/strict');
const { harness } = require('./helpers/runtime-harness.cjs');

function watershed() {
  const M = harness({deterministic:true, fullDisplay:true}).api.meguruMod;
  const sim = M.createSimulation({regionId:'forest', registry:M.buildRegistry(),
    world3d:true, landscape:true, expeditionLand:true});
  sim.setCameraMotion(false);
  return {M, sim, world:sim.world};
}

function walk(sim, destination, world) {
  for (let i=0; i<390; i++) {
    const dx=destination.x-sim.player.x, dz=destination.z-sim.player.z;
    if (Math.hypot(dx,dz)<12) return;
    if (i%12===0) sim.step(.02,{x:0,y:0},true);
    sim.camera.yaw=Math.atan2(dx,dz);
    const events=sim.step(.02,{x:0,y:-1},true);
    assert.ok(!events.some(e=>e.type==='gate'));
    assert.equal(sim.world, world);
  }
  assert.fail(`歩行が止まった ${destination.id} at ${sim.player.x},${sim.player.z}`);
}

test('both shores join the same snow saddle, including open ground around the source', async () => {
  const {M,sim,world}=watershed();
  const {terrainGrid}=await import('../meguru-3d.mjs');
  const mesh=terrainGrid(world,M,M.worldObjects3d(world).objects);
  const spot=id=>world.spots.find(q=>q.id===id);
  const go=id=>walk(sim,spot(id),world);
  sim.setPlayer(-160,870);
  ['grove','westshore','treeline','moraineseat','snowtracks','ptarmigan','highsummit',
    'ptarmigan','snowtracks','moraineseat','springhead','driftbay','shorecurve','gaugebeach',
    'lakerise','lakeinlet','farmyard','fieldpath','reedbridge','edgecamp'].forEach(go);
  for(const z of [4060,4180]){
    // Both of these transverse trips cross the end of the stream; neither
    // is a path segment. The physical bank must not extend into dry land.
    for(const x of [-170,-75,-35,0,80]){
      const pt=M.clampToWorld({x,z},world);
      assert.equal(pt.x,x); assert.equal(pt.z,z);
    }
    sim.setPlayer(-170,z);
    walk(sim,{id:'open headwater',x:80,z},world);
  }
  const camp=spot('edgecamp'),ridge=spot('moraineseat'),snow=spot('highsummit');
  assert.equal(world.expeditionWetland.region(ridge.x,ridge.z),'mountain');
  assert.equal(world.expeditionWetland.region(snow.x,snow.z),'snow');
  assert.ok(mesh.walkY(snow.x,snow.z)>mesh.walkY(camp.x,camp.z)+540);
  assert.equal(mesh.walkY(ridge.x,ridge.z),mesh.surfaceY(ridge.x,ridge.z));
});

test('bird signs depend on observation order and weathered seasonal plumage is local to the visit', () => {
  const {world}=watershed(),fen=world.expeditionWetland;
  const summer={season:'summer',time:'day'};
  assert.match(fen.inspect('ptarmigan',summer),/夏羽/);
  assert.doesNotMatch(fen.inspect('ptarmigan',summer),/足跡の主/);
  assert.match(fen.inspect('snowtracks',summer),/北東/);
  assert.match(fen.inspect('ptarmigan',summer),/足跡の主/);
  assert.match(fen.inspect('ptarmigan',{season:'winter',time:'day'}),/冬羽/);
  assert.match(fen.inspect('ptarmigan',{season:'winter',time:'night'}),/眠って/);
  assert.doesNotMatch(watershed().world.expeditionWetland.inspect('ptarmigan',summer),/足跡の主/);
});

test('the map follows walked coordinates from the two shores to the approved snow chart', async () => {
  const {M,world}=watershed();
  const {atlasLocal,atlasWorld,shoreWalkingRoute}=await import('../art/coast/relief.mjs');
  for(const [s,id] of [['farmyard','countryside'],['moraineseat','mountain'],['highsummit','snow']]){
    const player=world.spots.find(q=>q.id===s);
    const data={world,player,geo:M.WORLD_GEOGRAPHY,shape:M.worldMapShape,label:id=>id,ground:()=>0,shore:M.shoreX};
    const globe=atlasWorld(data),local=atlasLocal(data);
    const marker=globe.markers.find(m=>m.here),geo=data.geo.regions[id];
    assert.equal(marker.x,geo.mapX); assert.equal(marker.z,geo.mapY);
    const here=local.markers.find(m=>m.here);
    assert.ok(Math.abs(here.x*560-player.x)<1e-7);
    assert.ok(Math.abs(here.z*560-player.z)<1e-7);
  }
  const east=world.spots.find(s=>s.id==='driftbay');
  const west=world.spots.find(s=>s.id==='grove');
  const route=s=>shoreWalkingRoute(world,s,'highsummit').waypoints.map(q=>q.id);
  assert.ok(route(east).includes('springhead'));
  assert.ok(route(west).includes('treeline'));
});
