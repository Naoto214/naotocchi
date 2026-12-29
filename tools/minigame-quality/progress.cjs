#!/usr/bin/env node
// ミニゲーム品質改善の 進捗台帳。docs/minigame-quality/progress.json(正本)から PROGRESS.md を つくる。
//   node tools/minigame-quality/progress.cjs          … PROGRESS.md を 書きなおす
//   node tools/minigame-quality/progress.cjs --check  … PROGRESS.md が progress.json と 一致するか だけ 見る(テスト用)
// 確認の 種類は 欄を わける(品質基準 Q-RG-6):
//   autoTest   … ハーネスの 回帰テスト(npm test)
//   browserTest… 手元の 実ブラウザ(Chromium・WebKit)での 操作検証
//   prodTest   … 本番(GitHub Pages)での 自動操作確認(起動→操作→終了→点数→報酬。tools/minigame-quality/play-check.cjs)
//   deviceTest … スマートフォン実機での 確認(開発環境からは できない。本人や 実機で やったときだけ pass)
//   ownerPlay / ownerFinal … 本人の プレイ確認。水平展開(rolloutFrom)で なおしただけでは yes に しない
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', '..', 'docs', 'minigame-quality');
const jsonPath = path.join(dir, 'progress.json'), mdPath = path.join(dir, 'PROGRESS.md');

const OWNER = { yes: '✅済', no: '—', recheck: '🔁要再確認' };
const AUTO = { pass: '✅', fail: '❌', none: '—' };
const DEVICE = { pass: '✅', fail: '❌', none: '未実施' };
const DEPLOY = { live: '✅本番', merged: '🔀マージ済', pr: '📝PR中', none: '—' };
// 独自性(品質基準 Q-UQ)。keep = 同じ遊びの グループで 基準として 残す 1本
const UNIQUE = { unique: '独自', keep: '独自（基準）', watch: '一部類似', redesign: '🛠要再設計', redesigned: '✨再設計済' };

function render(data) {
  const games = data.games;
  const count = (f) => games.filter(f).length;
  const lines = [];
  lines.push('# ミニゲーム品質改善 進捗', '');
  lines.push('`progress.json` から `node tools/minigame-quality/progress.cjs` で生成。手で編集しない。基準は [STANDARDS.md](STANDARDS.md)。', '');
  lines.push(`- 全${games.length}本（通常${count((g) => g.kind === 'normal')}・Quick${count((g) => g.kind === 'quick')}）`);
  lines.push(`- 本人プレイ確認済み：${count((g) => g.ownerPlay === 'yes')}本／改善済み：${count((g) => g.improvements.length > 0)}本／本人の最終確認済み：${count((g) => g.ownerFinal === 'yes')}本／要再確認：${count((g) => g.ownerFinal === 'recheck')}本`);
  lines.push(`- 本番での自動操作確認済み：${count((g) => g.prodTest === 'pass')}本／スマートフォン実機での確認済み：${count((g) => g.deviceTest === 'pass')}本`);
  lines.push('- 確認の種類（どれも本人のプレイ確認とは別）：「自動」＝ハーネスの回帰テスト、「ブラウザ」＝手元の実ブラウザ（Chromium・WebKit、スマホ幅・タッチ）での操作検証、「本番操作」＝本番で起動→操作→終了→点数→報酬まで自動操作で確認（`tools/minigame-quality/play-check.cjs`）、「実機」＝スマートフォン実機。開発環境からスマートフォン実機は使えないため、実機欄は本人などが確認するまで「未実施」。');
  lines.push('- 「水平展開」は他のゲームの改善を当てはめたもの。本人が遊んで確かめるまで「本人最終」は「要再確認」。');
  lines.push(`- 独自性（Q-UQ、[UNIQUENESS.md](UNIQUENESS.md)）：独自${count((g) => g.uniqueness === 'unique')}本／独自（基準）${count((g) => g.uniqueness === 'keep')}本／一部類似${count((g) => g.uniqueness === 'watch')}本／要再設計${count((g) => g.uniqueness === 'redesign')}本／再設計済${count((g) => g.uniqueness === 'redesigned')}本`, '');
  lines.push('## 改善の履歴', '');
  lines.push('| 日付 | 対象 | 内容 | 基準 | PR | 本番 | 確認 |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const r of data.rounds) lines.push(`| ${r.date} | ${r.target} | ${r.summary} | ${r.standards.join(', ')} | ${r.pr || '—'} | ${DEPLOY[r.deploy] || r.deploy} | ${r.verification || '—'} |`);
  lines.push('', '## 全ミニゲーム', '');
  lines.push('| ID | 名前 | 本人プレイ | 発見された問題 | 実施した改善 | 水平展開 | 自動 | ブラウザ | PR | 本番 | 本番操作 | 実機 | 本人最終 | 独自性 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  const cell = (a) => (a && a.length ? a.join('<br>') : '—');
  for (const g of games) {
    lines.push(`| \`${g.id}\` | ${g.name}${g.kind === 'quick' ? '（Q）' : ''} | ${OWNER[g.ownerPlay]} | ${cell(g.issues)} | ${cell(g.improvements)} | ${g.rolloutFrom ? g.rolloutFrom + 'から' : '—'} | ${AUTO[g.autoTest]} | ${AUTO[g.browserTest]} | ${g.pr || '—'} | ${DEPLOY[g.deploy]} | ${g.prodTest ? AUTO[g.prodTest] : g.improvements.length ? '未実施' : '—'} | ${g.deviceTest ? DEVICE[g.deviceTest] : g.improvements.length ? DEVICE.none : '—'} | ${OWNER[g.ownerFinal]} | ${UNIQUE[g.uniqueness] || '—'}${g.uniqueGroup ? `（${g.uniqueGroup}）` : ''}${g.similarTo && g.similarTo.length ? `<br>似ている：${g.similarTo.map((x) => '`' + x + '`').join('・')}` : ''} |`);
  }
  lines.push('');
  return lines.join('\n');
}
module.exports = { render, jsonPath, mdPath };
if (require.main === module) {
  const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const md = render(data);
  if (process.argv.includes('--check')) {
    const now = fs.existsSync(mdPath) ? fs.readFileSync(mdPath, 'utf8') : '';
    if (now !== md) { console.error('PROGRESS.md is out of date: run node tools/minigame-quality/progress.cjs'); process.exit(1); }
    console.log('PROGRESS.md up to date');
  } else { fs.writeFileSync(mdPath, md); console.log('wrote ' + path.relative(process.cwd(), mdPath)); }
}
