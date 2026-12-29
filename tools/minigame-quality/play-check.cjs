#!/usr/bin/env node
// ミニゲームを 本物の ページで「はじめる → 遊ぶ(自動操作) → おわる → 点数 → 報酬」まで 通して たしかめる。
// 品質基準 Q-RG-6。本番(GitHub Pages)の 確認にも 使う:
//   node tools/minigame-quality/play-check.cjs --games fruit-slice,quick:eat            … この リポジトリの ファイルで
//   node tools/minigame-quality/play-check.cjs --base https://naoto214.github.io/naotocchi/ --games …  … 本番で
//   [--engines chromium,webkit] [--shots DIR] [--shot-every N] [--scale 2] [--json FILE] [--assets] [--game-limit MS]
// --assets: index.html の ?v= 版が、配信されている ファイルの 中身(sha256 の 先頭12けた)と 一致するかも たしかめる
//   (キャッシュ・読みこみ版の ずれが ないこと。--games '' で 版の 確認だけ)
// しくみ: ページの script.js を 読みこむ ときに、さいごへ 小さな 確認用の 入口(window.mqa)を 足す
// (本番の ファイルは かえない。足すのは 状態を 読む・「あそぶ」と おなじ 入口 tryStartPlay を よぶ だけ)。
// 操作は 本物の PointerEvent(touch)を 画面の 座標へ 送る。ゲームの 中身(当たり判定・点数)には さわらない。
// 記録は「自動操作での確認」。スマートフォン実機・本人の プレイとは 別に 台帳へ 書く。
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const playwright = require('playwright');
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const root = path.resolve(__dirname, '..', '..');
const base = arg('--base', null);
const engines = arg('--engines', 'chromium').split(',');
const shots = arg('--shots', null);
const jsonOut = arg('--json', null);
const games = arg('--games', 'fruit-slice').split(',').filter(Boolean);
const scale = Number(arg('--scale', 1)); // スクリーンショットを 目で 見る ときは 2
const checkAssets = process.argv.includes('--assets');
const shotEvery = Number(arg('--shot-every', 0)); // 0 = 12回目の 操作の あとに 1まいだけ

const HOOK = `
  window.mqa = {
    prep() {
      // たまごの ままだと ゲームが はじまらない。種類も きめて、ゲーム内の キャラ(イラスト)が 本物の すがたで 出るように する
      if (state.stage === STAGE.EGG) { state.stage = STAGE.GROWING; }
      if (!state.speciesLine || !SPECIES[state.speciesLine]) state.speciesLine = Object.keys(SPECIES)[0];
      Object.assign(state, {isSleeping: false, isSick: false, energy: 100, health: 100, hunger: 80, transformMeter: 0, transformOptions: null});
      state.lifetime.minigameDifficulty = 'normal';
      try { hideMinigameResultToast(); } catch (e) {} try { closeAllMenuOverlays(); } catch (e) {} try { closeIndividualityDialog(); } catch (e) {}
    },
    snap(id) {
      const q = state.lifetime.quick || {};
      return {money: state.lifetime.money, played: state.lifetime.minigamesPlayed, record: (state.lifetime.minigameRecords || {})[id] || null,
        single: q.single && q.single[id] ? {...q.single[id]} : null, active: !!gameActive, equipped: state.lifetime.equippedItemId || null};
    },
    play(id) { const g = buildMinigamePool().find((x) => x.id === id); return g ? tryStartPlay(g) : 'missing'; },
    quick(id) { const g = quickSoloRun(id); return g ? tryStartPlay(g) : 'missing'; },
    active: () => !!gameActive,
  };
})();`;

function staticServer() {
  const mime = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg'};
  return http.createServer((req, res) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/\/$/, '/index.html'));
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry: false})?.isFile()) return res.writeHead(404).end();
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
}

// ゲームごとの 自動操作(上手さは 問わない。はじめから おわりまで 本物の 入力で 通す)
const DRIVERS = {
  swipe: async (io, k) => { const c = await io.canvas(); if (!c) return; const y = c.y + c.height * (0.3 + 0.4 * ((k * 37) % 10) / 10); await io.drag(c.x + 10, y, c.x + c.width - 10, y - 30, 6); },
  tap: async (io, k) => { const c = await io.canvas(); if (!c) return; await io.tap(c.x + c.width * (0.15 + 0.7 * ((k * 53) % 17) / 17), c.y + c.height * (0.3 + 0.6 * ((k * 29) % 13) / 13)); },
  halvesTap: async (io, k) => { const p = await io.pad(); if (!p) return; await io.tap(p.x + p.width * (k % 2 ? 0.8 : 0.2), p.y + p.height / 2); },
  hold: async (io, k) => { const p = await io.pad(); if (!p) return; const x = p.x + p.width * (k % 2 ? 0.8 : 0.2), y = p.y + p.height / 2; await io.touch('pointerdown', x, y); await io.wait(300); await io.touch('pointerup', x, y); const j = await io.button('[data-key="action"]'); if (j && k % 3 === 0) await io.tap(j.x + j.width / 2, j.y + j.height / 2); },
  // ボウリング: ボールから 上へ はらう(ときどき 立ち位置も うごかす)
  bowl: async (io, k) => { const c = await io.canvas(); if (!c) return; const x = c.x + c.width * (0.45 + 0.1 * ((k * 7) % 3 - 1)); await io.drag(x, c.y + c.height * 0.9, x + (k % 3 - 1) * 12, c.y + c.height * 0.35, 6); await io.wait(1500); },
  // ゆきだるま(stack-snowman): 雪の 野原を 草かりの ように 行き来して 雪玉を ころがし、ときどき「のせる!」
  roll: async (io, k) => { const c = await io.canvas(); if (!c) return; const row = k % 6, y = c.y + c.height * (0.06 + row * 0.11), a = row % 2 ? 0.9 : 0.1, x0 = c.x + c.width * a, x1 = c.x + c.width * (1 - a); await io.touch('pointerdown', x0, y); for (let i = 1; i <= 12; i++) { await io.wait(90); await io.touch('pointermove', x0 + (x1 - x0) * i / 12, y); } await io.touch('pointerup', x1, y); const j = await io.button('[data-key="action"]'); if (j && k % 3 === 2) await io.tap(j.x + j.width / 2, j.y + j.height / 2); },
  quick: async (io, k) => { const c = await io.canvas(); if (!c) return; const x = c.x + c.width * (0.2 + 0.6 * ((k * 41) % 11) / 11), y = c.y + c.height * (0.25 + 0.6 * ((k * 23) % 7) / 7); if (k % 3 === 2) await io.drag(x, y, c.x + c.width / 2, c.y + c.height * 0.25, 4); else await io.tap(x, y); },
};
const DRIVER_OF = {'fruit-slice': 'swipe', 'sushi-belt': 'tap', 'space-gunner-3d': 'tap', 'bowling-3d': 'bowl', 'stack-snowman': 'roll'};
// 押している間 動く 左右2分割パッド(hold)の ゲーム
for (const id of ['downhill-snow', 'race-3d', 'street-fight', 'grand-prix-3d', 'jump-quest', 'baseball-batting', 'tennis-rally', 'lunar-lander', 'beach-volley']) DRIVER_OF[id] = 'hold';
const driverOf = (id) => (id.startsWith('quick:') ? 'quick' : DRIVER_OF[id] || (/^(road-|p3-)/.test(id) ? 'halvesTap' : 'tap'));

// 1本が とまったら(WebKit の ダウンヒルスノーで 2回 あった)、のこりが ぜんぶ まちぼうけに ならない ように
// 1本 GAME_LIMIT_MS で うちきり、その ときの 画面を のこして 1回 やりなおす
const GAME_LIMIT_MS = Number(arg('--game-limit', 180000));
let live = null;
async function checkOne(browser, url, id, engine) {
  const quick = id.startsWith('quick:'), gid = quick ? id.slice(6) : id;
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: engine !== 'firefox', deviceScaleFactor: scale});
  live = {ctx, id, engine};
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/\/script\.js(\?|$)/, async (route) => {
    const res = await route.fetch(); const body = await res.text();
    await route.fulfill({response: res, body: body.replace(/\}\)\(\);\s*$/, HOOK), headers: {...res.headers(), 'content-type': 'text/javascript'}});
  });
  await page.addInitScript(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; });
  await page.clock.install();
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'meguru3d=0');
  await page.clock.runFor(2000);
  await page.waitForFunction(() => window.mqa, null, {timeout: 20000});
  // ない 要素を まつと(30秒)その あいだも 時計が すすむ。あるときだけ 位置を とる
  const box = async (sel) => { const l = page.locator(sel).first(); return (await l.count()) ? l.boundingBox().catch(() => null) : null; };
  const io = {
    canvas: () => box('#minigameOverlay canvas.mg-canvas, #minigameOverlay canvas'),
    pad: () => box('#minigameOverlay .mg-pad'),
    button: (sel) => box('#minigameOverlay ' + sel),
    wait: (ms) => page.clock.runFor(ms),
    touch: (type, x, y, idp = 1) => page.evaluate(([type, x, y, idp]) => { const t = document.elementFromPoint(x, y) || document.body; t.dispatchEvent(new PointerEvent(type, {pointerId: idp, bubbles: true, cancelable: true, clientX: x, clientY: y, pointerType: 'touch', isPrimary: true})); }, [type, x, y, idp]),
    async tap(x, y) { await io.touch('pointerdown', x, y); await page.clock.runFor(40); await io.touch('pointerup', x, y); },
    async drag(x0, y0, x1, y1, n) { await io.touch('pointerdown', x0, y0); for (let i = 1; i <= n; i++) { await page.clock.runFor(16); await io.touch('pointermove', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); } await io.touch('pointerup', x1, y1); },
  };
  await page.evaluate(() => window.mqa.prep());
  const before = await page.evaluate((k) => window.mqa.snap(k), gid);
  const started = await page.evaluate(([q, k]) => (q ? window.mqa.quick(k) : window.mqa.play(k)), [quick, gid]);
  await page.clock.runFor(600);
  const intro = await box('#mgIntroStart');
  if (intro && shots) await page.screenshot({path: path.join(shots, `${engine}-${id.replace(':', '_')}-intro.png`)});
  if (intro) await io.tap(intro.x + intro.width / 2, intro.y + intro.height / 2);
  const drive = DRIVERS[driverOf(id)];
  let k = 0, shot = false; const t0 = Date.now();
  while (await page.evaluate(() => window.mqa.active()) && k < 1200) {
    await drive(io, k++); await page.clock.runFor(quick ? 260 : 380);
    if (shots && (shotEvery ? k % shotEvery === 0 : !shot && k === 12)) { shot = true; await page.screenshot({path: path.join(shots, `${engine}-${id.replace(':', '_')}-play${shotEvery ? '-' + k : ''}.png`)}); }
  }
  await page.clock.runFor(1500);
  if (shots) await page.screenshot({path: path.join(shots, `${engine}-${id.replace(':', '_')}-result.png`)});
  const after = await page.evaluate((k) => window.mqa.snap(k), gid);
  await ctx.close();
  const out = {id, engine, started, ended: !after.active, errors, inputs: k, wallMs: Date.now() - t0, before, after, problems: []};
  if (started !== true) out.problems.push('did not start: ' + started);
  if (after.active) out.problems.push('still running after ' + k + ' inputs');
  if (errors.length) out.problems.push('page errors: ' + errors.join(' | '));
  if (quick) {
    const runs = (s) => (s ? s.runs : 0);
    if (runs(after.single) !== runs(before.single) + 1) out.problems.push('quick solo record not updated');
    if (after.money !== before.money) out.problems.push('quick solo should pay no coins');
    out.score = after.single ? after.single.last ?? after.single.best : null;
  } else {
    const sc = after.record && after.record.last;
    out.score = sc;
    if (!(sc >= 0 && sc <= 100)) out.problems.push('no score recorded');
    if (after.played !== before.played + 1) out.problems.push('minigamesPlayed not +1');
    const expect = sc >= 70 ? 60 : sc >= 30 ? 30 : 0;
    out.coins = after.money - before.money;
    if (!after.equipped && out.coins !== expect) out.problems.push(`coins ${out.coins} for score ${sc}, expected ${expect}`);
  }
  return out;
}

// index.html が 読む ?v= つきの ファイルを すべて 取りに いき、版と 中身を くらべる(Q-RG-6)
async function assetCheck(browser, url) {
  const ctx = await browser.newContext(), req = ctx.request, bust = () => 'nc=' + Date.now() + Math.random().toString(36).slice(2);
  try {
    const html = await (await req.get(url + 'index.html?' + bust())).text();
    const refs = [...new Set([...html.matchAll(/(?:src|href)="([^"?#]+)\?v=([0-9a-f]{12})"/g)].map((m) => m[1] + '|' + m[2]))];
    const problems = [];
    for (const ref of refs) {
      const [file, token] = ref.split('|');
      const res = await req.get(url + file + '?v=' + token + '&' + bust());
      const hash = require('node:crypto').createHash('sha256').update(await res.body()).digest('hex').slice(0, 12);
      if (!res.ok() || hash !== token) problems.push(`${file}: v=${token} but served ${res.status()} ${hash}`);
    }
    return {id: 'assets', engine: 'request', inputs: refs.length, problems};
  } finally { await ctx.close(); }
}

(async () => {
  if (shots) fs.mkdirSync(shots, {recursive: true});
  let server = null, url = base;
  if (!url) { server = staticServer(); await new Promise((r) => server.listen(0, '127.0.0.1', r)); url = 'http://127.0.0.1:' + server.address().port + '/'; }
  const results = [];
  try {
    if (checkAssets) { const b = await playwright.chromium.launch(); try { const r = await assetCheck(b, url); results.push(r); console.log(`${r.problems.length ? 'NG' : 'ok'} assets ${r.inputs} files${r.problems.length ? ' :: ' + r.problems.join('; ') : ' match their ?v= tokens'}`); } finally { await b.close(); } }
    for (const engine of engines) {
      const browser = await playwright[engine].launch();
      const attempt = async (id) => {
        let timer;
        const limit = new Promise((_, no) => { timer = setTimeout(async () => {
          const cur = live;
          if (cur && shots) { const pg = cur.ctx.pages()[0]; if (pg) await Promise.race([pg.screenshot({path: path.join(shots, `${engine}-${id.replace(':', '_')}-stuck.png`)}).catch(() => {}), new Promise((r) => setTimeout(r, 10000))]); }
          if (cur) cur.ctx.close().catch(() => {});
          no(new Error(`timed out after ${GAME_LIMIT_MS / 1000}s`));
        }, GAME_LIMIT_MS); });
        try { return await Promise.race([checkOne(browser, url, id, engine), limit]); } catch (e) { return {id, engine, problems: ['exception: ' + String(e.message).split('\n')[0]]}; } finally { clearTimeout(timer); }
      };
      try { for (const id of games) { let r = await attempt(id); if (r.problems.some((p) => p.startsWith('exception'))) { const first = r.problems[0]; r = await attempt(id); r.retried = first; console.log(`  (retry ${id} after ${first})`); } results.push(r); console.log(`${r.problems.length ? 'NG' : 'ok'} ${engine} ${id} score=${r.score} coins=${r.coins ?? '-'} inputs=${r.inputs}${r.problems.length ? ' :: ' + r.problems.join('; ') : ''}`); } }
      finally { await browser.close(); }
    }
  } finally { if (server) server.close(); }
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({base: url, at: new Date().toISOString(), results}, null, 1));
  process.exit(results.some((r) => r.problems.length) ? 1 : 0);
})();
