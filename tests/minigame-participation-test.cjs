// 参加度(2026-11-26 ご承認・docs/audit/minigame-participation-2026-11-26)の 回帰テスト。
// たしかめる こと:
//  - 共通の 判定(script.js mgParticipated): 4びょう区切り 1つで おわった アクションの 回は、最初の 目標を 達成した(achieved)ときだけ 参加。
//    すぐ やられて しまう ゲーム(minSpans 3)は 3区切り。考える ゲーム・盤上の 対戦は これまでどおり
//  - 参加なしは「途中で やめた」と おなじ(げんき −6・きげん +2。記録・コイン・へんしんメーター なし)。みじかい 回は やさしい ことば
//  - 全100本が 参加度メーターを わたす(Phase 3 の #597 の 16本も ふくむ)
//  - スネークなど: 放置・1回だけ・すぐ 失敗する 連打は 記録しない。ふつうに 長く 遊べば 記録する
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {harness} = require('./helpers/runtime-harness.cjs');
const {play} = require('../tools/minigame-audit/p3/probe.cjs');
const table = () => { const {execFileSync} = require('node:child_process'); return JSON.parse(execFileSync(process.execPath, [require.resolve('../tools/minigame-audit/participation-table.cjs')], {maxBuffer: 1 << 24}).toString()); };

function finishWith(id, score, detail, {companion = false, quit = false} = {}) {
  const h = harness({seed: 3});
  const s = h.api.state();
  Object.assign(s, {isSleeping: false, isSick: false, energy: 100, happiness: 50, transformMeter: 0, transformOptions: null});
  let done = null, box = null;
  h.api.startMinigame({id, start(c, d) { box = c; done = d; }});
  h.dispatch(box, 'pointerdown', {pointerId: 1, clientX: 10, clientY: 10});
  const was = {count: s.minigameCount, money: s.lifetime.money, energy: s.energy, happiness: s.happiness};
  if (companion) h.api.setPendingCompanion(h.api.normalCompanions[0].id);
  if (quit) h.api.retireMinigame();
  else done(score, null, detail);
  h.advance(3000);
  return {h, s, counted: s.minigameCount - was.count, coins: s.lifetime.money - was.money, energy: s.energy - was.energy, happiness: s.happiness - was.happiness, transform: s.transformMeter};
}

test('共通の 判定: 1区切りで おわった アクションの 回は 達成が ある ときだけ 参加', () => {
  const quick = finishWith('road-city', 20, {acts: 3, spans: 1, cover: 1});
  assert.equal(quick.counted, 0, '達成なし・1区切り');
  assert.equal(quick.energy, -6); assert.equal(quick.happiness, 2); assert.equal(quick.transform, 0);
  assert.equal(finishWith('road-city', 20, {acts: 3, spans: 1, cover: 1, achieved: true}).counted, 1, '達成あり');
  assert.equal(finishWith('road-city', 20, {acts: 4, spans: 2, cover: 1}).counted, 1, '2区切り(4びょう いじょう)');
  const r = finishWith('road-city', 20, {acts: 4, spans: 2, cover: 1});
  assert.equal(r.transform, 25, '記録される 回は これまでどおり へんしん +25(C案・点に 関係なし)');
});

test('共通の 判定: すぐ やられて しまう ゲームは 3区切り(minSpans)。考える ゲーム・盤上は これまでどおり', () => {
  assert.equal(finishWith('snake-classic', 10, {acts: 5, spans: 2, cover: 1, minSpans: 3}).counted, 0);
  assert.equal(finishWith('snake-classic', 10, {acts: 6, spans: 3, cover: 1, minSpans: 3}).counted, 1);
  assert.equal(finishWith('snake-classic', 21, {acts: 2, spans: 1, cover: 1, minSpans: 3, achieved: true}).counted, 1, 'リンゴを 食べたら すぐ おわっても 参加');
  assert.equal(finishWith('puzzle-2048', 20, {acts: 3}).counted, 1, '考える ゲーム(区切りを 見ない)');
  assert.equal(finishWith('puzzle-2048', 20, {acts: 0}).counted, 0);
  assert.equal(finishWith('reversi-6', 40, {acts: 5, maxGap: 9000, decided: false}).counted, 1, '盤上の 対戦');
});

test('操作した時間区分が足りない回と、それ以外の参加未達で案内を分ける', () => {
  const message = (detail) => finishWith('road-city', 20, detail).h.get('message').textContent;
  const short = '操作してあそんだ時間が短かったので、今回は記録しないよ。次はもう少し操作を続けてみてね。';
  const idle = '今回は十分にあそべなかったので、記録しないよ。またあそぼう！';
  assert.ok(message({acts: 3, spans: 1, cover: 1}).endsWith(short));
  assert.ok(message({acts: 3, spans: 2, minSpans: 3, cover: 0.2}).endsWith(short));
  assert.ok(message({acts: 3, spans: 1, cover: 0.1}).endsWith(idle));
  assert.ok(message({acts: 0, spans: 0, cover: 0}).endsWith(idle));
});

test('なかまとのあそびは、参加未達と自分でやめた回で案内を分ける', () => {
  for (const quit of [false, true]) {
    const r = finishWith('road-city', 20, {acts: 0, spans: 0, cover: 0}, {companion: true, quit});
    const name = r.h.api.normalCompanions[0].name;
    const expected = quit
      ? `${name}とのあそびは途中でおわり。また今度さそってみよう`
      : `今回は十分にあそべなかったので、${name}とのあそびは記録しないよ。またさそってみよう！`;
    assert.ok(r.h.get('message').textContent.endsWith(expected));
    assert.equal(r.h.api.pendingCompanion(), null);
    assert.equal(r.counted, 0);
    assert.equal(r.coins, 0);
    assert.equal(r.energy, -6);
    assert.equal(r.happiness, 2);
  }
});

test('全100本: 参加度メーターを わたす(#597 Phase 3 の 16本も ふくめて すべて)', () => {
  const t = table();
  assert.equal(t.length, 100);
  assert.deepEqual(t.filter((r) => r.kind === 'なし' || r.kind === '入力').map((r) => r.id), [], 'メーターの ない ゲーム');
});

test('スネーク・フロッガー・ボンバー: 放置・1回だけ(スネーク・ボンバーは 連打も)で すぐ 失敗する 回は 記録しない', () => {
  const tap1 = (r, t) => { if (t === 1000) { const n = r.box.children.find((c) => c.listeners && c.listeners.length) || r.box; r.tap(n); } };
  const mash = (r, t) => { if (t >= 1000 && t % 150 === 0) for (const n of [...globalThis.__mgListened]) { if (!n.isConnected || n.disabled || /^mg(Quit|Help)/.test(n.id || '')) continue; if (n.listeners.some((l) => l.type === 'pointerdown')) r.tap(n); } };
  for (const id of ['snake-classic', 'frogger-road', 'bomber-maze']) for (const [name, bot] of [['放置', null], ['1回', tap1], ['連打', mash]]) {
    if (id === 'frogger-road' && name === '連打') continue;
    const r = play(id, {seed: 1, bot});
    assert.equal(r.recorded, false, `${id} ${name}: ${JSON.stringify(r)}`);
  }
});

test('ボンバー: まじめな 初心者(動いて ばくだんを 置く)は 8びょう未満で やられても 記録する(2026-11-26 ご判断)', () => {
  const beginner = (escape) => { let k = 0; return (r, t) => { if (t < 1500) return; const pad = r.pad(); if (!pad) return; const ph = (t - 1500) % 2400, dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]], d = dirs[k % 4];
    if (ph === 0) { r.down(pad, 150, 150, 9); r.move(pad, 150 + d[0] * 40, 150 + d[1] * 40, 9); }
    if (ph === 600) { r.up(pad, 150, 150, 9); r.tap(r.q('#bmBomb')); }
    if (ph === 700 && escape) { const e = dirs[(k + 2) % 4]; r.down(pad, 150, 150, 9); r.move(pad, 150 + e[0] * 40, 150 + e[1] * 40, 9); }
    if (ph === 1500) { r.up(pad, 150, 150, 9); k++; } }; };
  for (const escape of [false, true]) for (const seed of [1, 2, 3, 4]) {
    const r = play('bomber-maze', {seed, bot: beginner(escape)});
    assert.ok(r.endedMs < 9000, `${seed} ${r.endedMs}`);
    assert.equal(r.recorded, true, `にげる=${escape} seed ${seed}: ${JSON.stringify(r.meter)}`);
  }
});

test('スネーク: よけながら 長く 遊べば 記録する(へんしん +25)', () => {
  // 0.8びょうごとに 下・左・上・右 と まがって 小さな 正方形を まわる(リンゴは ねらわない)。時間いっぱい 遊ぶ
  const loop = (() => { let k = 0; return (r, t) => { if (t >= 1300 && (t - 1300) % 800 === 0) { const pad = r.pad(); if (!pad) return; const d = [[0, 1], [-1, 0], [0, -1], [1, 0]][k++ % 4]; r.down(pad, 150, 150, 9); r.move(pad, 150 + d[0] * 40, 150 + d[1] * 40, 9); r.up(pad, 150 + d[0] * 40, 150 + d[1] * 40, 9); } }; })();
  const r = play('snake-classic', {seed: 2, bot: loop});
  assert.ok(r.endedMs > 9000, `遊んだ 時間 ${r.endedMs}`);
  assert.equal(r.recorded, true);
  assert.equal(r.transform, 25);
});

test('ふつうに 遊ぶ(でたらめでも 長く 操作する)回は 記録する: パズル・釣り・レース など', () => {
  const rnd = (seed) => { let s = seed; const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); return (r, t) => { if (t < 1000 || t % 400) return; const ns = [...globalThis.__mgListened].filter((n) => n.isConnected && !n.disabled && !/^mg(Quit|Help)/.test(n.id || '') && n.listeners.some((l) => l.type === 'pointerdown')); if (!ns.length) return; const n = ns[Math.floor(rand() * ns.length)]; const x = Math.floor(rand() * 300), y = Math.floor(rand() * 300); r.down(n, x, y); r.move(n, x + 30, y - 30); r.up(n, x + 30, y - 30); }; };
  for (const id of ['lights-out', 'fishing-sea', 'race-3d', 'match-3', 'pipe-connect', 'tank-battle']) {
    const r = play(id, {seed: 1, bot: rnd(7)});
    assert.equal(r.recorded, true, `${id}: ${JSON.stringify(r)}`);
  }
});
