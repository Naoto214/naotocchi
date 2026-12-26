const test = require('node:test');
const assert = require('node:assert/strict');
const { harness } = require('../../../tests/helpers/runtime-harness.cjs');

const coast = 'coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
const outer = 'coastOuterPort=1';
function context() {
  const h = harness({ fullDisplay:true, deterministic:true });
  h.sandbox.URLSearchParams = URLSearchParams;
  const M = h.api.meguruMod, registry = M.buildRegistry();
  const load = (query, regionId='sea') => {
    h.sandbox.location.search = '?' + query;
    return M.createSimulation({ world3d:true, regionId, registry });
  };
  return { M, load };
}

test('外港は海岸B・港・内陸を選んだ比較入口にだけ開く', () => {
  const {load} = context();
  for (const query of [coast,outer,`${coast}&coastOuterPort=0`,
    `coastArt=A&seaScenery=1&harborLife=1&coastHinterland=1&${outer}`,
    `coastArt=B&seaScenery=1&harborLife=1&${outer}`]) {
    const {world} = load(query);
    assert.equal(world.harbour.piers.length,1);
    assert.deepEqual([world.harbour.landing.x,world.harbour.landing.z],[115,4742]);
  }
  const island = load(`${coast}&${outer}`,'jungle').world.harbour;
  assert.equal(island.piers.length,1);
  assert.deepEqual([island.landing.x,island.landing.z],[-1200,702]);
});

test('海岸線・磯・市場の釣り桟橋を残して旅客船と徒歩境界・地図を動かす', () => {
  const {M,load} = context();
  const standard=load(coast).world;
  const sim=load(`${coast}&${outer}`),w=sim.world,h=w.harbour;
  assert.deepEqual(w.terrain.pts,standard.terrain.pts);
  assert.deepEqual(h.artStudy.reefWalk,standard.harbour.artStudy.reefWalk);
  assert.deepEqual(h.fishingPier,standard.harbour.dock);
  assert.deepEqual(h.artStudy.fishing,standard.harbour.artStudy.fishing);
  assert.equal(h.piers.length,2);
  assert.deepEqual([h.landing.x,h.landing.z],[-1335,3592]);
  assert.deepEqual([h.berth.x-standard.harbour.berth.x,h.berth.z-standard.harbour.berth.z],[-1450,-1150]);
  assert.ok(Math.abs(h.dock.land-M.shoreX(w,h.dock.z)-72)<1e-7);
  for(const pier of h.piers) {
    const pt = {x:pier.end-70,z:pier.z};
    M.clampToWorld(pt,w);
    assert.equal(pt.x,pier.end+8);
    assert.equal(M.harbourDeckY(M.pierAtZ(h,pt.z),pt.x,pt.z),pier.height);
  }
  const md=sim.mapData();
  const gate=md.destinations.find(p=>p.kind==='ferry'),rod=md.destinations.find(p=>p.spot==='fishingJetty');
  assert.deepEqual([gate.x,gate.z],[-1335,3550]);
  assert.deepEqual([rod.x,rod.z],[248,4672]);
  assert.ok(md.minX<h.dock.end);
  const extent=(s)=>Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z);
  for(const s of w.segments.filter(s=>[s.a.id,s.b.id].includes('quay')))assert.equal(s.len,extent(s));
  assert.deepEqual([load(coast).world.harbour.landing.x,load(coast).world.harbour.landing.z],[115,4742]);
});
