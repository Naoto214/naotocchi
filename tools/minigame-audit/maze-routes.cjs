// Run from repository root with the prior games.js as argument.
// Each version starts every case at the same LCG seed, with a forced theme.
const fs = require('node:fs');
const {games, sampler, route, modes, themes, reserve} = require('../../tests/helpers/maze-routes.cjs');
const prior = fs.readFileSync(process.argv[2], 'utf8');

for (const [version, source] of [['before',prior], ['after',games]]) {
  const sample = sampler(source);
  for (const [mode, age] of Object.entries(modes)) for (const length of ['normal','short']) {
    let holes = 0, safe = 0, steps = 0, turns = 0, reserveBoards = 0;
    const boards = new Set();
    for (let seed = 1; seed <= 500; seed++) for (const theme of themes.keys()) {
      const board = sample((seed * 3 + theme) * 7919, theme, mode, length, age);
      const path = route(board.map, board.goal, board.holes);
      holes += board.holes.length;
      if (path) { safe++; steps += path.steps; turns += path.turns; }
      // Check the full reserve signature, including the fixed goal and holes.
      if (board.map.join() === reserve.join() && board.goal.x === 5 && board.goal.y === 5 &&
          JSON.stringify(board.holes) === JSON.stringify([{x:5,y:1}, {x:2,y:3}])) reserveBoards++;
      const sortedHoles = [...board.holes].sort((a,b) => a.y-b.y || a.x-b.x);
      boards.add(JSON.stringify([board.map, board.goal.x, board.goal.y, sortedHoles]));
    }
    console.log({version, mode, length, n:1500, safe, meanHoles:holes/1500,
      meanSteps:steps/safe, meanTurns:turns/safe, reserveBoards, unique:boards.size});
  }
}
