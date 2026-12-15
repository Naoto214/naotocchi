# ミニゲーム100種 横断監査・改善プロジェクト 資料の索引(2026-11-29 正式完了)

**状態**: Phase 5(#602)の本番公開で **正式完了**(2026-11-29 ご承認)。Phase 6・追加の横断監査は行わない。
今後は、実際のプレイヤーの意見や具体的な不具合に応じて、必要なゲームだけを個別に直す。
ゲーム間の適度な難易度差・運の要素・報酬効率の差は、ゲームの個性として許容する(ご承認ずみ)。

表記: 【事実】= 自動テスト・実ブラウザ・コードで確認、【推定】= 自動プレイ・計算、【未検証】= 人の実機などが必要。

## 1. 段階ごとの資料

| 段階 | PR | 報告 | 試遊・比較ページ(本番には含めない) |
|---|---|---|---|
| 最初の監査(VERSION 1) | #591(Draft・監査のみ) | `docs/audit/minigame-scoring-audit-2026-11-24/`(README・table.md・index.html・audit.json・data/・screens/・followup 1〜3) | — |
| Phase 1 | #593 | `docs/audit/minigame-scoring-p1-2026-11-24/REPORT.md` | `comparisons/minigame-scoring-p1-20261124/` |
| Phase 2 | #595 | `docs/audit/minigame-scoring-p2-2026-11-25/REPORT.md` | `comparisons/minigame-scoring-p2-20261125/` |
| C案(失敗ペナルティなし) | #596 | `docs/audit/minigame-failure-penalty-c-2026-11-25/REPORT.md` | — |
| Phase 3 | #597 | `docs/audit/minigame-scoring-p3-2026-11-26/` | `comparisons/minigame-scoring-p3-20261126/` |
| 参加度メーター | #598 | `docs/audit/minigame-participation-2026-11-26/` | `comparisons/minigame-participation-20261126/` |
| Phase 4 | #601 | `docs/audit/minigame-phase4-2026-11-28/` | `comparisons/minigame-phase4-20261128/` |
| Phase 5 | #602 | `docs/audit/minigame-phase5-2026-11-28/`(ピンボールの テストが 不安定だった 原因は §9) | `comparisons/minigame-phase5-20261128/` |
| **総括・全100本の最終監査** | #602 | `docs/audit/minigame-final-2026-11-28/REPORT.md`・`index.html`(スマホで見られる)・`data/` | — |

`docs/`・`comparisons/`・`tools/`・`tests/` は、本番配信の許可リスト(`tools/pages/allowlist.json`)に入っていない。そのため GitHub Pages には出ない【事実】。

## 2. 再実行のしかた

- 回帰テスト(npm test にも入っている):
  `node --test tests/minigame-scoring-p1-test.cjs tests/minigame-scoring-p2-test.cjs tests/minigame-scoring-p3-test.cjs tests/minigame-failure-penalty-test.cjs tests/minigame-participation-test.cjs tests/minigame-phase4-test.cjs tests/minigame-phase5-test.cjs tests/minigame-phase2-timers-test.cjs`
  (2026-11-29 に 69件 すべて成功、約45秒【事実】)
- 実ブラウザ(Chromium・WebKit): `tests/minigame-*-browser.cjs`。GitHub Actions の `.github/workflows/minigame-*.yml` で動く。
- 全100本の自動プレイ(放置・1回・でたらめ・連打):
  `node tools/minigame-audit/sim.cjs [--bots idle,tap1,random,mash] [--seeds 2] [--ids a,b] [--out file.json]`
- ボットを指定した 1本の自動プレイ: `tools/minigame-audit/p3/probe.cjs`(`play`・`many`・`fresh`)・`skill.cjs`・`scen.cjs`
- 最終監査ページを作りなおす: `node tools/minigame-audit/build-final-audit.cjs`(コミットずみの index.html と 同じ ものが できる【事実】)
- 試遊ページ: `node tools/minigame-audit/build-p4-trial.cjs`・`build-p5-trial.cjs`
- 最初の監査の 道具(#591): `tools/minigame-audit/probes/`・`browser-check.cjs`・`build-report.cjs`

## 3. 今後の確認事項(未完了)

### 3-1. 人の実機での確認【未検証】
1. ハーフパイプ: 小さな子でも エアが 出るか(自動プレイでは 反応0.6びょうで 59点【推定】)。
2. ジェンガ・ドミノ: 指で ねらった ブロック・すきまを 押せるか(実ブラウザの 4つの 幅では 押せる【事実】)。
3. ゆきだるま: 雪玉の ふちどりで 背景と 見分けやすいか。
4. ソリティア: 長い 列が 画面に おさまり、さわりやすいか。
5. ダーツなど: 10びょう さわらないと 出る 案内が 自然か。

### 3-2. 100点の 到達
- 実際の 操作を まねた 自動プレイで 100(または それに 近い 点)を 確かめた: 18本【推定】
- 一部・まれ(個性として 残す): フルーツ斬り・ハンググライダー3D・リズムハイウェイ・かくとうバトル・ブロックくずし・3Dダンジョン・スネーク【推定】
- **式でのみ 到達を 確認(実際の 100点は 未検証)**: のこり 75本【未検証】。一覧は 最終監査ページで「式で到達(実測なし)」を えらぶと 見られる。
  プレイヤーから「100点が とれない」と 声が あった ゲームから、個別に 確かめる。

## 4. その他
- ソリティアは クロンダイク本来の 性質で、解けない 配りが ある(約7割が 解ける)【推定】。
- 試遊ページ(artifact)は 非公開。必要なら 共有の 設定を する。
