const test = require('node:test');
const assert = require('node:assert/strict');
const { harness } = require('./helpers/runtime-harness.cjs');

test('both shores, survey sites, map and lake bed agree with the expanded basin', async () => {
  const M = harness({deterministic:true, fullDisplay:true}).api.meguruMod;
  const opts = {world3d:true, landscape:true, expeditionLand:true};
  const registry = M.buildRegistry();
  const sim = M.createSimulation({...opts, regionId:'forest', registry});
  const world = sim.world;
  const wet = world.expeditionWetland;
  const {terrainGrid,STREAM_WATER_Y} = await import('../meguru-3d.mjs');
  const terrain = terrainGrid(world,M,M.worldObjects3d(world).objects);
  const lake = wet.section(2910);
  assert.ok(lake.w > 500);
  assert.ok(terrain.sample(lake.x,2910) < STREAM_WATER_Y.creek - 20);
  for (const side of [-1,1]) {
    const p = {x:lake.x+side*12,z:2910};
    M.clampToWorld(p,world);
    assert.ok(Math.abs(p.x-lake.x) > lake.w*.88);
    assert.ok(Math.abs(p.x-lake.x) < lake.w);
  }
  const map = sim.mapData();
  assert.ok(map.terrain.pts.some(([x,z,w])=>z===2910 && w===lake.w && x===lake.x));
  for (const find of wet.observations) {
    const spot = world.spots.find(s=>s.id===find.spot);
    const clamped = M.clampToWorld({x:spot.x,z:spot.z},world);
    assert.equal(clamped.x,spot.x);
    assert.ok(Math.hypot(spot.x-find.x,spot.z-find.z)<95);
  }
  assert.ok(world.segments.some(s=>s.a.id==='farmyard' && s.b.id==='lakeinlet'));
  const old = M.buildWorld('forest',registry,{...opts, expeditionLand:false});
  assert.equal(old.len,2200);
  assert.equal(old.spots.some(s=>s.id==='gaugebeach'),false);
});

test('indexed nearest-channel queries match the segment scan, including distant shores', () => {
  const M = harness({deterministic:true,fullDisplay:true}).api.meguruMod;
  const world = M.buildWorld('forest',M.buildRegistry(),{landscape:true,expeditionLand:true,world3d:true});
  const fallback = {...world, expeditionWetland:undefined};
  for(let i=0;i<1200;i++){
    const x=1800*Math.sin(i*1.71),z=-480+((i*659)%4950);
    const indexed=M.streamDist3d(world,x,z),scanned=M.streamDist3d(fallback,x,z);
    assert.ok(Math.abs(indexed.d-scanned.d)<1e-8);
    assert.ok(Math.abs(indexed.w-scanned.w)<1e-8);
  }
});

test('walking from the forest through the village to both lake observations retains the world', () => {
  const M=harness({deterministic:true,fullDisplay:true}).api.meguruMod;
  const sim=M.createSimulation({regionId:'forest',registry:M.buildRegistry(),world3d:true,landscape:true,expeditionLand:true});
  const world=sim.world;
  sim.setPlayer(-160,870);
  sim.setCameraMotion(false);
  for(const id of ['reedbridge','fieldpath','farmyard','lakeinlet','lakerise','gaugebeach','shorecurve','driftbay','shorecurve','gaugebeach']){
    const target=world.spots.find(p=>p.id===id);
    for(let i=0;i<250;i++){
      if(i%12===0)sim.step(.02,{x:0,y:0},true);
      const dx=target.x-sim.player.x,dz=target.z-sim.player.z;
      if(Math.hypot(dx,dz)<9)break;
      sim.camera.yaw=Math.atan2(dx,dz);
      const events=sim.step(.02,{x:0,y:-1},true);
      assert.equal(events.some(e=>e.type==='gate'),false);
    }
    assert.ok(Math.hypot(target.x-sim.player.x,target.z-sim.player.z)<9,id);
    assert.equal(sim.world,world);
  }
});

test('the relief map routes through authored trails and starts at the nearest path projection', async () => {
  const M=harness({deterministic:true,fullDisplay:true}).api.meguruMod;
  const world=M.buildWorld('forest',M.buildRegistry(),{landscape:true,expeditionLand:true,world3d:true});
  const {atlasLocal,shoreWalkingRoute}=await import('../art/coast/relief.mjs');
  const start=world.spots.find(s=>s.id==='edgecamp');
  const lake=world.spots.find(s=>s.id==='gaugebeach');
  const map=atlasLocal({world,player:start,ground:()=>5,shore:M.shoreX});
  const destination=map.markers.find(s=>s.id===lake.id);
  const here=map.markers.find(s=>s.here);
  assert.equal(destination.x*560,lake.x);
  assert.equal(here.z*560,start.z);
  assert.equal(map.lines.length,world.segments.length);
  const route=shoreWalkingRoute(world,start,'driftbay');
  assert.equal(route.waypoints[0].id,'reedbridge');
  assert.equal(route.waypoints.at(-1).id,'driftbay');
  for(let i=1;i<route.waypoints.length;i++){
    const a=route.waypoints[i-1],b=route.waypoints[i];
    assert.ok(world.segments.some(s=>(s.a===a&&s.b===b)||(s.a===b&&s.b===a)));
  }
  const curve=world.spots.find(s=>s.id==='shorecurve');
  const mid={x:(lake.x+curve.x)/2,z:(lake.z+curve.z)/2};
  const near=shoreWalkingRoute(world,mid,'gaugebeach');
  assert.ok(Math.hypot(near.foot.x-mid.x,near.foot.z-mid.z)<1e-6);
  assert.equal(near.waypoints.length,1);
  assert.equal(shoreWalkingRoute(world,{x:-1200,z:2920},'driftbay'),null);
  assert.equal(shoreWalkingRoute(world,start,'islandPier'),null);
});
