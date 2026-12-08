const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('script.js', 'utf8');
const games = fs.readFileSync('games.js', 'utf8');
function declaration(name) {
  const start = script.indexOf('  function ' + name + '(');
  assert.notEqual(start, -1);
  return script.slice(start, script.indexOf('\n  }', start) + 4);
}

// Capture the real game's initial state just before rendering.
function sampler(source, fixedMap) {
  const context = vm.createContext({});
  const entry = 'function makeTiltMazeGame';
  const cut = source.indexOf('container.innerHTML', source.indexOf(entry));
  source = source.slice(0, cut) + 'return {map, goal, holes, title, DURATION_MS};\n' + source.slice(cut);
  source = source.replace('const torches = floorCells', 'return {map, chests, exit, traps}; const torches = floorCells');
  source = source.replace('return { MINIGAMES,', 'return { dungeon: makeFirstPersonDungeonGame({}), tilt: TILT_MAZE_VARIANTS[0], MINIGAMES,');
  const setup = ['generateMaze', 'mazeBfs', 'lerp', 'clamp', 'mgDuration'].map(declaration).join('\n');
  return vm.runInContext(setup + '\n' + source + `
    let mode, length, difficulty;
    function minigameLengthMode() { return length; }
    function minigameDifficultyMode() { return mode; }
    const registry = installNaotocchiMinigames({
      generateMaze: ${fixedMap ? '() => ' + JSON.stringify(fixedMap) : 'generateMaze'},
      mazeBfs, mgDuration, lerp, clamp, ageDifficulty: () => difficulty, SEASON: {},
    });
    (seed, theme, setting, time, age, game = 'tilt') => {
      mode = setting; length = time; difficulty = age;
      let first = true;
      Math.random = () => {
        if (first && game === 'tilt') { first = false; return (theme + 0.5) / 3; }
        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      return registry[game].start({});
    }`, context);
}

const dirs = [[1,0], [-1,0], [0,1], [0,-1]];
function route(map, goal, holes) {
  const blocked = new Set(holes.map(p => p.x + ',' + p.y));
  const key = (x, y) => x + ',' + y;
  const queue = [[1, 1]], dist = new Map([['1,1', 0]]);
  for (const [x, y] of queue) {
    for (const [dx, dy] of dirs) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (map[ny][nx] !== '.' || dist.has(k) || blocked.has(k)) continue;
      dist.set(k, dist.get(key(x, y)) + 1);
      queue.push([nx, ny]);
    }
  }
  let {x, y} = goal;
  const steps = dist.get(key(x, y));
  if (steps === undefined) return null;
  const path = [[x, y]];
  let turns = 0, previous;
  for (let n = steps; n > 0; n--) {
    const dir = dirs.find(([dx, dy]) => dist.get(key(x + dx, y + dy)) === n - 1);
    if (previous && previous !== dir) turns++;
    previous = dir;
    x += dir[0]; y += dir[1]; path.push([x, y]);
  }
  return {steps, turns, path: path.reverse()};
}

const reserve = ['#######', '#.....#', '#.###.#', '#.....#', '#.#.#.#', '#.....#', '#######'];

const modes = {easy: 0.3, normal: 0.55, hard: 1};
const themes = ['たまころがし迷路', 'こおりのたまころがし', 'おかしのたまころがし'];
module.exports = { games, sampler, route, themes, modes, reserve };
