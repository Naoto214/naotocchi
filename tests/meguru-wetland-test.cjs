const test = require('node:test');
const assert = require('node:assert/strict');
const { harness } = require('./helpers/runtime-harness.cjs');

test('the wetland, its bridge and the creek bed share one walkable coordinate system', async () => {
  const { api } = harness({ deterministic: true, fullDisplay: true });
  const M = api.meguruMod;
  const registry = M.buildRegistry();
  const base = { world3d: true, landscape: true };
  const previous = M.buildWorld('forest', registry, base);
  assert.equal(previous.expeditionWetland, undefined);
  assert.equal(previous.spots.some(spot => spot.id === 'reedbridge'), false);

  const world = M.buildWorld('forest', registry, { ...base, expeditionLand: true });
  const channel = M.streams3d(world).find(stream => stream.id === 'alder-brook');
  assert.ok(channel);
  const bridges = channel.crossings.filter(crossing => crossing.kind === 'bridge');
  assert.equal(bridges.length, 1);
  const landmark = world.spots.find(spot => spot.id === 'reedbridge');
  const crossing = bridges[0];
  assert.ok(Math.hypot(landmark.x-crossing.x, landmark.z-crossing.z) < 1);
  const objects = M.worldObjects3d(world).objects;
  const bridge = objects.find(object => object.type === 'bridge' && object.crossing === crossing);
  assert.ok(bridge?.walkable);
  const { terrainGrid, BRIDGE_DECK_Y, STREAM_WATER_Y } = await import('../meguru-3d.mjs');
  const terrain = terrainGrid(world, M, objects);
  assert.equal(terrain.walkY(crossing.x, crossing.z), BRIDGE_DECK_Y);
  const channelPoint = world.expeditionWetland.section(1630);
  assert.ok(terrain.walkY(channelPoint.x, channelPoint.z) < STREAM_WATER_Y.creek);
  assert.equal(M.streamDist3d(world, channelPoint.x, channelPoint.z).s.id, channel.id);
  const inlet = world.spots.find(spot => spot.id === 'reedbed');
  for (const offset of [-40, 0, 40]) {
    assert.equal(terrain.walkY(inlet.x+offset, inlet.z), terrain.sample(inlet.x+offset, inlet.z));
  }
});
