#!/usr/bin/env node
// 品質基準 Q-RG-8: 「操作して あそんだのに すぐ おわった 回」が「記録しないよ(途中で やめた)」に ならないかを、
// ふつうの ミニゲーム ぜんぶで しらべる。ボタンを 順に おす・画面を あちこち タップする 2しゅるいの ボットで
// たねを かえて あそばせ、操作が あって 点も 出たのに 記録されなかった 回を ならべる。
//   node tools/minigame-quality/early-end-scan.cjs [--games id,id] [--seeds 3]
// 出力が「none」なら 該当なし。ハーネス(本物の games.js + script.js)での 結果で、人の プレイの 証拠では ない。
const path = require('node:path');
process.chdir(path.resolve(__dirname, '..', '..'));
const {play} = require('../minigame-audit/p3/probe.cjs');
const {harness} = require('../../tests/helpers/runtime-harness.cjs');
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const ids = arg('--games', '') ? arg('--games', '').split(',') : harness().api.games.map((g) => g.id);
const seeds = Array.from({length: Number(arg('--seeds', 3))}, (_, i) => i + 1);
const bots = {
  buttons: (r, t) => {
    if (t < 1200 || t % 300) return;
    const bs = [...r.view.querySelectorAll('button')].filter((b) => !b.disabled && !/もどる|そうさ|やめる/.test(b.textContent));
    const b = bs[(t / 300) % Math.max(1, bs.length)]; if (b) r.tap(b);
  },
  canvas: (r, t) => {
    if (t < 1200 || t % 250) return;
    const c = r.view.querySelector('canvas'); if (c) r.tap(c, 40 + ((t * 7) % 220), 40 + ((t * 13) % 200));
    const p = r.pad(); if (p && t % 500 === 0) r.tap(p, (t % 1000) ? 60 : 240, 50);
  },
};
const found = [];
for (const id of ids) for (const [name, bot] of Object.entries(bots)) for (const seed of seeds) {
  const x = play(id, {seed, bot, limitMs: 120000});
  if (x.meter && x.meter.acts > 0 && !x.recorded && x.score !== null) found.push(`${id}\t${name}\tseed${seed}\t${Math.round(x.endedMs / 100) / 10}s\t${JSON.stringify(x.meter)}`);
}
console.log(found.join('\n') || 'none');
console.log(`scanned ${ids.length} games × ${Object.keys(bots).length} bots × ${seeds.length} seeds`);
process.exit(found.length ? 1 : 0);
