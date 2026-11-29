// ミニゲーム100本 横断監査・改善プロジェクトの 最終監査ページを つくる(2026-11-28)。
// node tools/minigame-audit/build-final-audit.cjs
// 入力: docs/audit/minigame-final-2026-11-28/data/{initial,phases,participation,sim-final}.json
// 出力: docs/audit/minigame-final-2026-11-28/index.html(データを うめこんだ 1枚の ページ。スマホで 見られる)
'use strict';
const fs = require('node:fs'), path = require('node:path');
const dir = path.resolve(__dirname, '..', '..', 'docs', 'audit', 'minigame-final-2026-11-28');
const rd = (f) => JSON.parse(fs.readFileSync(path.join(dir, 'data', f), 'utf8'));
const initial = rd('initial.json'), phases = rd('phases.json'), part = rd('participation.json'), fin = rd('sim-final.json');
const kindOf = Object.fromEntries(part.map((p) => [p.id, p.kind]));
const PH = [['P1', 'Phase 1'], ['P2', 'Phase 2'], ['P3', 'Phase 3'], ['PART', '参加度'], ['P4', 'Phase 4'], ['P5', 'Phase 5']];
// 100点の 現実的な 到達(実際の 操作を まねた 自動プレイ・実ブラウザで たしかめた もの)。ここに ない ゲームは「式で 到達(実測なし)」
const REAL = {
  'stack-themed': ['ok', '自動: ゆれを見て落とすと100'], 'stack-snowman': ['ok', '自動: 90以上'], 'darts-board': ['ok', '自動・実ブラウザ: 落ちついて投げると100'],
  'rhythm-highway-3d': ['part', '自動: 上手で78(100は全ノーツ完ぺきが必要)'], 'asteroids-classic': ['ok', '自動: すばやくねらうと98'], 'fruit-slice': ['part', '自動: 上手なボットで47〜70(100は未確認)'],
  'archery-3d': ['ok', '自動: 照準をあわせると100'], 'halfpipe-skate': ['ok', '自動・実ブラウザ: 回転数をかえると100'], 'street-fight': ['part', '自動: わざをまぜると35〜64(式は100まで)'],
  'grand-prix-3d': ['ok', '自動: ハンドルで94〜98'], 'hang-glider-3d': ['part', '自動: 気流と風船をねらって63〜68'], 'jenga-tower': ['ok', '自動: 安定度を考えると100'],
  'domino-run': ['ok', '自動: はやく2問で100'], 'dragDecorate-cake': ['ok', '自動: すばやく真ん中で100'], 'line-trace': ['ok', '自動: ずれ3px以内で100'],
  'breakout-classic': ['part', '自動: 上手で50〜79(100はステージ1の9割ノーミス・まれ)'], 'puzzle-2048': ['ok', '自動: 1秒4手で100前後'],
  'fp-dungeon': ['part', '自動: 画面の情報だけで10迷路中3つ100(Phase 5で1本道のおとしあなを修正)'], 'chain-puzzle': ['ok', '自動: つぎのペアまで考えると87〜100'],
  'pipe-connect': ['ok', '自動: 2面とけば90〜100'], 'pinball-physics': ['ok', '自動: フリッパーで打つと90〜100'], 'tower-defense': ['ok', '自動: 守りを組むと100'],
  'voxel-mine': ['ok', '自動: 鉱石をあつめて70〜100'], 'hit-blow': ['ok', '計算: いちばんよい当て方で69%が4回以内=100'], 'snake-classic': ['part', '式で到達(長く生きのびる必要)'],
};
const rows = initial.map((g) => {
  const ph = PH.filter(([k]) => (phases[k] || []).includes(g.id)).map(([, l]) => l);
  const f = fin[g.id] || {}, s = g.sim || {};
  const iss = g.issues || {};
  return {
    id: g.id, name: g.name, genre: g.genre, phases: ph, kind: kindOf[g.id] || '',
    hundredInit: g.hundred === true, hundredNote: g.hundredNote, real: REAL[g.id] || ['calc', '式で到達(実測なし)'],
    issues: {big: iss['重大'] || 0, rec: iss['改善推奨'] || 0, minor: iss['軽微'] || 0}, issueTexts: g.issueTexts || [],
    luck: g.luck, play: (g.playSec || {}).typical || null,
    init: {random: s.random || null, mash: s.mash || null, tap1: s.tap1 || null}, fin: {random: f.random || null, mash: f.mash || null, tap1: f.tap1 || null},
  };
});
const data = JSON.stringify(rows);
const tpl = fs.readFileSync(path.join(__dirname, 'final-audit-template.html'), 'utf8');
fs.writeFileSync(path.join(dir, 'index.html'), tpl.replace('/*__DATA__*/[]', data));
console.log('ok', path.join(dir, 'index.html'), rows.length, 'games');
