// Run against the local checkout; inputs enter through Chromium's touch stack.
// CHROMIUM_PATH can select an installed Chromium instead of Playwright's build.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');
const { games, route, modes, themes } = require('./helpers/maze-routes.cjs');

async function main() {
  const root = process.cwd();
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) {
      res.writeHead(404).end(); return;
    }
    const type = {js:'text/javascript', mjs:'text/javascript', css:'text/css', html:'text/html'};
    res.setHeader('Content-Type', type[path.extname(file).slice(1)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const page = await browser.newPage({viewport:{width:390, height:844}, hasTouch:true, isMobile:true});
    // Control only the game's frame clock; retain production input, collision,
    // drawing, timer, finish and scoring. Position is read only by the driver.
    const gameSource = games.replace('function makeTiltMazeGame({ title, ballEmoji, goalEmoji, palette }) {',
      `function makeTiltMazeGame({ title, ballEmoji, goalEmoji, palette }) {
        const qa = window.mazeClock = { now: 0 };
        const performance = { now: () => qa.now };
        const requestAnimationFrame = fn => { qa.frame = fn; return 1; };
        const cancelAnimationFrame = () => { qa.frame = null; };`)
      .replace('let joy = null;\n        const startTime = performance.now() + MG_ACTION_START_GRACE_MS, meter = mgPlayMeter();\n        canvas.addEventListener', `let joy = null;
        qa.board = {map, goal, holes, title, duration:DURATION_MS};
        qa.ball = () => [bx / CELL, by / CELL];
        qa.falls = () => falls;
        const startTime = performance.now() + MG_ACTION_START_GRACE_MS, meter = mgPlayMeter();
        canvas.addEventListener`);
    const app = fs.readFileSync('script.js', 'utf8').replace(/\}\)\(\);\s*$/, `
      window.launchMaze = (theme, mode, length, seed) => {
        state.lifetime.minigameDifficulty = mode;
        state.lifetime.minigameLength = length;
        state.ageTicks = MAX_DIFFICULTY_AGE * AGE_TICKS_PER_YEAR;
        Object.assign(state, {isSleeping:false, isSick:false, energy:100, health:100, hunger:80});
        hideMinigameResultToast();
        closeAllMenuOverlays();
        closeIndividualityDialog();
        const game = MINIGAMES.find(g => g.id === 'tilt-maze-3d');
        startMinigame({id:game.id, start(host) {
        const random = Math.random;
        let first = true;
        Math.random = () => {
          if (first) {first=false;return (theme+0.5)/3;}
          return ((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
        };
        try { game.start(host, s => window.mazeClock.score=s); }
        finally { Math.random=random; }
        }});
        return window.mazeClock.board;
      };
    })();`);
    await page.route('**/games.js?*', r => r.fulfill({contentType:'text/javascript', body:gameSource}));
    await page.route('**/script.js?*', r => r.fulfill({contentType:'text/javascript', body:app}));
    await page.goto('http://127.0.0.1:' + server.address().port + '/', {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.launchMaze);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints:type === 'touchEnd' ? [] : [{x,y}],
    });
    let count = 0, leastSpare = Infinity;
    for (const [theme, title] of themes.entries()) for (const mode of Object.keys(modes)) {
      for (const length of ['normal','short']) for (const fps of [30,60]) {
        const board = await page.evaluate(args => window.launchMaze(...args), [theme,mode,length,7919*(count+1)]);
        assert.ok(board.title.startsWith(title));
        const pad = await page.locator('#minigameOverlay .mg-pad').boundingBox();
        const x = pad.x + pad.width/2, y = pad.y + pad.height/2;
        assert.ok(x > 24 && x < 366 && y > 24 && y < 820, 'pad on screen');
        const tick = (ms, target) => page.evaluate(({ms,target,fps}) => {
          const q = window.mazeClock;
          for (let t=0; t<ms && q.frame; t+=1000/fps) {
            q.now += 1000/fps; q.frame(q.now);
            if (target && (q.ball()[target.axis] - target.center) * target.sign >= 0) break;
          }
        }, {ms,target,fps});
        await tick(2100); // Includes the 600 ms start grace and time to look.
        const points = route(board.map, board.goal, board.holes).path;
        for (let i=1; i<points.length; i++) {
          const dx=points[i][0]-points[i-1][0], dy=points[i][1]-points[i-1][1];
          const axis=dx ? 0 : 1;
          await touch('touchStart',x,y);
          await touch('touchMove',x+24*dx,y+24*dy);
          await tick(1400, {axis,center:points[i][axis]+0.5,sign:dx || dy});
          await touch('touchEnd');
          if (i+1<points.length && points[i+1][axis]===points[i][axis]) await tick(350);
        }
        await page.waitForFunction(() => window.mazeClock.score !== undefined, null, {timeout:2500});
        const result=await page.evaluate(() => ({
          score:mazeClock.score, falls:mazeClock.falls(), elapsed:mazeClock.now-600,
        }));
        assert.ok(result.score >= 55 && result.falls===0 && result.elapsed < board.duration, JSON.stringify(result));
        leastSpare=Math.min(leastSpare,board.duration-result.elapsed);
        count++;
        console.log(title, mode, length, fps, Math.round(board.duration-result.elapsed));
      }
    }
    console.log(count+' touch clears; minimum remaining '+Math.round(leastSpare)+' ms');
  } finally { await browser.close(); server.close(); }
}
main().catch(e => {console.error(e);process.exitCode=1;});
