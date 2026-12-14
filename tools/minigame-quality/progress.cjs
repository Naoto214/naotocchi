#!/usr/bin/env node
// ミニゲーム品質改善の 進捗台帳。docs/minigame-quality/progress.json(正本)から PROGRESS.md を つくる。
//   node tools/minigame-quality/progress.cjs          … PROGRESS.md を 書きなおす
//   node tools/minigame-quality/progress.cjs --check  … PROGRESS.md が progress.json と 一致するか だけ 見る(テスト用)
// 「自動テスト済み(autoTest)」と「本人のプレイ確認(ownerPlay / ownerFinal)」は 別の 欄。
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', '..', 'docs', 'minigame-quality');
const jsonPath = path.join(dir, 'progress.json'), mdPath = path.join(dir, 'PROGRESS.md');

const OWNER = { yes: '✅済', no: '—', recheck: '🔁要再確認' };
const AUTO = { pass: '✅', fail: '❌', none: '—' };
const DEPLOY = { live: '✅本番', merged: '🔀マージ済', pr: '📝PR中', none: '—' };

function render(data) {
  const games = data.games;
  const count = (f) => games.filter(f).length;
  const lines = [];
  lines.push('# ミニゲーム品質改善 進捗', '');
  lines.push('`progress.json` から `node tools/minigame-quality/progress.cjs` で生成。手で編集しない。基準は [STANDARDS.md](STANDARDS.md)。', '');
  lines.push(`- 全${games.length}本（通常${count((g) => g.kind === 'normal')}・Quick${count((g) => g.kind === 'quick')}）`);
  lines.push(`- 本人プレイ確認済み：${count((g) => g.ownerPlay === 'yes')}本／改善済み：${count((g) => g.improvements.length > 0)}本／本人の最終確認済み：${count((g) => g.ownerFinal === 'yes')}本／要再確認：${count((g) => g.ownerFinal === 'recheck')}本`);
  lines.push('- 「自動」はハーネスの回帰テスト、「実機」は実ブラウザ（Chromium・WebKit）の操作検証。どちらも本人のプレイ確認とは別。', '');
  lines.push('## 改善の履歴', '');
  lines.push('| 日付 | 対象 | 内容 | 基準 | PR | 本番 |', '| --- | --- | --- | --- | --- | --- |');
  for (const r of data.rounds) lines.push(`| ${r.date} | ${r.target} | ${r.summary} | ${r.standards.join(', ')} | ${r.pr || '—'} | ${DEPLOY[r.deploy] || r.deploy} |`);
  lines.push('', '## 全ミニゲーム', '');
  lines.push('| ID | 名前 | 本人プレイ | 発見された問題 | 実施した改善 | 水平展開 | 自動 | 実機 | PR | 本番 | 本人最終 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  const cell = (a) => (a && a.length ? a.join('<br>') : '—');
  for (const g of games) {
    lines.push(`| \`${g.id}\` | ${g.name}${g.kind === 'quick' ? '（Q）' : ''} | ${OWNER[g.ownerPlay]} | ${cell(g.issues)} | ${cell(g.improvements)} | ${g.rolloutFrom ? g.rolloutFrom + 'から' : '—'} | ${AUTO[g.autoTest]} | ${AUTO[g.browserTest]} | ${g.pr || '—'} | ${DEPLOY[g.deploy]} | ${OWNER[g.ownerFinal]} |`);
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
