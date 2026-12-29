// ミニゲーム共通品質基準(docs/minigame-quality/STANDARDS.md)の 回帰テスト。
// 基準を 足したら ここにも 番人を 足す。DOM と 時計・canvas は ハーネスの 代用品(実機の 指の 証拠は
// tests/road-run-quality-browser.cjs)。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {harness} = require('./helpers/runtime-harness.cjs');

const RECT = () => ({left: 0, top: 0, right: 300, bottom: 100, width: 300, height: 100, x: 0, y: 0});
function halvesPad(h, opts) {
  const host = h.document.createElement('div');
  const pad = h.api.createTouchPad(host, Object.assign({mode: 'halves'}, opts));
  pad.el.getBoundingClientRect = RECT;
  return pad;
}
const down = (h, pad, x, id = 1) => h.dispatch(pad.el, 'pointerdown', {pointerId: id, clientX: x, clientY: 50});
const move = (h, pad, x, id = 1) => h.dispatch(pad.el, 'pointermove', {pointerId: id, clientX: x, clientY: 50});
const up = (h, pad, x, id = 1) => h.dispatch(pad.el, 'pointerup', {pointerId: id, clientX: x, clientY: 50});

test('Q-IN-1 halves pad: one touch on a half is one lane, without moving the finger or waiting for release', () => {
  const h = harness();
  const steps = [];
  const pad = halvesPad(h, {onStep: (dx) => steps.push(dx)});
  down(h, pad, 40);
  assert.deepEqual(steps, [-1], 'left half fires on pointerdown');
  down(h, pad, 260, 2); // 1本目を はなす前の 2本目
  assert.deepEqual(steps, [-1, 1], 'a second finger before the first lifts still counts');
  up(h, pad, 40); up(h, pad, 260, 2);
  assert.deepEqual(steps, [-1, 1], 'release adds nothing');
  for (let i = 0; i < 6; i++) { h.advance(30); down(h, pad, i % 2 ? 290 : 10, 3); up(h, pad, i % 2 ? 290 : 10, 3); }
  assert.deepEqual(steps.slice(2), [-1, 1, -1, 1, -1, 1], 'rapid alternating taps (30ms) each count once');
  // 真ん中の すぐ 左右も はんぶんで きまる(デッドゾーンなし)
  steps.length = 0; down(h, pad, 149); up(h, pad, 149); down(h, pad, 151); up(h, pad, 151);
  assert.deepEqual(steps, [-1, 1]);
  // PC の やじるしキーは 実ブラウザで 確認(tests/road-run-quality-browser.cjs。ハーネスの DOM は data-key を 読めない)
  pad.destroy();
});

test('Q-IN-1 halves pad (hold): placing a finger steers at once, sliding switches, lifting stops, newest finger wins', () => {
  const h = harness();
  const v = [];
  const pad = halvesPad(h, {hold: true, onVector: (x) => v.push(x)});
  down(h, pad, 30);
  assert.deepEqual(v, [-1], 'steers left without any movement');
  assert.equal(pad.held.left, true);
  h.advance(500);
  assert.equal(pad.held.left, true, 'keeps steering while the finger rests');
  move(h, pad, 250);
  assert.deepEqual(v, [-1, 1], 'sliding to the other half switches');
  up(h, pad, 250);
  assert.deepEqual(v, [-1, 1, 0], 'lifting stops');
  down(h, pad, 30, 1); down(h, pad, 270, 2);
  assert.equal(v[v.length - 1], 1, 'the newest finger wins');
  up(h, pad, 270, 2);
  assert.equal(v[v.length - 1], -1, 'the remaining finger takes over');
  up(h, pad, 30, 1);
  assert.equal(v[v.length - 1], 0);
  pad.destroy();
});

test('Q-IN-1 no left/right game still needs a swipe on the pad to steer', () => {
  const src = fs.readFileSync('games.js', 'utf8');
  // 押しているだけで 左右に 動く ゲームは mode:'halves'(hold:true)。なぞらないと 動かない 'vector' + axis:'x' に もどさない
  assert.doesNotMatch(src, /mgPad\(container, \{ mode: 'vector', axis: 'x'/);
  // ロードラン(と 同じ 本体の 5本)は 1タップで 1レーン
  assert.match(src, /function makeRoadGame[\s\S]{0,4000}mgPad\(container, \{ mode: 'halves', onStep/);
  // 説明文に「なぞって」左右の 案内が のこっていない(halves の ゲーム)
  for (const m of src.matchAll(/mode: 'halves'/g)) {
    const before = src.slice(Math.max(0, m.index - 1600), m.index);
    const hint = before.slice(before.lastIndexOf('class="mg-hint"'));
    assert.doesNotMatch(hint, /パッドを左右になぞ/, 'hint still says swipe: ' + hint.slice(0, 60));
  }
});

// --- ロードラン(レーンラッシュ 本体) ---
function fakeCtx(log) {
  const grad = {addColorStop() {}};
  return new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => grad;
      if (k === 'measureText') return () => ({width: 0});
      return (...a) => { log.push({op: k, a, stroke: t.strokeStyle, fill: t.fillStyle, font: t.font}); };
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
function playRoad(id, seed, {lanes = () => null, limit = 30000, onFrame} = {}) {
  const log = [];
  const h = harness({seed, canvasContext: fakeCtx(log)});
  const game = h.api.games.find((g) => g.id === id);
  let score = null;
  h.api.startMinigame({id: game.id, start(c, done) { game.start(c, (s) => { score = s; done(s); }); }});
  const view = h.get('minigameOverlay'), canvas = view.querySelector('#lrCanvas');
  let t = 0, cur = 1;
  while (score === null && t < limit) {
    log.length = 0; h.advance(16); t += 16;
    if (onFrame) onFrame(t, log);
    const want = lanes(t);
    if (want !== null && want !== cur) { h.dispatch(canvas, 'pointerdown', {pointerId: 1, clientX: [50, 150, 250][want], clientY: 150}); cur = want; }
  }
  return {score, t, view};
}
const ROADS = ['road-themed', 'road-city', 'road-jungle', 'road-desert', 'p3-drive', 'p3-space'];

test('Q-VI-1 every lane-rush item carries a shape mark: round ring for good, spiky ring for bad; a legend shows at the start', () => {
  for (const id of ROADS) {
    let good = 0, bad = 0, legendAt = null, legendLast = 0;
    const r = playRoad(id, 4, {limit: 9000, onFrame: (t, log) => {
      if (log.some((e) => e.op === 'fillText' && e.a[0] === 'よける')) { legendAt ??= t; legendLast = t; }
      for (const e of log) if (e.op === 'stroke') { if (e.stroke === '#1f9d55') good++; else if (e.stroke === '#e8262b') bad++; }
    }});
    assert.ok(good > 0 && bad > 0, `${id}: marks good ${good} bad ${bad}`);
    assert.ok(legendAt !== null && legendAt < 200, id + ': legend from the first frame');
    assert.ok(legendLast >= 3000 && legendLast < 4600, id + ': legend stays about 3.5s then goes, ' + legendLast);
    assert.equal(r.view.querySelector('.mg-pad-halves') ? 1 : 0, 1, id + ': halves pad');
  }
});

test('Q-SC-1 lane-rush score: idle play scores low, steady play scores well, always 8..100', () => {
  const idle = [1, 2, 3].map((s) => playRoad('road-themed', s).score);
  for (const s of idle) assert.ok(s >= 8 && s <= 40, 'idle ' + idle);
  const busy = [1, 2, 3].map((s) => playRoad('road-city', s, {lanes: (t) => [1, 0, 1, 2][Math.floor(t / 700) % 4]}).score);
  for (const s of busy) assert.ok(s >= 8 && s <= 100, 'busy ' + busy);
});

test('Q-DF-1 lane-rush pace: slow at first, faster later, and it never puts two bad items on one row', () => {
  const src = fs.readFileSync('games.js', 'utf8');
  const body = src.slice(src.indexOf('function makeRoadGame'), src.indexOf('const ROAD_GAME_VARIANTS'));
  assert.match(body, /START_SPEED = SEG_LEN \* 15/, 'start speed');
  assert.match(body, /GAP_START = 1\.15/, 'first gap 1.15s');
  assert.match(body, /placeItem\(z, other, !isBad\)/, 'a pair is always one good and one bad');
});

// --- 第2弾(2026-12-14): しるしの 水平展開・難易度曲線 ---
const GOOD = '#1f9d55', BAD = '#e8262b';
// ふつうの ミニゲームを ハーネスで うごかし、毎フレームの 描画ログを onFrame に わたす
function playGame(id, seed, {limit = 30000, onFrame} = {}) {
  const log = [];
  const h = harness({seed, canvasContext: fakeCtx(log)});
  const game = h.api.games.find((g) => g.id === id);
  assert.ok(game, id);
  let score = null;
  h.api.startMinigame({id: game.id, start(c, done) { game.start(c, (s) => { score = s; done(s); }); }});
  let t = 0;
  while (score === null && t < limit) { log.length = 0; h.advance(16); t += 16; if (onFrame) onFrame(t, log, h); }
  return {score, t, h};
}
const texts = (log, ch) => log.filter((e) => e.op === 'fillText' && e.a[0] === ch).length;
const strokes = (log, color) => log.filter((e) => e.op === 'stroke' && e.stroke === color).length;

test('Q-VI-1 fruit slice: every bomb on screen wears the spiky red ring, and none come right at the start', () => {
  let bombFrames = 0, markedFrames = 0, firstBomb = null, fruitEarly = 0;
  const r = playGame('fruit-slice', 7, {onFrame: (t, log) => {
    const bombs = texts(log, '💣');
    if (bombs) { bombFrames++; firstBomb ??= t; if (strokes(log, BAD) >= bombs) markedFrames++; }
    if (t < 4000) fruitEarly += ['🍎', '🍊', '🍉', '🍌', '🍓', '🥝', '🍍'].reduce((n, ch) => n + texts(log, ch), 0);
  }});
  assert.ok(bombFrames > 20, 'bombs appear later on: ' + bombFrames);
  assert.equal(markedFrames, bombFrames, 'each drawn bomb has a red spiky ring');
  assert.ok(firstBomb > 1500, 'no bomb right at the start: ' + firstBomb);
  assert.ok(fruitEarly > 0, 'fruit still flies at the start');
  assert.ok(r.score >= 10 && r.score <= 100);
  const src = fs.readFileSync('games.js', 'utf8');
  assert.doesNotMatch(src, /rgba\(255,80,80,\$\{0\.4 \+ 0\.3 \* Math\.sin\(now \/ 100\)\}\)/, 'the old tiny red dot is gone');
});

test('Q-DF-1 fruit slice and space gunner start calmer and build up over the round', () => {
  const src = fs.readFileSync('games.js', 'utf8');
  const fs1 = src.slice(src.indexOf('function makeFruitSliceGame'), src.indexOf('const FRUIT_SLICE_VARIANTS'));
  assert.match(fs1, /lerp\(1\.35, 0\.92, progress\(\)\)/, 'spawn gap shrinks from 1.35x to 0.92x');
  assert.match(fs1, /pr > 0\.04 && Math\.random\(\) < lerp\(0\.12, 0\.2, difficulty\) \* lerp\(1\.1, 1\.2, pr\)/, 'bombs keep their share so mindless swiping does not pay');
  const sg = src.slice(src.indexOf('function makeSpaceGunnerGame'), src.indexOf('const SPACE_GUNNER_VARIANTS'));
  assert.match(sg, /SPAWN_MS \* lerp\(1\.55, 0\.9, pr\)/, 'enemy gap shrinks over the round');
  assert.match(sg, /lerp\(3, 6, Math\.min\(1, pr \* 1\.5\)\)/, 'at most 3 enemies at first');
  assert.match(sg, /-APPROACH \* lerp\(0\.7, 1\.08, pr\)/, 'enemies close in slower at first');
});

test('Q-VI-1 sushi belt: wasabi wears the spiky ring and plates on the order glow gold', () => {
  let wasabi = 0, wasabiMarked = 0, wanted = 0;
  playGame('sushi-belt', 3, {limit: 20000, onFrame: (t, log) => {
    const w = texts(log, '🌶'); if (w) { wasabi++; if (strokes(log, BAD) >= w) wasabiMarked++; }
    if (strokes(log, '#e0a100')) wanted++;
  }});
  assert.ok(wasabi > 0, 'wasabi appears');
  assert.equal(wasabiMarked, wasabi, 'each wasabi is marked');
  assert.ok(wanted > 100, 'ordered plates are highlighted: ' + wanted);
});

test('Q-VI-2 downhill: obstacles on the course carry the spiky ring, scenery trees do not', () => {
  let marked = 0;
  playGame('downhill-snow', 5, {limit: 26000, onFrame: (t, log) => { if (strokes(log, BAD)) marked++; }});
  assert.ok(marked > 50, 'course obstacles are marked: ' + marked);
});

test('Q-VI-1 Quick: food/coins/moles use the same good/bad marks as the normal games', () => {
  const h = harness();
  const make = (id, feint = true) => {
    const def = h.api.QUICK_GAMES.find((g) => g.id === id);
    return def.create({W: 300, H: 300, level: 4, speed: 1, extra: 1, feint, win() {}, lose() {}});
  };
  const drawLog = (game) => { const log = []; game.draw(fakeCtx(log)); return log; };
  // たべろ: 食べもの 1こに ＋の 輪、ほかは トゲトゲ
  for (let i = 0; i < 5; i++) {
    const log = drawLog(make('eat'));
    assert.equal(strokes(log, GOOD) >= 1, true, 'eat good');
    assert.ok(strokes(log, BAD) >= 2, 'eat bad items marked');
  }
  // あつめろ: おちてくる 💩は かならず トゲトゲ
  for (let s = 0; s < 6; s++) {
    const g = make('coins'); let poop = 0, ok = 0;
    for (let k = 0; k < 240; k++) { g.update(1 / 60); const log = drawLog(g); const p = texts(log, '💩'); if (p) { poop++; if (strokes(log, BAD) >= p) ok++; } }
    assert.equal(ok, poop, 'every falling 💩 is marked');
  }
  // でたらたたけ: 🌷は トゲトゲ、💩は ＋の 輪
  let tulip = 0, tulipOk = 0, poop = 0, poopOk = 0;
  for (let s = 0; s < 20; s++) {
    const g = make('mole');
    for (let k = 0; k < 250; k++) { g.update(1 / 60); const log = drawLog(g); if (texts(log, '🌷')) { tulip++; if (strokes(log, BAD)) tulipOk++; } if (texts(log, '💩')) { poop++; if (strokes(log, GOOD)) poopOk++; } }
  }
  assert.ok(tulip > 0 && poop > 0);
  assert.equal(tulipOk, tulip); assert.equal(poopOk, poop);
  // つめろ: 💩は トゲトゲ
  const bento = drawLog(make('bento'));
  assert.ok(texts(bento, '💩') && strokes(bento, BAD) >= 1);
});

// --- 第3弾(2026-12-16): オーナー指摘 ---
test('Q-DF-1 lane-rush late pace: the road family speeds up in the second half only, the meteor road keeps its reading time', () => {
  const src = fs.readFileSync('games.js', 'utf8');
  const body = src.slice(src.indexOf('function makeRoadGame'), src.indexOf('const ROAD_GAME_VARIANTS'));
  assert.match(body, /MAX_SPEED = SEG_LEN \* \(METEOR \? lerp\(23, 28, difficulty\) : lerp\(26, 31, difficulty\)\), SPEED_CURVE = METEOR \? 1 : 1\.3/);
  assert.match(body, /lerp\(START_SPEED, MAX_SPEED, Math\.pow\(pr, SPEED_CURVE\)\)/);
  // 前半は これまでと ほぼ 同じ(なれる 時間)、さいごは 速い
  const old = (pr) => 15 + (23 - 15) * pr, now = (pr) => 15 + (26 - 15) * Math.pow(pr, 1.3);
  assert.ok(Math.abs(now(0.4) - old(0.4)) < 0.6, 'early pace barely changes');
  assert.ok(now(1) - old(1) >= 3, 'late pace is faster');
});

test('Q-FN-5 lane rush: boost and jump pads sit on the road between rows, work when crossed, and the pet talks from the sky corner', () => {
  const BOOST = 'rgba(255,140,40,.92)', JUMP = 'rgba(70,190,110,.92)';
  const src = fs.readFileSync('games.js', 'utf8'), body = src.slice(src.indexOf('function makeRoadGame'), src.indexOf('const ROAD_GAME_VARIANTS'));
  const lines = (kind) => body.match(new RegExp(kind + ": \\[([^\\]]*)\\]"))[1].match(/'([^']*)'/g).map((q) => q.slice(1, -1));
  const BOOSTED = new Set([...lines('boost')]), JUMPED = new Set([...lines('jump')]), TALK = new Set();
  for (const k of ['start', 'get', 'hit', 'boost', 'smash', 'jump', 'dodge', 'introBoost', 'introJump', 'fast', 'last']) for (const l of lines(k)) TALK.add(l);
  let boosts = 0, jumps = 0;
  for (const id of ROADS) for (const seed of [1, 2, 3]) {
    let padFrames = 0, kinds = new Set(), talkY = [], said = new Set();
    const r = playRoad(id, seed, {lanes: (t) => [1, 0, 1, 2][Math.floor(t / (450 + seed * 70)) % 4], onFrame: (t, log) => {
      if (log.some((e) => e.op === 'fill' && (e.fill === BOOST || e.fill === JUMP))) padFrames++;
      for (const e of log) if (e.op === 'fill' && e.fill === BOOST) kinds.add('boost'); else if (e.op === 'fill' && e.fill === JUMP) kinds.add('jump');
      for (const e of log) if (e.op === 'fillText' && TALK.has(e.a[0])) { said.add(e.a[0]); talkY.push(e.a[2]); }
    }});
    assert.ok(r.score >= 8 && r.score <= 100, `${id}: score ${r.score}`);
    if (id === 'p3-space') { assert.equal(padFrames, 0, 'no pads on the meteor flight'); continue; }
    assert.ok(padFrames > 60 && kinds.size === 2, `${id} seed ${seed}: both pads show up (${padFrames} frames, ${[...kinds]})`);
    assert.ok(said.has('しゅっぱつしんこう〜!'), `${id}: the pet greets at the start`);
    // ふきだしは 左上の 空(見本の 下・地平線より 上)だけ
    assert.ok(talkY.every((y) => y > 36 && y < 70), `${id}: talk stays in the top corner ${Math.min(...talkY)}..${Math.max(...talkY)}`);
    if ([...said].some((l) => BOOSTED.has(l))) boosts++;
    if ([...said].some((l) => JUMPED.has(l))) jumps++;
  }
  assert.ok(boosts >= 3 && jumps >= 3, `crossing a pad boosts or jumps (boost ${boosts}, jump ${jumps} of 15 runs)`);
  // パッドは 列と 列の まんなか、ブーストの 間は ぶつかっても へらない、ジャンプの 間は とびこえる
  assert.match(body, /placePad\(nextSpawnZ - gap \/ 2\)/);
  assert.match(body, /it\.bad && jumpT > 0\) talkSay\('dodge'/);
  assert.match(body, /it\.bad && boostT > 0\) \{ sfx\('coin'\); it\.got = true;/);
  assert.match(body, /const PADS = !METEOR/);
  // ことばえらびで 乱数を つかわない
  assert.doesNotMatch(body.slice(body.indexOf('const talk ='), body.indexOf('function drawPad')), /Math\.random/);
});

test('Q-FN-4 stack tower: the pet rides a flying car beside the tower, climbs with it and cheers', () => {
  // ことばは ソースの 文字列から あつめる(\\n は ふきだしの 改行)。1行は 10文字まで = タワーに かぶらない はば
  const src0 = fs.readFileSync('games.js', 'utf8'), body0 = src0.slice(src0.indexOf('function makeStackGame'), src0.indexOf('const STACK_THEMES'));
  const rows = new Set();
  for (const m of body0.slice(body0.indexOf('const buddy'), body0.indexOf('function resetSwing')).matchAll(/'([^']*[!?〜…][^']*)'/g)) for (const r of m[1].split('\\n')) rows.add(r.startsWith('だん!') ? 'Nだん!' : r);
  for (const m of body0.matchAll(/buddy\.line = [^;]*;/g)) for (const q of m[0].matchAll(/'([^']*)'/g)) for (const r of q[1].split('\\n')) rows.add(r);
  for (const r of rows) assert.ok([...r].length <= 10, 'short bubble row: ' + r);
  const CHEERS = {test: (t) => rows.has(t.replace(/^\d+/, 'N'))};
  for (const seed of [1, 2, 3]) {
    let W = null, carX = null, frames = 0, carFrames = 0, said = new Set();
    const r = playGame('stack-themed', seed, {onFrame: (t, log, h) => {
      const ground = log.find((e) => e.op === 'fillRect' && e.fill === '#6b8e4e' && e.a[0] === 0); if (ground) W = ground.a[2];
      if (t > 1500 && t % 1100 < 16) { const b = h.get('minigameOverlay').querySelector('#stDrop'); h.dispatch(b, 'pointerdown', {pointerId: 1}); }
      // 20px より 大きい ふつうの 文字 = くるまに のった キャラ(ブロックの 絵は 15px、HUDは bold)
      const pet = log.find((e) => e.op === 'fillText' && /^([2-5]\d)px sans-serif$/.test(e.font));
      frames++;
      for (const e of log) if (e.op === 'fillText' && CHEERS.test(e.a[0])) said.add(e.a[0].replace(/^\d+/, 'N'));
      if (pet && W) { carFrames++; carX ??= pet.a[1]; assert.equal(pet.a[1], carX, 'the car stays at one x'); }
    }});
    assert.ok(r.score !== null, 'game ends');
    assert.ok(W && carX > W * 0.82, `car sits right of the tower footprint (${carX} / ${W})`);
    assert.ok(carFrames > frames * 0.9, `car is drawn every frame ${carFrames}/${frames}`);
    assert.ok(said.has('がんばれ〜!'), 'cheers at the start: ' + [...said]);
    assert.ok(said.size >= 3, 'several different calls: ' + [...said]);
  }
  const src = fs.readFileSync('games.js', 'utf8');
  const body = src.slice(src.indexOf('function makeStackGame'), src.indexOf('const STACK_THEMES'));
  // ことばえらびで 乱数を つかわない(採点・ゆれの 乱数列を かえない)
  const buddyCode = body.slice(body.indexOf('const buddy'), body.indexOf('function resetSwing'));
  assert.doesNotMatch(buddyCode, /Math\.random/);
});

test('Q-RG-8 stack tower: stacking blocks and toppling within a few seconds is still a recorded play; doing nothing is not', () => {
  const {play} = require('../tools/minigame-audit/p3/probe.cjs');
  const tapper = (r, t) => { if (t >= 1200 && t % 300 === 0) r.tap(r.q('#stDrop')); };
  // stack-snowman は 2026-12-29 に「雪玉ころがし」へ 再設計(Q-UQ-1)。参加判定は Q-UQ-1 の テストで みる
  for (const id of ['stack-themed', 'stack-harvest', 'stack-acorn', 'stack-sakura', 'stack-leaves']) {
    for (const seed of [1, 3]) {
      const x = play(id, {seed, bot: tapper});
      assert.ok(x.endedMs < 8000, `${id}: the tower falls early in this check (${x.endedMs})`);
      assert.equal(x.recorded, true, `${id} seed ${seed}: an early topple after stacking is recorded ${JSON.stringify(x.meter)}`);
    }
  }
  assert.equal(play('stack-themed', {seed: 1}).recorded, false, 'no input is still not a play');
});

// --- 進捗台帳(docs/minigame-quality) ---
test('Q-RG-3 the progress ledger lists every minigame exactly once and PROGRESS.md is regenerated', () => {
  const h = harness();
  const data = JSON.parse(fs.readFileSync('docs/minigame-quality/progress.json', 'utf8'));
  const ids = data.games.map((g) => g.id);
  assert.equal(new Set(ids).size, ids.length, 'no duplicates');
  const normal = h.api.games.map((g) => g.id), quick = h.api.QUICK_GAMES.map((g) => g.id);
  assert.deepEqual([...ids].sort(), [...normal, ...quick].sort(), 'every normal and Quick game is in progress.json');
  for (const g of data.games) {
    assert.ok(['yes', 'no', 'recheck'].includes(g.ownerPlay) && ['yes', 'no', 'recheck'].includes(g.ownerFinal), g.id);
    // 本人の 確認と 自動テストは べつの 欄。自動テストだけで 本人確認済みに しない
    if (g.ownerFinal === 'yes') assert.equal(g.ownerPlay, 'yes', g.id + ': final check needs an owner play');
  }
  const {render, mdPath} = require('../tools/minigame-quality/progress.cjs');
  assert.equal(fs.readFileSync(mdPath, 'utf8'), render(data), 'run node tools/minigame-quality/progress.cjs');
  const standards = fs.readFileSync('docs/minigame-quality/STANDARDS.md', 'utf8');
  for (const r of data.rounds) for (const id of r.standards) assert.match(standards, new RegExp('\\*\\*' + id + '[ *]'), id + ' is defined');
});
