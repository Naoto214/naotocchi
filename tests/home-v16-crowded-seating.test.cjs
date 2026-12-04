const test = require('node:test');
const assert = require('node:assert/strict');
const {createModel} = require('../home-production-model.js');

test('crowded seating preserves the open exit and breaks overlap ties in the approved order', () => {
  const model = createModel({random: () => .5});
  const bounds = {left: 12, right: 108, top: 44, bottom: 60};
  let boundsReads = 0;
  const scene = {
    region: 'forest', width: 120, height: 80,
    actorBounds() {
      boundsReads++;
      return bounds;
    },
    navigation: {
      initialPoint: () => ({x: 60, y: 52}),
      valid: p => p.x >= 12 && p.x <= 108 && p.y >= 44 && p.y <= 60,
      segmentSafe: () => true,
      nearest: p => p
    }
  };
  const residents = Array.from({length: 10}, (_, i) => ({
    key: String(i), kind: i ? 'companion' : 'pet', x: 60, y: 52, w: 16, h: 18
  }));

  model.sync(residents, scene);

  // The lead exits right. This shallow strip forces overlaps among the
  // remaining residents, including equal-score seats above and below them.
  assert.deepEqual(model.snapshot().map(a => [a.x, a.y]), [
    [60, 52], [28, 52], [12, 44], [12, 60], [28, 44],
    [28, 60], [12, 52], [20, 44], [20, 60], [28, 60]
  ]);
  assert.ok(boundsReads <= 5 * residents.length, 'a grid search reuses its resident bounds');
});
