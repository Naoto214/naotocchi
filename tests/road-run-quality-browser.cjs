// ロードラン品質改善(2026-12-14)を 本物の ページ(スマホ幅・タッチ)で たしかめる。Chromium と WebKit。
//  - 左右2分割パッド: 左半分/右半分の 1タップで 1レーン動く(指を 動かさなくても)。連続タップ・すばやい左右・2本指・マウス
//  - 押している間 動く パッド(hold): 指を 置いた だけで 向きが 入り、はなすと 0。となりへ すべらせると 向きが 変わる
//  - ロードラン: はじめは ゆっくり、取る物/よける物の しるしが 描かれる、最後まで 遊べて 点が 出る
// node tests/road-run-quality-browser.cjs [--engines chromium,webkit] [--shots DIR]
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const playwright = require('playwright');
const engines = (process.argv.includes('--engines') ? process.argv[process.argv.indexOf('--engines') + 1] : 'chromium').split(',');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const root = path.resolve(__dirname, '..');
const mime = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.m4a': 'audio/mp4'};
const original = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
const script = original.replace(/\}\)\(\);\s*$/, `
  window.rQA = {
    start(id, random) {
      Object.assign(state, {isSleeping: false, isSick: false, energy: 100, health: 100, hunger: 80, transformMeter: 0, transformOptions: null});
      state.lifetime.minigameDifficulty = 'normal';
      try { hideMinigameResultToast(); } catch (e) {} try { closeAllMenuOverlays(); } catch (e) {} try { closeIndividualityDialog(); } catch (e) {}
      const g = buildMinigamePool().find((x) => x.id === id); window.rQA.scores = [];
      if (random) Math.random = random;
      startMinigame({id: g.id, start(c, done) { return g.start(c, (s, ...rest) => { window.rQA.scores.push(s); done(s, ...rest); }); }});
    },
    retire() { try { retireMinigame(); } catch (e) {} },
    scores: [],
  };
})();`);
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/\/$/, '/index.html'));
  if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry: false})?.isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  if (file === path.join(root, 'script.js')) res.end(script); else fs.createReadStream(file).pipe(res);
});
// 道の 描画から 自機の よこ位置(道の 中心との ずれ)を 読む かわりに、canvas への drawImage/fillText を 記録しない。
// レーンは 「道の 多角形の 中心」が 自機(画面中央)から どれだけ ずれたかで 読む: 左レーンへ 行くと 道は 右へ ずれる
const RECORDER = () => {
  window.AudioContext = undefined; window.webkitAudioContext = undefined;
  window.__roadShift = null; window.__marks = {good: 0, bad: 0};
  const P = CanvasRenderingContext2D.prototype, fill = P.fill, arc = P.arc;
  let last = [];
  const mt = P.moveTo, lt = P.lineTo, bp = P.beginPath;
  P.beginPath = function () { last = []; return bp.call(this); };
  P.moveTo = function (x, y) { last.push([x, y]); return mt.call(this, x, y); };
  P.lineTo = function (x, y) { last.push([x, y]); return lt.call(this, x, y); };
  P.fill = function (...a) {
    if (this.canvas && this.canvas.id === 'lrCanvas') {
      const W = this.canvas.clientWidth, H = this.canvas.clientHeight;
      // てまえ(画面の いちばん下)の 道の 台形: 4点、下の 2点が H ふきん
      if (last.length === 4 && /^#(5c5c66|63636d|1c2350|212858|4a4a55|52525d|4a4d57|51545e|7a5a35|82613b|b08a55|b8925c|dbeeff|e6f3ff|2a8fd6|3197dc)$/i.test(String(this.fillStyle)) && last[0][1] > H * 0.97) {
        window.__roadShift = ((last[0][0] + last[1][0]) / 2 - W / 2) / ((last[1][0] - last[0][0]) / 2);
      }
      if (this.strokeStyle === '#1f9d55') window.__marks.good++;
      if (this.strokeStyle === '#e8262b') window.__marks.bad++;
    }
    return fill.apply(this, a);
  };
};
const lcgSrc = (seed) => `(()=>{let s=${seed};return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);})()`;
async function openPage(browser, engine, mouse = false) {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: !mouse, isMobile: !mouse, deviceScaleFactor: 1});
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.addInitScript(RECORDER);
  await page.goto('http://127.0.0.1:' + server.address().port + '/?meguru3d=0');
  await page.clock.runFor(1500);
  await page.waitForFunction(() => window.rQA);
  return {ctx, page, errors};
}
async function start(page, id, seed) { await page.evaluate(([id, src]) => window.rQA.start(id, (0, eval)(src)), [id, lcgSrc(seed)]); await page.clock.runFor(900); }
// レーン(0..2): 道の ずれ -0.62 ごと。左レーン → 道は 右へ(+0.62)
const laneNow = async (page) => { const s = await page.evaluate(() => window.__roadShift); return s === null ? null : Math.round(1 - s / 0.62) + 0; };
async function padBox(page) { const b = await page.locator('#minigameOverlay .mg-pad').boundingBox(); assert.ok(b, 'pad'); return b; }
// タッチ: ページの 中から PointerEvent(touch)を 送る(WebKit の モバイル表示で 確実に pointer として とどく)
async function touch(page, type, x, y, id = 1) {
  await page.evaluate(([type, x, y, id]) => {
    const t = document.elementFromPoint(x, y) || document.body;
    t.dispatchEvent(new PointerEvent(type, {pointerId: id, bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: 'touch', isPrimary: id === 1}));
  }, [type, x, y, id]);
}
async function tapHalf(page, side, id = 1, {mouse = false} = {}) {
  const b = await padBox(page);
  const x = b.x + b.width * (side < 0 ? 0.22 : 0.78), y = b.y + b.height * 0.5;
  if (mouse) { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); return; }
  await touch(page, 'pointerdown', x, y, id); await touch(page, 'pointerup', x, y, id);
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const report = [];
  try {
    for (const engine of engines) {
      const browser = await playwright[engine].launch();
      try {
        // 1) ロードラン: 2分割パッドの 見た目と 大きさ
        let {ctx, page, errors} = await openPage(browser, engine);
        await start(page, 'road-city', 7);
        const b = await padBox(page), vw = 390;
        assert.ok(b.width >= vw * 0.8, `${engine}: パッドは 画面幅の 8わり いじょう (${b.width})`);
        assert.ok(b.height >= 96, `${engine}: パッドの 高さ (${b.height})`);
        const halves = await page.locator('#minigameOverlay .mg-pad-half').count();
        assert.equal(halves, 2, 'left and right halves');
        await page.clock.runFor(400);
        assert.equal(await laneNow(page), 1, 'starts in the middle lane');
        // 1タップで 1レーン(指を 動かさない)
        await tapHalf(page, -1); await page.clock.runFor(400);
        assert.equal(await laneNow(page), 0, `${engine}: 左半分 1タップで 左レーン`);
        await tapHalf(page, 1); await page.clock.runFor(400);
        assert.equal(await laneNow(page), 1, `${engine}: 右半分 1タップで 中央へ`);
        await tapHalf(page, 1); await page.clock.runFor(400);
        assert.equal(await laneNow(page), 2, `${engine}: もう1回で 右レーン`);
        // すばやい 左右(60msおき)。はなす前に つぎの 指(2本指)
        await tapHalf(page, -1); await page.clock.runFor(60); await tapHalf(page, -1); await page.clock.runFor(400);
        assert.equal(await laneNow(page), 0, `${engine}: 60msの 連続タップ 2回で 2レーン`);
        await touch(page, 'pointerdown', b.x + b.width * 0.8, b.y + 50, 5);
        await page.clock.runFor(30);
        await touch(page, 'pointerdown', b.x + b.width * 0.85, b.y + 60, 6);
        await touch(page, 'pointerup', b.x + b.width * 0.8, b.y + 50, 5); await touch(page, 'pointerup', b.x + b.width * 0.85, b.y + 60, 6);
        await page.clock.runFor(400);
        assert.equal(await laneNow(page), 2, `${engine}: 1本目を はなす前の 2本目も はいる`);
        // はしで 止まる(こえて 押しても こわれない)
        await tapHalf(page, 1); await page.clock.runFor(300);
        assert.equal(await laneNow(page), 2, 'clamped at the right edge');
        // しるしが 描かれている
        await page.clock.runFor(3000);
        const marks = await page.evaluate(() => window.__marks);
        assert.ok(marks.good > 0 && marks.bad > 0, `${engine}: 取る物/よける物の しるし ${JSON.stringify(marks)}`);
        if (shots) { fs.mkdirSync(shots, {recursive: true}); await page.screenshot({path: path.join(shots, `road-city-${engine}.png`)}); }
        // さいごまで 遊べる(ランダムに 左右を タップ)
        for (let i = 0; i < 40 && !(await page.evaluate(() => window.rQA.scores.length)); i++) { await tapHalf(page, i % 3 ? 1 : -1); await page.clock.runFor(500); }
        for (let i = 0; i < 10 && !(await page.evaluate(() => window.rQA.scores.length)); i++) await page.clock.runFor(1000);
        const score = await page.evaluate(() => window.rQA.scores[0]);
        assert.ok(score >= 8 && score <= 100, `${engine}: score ${score}`);
        assert.deepEqual(errors, [], 'no page errors');
        report.push({engine, game: 'road-city', score, padHeight: Math.round(b.height), padWidth: Math.round(b.width)});
        await ctx.close();

        // 2) マウス(PC)
        ({ctx, page, errors} = await openPage(browser, engine, true));
        await start(page, 'road-themed', 3);
        await page.clock.runFor(300);
        await tapHalf(page, -1, 1, {mouse: true}); await page.clock.runFor(400);
        assert.equal(await laneNow(page), 0, `${engine}: マウスで 左`);
        await tapHalf(page, 1, 1, {mouse: true}); await tapHalf(page, 1, 1, {mouse: true}); await page.clock.runFor(400);
        assert.equal(await laneNow(page), 2, `${engine}: マウスで 右へ2回`);
        await page.keyboard.press('ArrowLeft'); await page.clock.runFor(400);
        assert.equal(await laneNow(page), 1, `${engine}: やじるしキー`);
        assert.deepEqual(errors, []);
        await ctx.close();

        // 3) hold パッド(10本): 置いた だけで 向きが はいる
        const HOLD = ['bowling-3d', 'downhill-snow', 'race-3d', 'street-fight', 'grand-prix-3d', 'jump-quest', 'baseball-batting', 'tennis-rally', 'lunar-lander', 'beach-volley'];
        ({ctx, page, errors} = await openPage(browser, engine));
        for (const id of HOLD) {
          await start(page, id, 5);
          const ok = await page.locator('#minigameOverlay .mg-pad.mg-pad-halves-hold').count();
          assert.equal(ok, 1, id + ': hold halves pad');
          const pb = await padBox(page);
          assert.ok(pb.height >= 80, `${id}: pad height ${pb.height}`);
          const lx = pb.x + pb.width * 0.2, rx = pb.x + pb.width * 0.8, y = pb.y + pb.height / 2;
          const dir = () => page.evaluate(() => document.querySelector('#minigameOverlay .mg-pad').dataset.dir || '');
          await touch(page, 'pointerdown', lx, y); await page.clock.runFor(200);
          assert.equal(await dir(), 'left', id + ': 置くだけで 左');
          await touch(page, 'pointermove', rx, y); await page.clock.runFor(100);
          assert.equal(await dir(), 'right', id + ': すべらせて 右');
          await touch(page, 'pointerup', rx, y); await page.clock.runFor(100);
          assert.equal(await dir(), '', id + ': はなすと 止まる');
          if (shots) await page.screenshot({path: path.join(shots, `${id}-${engine}.png`)});
          await page.evaluate(() => window.rQA.retire()); await page.clock.runFor(800);
          report.push({engine, game: id, pad: Math.round(pb.width) + 'x' + Math.round(pb.height)});
        }
        assert.deepEqual(errors, [], 'no page errors in hold games');
        await ctx.close();
      } finally { await browser.close(); }
    }
    console.log(JSON.stringify(report, null, 1));
    console.log('road-run quality browser: ok');
  } finally { server.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
