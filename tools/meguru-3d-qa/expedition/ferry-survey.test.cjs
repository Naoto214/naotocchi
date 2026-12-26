const test = require('node:test');
const assert = require('node:assert/strict');
const {harness} = require('../../../tests/helpers/runtime-harness.cjs');

test('prepared, partly prepared and invalidated ferry surveys retain the genuine arrival state', () => {
  const h=harness({fullDisplay:true,deterministic:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?coastArt=B&seaScenery=1&harborLife=1&coastHinterland=1';
  const M=h.api.meguruMod,registry=M.buildRegistry();
  const sim=M.createSimulation({world3d:true,regionId:'sea',registry});

  const firstMainland=sim.world;
  const partial=sim.prepareFerryArrival('jungle',registry,null);
  partial.steps.next();partial.steps.next();
  sim.enterRegion('jungle',{registry,ferrySurvey:partial});
  assert.equal(sim.world,partial.world);
  assert.equal(sim.world.ferrySceneryKey,partial.key);
  assert.deepEqual([sim.world.harbour.landing.x,sim.world.harbour.landing.z],[-1200,702]);

  const ready=sim.prepareFerryArrival('sea',registry,null);
  let step;do{step=ready.steps.next();}while(!step.done);
  ready.world=step.value;
  sim.enterRegion('sea',{registry,ferrySurvey:ready});
  assert.equal(sim.world,ready.world);
  assert.notEqual(sim.world,firstMainland);
  assert.notEqual(sim.world.residents,firstMainland.residents);
  assert.equal(ready.key,firstMainland.ferrySceneryKey);
  const changed={...registry,residents:registry.residents.concat({key:'test-arriving-resident'})};
  assert.notEqual(sim.prepareFerryArrival('sea',changed,null).key,ready.key);
  assert.ok(sim.world.hinterland);
  assert.deepEqual([sim.world.harbour.landing.x,sim.world.harbour.landing.z],[115,4742]);

  const stale=sim.prepareFerryArrival('jungle',registry,null);
  stale.steps.next();
  sim.enterRegion('jungle',{registry,locality:{profileId:'changed-locality'},ferrySurvey:stale});
  assert.equal(stale.world,null);
  assert.notEqual(stale.key,sim.world.ferrySceneryKey);
  assert.equal(sim.world.regionId,'jungle');
});

test('ordinary 3D walks never register a returning expedition shore', () => {
  const h=harness({fullDisplay:true,deterministic:true});
  h.sandbox.URLSearchParams=URLSearchParams;
  h.sandbox.location.search='?meguru3d=1';
  const sim=h.api.meguruMod.createSimulation({world3d:true,regionId:'sea'});
  assert.equal(sim.world.ferrySceneryKey,undefined);
});
