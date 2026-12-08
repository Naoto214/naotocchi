const { test } = require('node:test');
const assert = require('node:assert/strict');
const { games, sampler, route, themes, modes, reserve } = require('./helpers/maze-routes.cjs');
const sample = sampler(games);

test('reported board and bounded reserve', () => {
  const map = ['#######', '#.#...#', '#.###.#', '#...#.#', '#...#.#', '#.....#', '#######'];
  const goal = {x:4, y:1};
  assert.equal(route(map, goal, [{x:2,y:3}, {x:5,y:3}, {x:4,y:5}]), null);
  const sampleFixed = sampler(games, map);
  for (let seed = 1; seed <= 32; seed++) {
    const b = sampleFixed(seed, 2, 'hard', 'short', 1);
    assert.ok(route(b.map, b.goal, b.holes));
  }
  // A long winding single corridor exceeds the short-mode budget on every retry.
  const winding = ['#######','#.....#','#####.#','#.....#','#.#####','#.....#','#######'];
  const b = sampler(games, winding)(1, 2, 'hard', 'short', 1);
  assert.deepEqual(Array.from(b.map), reserve);
  assert.ok(route(b.map, b.goal, b.holes));
});

test('all themes, difficulty and length settings have a timed safe route', () => {
  for (const [theme, title] of themes.entries()) for (const [mode, maxAge] of Object.entries(modes)) {
    for (const time of ['normal', 'short']) for (let seed = 1; seed <= 160; seed++) {
      const b = sample(seed * 7919, theme, mode, time, maxAge * (seed % 3) / 2);
      assert.ok(b.title.startsWith(title));
      const path = route(b.map, b.goal, b.holes);
      assert.ok(path && path.steps * 680 + path.turns * 350 + 2500 <= b.DURATION_MS);
    }
  }
});

test('all treasure and the exit remain reachable with every accepted trap blocked', () => {
  for (const time of ['normal', 'short']) for (let seed = 1; seed <= 400; seed++) {
    const b = sample(seed * 7919, 0, 'hard', time, 1, 'dungeon');
    for (const target of [b.exit, ...b.chests]) {
      const safe = route(b.map, target, b.traps);
      assert.ok(safe && safe.steps <= route(b.map, target, []).steps + 2);
    }
  }
});

test('two individually passable trap sites can jointly isolate the last chest', () => {
  const b = sample(6 * 7919, 0, 'hard', 'normal', 1, 'dungeon');
  const chest = {x:9, y:7};
  const pair = [{x:6, y:5}, {x:9, y:1}];
  for (const trap of pair) assert.ok(route(b.map, chest, [trap]));
  assert.equal(route(b.map, chest, pair), null);
  assert.ok(route(b.map, chest, b.traps));
});

test('hard short mode retains hazards, turns and varied random boards', () => {
  const layouts = new Set();
  let holes = 0, turns = 0, steps = 0, reserves = 0;
  const count = 500;
  for (let seed = 1; seed <= count; seed++) {
    const b = sample(seed * 7919, 2, 'hard', 'short', 1);
    const path = route(b.map, b.goal, b.holes);
    const sorted = [...b.holes].sort((a,b) => a.y-b.y || a.x-b.x);
    layouts.add(JSON.stringify([b.map, b.goal, sorted]));
    if (b.map.join() === reserve.join()) reserves++;
    holes += b.holes.length;
    turns += path.turns;
    steps += path.steps;
  }
  assert.ok(holes / count >= 2.8 && turns / count >= 2.5 && steps / count >= 7.5);
  assert.ok(layouts.size >= count / 2 && reserves <= count * 0.01);
});
