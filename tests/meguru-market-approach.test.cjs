const test = require('node:test');
const assert = require('node:assert/strict');
const { harness } = require('./helpers/runtime-harness.cjs');

test('魚市場の戸口は正面の通りから左右どちらを歩いても入れる', () => {
  const h = harness({ deterministic: true });
  h.sandbox.URLSearchParams = URLSearchParams;
  h.sandbox.location.search = '?coastArt=B&seaScenery=1&harborLife=1';
  const M = h.api.meguruMod;
  const world = M.buildWorld('sea', M.buildRegistry(), { world3d: true });
  const market = world.harbour.facilities.find(f => f.use === 'fish');
  const front = market.z - market.depth / 2;
  for (const offset of [-.75, 0, .75]) {
    const x = market.doorX + offset * M.RULES.bodyRadius;
    for (let z = front - 1.5 * M.ACTOR_SIZE; z <= front + .6 * M.ACTOR_SIZE; z += 8) {
      assert.equal(M.collidesAt(world, x, z, M.RULES.bodyRadius), false, `入口の通行幅内に障害物 x=${x}, z=${z}`);
    }
  }
});
