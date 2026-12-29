// ミニゲームの独自性(docs/minigame-quality/STANDARDS.md の Q-UQ、UNIQUENESS.md)。
// 1) 台帳の 独自性欄が 全150本に そろっている 2) 作り直した ゲームが 元の グループと 別の 遊びで、
// 上手な 操作・雑な 操作・放置の 点が 分かれる(ハーネスの ボット。人の プレイや 実機の 証拠では ない)
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');
const {test} = require('node:test');
const {many, play} = require('../tools/minigame-audit/p3/probe.cjs');

const data = JSON.parse(fs.readFileSync('docs/minigame-quality/progress.json', 'utf8'));
const byId = Object.fromEntries(data.games.map((g) => [g.id, g]));

test('Q-UQ-2 every game has a uniqueness verdict, groups keep exactly one original, and similarTo links exist', () => {
  const allowed = ['unique', 'keep', 'watch', 'redesign', 'redesigned'];
  const groups = {};
  for (const g of data.games) {
    assert.ok(allowed.includes(g.uniqueness), `${g.id}: uniqueness ${g.uniqueness}`);
    assert.ok(Array.isArray(g.similarTo), g.id);
    for (const s of g.similarTo) assert.ok(byId[s], `${g.id}: similarTo ${s} exists`);
    if (g.uniqueness !== 'unique') assert.ok(g.uniqueNote && g.similarTo.length, `${g.id}: says what it resembles and why`);
    if (['redesign', 'redesigned'].includes(g.uniqueness)) assert.ok(g.uniqueGroup, `${g.id}: belongs to a same-play group`);
    if (g.uniqueGroup) (groups[g.uniqueGroup] = groups[g.uniqueGroup] || []).push(g);
  }
  for (const [code, list] of Object.entries(groups)) {
    // ring-flight-3d は N-4・N-7 の 両方の 基準(グループ番号は 後に 書いた N-7)
    const keeps = data.games.filter((g) => g.uniqueness === 'keep' && (g.uniqueGroup === code || g.uniqueNote.includes(code) || list.some((m) => m.similarTo.includes(g.id))));
    assert.ok(keeps.length >= 1, `${code}: keeps an original`);
  }
  const md = fs.readFileSync('docs/minigame-quality/UNIQUENESS.md', 'utf8');
  for (const g of data.games.filter((x) => ['redesign', 'redesigned'].includes(x.uniqueness))) assert.ok(md.includes('`' + g.id + '`'), `${g.id}: has a redesign plan in UNIQUENESS.md`);
});

// ---------------- ゆきだるまタワー(stack-snowman):つみあげタワーから「雪玉ころがし」へ ----------------
// 草かりの ように 野原を 行き来する(どの ボットも 同じ 動き)。smart だけ「みどりの 輪」を 見て のせる
function mower(r) {
  const c = r.q('#smCanvas'); const st = r.st || (r.st = {held: false, n: 0}); st.n++;
  const row = Math.floor(st.n / 16) % 7, x = row % 2 ? 270 - (st.n % 16) * 15 : 30 + (st.n % 16) * 15, y = 20 + row * 35;
  if (!st.held) { r.down(c, x, y); st.held = true; } else r.move(c, x, y);
  return st;
}
// 直前の フレームの 描画から「きれいな 大きさ」の しるし(玉の 円の すぐ あとの 半径+2 の 円)を よむ
function goodRing(frame) {
  const arcs = frame.filter((c) => c[0] === 'arc');
  for (let i = 1; i < arcs.length; i++) { const a = arcs[i - 1][1], b = arcs[i][1]; if (a[0] === b[0] && a[1] === b[1] && Math.abs(b[2] - a[2] - 2) < 0.01) return a[2]; }
  return 0;
}
const SNOW = {
  smart: (r, t) => { if (t < 900) return; mower(r); const rr = goodRing(r.frame || []); if (rr) { r.tap(r.q('#smPlace')); } },
  mash: (r, t) => { if (t >= 900 && t % 150 === 0) r.tap(r.q('#smPlace')); },
  // でたらめ: 0.4秒ごとに 野原の どこかへ、1秒ごとに「のせる!」(ボットの 乱数も ゲームと 同じ 種つきの 乱数で、毎回 同じに)
  random: (r, t) => { if (t < 900) return; const c = r.q('#smCanvas'), rng = () => vm.runInContext('Math.random()', r.h.sandbox); if (t % 400 === 0) r.down(c, rng() * 300, rng() * 250); if (t % 1000 === 0) r.tap(r.q('#smPlace')); },
};
const seeds = [1, 2, 3, 4];
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;

test('Q-UQ-1 stack-snowman is its own game: rolling a snowball, not the swinging-block stacker', () => {
  const src = fs.readFileSync('games.js', 'utf8');
  assert.match(src, /mg\('stack-snowman', makeSnowmanGame\(/);
  // つみあげタワーの ボタン(#stDrop)は なく、雪の 野原と「のせる!」が ある
  let seen = false;
  const g = play('stack-snowman', {seed: 1, bot: (rr, t) => { if (t === 100) { seen = true; assert.ok(rr.q('#smCanvas'), 'snow field canvas'); const html = rr.box.innerHTML; assert.match(html, /id="smPlace"/, 'has the place button'); assert.doesNotMatch(html, /id="stDrop"/, 'no drop button of the stack tower'); } }});
  assert.ok(seen);
  assert.ok(g.score >= 8 && g.score <= 100);
});

test('Q-UQ-1 / Q-SC-1 stack-snowman scores skill: reading the green ring ≥ 90, random rolling well below, mashing and idling 8', () => {
  const good = many('stack-snowman', SNOW.smart, {seeds});
  assert.ok(good.scores.every((s) => s >= 90), `smart ${good.scores}`);
  const rnd = many('stack-snowman', SNOW.random, {seeds: [1, 2, 3, 4, 5, 6]});
  assert.ok(avg(rnd.scores) < 50, `random ${rnd.scores}`);
  const mash = many('stack-snowman', SNOW.mash, {seeds: [1, 2]});
  assert.deepEqual(mash.scores, [8, 8], 'mashing the button with a tiny snowball places nothing');
  assert.ok(mash.runs.every((x) => x.meter && x.meter.achieved === false));
  const idle = play('stack-snowman', {seed: 1});
  assert.equal(idle.score, 8);
  assert.equal(idle.recorded, false, 'doing nothing is not a play (Q-SC-2)');
  assert.ok(good.runs.every((x) => x.recorded && x.meter.achieved), 'placing balls is a recorded play (Q-RG-8)');
});

test('Q-FN-4 stack-snowman buddy lines are short and chosen without randomness', () => {
  const src = fs.readFileSync('games.js', 'utf8');
  const body = src.slice(src.indexOf('function makeSnowmanGame'), src.indexOf('// つみき/パンケーキ/ケーキは'));
  const talk = body.slice(body.indexOf('const buddy'), body.indexOf('const toTarget'));
  assert.doesNotMatch(talk, /Math\.random/);
  const lines = [...talk.matchAll(/'([^']+)'/g)].map((m) => m[1]).concat([...body.matchAll(/buddy\.line = (?:[^;]*?)'([^']+)'/g)].map((m) => m[1]));
  for (const l of lines) for (const row of l.split('\\n')) assert.ok([...row].length <= 10, `buddy row too long: ${row}`);
  assert.ok(lines.length >= 20);
});
