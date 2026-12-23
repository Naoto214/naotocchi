# なおとっち 現行実装版マスター仕様書

## 基本仕様　育成時間と留守番時間

育成時間は一緒に遊んでいるときだけ進み、留守番した時間は上限なく覚えている。育成が進行する画面を表示している間は、操作せずに見守っていても育成時間が進む。

ブラウザ終了、バックグラウンド移行、画面ロック中は年齢、成長、空腹度、ごきげん、体力、病気、排せつ、睡眠回復などの育成状態を保持する。復帰時に経過時間分の育成処理は行わない。画面を表示している間の通常の睡眠は従来どおり進む。

通常の育成中は、保存した離席時刻と復帰時刻の差から、1分以上の留守番を記録し、再会時に一度だけ表示する。日数に上限を設けない。季節、時間帯、天候、日替わりチャレンジは現実の暦や時刻に従う。

回帰テストは `tests/offline-test.cjs` と `tests/session-safety-test.cjs` に収録し、通常の `npm test` とCIで実行する。365日、1,000日、3,650日、36,500日の模擬離席について、保存データからの再起動、バックグラウンド復帰、日数の表示、育成状態の維持、重複記録の防止を検証する。

**既知の検証上の制約**　iPhone Safari実機での画面ロック、ブラウザ強制終了、端末再起動を挟む復帰は未検証。OSが終了通知を届けなかった場合は、最後に保存できた時刻を離席の起点にする。端末時計を手動変更した場合は実際の留守番時間と差が生じうる。

## なおころ。の全ステージ共通仕様

日本編・スイス編および今後の海外編は、共通のゲーム進行、人物関係、進化、アイテム、正式ミニゲーム、アルバム、保存と表示部品を利用する。いずれかの国で見つかった共通機能の改善は、既存の全ステージへの適用可否を確認し、該当する全ステージに同じ変更と回帰検証を行う。国の中に複数の地域ステージを登録できる。スイスは全国図からユングフラウ地方を選ぶ。地理、交通、建築、文化、文章は地域ステージ定義に置く。既存の全国編の保存は、元の盤面で再開する。自然進化の残り手番はそだちとは別に表示し、新規対戦の所持品は空にする。正式な条件の変更には本人の承認を要する。検証範囲と実機・自動テストの区別を記録する。[なおころ。開発ガイド](prototypes/life-sugoroku/AGENTS.md)

> **2026-09-16 アイテムV2の現在の実装範囲:** [設計正本§1〜10](docs/superpowers/specs/2026-09-16-items-v2-decision-log.md)を優先する。通常装具10種＋使い切り12種、移行・返金、通常ゲーム0／30／60とStar3倍、Quick混合20/20だけ100（育成への影響なし）、日次の実プレイ成功でLucky1個、許可された4系統以外のコイン停止、報酬のない伝説ムービーまで実装済み。[検証記録と範囲別テスト](docs/superpowers/plans/2026-09-16-items-v2-economy-verification.md)を参照。これは作業ブランチの状態で、PR #274はDraft・未マージ。mainへの反映を意味しない。
>
> **別枠の未確定設計:** なおとシリーズ4達成品は販売22種に含めない。新しい常時効果の数値・適用範囲は[未承認の提案](docs/superpowers/specs/2026-09-16-naoto-series-v2-open-decisions.md)であり実装していない。現行の幼少期の自然年齢リスクは0で、旧U字型リスク前提は別途判断が必要。
>
> **以下は歴史的な棚卸し:** 旧アイテム価格・品数・報酬・未実装一覧が残る本文は過去の記録として保持する。専用ごほうび・お楽しみ7品・旧Star集計・旧再会ゲーム等を復活させる根拠にはしない。現在のアイテム仕様は上の正本と検証記録、遊び方はREADMEに従う。

> 過去の棚卸しを含む資料です。以下の168形態・旧ミニゲーム数・「未実装」一覧を現在の残件と混同しないでください。現在の構成は [キャラクター／世界マスター](character-world-master.v1.js)、遊び方は [README](README.md)、開発の再開地点と残件は [公開後チェックポイント](POST_RELEASE_CHECKPOINT_2026-09-10.md) を優先し、GitHubの最新状態と照合してください。

**基準コミット**: `794e6f2`（`origin/main`, PR #90 マージ後）
**対象ファイル**: `script.js` (15,121行) / `index.html` (570行) / `style.css` (5,058行)

I章とJ-1／J-2は2026-09-11の地域改善に合わせて更新済みです。その他の過去の棚卸しは冒頭の注意に従ってください。

## この文書について

これは**設計書ではなく、コードの棚卸し**です。以下のルールで作成しています。

- 現在の `main` のコードだけを事実として読んでいます
- `README.md` の記述は根拠にしていません
- 過去の設計資料・PR 本文で補完していません
- コードに実際に存在する挙動だけを書いています
- コードから読み取れない設計意図は**「意図未確認」**と明記しています
- 旧コードの残骸・移行コード・到達不能処理は **P章** に分離しています
- 新しい仕様の提案はしていません。バグを見つけても修正していません

数値・件数・ID はすべて実コードから機械的に抽出しています。

---

## A. ゲーム全体構造

### A-1. 二重構造

コード上、進行は 2 つの層に分かれています。

| 層 | 実体 | リセットされるか |
|---|---|---|
| **1 つの人生** | `state` のうち `lifetime` 以外のほぼ全て | 「あたらしい たまご」でリセット |
| **人生を重ねる** | `state.lifetime` / `state.discoveredStages` / `state.achievementsUnlocked` | リセットされない |

### A-2. ライフサイクル（`STAGE`）

```js
const STAGE = { EGG: 'egg', GROWING: 'growing', FAREWELL: 'farewell', DEAD: 'dead' };
```

| 値 | 意味 | 遷移元 → 遷移先 |
|---|---|---|
| `egg` | たまご | 初期状態・周回後 → `hatchEgg()` で `growing` |
| `growing` | 成長中 | → 100さい到達で `farewell` / いのち尽きで `dead` |
| `farewell` | さいごの じかん | → 「この子の いっしょうを きろくする」で人生記録カード |
| `dead` | 死亡 | → 「あたらしい たまご」 |

`isLiveLife()` は `growing` のときだけ true を返し、`tick()` の冒頭でこれが false なら**何も進みません**。

### A-3. たまご

- `hatchEgg()` は `applyGrowth()` 経由でのみ呼ばれます。`tick()` は `stage === EGG` で即 return するため、**時間経過では孵化しません**
- 「じゃれる」を押すと `applyGrowth(4)`。`state.growth >= HATCH_GROWTH (20)` で孵化（**5回**）
- 孵化時に `speciesLine`（`pickDreamLine() || pickRandomLine()`）、`gender` / `orientationId` / `attractedTo`（`rollIdentity()`）が決まります
- たまご中は `playWithBtn` 以外のお世話ボタンが `disabled`

### A-4. 100さい

- `tick()` 内で `state.ageTicks += 1` → `currentAge() >= GOAL_AGE(100)` で `enterFarewell()`
- `AGE_TICKS_PER_YEAR = 20`, `TICK_MS = 3000` → **1さい = 60秒 / 100さい = 2,000 tick = 100分**
- `state.lifetime.maxAgeReached = 100` を記録

### A-5. さいごの じかん（`farewell`）

`isLiveLife()` が false になるため、`tick()` が冒頭で return します。結果として**時間・そだち・せいちょう・おとろえ・いのち・ステータス自然減・図鑑・実績・コインがすべて停止**します。時間制限はなく、`#farewellBtn`（「この子の いっしょうを きろくする」）を押すまで続きます。

お世話ボタンは押せます（`disableCare` は `isOver || isEgg || hasTransformChoice` で、`farewell` は `isOver` に含まれない）。

### A-6. 死亡

`triggerDeath()` で `stage = 'dead'`。`state.lifetime.deaths += 1`。死亡時に人生記録カードが自動表示されます（`render()` 内の `deathCardShown` ガード）。

### A-7. 周回

`#resetBtn`（「あたらしい たまご」／`isOver || isFarewell` のときだけ表示）:

1. `state.stage !== EGG && !state.infinite` なら `archiveLifeAndReset()` → `lifetime.pastLives` に要約を push（上限 100 件、超えると `shift()`）
2. `lifetime.resets += 1`
3. `state = freshState()` し、`lifetime` / `discoveredStages` / `achievementsUnlocked` を引き継ぐ
4. `declineBaseline = lifetime.devolutions`

### A-8. 5 段階のゴール

| # | 名前 | 判定場所 | 条件 |
|---|---|---|---|
| ① | てんじゅを まっとうした | `enterFarewell()` | 100さい到達 → `lifetime.clears += 1` |
| ② | はじめての いっしょうクリア | `enterFarewell()` | 100さい ＋ `maxSodachi >= LIFE_CLEAR_SODACHI (70)` → `lifeClears += 1` |
| ③ | さいこうの いっしょう | `enterFarewell()` | 100さい ＋ `maxSodachi >= SODACHI_MAX (100)` → `bestLives += 1` |
| ④ | ずかんクリア | `checkGrandGoals()` | `discoveredStages.length >= 168` → `lifetime.dexCleared = true` |
| ⑤ | パーフェクトクリア | `checkGrandGoals()` | ④ ＋ 全 75 実績 → `lifetime.perfectCleared = true` |

`checkGrandGoals()` は `saveState()` から呼ばれます。`endingProgress()` が `{dexComplete, achComplete}` を返し、`achComplete` は **`dex-complete` 実績を除いて**判定します。

### A-9. ♾️（`state.infinite`）

`lifetime.perfectCleared` が true になると `#infiniteBtn` が現れます（`!state.infinite && !isDead` の間ずっと表示。人生の途中でも入れます）。

- `enterInfinite()`: 現在の `state` を **ディープコピー**して `state.infiniteReturn` に格納（`lifetime` / `discoveredStages` / `achievementsUnlocked` は除外）。`stage = growing`, `infinite = true`
- `exitInfinite()`: `infiniteReturn` から復元。`lifetime` / `discoveredStages` / `achievementsUnlocked` は現在の値を引き継ぐ
- ♾️ 中は `#resetBtn` が非表示、`#infiniteBtn` が `↩️ いっしょうに もどる` に変わります
- ♾️ 中の停止: `tick()` で `state.ageTicks` が増えず、`applyGrowth()` / `applyDecline()` が `state.infinite` で即 return、`isImmortal()` が true
- `#lifeMeterRow`（せいちょう／おとろえ／いのち）が `display:none`
- 表示は `ねんれい: ♾️` / `そだち: ♾️`
- `infiniteReturn` は `state` の一部なので `saveState()` でセーブされ、リロードしても復帰できます
- `infiniteReturn` がない場合（旧 `freePlay` からの移行など）、`exitInfinite()` は `freshState()` にフォールバックします

---

## B. 状態管理

### B-1. ねんれい

- 唯一の真実は `state.ageTicks`
- `currentAge()` = `Math.min(100, Math.floor(ageTicks / 20))`
- `state.stageIndex` は**キャッシュ**であり、`stageForAge(currentAge(), state.speciesLine)` から再導出されます
- `ageTicks` を減らすコードは存在しません（不可逆）
- `tick()` は `!isLiveLife()`（`egg` / `farewell` / `dead`）と `state.infinite` で進みません。またメニューを開いている間も止まります（`isAnyMenuOverlayOpen()`）

### B-2. そだち

| フィールド | 意味 |
|---|---|
| `state.sodachi` | 現在値（0〜100）。初期 `SODACHI_START = 20` |
| `state.maxSodachi` | その人生で到達した最高値。特典の解禁判定に使う |

`hasPerk(level)` は `state.maxSodachi >= level`。つまり**おとろえで下がっても特典は失われません**。

### B-3. せいちょう（`state.growth`）

`applyGrowth(amount, opts)`:
- `amount === 0 || !isLiveLife() || state.infinite` なら何もしない
- `amount > 0 && !opts.silent` なら `markCared()`（`recentActionTicks = 20`）
- `stage === EGG` なら `growth += amount`、`>= 20` で孵化
- それ以外は `growth += amount > 0 ? amount * growthMultiplier() : amount`（下限 0）
- `while (growth >= sodachiCost(sodachi) && sodachi < 100)` → `growth -= cost`, `gainSodachi(1)`

`growthMultiplier()` = `state.boostTicks > 0 ? 2 : 1`

### B-4. おとろえ（`state.decline`）

`applyDecline(amount)`:
- `amount === 0 || !isLiveLife() || stage === EGG || state.infinite` なら何もしない
- `decline = clamp(decline + amount, 0, DECLINE_MAX(100))`
- `while (decline >= 100 && sodachi > 0)` → `decline -= 100`, `loseSodachi(1)`

**1 回の呼び出しで下がるのは最大 1**（`applyDecline(100000)` でも `-1`）。

### B-5. いのち（`state.deathMeter`）

内部値は「死亡メーター」で、**表示は反転**します（`updateMeter(el.deathBar, 100 - state.deathMeter, 'death')`）。`value <= 30` で `low`（警告色）。

`raiseDeathMeter(amount)`:
- `amount > 0 && isImmortal()` なら**何もしない**
- `crownFactor`（`crown3` 0.35 / `crown2` 0.6 / `crown` 0.8 / なし 1）
- `deathMeter = clamp(deathMeter + amount * DEATH_METER_MULTIPLIER[relationshipStage()] * crownFactor, 0, 100)`

`DEATH_METER_MULTIPLIER = { none: 1, dating: 0.75, married: 0.5 }`

`isImmortal()` = `state.maxSodachi >= 100 || hasNaotoItem('naoto_ring') || state.infinite`

### B-6. 4 ステータス

| フィールド | 初期値 | tick での自然減 |
|---|---|---|
| `hunger`（おなか） | 90 | `-0.6 × sleepFactor × hungerFactor × legendFactor` |
| `happiness`（ごきげん） | 90 | `-0.6 × sleepFactor × happinessFactor × legendFactor` |
| `energy`（げんき） | 90 | 起床時 `-0.32 × energyDecayMultiplier() × energyFactor × legendFactor` / 睡眠時 `+40`（病気中 `+16`）＋ `sleepBoost` |
| `health`（けんこう） | 100 | `healthDelta` 加算（下記） |

- `sleepFactor` = 睡眠中 0.4 / それ以外 1
- `legendFactor` = `hasPerk(90) ? 0.85 : 1`
- `energyDecayMultiplier()` = `clamp(1 - companions.length × 0.05, 0.5, 1)`
- `hasNaotoItem('naoto_crown')` を持つと 4 ステータスが毎 tick 100 に上書きされます

`healthDelta`:
```
hunger <= 0     → -3
happiness <= 0  → -2
起床中 energy<=0 → -2
isSick          → -(2 + min(3, floor(totalSicknessCount / 3)))
上記が全て 0 かつ hunger>50 かつ happiness>50 → +1
```

### B-7. 一人生データと恒久データの区別

`freshState()` の返り値は **63 フィールド**（`lifetime` を含む）。うち `lifetime` は **53 フィールド**。

**一人生データ（62 フィールド）**:
`stage, speciesLine, stageIndex, hunger, happiness, energy, health, ageTicks, sodachi, maxSodachi, growth, decline, boostTicks, recentActionTicks, sleptTicks, miracleGuard, dying, dyingTicks, transformsThisLife, declineBaseline, transformStageDone, sandUsed, bigSandUsed, dateCooldownTicks, datesThisLife, legendMet, lifeLog, infinite, infiniteForm, infiniteReturn, schemaVersion, poopCount, isSick, sicknessType, totalSicknessCount, sicknessCuredThisLife, isSleeping, lowHealthStreak, careSum, careTicks, affectionStreak, travelStreak, actionCounts, traitCounts, minigameScoreSum, minigameCount, deathMeter, transformMeter, transformOptions, items, oneTimeBoosts, partner, gender, orientationId, attractedTo, questioningEncounters, guest, companions, regionId, duel`

**ただし `discoveredStages` と `achievementsUnlocked` は `state` 直下にありながら、`resetBtn` ハンドラで明示的に引き継がれるため恒久データです。**

**恒久データ（`state.lifetime` 53 フィールド）**:
`evolutions, devolutions, transforms, clears, deaths, minigamesPlayed, sicknessCured, maxAgeReached, resets, lifeClears, bestSodachi, bestLives, flawlessLives, dexCleared, perfectCleared, pastLives, dreamEggs, nextEggLine, endingTiersReached, deviceThemeId, screenThemeId, seasonMode, devicePatternId, screenPatternId, companionsRecruited, rareCompanionsRecruited, partnersRecorded, partnersMarried, money, ownedShopItems, equippedItemId, ownedNaotoItems, consumablesUsed, ownedConsumableItems, bonusUnlockedThemeIds, regionsVisited, specialRegionsVisited, datesEnjoyed, legendsMet, minigamePlayCounts, duelTraits, duelMatchesPlayed, duelWins, duelLosses, duelDraws, duelLiesUsed, duelLiesSucceeded, duelLiesFacedAsGuesser, duelLiesDetected, duelHonestAnswersGiven, duelHonestMisread, duelLongestLieStreak, duelRecentQuestionIds`

---

## C. 種族・姿

### C-1. 21 種族 × 8 形態 = 168 形態

**通常 16 種（`NORMAL_LINES`）**: `dog`(いぬ) / `cat`(ねこ) / `bird`(とり) / `man`(おとこのひと) / `woman`(おんなのひと) / `beetle`(カブトムシ) / `stagbeetle`(クワガタムシ) / `rabbit`(うさぎ) / `fish`(さかな) / `dragon`(りゅう) / `panda`(パンダ) / `fox`(きつね) / `owl`(ふくろう) / `plant`(はな) / `robot`(ロボット) / `dinosaur`(きょうりゅう)

**レア 5 種（`RARE_LINES`）**: `god`(かみさま) / `ren`(れんくん) / `mermaid`(にんぎょ) / `unicorn`(ユニコーン) / `phoenix`(フェニックス)

- `pickRandomLine()` は `NORMAL_LINES` からのみ選びます。**たまごからレア種は生まれません**（`lifetime.nextEggLine` が指定されている場合を除く）
- 各形態は `{ emoji, label, message? }`。`SPECIES_STAGE_DESCS` に 168 件の説明文（すべて相異なる）

### C-2. 8 ライフステージと種族別の年齢境界

年齢そのものは全種で共通の 0〜100 さいです。ただし、**同じ年齢が①〜⑧のどの時期に当たるかは種族ごとに異なります**。正本は `life-stage-profiles.js` です。

共有プロファイルの開始年齢:

| プロファイル | ① | ② | ③ | ④ | ⑤ | ⑥ | ⑦ | ⑧ |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| human | 0 | 3 | 7 | 12 | 16 | 22 | 40 | 70 |
| earlyAnimal | 0 | 2 | 5 | 9 | 14 | 22 | 45 | 75 |
| longLivedAnimal | 0 | 4 | 10 | 18 | 28 | 42 | 62 | 82 |
| aquaticMetamorphosis | 0 | 5 | 12 | 22 | 34 | 48 | 66 | 84 |
| butterfly | 0 | 8 | 20 | 38 | 48 | 60 | 78 | 94 |
| beetle | 0 | 16 | 34 | 60 | 69 | 78 | 88 | 96 |
| stagBeetle | 0 | 14 | 30 | 54 | 63 | 73 | 84 | 94 |
| longLarval | 0 | 18 | 40 | 70 | 80 | 87 | 94 | 98 |
| herbaceousPlant | 0 | 6 | 14 | 26 | 40 | 55 | 72 | 88 |
| woodyPlant | 0 | 5 | 13 | 24 | 38 | 54 | 72 | 90 |
| colonyGrowth | 0 | 8 | 18 | 31 | 45 | 60 | 77 | 92 |
| jellyfish | 0 | 14 | 29 | 44 | 58 | 71 | 84 | 95 |
| fungus | 0 | 12 | 29 | 44 | 57 | 69 | 82 | 94 |

フェニックス・かみさま・おばけ・ほし・ぬいぐるみ・？？？は、生物学上の成長より現在の8段階の物語を優先するため `LINE_OVERRIDES` で専用境界を持ちます。未知の旧種族IDは従来の human 境界へ安全にフォールバックします。

`stageForAge(age, line)` はその種族の境界を後ろから走査して、最初に `age >= min` となる段階を返します。全プロファイルは100さいより前に⑧へ到達します。

`currentFormStageIndex()` は `state.infinite && state.infiniteForm` のときだけ `infiniteForm.stageIndex` を優先し、それ以外は `stageForAge(currentAge(), state.speciesLine)`。

例: 50さいでは、人間は⑦、セミは③、チョウは⑤です。同じ50さいでも、その生き物にとっての人生時期が変わります。

### C-3. へんしん

`rollTransformChance()` は `onStageChanged()` からのみ呼ばれます（**ステージ変化の瞬間だけ**）。

```
if (stage !== GROWING || transformOptions) return;
if (transformsThisLife >= transformLimit()) { transformMeter = 0; return; }
if (transformStageDone.includes(String(stageIndex))) { transformMeter = 0; return; }
chance = (transformMeter / 100) * (1 + sodachi / 200)
transformMeter = 0
if (Math.random() >= chance) return;
```

- `transformLimit()` = `3 + (hasPerk(60) ? 1 : 0)` → **1人生 3回（そだち60 で 4回）**
- 1 ステージにつき 1 回まで（`transformStageDone`）
- `transformMeter` はミニゲーム完了ごとに `+(15 + hatBonus) × (hasPerk(60) ? 1.2 : 1)`

`chooseTransform(line)`:
- **`ageTicks` は一切変更しません**。変身先の `speciesLine` に切り替えたあと、同じ現在年齢を `stageForAge(currentAge(), line)` へ通して新しい段階を導出します
- そのため、人間で中年でもセミへ変身すると幼虫段階へ移ることがあります。年齢は若返らず、100さいへ向かうにつれて変身先の後半段階へ進みます
- 変身前後で段階番号が変わった場合は、説明調にせず短い一言（例: 「まだ ちじょうには でないみたい。」）を変身メッセージへ添えます
- `lifetime.transforms += 1`, `transformsThisLife += 1`
- `rerollIdentityAndBreakupIfNeeded(line)` で `gender` / `orientationId` / `attractedTo` を再ロールし、`traitCounts` を**半減**（`Math.floor(v / 2)`）

`pickTransformCandidates()`:
- `NORMAL_LINES` から現在種族を除いて `hasPerk(60) ? 3 : 2` 件を抽選
- `eased = hasPerk(60)` / `rareMixChance = hasPerk(80) ? 0.65 : 0.5`
- レア 4 種の条件:

| 種族 | 条件（基本 / `eased`） |
|---|---|
| `god` | `avgCare >= 90 / 82` （`careSum / careTicks`） |
| `mermaid` | `traitCounts.gentle >= 3 / 2` |
| `unicorn` | `traitCounts.brave >= 3 / 2` |
| `phoenix` | `sicknessCuredThisLife >= 5 / 3` |

- 条件を満たすレアがあれば `rareMixChance` で候補 1 枠を置換

### C-4. れんくんの特殊扱い

`ren` は上記 `rarePool` から**明示的に除外**されており、独立した判定を持ちます。

```js
const renEased = hasPerk(80);   // そだち60 の緩和はかからない
const renReady = state.speciesLine !== 'ren'
  && ((minigameCount >= 5 && avgSkill >= (renEased ? 78 : 85))
      || traitCounts.romantic >= (renEased ? 3 : 5));
if (renReady && Math.random() < (renEased ? 0.3 : 0.18)) { /* 候補1枠を ren に置換 */ }
```

`isHiddenTransformLine(line)` = `line === 'ren' && !discoveredStages.some(e => e.startsWith('ren:'))`。true のときへんしん候補ボタンは **`🕯️ ？？？`**（`.transform-choice-btn.mystery`）で表示され、選ぶと `？？？の しょうたいは 「〇〇」だった…!` というメッセージと専用の storyFlash が出ます。

---

## D. 図鑑・実績・長期進行

### D-1. 図鑑

- キー形式は `"line:stageIndex"`。`state.discoveredStages` に保存
- `recordDiscovery()` が `saveState()` から呼ばれ、`stage === GROWING` かつ `speciesLine` があるときに現在形態を記録
- ヘッダー表示は **種族 168 ＋ 通常なかま 10 ＋ こいびと 16 = 194** の合算（`combinedTotal`）
- **`dex-complete` 実績の判定は種族 168 のみ**
- 既知セルは `.dex-cell.known.tappable`。タップで詳細画面（`#dexDetailOverlay`）が開き、名前・種族・ライフステージ・説明文が読めます
- ♾️ のときだけ詳細画面に `#dexDetailTransformBtn`（「この すがたに なる」）が出ます
- レアなかまセクション（`#rareCompanionDexDivider` / `#rareCompanionDexGrid`）は `rareCompanionsRecruited.length > 0` のときだけ表示。ヘッダーの合算には**含みません**

### D-2. 実績

**75 件**（`ACHIEVEMENTS`）。`condition(lifetime, state)` で判定し、`checkAchievements()` が `saveState()` から呼ばれます。

主な条件の分類:
- `lifetime` の累計を見るもの（`evolutions`, `transforms`, `clears`, `deaths`, `minigamesPlayed`, `money`, `resets` など）
- `state` の 1 人生分を見るもの（`actionCounts.*`, `traitCounts.*`, `companions.length`）
- コレクション系（`regionsVisited.length >= REGIONS.length(8)`, `companionsRecruited.length >= COMPANIONS.length(10)`, `partnersRecorded.length >= ALL_PARTNER_CANDIDATES.length(16)`, 装備15品の所有とFUN7品の初使用（K節））

**`rareCompanionsRecruited` / `specialRegionsVisited` / `datesEnjoyed` / `legendsMet` を条件にする実績は存在しません。**

### D-3. ENDING_TIERS と ♾️ 解禁

| tier | アイコン | ラベル | 条件（`getEndingTier()`） |
|---|---|---|---|
| 0 | 🎉 | ふつうクリア | 上記以外 |
| 1 | 📖 | ずかんコンプリート | `dexComplete` のみ |
| 2 | 🏅 | じっせきコンプリート | `achComplete` のみ |
| 3 | 👑 | パーフェクトクリア | 両方 |

- `lifetime.endingTiersReached` に到達した tier が永続記録される
- tier 3 到達で `lifetime.perfectCleared = true` → `#gameClearFreePlayBtn`（「♾️ の せかいへ」）が出る
- `NAOTO_ITEMS` の解禁、`COLOR_THEMES` / `PATTERNS` の tier 解禁もこれに連動
- 4 tier すべて到達すると `unlockAll`（にじ）テーマが解禁

### D-4. 人生記録 / pastLives

`state.lifeLog` に `pushLifeLog(emoji, text)` で出来事を積み、`buildLifeCard()` がカードを組み立てます。カードに載る項目:

- 現在の姿と種族名 / 到達年齢 / さいごのそだち / さいこうのそだち
- ★① ★② ★③ のバッジ
- へんしん回数 / なかま人数 / けっこん・こいびと・ひとり
- デート回数 / でんせつに であった（該当時のみ）
- 病気を乗り越えた回数 / 図鑑の進捗
- `lifeLog` の直近 8 件

`archiveLifeAndReset()` が `lifetime.pastLives` に要約 1 件を push。**上限 100 件**を超えると先頭を捨てます。

### D-5. dreamEggs

```js
lifetime.dreamEggs = { normal: 0, rare: 0 }
```

- `normal` は **そだち100** で `+1`。`ot_dreamegg` の `available()` の第 2 条件（`lifeClears >= 1` との OR）としてのみ読まれます
- `rare` は **そだち90** で `+1`。`renderPicker()` の `dreamline` で `rare > 0` のときレア 5 種も選択肢に出す**永続フラグ**として読まれます
- **どちらも消費（デクリメント）されるコードはありません**（意図未確認 → Q章）
- `lifetime.nextEggLine` は `pickDreamLine()` で読まれ、使うと `null` に戻ります

---

## E. お世話・病気・死亡

### E-1. お世話操作（すべて `withFeedback()` でラップ、実行後 `saveState()` + `render()`）

| ボタン | 前提 | 効果 |
|---|---|---|
| 🍚 ごはん (`feedBtn`) | 睡眠中は不可 | `hunger +25`, `happiness +3`, `applyGrowth(4)`, `applyDecline(-4)` |
| 〃 たべすぎ（`hunger >= 80`） | | `happiness -4`, `applyDecline(8)`, 30% で病気（`raiseDeathMeter(4)`）, `checkStoryEvents('overfeed')` |
| 🎮 あそぶ (`playBtn`) | 睡眠中不可 / `energy < 10` 不可 | `pickRandomMinigame()` → `startMinigame()` |
| 🧹 そうじ (`cleanBtn`) | `poopCount === 0` なら `disabled` | `poopCount = 0`, `happiness +5`, `applyGrowth(4)`, `applyDecline(-5)`, `checkStoryEvents('poop-clean')` |
| 💤 ねる (`sleepBtn`) | — | `isSleeping` をトグル。起床時 `sleptTicks >= 20` なら `applyGrowth(3)`, `applyDecline(-3)` |
| 💊 くすり (`medicineBtn`) | — | 病気なら治療 + `health +20`, `energy -10`, `applyGrowth(8)`, `applyDecline(-12)`, `lifetime.sicknessCured += 1`, `sicknessCuredThisLife += 1` / 病気でないなら `happiness -10`, `health -5`, `applyDecline(10)` |
| 🤗 じゃれる (`playWithBtn`) | たまご中も押せる | たまご中: `applyGrowth(4)` ／ 通常: `happiness +5`, `applyGrowth(1.5)`, `applyDecline(-2)`, なかま全員の bond `+30 (+ hasPerk(40) ? sodachi/5 : 0)` |
| 〃 連打（`affectionStreak > affectionSpamThreshold()`） | | `happiness -5`, `applyDecline(6)` |
| 💘 きゅうあい (`courtBtn`) | 睡眠中不可 | `energy -6`。詳細は G 章 |
| 🌍 せかい (`travelBtn`) | — | 「せかい」オーバーレイを開く |

`markCared()` は `applyGrowth(amount > 0, !silent)` で呼ばれ、`recentActionTicks = RECENT_ACTION_TICKS (20)`（60秒）をセットします。

### E-2. うんち

- `tick()` 内で `Math.random() < 0.08 × poopFactor` で `poopCount += 1`（上限 `MAX_POOP = 4`）
- `poopFactor`: `poop3` 0.12 / `poop2` 0.35 / `poop1` 0.6 / なし 1
- `hasNaotoItem('naoto_lantern')` で**二度と溜まらない**
- `poopCount >= MAX_POOP` で毎 tick `happiness -2`

### E-3. 病気

- `SICKNESS_TYPES` は **10 種**（`{label, badge}`）
- 発症条件: `neglected = poopCount >= 2 || health < 50 || hunger < 30 || happiness < 30`
- `hasNaotoItem('naoto_charm')` を持つと**絶対に病気にならない**
- 確率 `0.09 × sicknessChance`（`scarf3` 0.12 / `scarf2` 0.3 / `scarf` 0.5 / なし 1）
- `oneTimeBoosts.sicknessShieldCount > 0` なら 1 回消費して回避
- 発症時 `totalSicknessCount += 1`, `applyDecline(10)`, `raiseDeathMeter(6)`

### E-4. 死亡条件

2 経路あります。

1. **低体力の継続**: `health <= 0` で `lowHealthStreak += 1` かつ `raiseDeathMeter(4)`。`lowHealthStreak >= max(6, 15 - totalSicknessCount)` かつ `!isImmortal()` で `triggerDeath()`
2. **死亡メーター**: `checkMeters()` が `deathMeter >= 100` を見て `triggerDeath()`

`state.miracleGuard`（90さいで 1 回チャージ）があれば、1 の経路で 1 回だけ `lowHealthStreak = 0`, `health = 40` に復帰します。

**死亡メーターの自然上昇**:
```
fromNeglect = lerp(0, 0.8, decline / 100)
fromAge     = (age >= 70 && !hasPerk(90)) ? lerp(0, 0.5, (age - 70) / 30) : 0
raiseDeathMeter(fromNeglect + fromAge)
```

**自動回復**: `wellCared`（病気でなく、おなか・ごきげん・げんき・けんこうがすべて 60 以上）なら毎 tick `deathMeter -2`

### E-5. おわかれの まえぶれ

`updateDyingWarning()`:
- `isImmortal()` なら `dying = false`, `dyingTicks = 0` で return
- `deathMeter >= 80` で `dying = true`, `dyingTicks = DYING_GRACE_TICKS (40)`（2分）。以後毎 tick デクリメント
- `deathMeter < 80` に戻ると `dying = false` と「もちなおした!」メッセージ
- `.screen.dying` クラスで画面演出

### E-6. そだち100 の不死

- `onSodachiMilestone(100)` で `deathMeter = 0`, `dying = false`, `dyingTicks = 0`, `lowHealthStreak = 0`
- `isImmortal()` が `maxSodachi >= 100` を含むため、以後 `raiseDeathMeter()` の正の上昇がすべて no-op
- 結果、いのちバーは 100%（緑）に固定され、警告色にもなりません

### E-7. 安定ボーナス

`wellCared && recentActionTicks > 0` のとき毎 tick `applyGrowth(0.1, {silent:true})`, `applyDecline(-0.3)`。**直近 60 秒にお世話していないと効きません**（`naoto_crown` で 4 ステータス満タンでも放置では育たない）。

### E-8. おとろえの上昇（tick）

```
isSick              → +0.4
poopCount >= MAX    → +0.5
hunger <= 0         → +0.3
happiness <= 0      → +0.3
起床中 energy <= 0  → +0.3
health <= 0         → +0.6
```

---

## F. そだちシステム

### F-1. コスト曲線

```js
SODACHI_COST_BANDS = [
  { max: 19, cost: 9 }, { max: 39, cost: 11 }, { max: 59, cost: 20 },
  { max: 69, cost: 38 }, { max: 79, cost: 55 }, { max: 89, cost: 75 },
  { max: 99, cost: 100 },
];
```

`sodachiCost(value)` は `value <= band.max` の最初の band の `cost` を返します。

### F-2. 増減

- 増: `gainSodachi(n)` → `sodachi += 1`, `lifetime.evolutions += 1`。`sodachi > maxSodachi` なら `maxSodachi` 更新 ＋ `lifetime.bestSodachi` 更新 ＋ `maxSodachi % 10 === 0` で `onSodachiMilestone()`
- 減: `loseSodachi(n)` → `sodachi -= 1`, `lifetime.devolutions += 1`, メッセージ ＋ `checkStoryEvents('devolve')`

**節目報酬は `maxSodachi` の更新時にのみ発火するため、下がって再到達しても二重取りできません。**

### F-3. そだち特典（`SODACHI_PERKS`）

| 節目 | 名前 | コイン | コード上の実効果 |
|---|---|---|---|
| 30 | はじめてのごほうび | 60 | 誕生日などの倍率・お祝いの条件は維持 |
| 40 | なかまのわ | 80 | 仲間の出会い・きずなの補助 |
| 50 | こいのきざし | 100 | 求愛の補助・デート解禁 |
| 60 | へんしんのちから | 150 | 候補・回数・メーターの既存特典 |
| 70 | たびだち | 220 | 特別な旅先と伝説の出会い解禁 |
| 80 | レアのきざし | 300 | レア候補・仲間の既存条件 |
| 90 | でんせつ | 450 | rareの夢1個・自然減軽減・金色オーラ |
| 100 | さいこうのそだち | 800 | normalの夢1個・虹色オーラ。命回復や不死化はしない |

固定合計2160。節目自体へ倍率は掛けず、別枠5000はない。既存の`coinMultiplier()`は誕生日などの対象収入に残る（K-5）。

### F-4. オーラ

```js
el.screen.classList.toggle('rainbow-aura', state.maxSodachi >= 100 && !isOver);
el.screen.classList.toggle('legend-aura', state.maxSodachi >= 90 && state.maxSodachi < 100 && !isOver);
```

`maxSodachi` 基準なので、そだちが下がってもオーラは残ります。

### F-5. 誕生日（`onBirthday(age)`）

毎年: `applyGrowth(2, silent)`, `applyDecline(-5, silent)`, コイン `round((3 + maxSodachi/25) × coinMultiplier())`

| 条件 | 演出・報酬 |
|---|---|
| `age % 10 === 0 && hasPerk(30)` | `🎁 ○○さいの おいわい!` ＋ かいふくアイテム 1 個 ＋ コイン `round((60 + maxSodachi×1.2) × coinMultiplier())` |
| `age % 5 === 0` | `🎂 ○○さいに なった!` ＋ かいふくアイテム 1 個 |
| それ以外 | `setBirthdayToast('🎂 ○○さいに なった')`（操作を止めないトースト） |
| `age === 90` | `miracleGuard = true` ＋ `🌅 ここまで よく いきてきたね…` |

---

## G. 恋愛

### G-1. ジェンダー

`GENDERS = ['male', 'female', 'nonbinary']`、重み `[47.5, 47.5, 5]`
`GENDER_LABELS = { male: '男の子', female: '女の子', nonbinary: 'ノンバイナリー' }`

`speciesLine === 'man'` は `male` 固定、`'woman'` は `female` 固定。それ以外は重み付き抽選。

### G-2. 恋愛タイプ

`ORIENTATION_ROLL_POOL = ['straight','gay','bi','pan','aro','questioning']`、重み `[68, 8, 12, 5, 2, 5]`
`RESOLVED_ORIENTATIONS = ['straight','gay','bi','pan','aro']`（`questioning` の収束先）

`attractedToFor(gender, orientationId)`:

| タイプ | 結果 |
|---|---|
| `aro` | `[]`（**誰も恋愛対象にならない**） |
| `pan` / `questioning` | `['male','female','nonbinary']` |
| `bi` | シャッフルして 65% で 2 種、35% で 3 種 |
| `straight` | `nonbinary` → `['male','female']` / `male` → `['female']` / `female` → `['male']` |
| `gay`（その他） | `[gender]`（自分と同じジェンダー） |

`orientationLabel(orientationId, gender)` は `gay` のときだけジェンダーで表示を変えます: `male`→「ゲイ」/ `female`→「レズビアン」/ `nonbinary`→「恋愛対象：同じジェンダー」。

### G-3. クエスチョニング

- `questioningResolveThreshold()` = `isEquipped('questioning_fast') ? 2 : QUESTIONING_RESOLVE_THRESHOLD(4)`
- `checkQuestioningResolution()` は**きゅうあいを押すたび**に `questioningEncounters += 1`。しきい値に達すると `RESOLVED_ORIENTATIONS` から重み付き抽選で収束（`questioning` には戻らない）
- プロフィール表示: `クエスチョニング — さがしちゅう N/4`
- `#profileOrientationHelpBtn`（`？`）は `aro` と `questioning` のときだけ表示され、`#profileOrientationHint` に説明文が開閉します

### G-4. きゅうあい（`courtBtn`）

分岐は以下の順:

1. **睡眠中** → 「ねている… おきてから きゅうあいしよう」
2. `energy -6`, `affectionStreak = 0`, `travelStreak = 0`
3. **クエスチョニング収束** → `おおきな きもちの へんかを かんじた…`
4. **こいびとが すれちがい中** → G-6
5. **こいびとあり** → `happiness +3`, `reinforceRelationship()`。けっこん成立なら `applyGrowth(30)`, `applyDecline(-20)`, `lifetime.partnersMarried` に記録
6. **こいびとなし** → 相手抽選

相手抽選:
- `regionCandidates = findRegion(state.regionId).candidates || []`
- `state.guest` があれば 60% で `guestCandidate(state.guest)` を優先
- **候補が 0 人（とくべつな たびさき）なら** `happiness +2` と「ここには だれも いない… でも、ひとりの じかんも わるく なかった」で終了

相互マッチ判定 `candidate.attractedTo.includes(state.gender) && state.attractedTo.includes(candidate.gender)`:
- 不成立 → `happiness +2` ＋ `COURT_FRIEND_REACTIONS`（失敗扱いにしない）
- 成立 → 成功率:
```
traitBonus     = affinityTrait ? min(0.3, traitCounts[trait] × 0.03) : 0.1
happinessBonus = (happiness / 100) × 0.15
flowerBonus    = flower3 0.32 / flower2 0.2 / flower 0.12 / なし 0
sodachiBonus   = hasPerk(50) ? 0.1 + min(0.2, sodachi/500) : 0
successChance  = clamp(0.35 + 合計, 0.15, 0.85)
```
- 成功 → `partner` 生成（`affection: 100, married: false, bondCount: 0`）, `happiness +8`, `applyGrowth(10)`, `applyDecline(-5)`, `lifetime.partnersRecorded` に記録
- 失敗 → `happiness -3`, `applyDecline(2)`

### G-5. けっこん

- `reinforceRelationship()` が `affection += PARTNER_FLIRT_AFFECTION_BOOST (30)`, `bondCount += 1 + courtBoost`
- `marriageBondThreshold()` = `max(2, (isEquipped('marriage_fast') ? 4 : MARRIAGE_BOND_THRESHOLD(8)) - (hasPerk(50) ? 2 : 0))`
- 達成で `married = true`, `bondCount = 0`

### G-6. すれちがい

`rerollIdentityAndBreakupIfNeeded(line)` はへんしん時（および ♾️ の図鑑変身時）に呼ばれます。

- 相性が保たれている場合: すれちがい中なら `mismatched = false`, `repair = 0` に復帰し「また きもちが ぴったり かさなった!」
- 相性が崩れた場合: **即破局させず** `partner.mismatched = true`, `partner.repair = 0`

すれちがい中の挙動:
- `decayRelationship()` の減衰が `mismatchFactor = 2.5` 倍
- きゅうあいは `affection += 30`, `repair += 1`, `happiness +2` になり、**けっこんには進みません**
- `repair >= MISMATCH_REPAIR_NEEDED (3)` で `mismatched = false`, `applyGrowth(12)`, `applyDecline(-15)`, 「それでも いっしょに いる ことに した」
- 表示は `💔 🦊 もりの きつね(すれちがい)`

### G-7. 維持減衰と破局

```js
PARTNER_AFFECTION_DECAY_PER_TICK = 100 / (RELATION_DECAY_YEARS(28) × AGE_TICKS_PER_YEAR(20))
                                 ≒ 0.1984 / tick
```

`decayRelationship()`（`tick()` から）:
- `affectionDecayFactor`: `partner3` 0.1 / `partner2` 0.35 / `partner1` 0.6 / なし 1
- `affection -= 0.1984 × affectionDecayFactor × mismatchFactor`
- `affection <= 0` で破局: `partner = null`, `raiseDeathMeter(breakupPenalty(wasMarried))`, `applyDecline((married ? 20 : 12) × (hasPerk(50) ? 0.5 : 1))`

`breakupPenalty()`: `BREAKUP_DEATH_PENALTY = { dating: 10, married: 20 }` × (`breakup_ease` 装備で 0.5) × (`oneTimeBoosts.breakupShield` が `'full'` で 0 / `'half'` で 0.5、いずれも 1 回消費)

### G-8. デート（そだち50）

- 入口: `#worldDateBtn`（「せかい」オーバーレイ内）。`hasPerk(50)` でないと `hidden`
- `dateBlockReason()` が null 以外なら `.blocked` クラス ＋ `#worldDateHint` に理由表示（**`disabled` にはしない**）
- ブロック理由: 「まだ デートには さそえない」「いまは デートに いけない」「いま こいびとが いない」「ねている…」「さっき デートしたばかり…」
- 効果: `affection += DATE_AFFECTION_BOOST (45)`, `happiness +12`, `energy -6`, `hunger -4`, `applyGrowth(5)`, `applyDecline(-4)`, `datesThisLife += 1`, `lifetime.datesEnjoyed += 1`
- **コインもアイテムも出ません。`bondCount` も動かしません**
- `dateCooldownTicks = DATE_COOLDOWN_TICKS (60)`（3分）。tick でのみデクリメント
- 文章は `DATE_PLANS`（10）× 地域 × `DATE_TRAIT_LINES`（5 traits × 3 行）× `DATE_CLOSINGS`（6）

---

## H. なかま

### H-1. 通常なかま（`COMPANIONS`）— 10 人

| id | 表示 |
|---|---|
| `shiba` | 🐕 げんきな しばいぬ |
| `tanuki` | 🦝 いたずら たぬき |
| `penguin` | 🐧 おっちょこちょい ペンギン |
| `owl` | 🦉 ものしり ふくろう |
| `rabbit` | 🐰 すばしっこい うさぎ |
| `hedgehog` | 🦔 はずかしがり はりねずみ |
| `koala` | 🐨 のんびり コアラ |
| `otter` | 🦦 あそびずき カワウソ |
| `hamster` | 🐹 ほおぶくろ ハムスター |
| `squirrel` | 🐿️ おっちょこちょい リス |

### H-2. レアなかま（`RARE_COMPANIONS`）— 5 人

| id | 表示 | vibe |
|---|---|---|
| `punyu` | 🫠 とけかけの ぷにゅ | キモかわ |
| `sekizou` | 🗿 むひょうじょうの せきぞう | シュール・渋い |
| `hakuchou` | 🦢 こうごうしい はくちょう | 神々しい・美しい |
| `chameleon` | 🦎 サングラスの カメレオン | おしゃれ・かっこいい |
| `kinoko` | 🍄 しゃべる きのこ | 意味不明・笑える |

`allCompanionsById(id)` が両配列を横断して引きます。

### H-3. 出会い（`scheduleCompanionEncounter()`）

- 遅延: `hasPerk(40) ? 30,000〜80,000ms : 45,000〜120,000ms`（`setTimeout` で自己再帰）
- 発火条件: `!gameActive && stage === GROWING && !isSleeping && !transformOptions && !message && !pendingCompanionId && !isAnyMenuOverlayOpen()` かつ候補が残っている
- `rareRemaining` は `hasPerk(80)` のときだけ非空
- `useRare = rareRemaining.length > 0 && (remaining.length === 0 || Math.random() < RARE_COMPANION_CHANCE(0.35))`
- `openCompanionInvite(companion, isRare)` → **全画面オーバーレイ**（`#companionInviteOverlay`, z-index 8）で 62px のキャラと「○○が あそびに さそってきた!」／レアは「○○が じっと こっちを みている!」＋ `.rare` の夜空色演出
- 「あそぶ!」→ `startMinigame(pickRandomMinigame())` / 「また こんど」→ `pendingCompanionId = null` で解散

### H-4. 加入（`finishMinigame()` 内）

- `rawScore >= COMPANION_RECRUIT_THRESHOLD (50)` で加入
- レアかどうかで記録先を分岐: `lifetime.rareCompanionsRecruited` / `lifetime.companionsRecruited`
- `state.companions` に `{ id, bond: 100 }` を push
- メッセージはレアなら `companion.joined`、通常なら `○○が なかまに なった!`

### H-5. bond と離脱・再会

```js
COMPANION_BOND_DECAY_PER_TICK = 100 / (28 × 20) ≒ 0.1786 / tick
COMPANION_PLAYWITH_BOND_BOOST = 30
```

- `bondDecayFactor` = (`bond3` 0.1 / `bond2` 0.35 / `bond1` 0.6 / なし 1) × (`hasPerk(40) ? 0.5 : 1`)
- `bond <= 0` でその仲間だけ `state.companions` から離脱。`applyDecline(8)` ＋ メッセージ
- **`lifetime.companionsRecruited` は消えない**ので、同じ人生でも再度出会いイベントで戻ってきます
- 周回すると `state.companions` は空に戻ります（永続記録は残る）

---

## I. 地域・季節・旅

### I-0. 世界の表示順（2026-09-14）

- 世界を構成する4要素の表示順は **じかん → てんき → きせつ → ばしょ**。短い周期・小さな環境変化から、より長い周期・大きな世界へ広がる、という概念上の意味を持たせる。今後のカードゲームのカード裏面でも、同じ順序・同じ概念を用いる。
- ホームの現在の環境、「せかい」の「いまのせかい」と効果説明、同じ要素を並列に示す案内文をこの順序で揃える。
- 操作は「せかい」で **じかん → てんき → きせつ**。ばしょは現在の「たび」による独立した背景／場所選択を維持し、4つ目の同形式の設定欄を追加しない。
- 表示順と計算・保存の順序は区別する。選択肢、現在値の取得、背景変更、ゲームへの補正、保存データのID・構造は変更しない。

### I-1. 地域（2026-09-11更新）— おうち＋通常の旅先10か所

`REGIONS` はおうちを含む11件。こいびと候補は18人で、おうちには候補を置かない。

| id | 表示 | こいびと候補 |
|---|---|---|
| `home` | おうち | なし（拠点） |
| `city` | とかい | ビルのねこ社長、となりまちのロボット |
| `countryside` | いなか | のはらのうしさん、はたけのひまわりさん |
| `forest` | もり | もりのクマさん、こだちのシカ |
| `mountain` | やま | がけのヤギさん、たかねのワシ |
| `snow` | ゆきぐに | ゆきのせいれい、とけないゆきだるま |
| `sea` | うみ | いわばのタコさん、うみのにんぎょ |
| `deepsea` | しんかい | ひかるチョウチンアンコウ |
| `river_lake` | みずべ | ぬまのワニさん |
| `jungle` | ジャングル | やさしいゴリラ、あみものがすきなクモさん |
| `desert` | さばく | さばくのサソリさん、オアシスのサボテンさん |

「かわ・みずうみ」は「みずべ」へ表示名を変更。保存用id `river_lake`、訪問歴、既存の人生記録は移行せず引き継ぐ。

### I-2. とくべつな旅先 — 2か所

| id | 表示 | 滞在中の楽しみ |
|---|---|---|
| `star_stop` | ほしぞらのていりゅうじょ | いつも星空。星を見送り、ときどき星のかけらを拾う |
| `memory_lake` | きおくのみずうみ | 保存済みの人生記録が水面にうつる。記録がなければ今の自分をながめる |

- そだち70の特典で開く。候補は0人。`findRegion(id)` は通常・特別の両方を検索する。
- 訪問歴は `lifetime.specialRegionsVisited` に記録し、通常地域の周遊実績へ混ぜない。
- 両方とも機嫌の自然減×0.85。星空は遊ぶ疲れ×0.9、湖は睡眠回復×1.15。
- 地域の小さな出来事は既存の150〜300秒ごとの抽選（45%）を使う。育成中・起きている・病気や会話やゲームやメニュー等がないときに限り、少量の機嫌・元気・おかねを得る。移動のたびに報酬を配る仕組みではない。

### I-3. たび（`travelToRegion(region)`）

- `region.special && !hasPerk(70)` なら拒否
- 睡眠中は不可
- `affectionStreak = 0`, `travelStreak += 1`
- `travelSpamThreshold()`（基本 `TRAVEL_SPAM_THRESHOLD = 3`、`travel_threshold` 装備で増加）を超えると「たびづかれ」: `happiness -3`, `applyDecline(5)`
- `oneTimeBoosts.travelGuarantee` があれば 1 回だけ「たびづかれ」を回避
- 通常時: `applyGrowth(初訪問 ? (special ? 12 : 6) : (special ? 4 : 2))`, `applyDecline(-2)`, `happiness += (5 + travelBonus) × (hasPerk(70) ? 2 : 1)`
- `travelBonus`: `travel1` 装備で2、なしは0。ごほうびを持つ場合、既存の確認で1個使う特別な旅も選べる。
- 常に `energy -6`, `hunger -4`

### I-4. 季節と天気（2026-09-11更新）

- 季節は自動（月から判定）か春・夏・秋・冬を選ぶ。
- 装飾とキャッシュは実際の地域idで切り替える。山は山、深海は水中、みずべは水辺、ジャングルは熱帯の装飾を使用する。
- 深海は上昇する泡と光、星空の停留所は星空、記憶の湖は水面の光。ジャングルと砂漠は冬も雪の季節飾りにしない。
- 地上の手動天気を優先する。自動の場合、おうちでは2時間以内の現在地の観測を使い、それ以外は旅先の気候と季節から3時間単位で予想する。ジャングルと砂漠の予想では冬の雨を雪へ変換しない。
- 深海と星空の停留所では地上の天気と季節の補正を使わない。時間帯による生活リズムは保つ。選んだ天気・季節は保存したまま、地上へ戻ると反映される。「せかい」では水中／いつも星空と表示し、季節は「地上は…」と区別する。
- 天気・時間帯に加え、山・みずべ・ジャングル・砂漠にも地域の出来事がある。深海と特別な旅先には専用の出来事を使い、水中の雪だるまや蝶などを出さない。

### I-5. 滞在効果と伝説（2026-09-11更新）

地域カードには効果・出やすいゲーム・地域の楽しみ・候補人数を表示する。倍率は時間／天気／季節／地域を合わせて各0.7〜1.5に収めるため、他の効果と重なると差が上限で小さくなる。

| 地域 | 今回の地域単独の効果 |
|---|---|
| ゆきぐに | 満腹の自然減×1.05、睡眠回復×1.2、遊ぶ疲れ×0.9 |
| ジャングル | 出会い×1.4、満腹の自然減×1.05 |
| さばく | ゲームのおかね×1.2、満腹の自然減×1.1 |

伝説は未遭遇を優先した候補内で、マスターの `affinityRegions` に滞在していれば重み2、他は1。全ての地域に全ての伝説の可能性を残す。鳥居は田舎・星空、階段は砂漠、イカは海・深海、あかりは森・田舎、鏡はみずべ・記憶の湖。既存のそだち70の解禁条件、1人生1回の制限、遭遇率と報酬を維持する。

---

## J. ミニゲーム

### J-1. 現在の構成（2026-09-11再計測）

| 指標 | 値 |
|---|---|
| 基本プール | 86本、82カテゴリ |
| 地域のゲーム | 通常の旅先10か所に各1本 |
| 季節のゲーム | 4季節に各1本 |
| 重複を除いた全体 | **100本** |

山は「岩場のぼり」、雪国はスキー／スノーボード。岩場のぼりは、岩を選び、針が緑の範囲に入った瞬間につかんで12段の山頂を目指す。3段ごとに休憩点を記録し、3回つかみ損ねると最後の休憩点へ戻る。標準30秒、ゲーム時間設定が適用される。

保存用id `downhill-mountain` は互換性のため継続。ゲーム名・遊び方・カテゴリを更新し、過去の回数と自己ベストを保持する。

### J-2. 抽選ロジック（2026-09-11更新）

- **全100本をどの地域・季節でも遊べる**。地域や季節は出やすさを変え、他のゲームを除外しない。
- 未プレイと回数の少ないゲームを優先。滞在地域のゲームは重み×1.45、地上の現在季節のゲームは×1.25と追加チケットで優遇する。
- 同じ見た目の旧ベース地域を優遇へ混ぜない（山に雪国、深海に海、みずべに森の優遇を付けない）。
- 時間・天気・地上の季節・地域のジャンル補正も適用する。雪の名前補正から山の岩場のぼりを外す。
- 到着後2回、季節切り替え後1回はキューの近傍から該当ゲームを前へ寄せる。直前と同じゲームや同じ系統（生成関数が同じカテゴリどうし。road と perspective3d、realFishing と fishing は同じ系統）の3連続を可能な範囲で避ける。追加チケットがあるため、全100本の一巡前に同じゲームが出ることはある。

### J-3. 結果処理（`finishMinigame(score, customMessage)`）

```
rawScore = clamp(round(score), 0, 100) // 記録・ランク・勧誘に使う実点
// 現行ショップ品の報酬・失敗判定。装備はゲーム開始時の1枠。
glassesBonus = startEquipment === 'glasses' ? 10 : 0
smallCharmBonus = oneTimeBoosts.minigameBoost === 'small' ? 25 : 0
rewardFailureScore = clamp(rawScore + glassesBonus + smallCharmBonus, 0, 100)
greatCharmActivates = oneTimeBoosts.greatReward && rawScore >= 70
// 大成功のおまもりは得点を増やさず、ごほうび1個と追加せいちょう14。
// 実点70未満なら発動を待つ。
happiness += round(5 + rewardFailureScore/100 × 20)
energy -= roundedEnvironmentCost // 通常12。バンドは25%減、失敗保険は0
transformMeter += (hat ? 34 : 25) * (hasPerk(60) ? 1.2 : 1)
```

旧セーブ互換のみ: 以前に支払い・発動予約済みだった`minigameBoost === 'big'`は、次の有効なゲーム完了で旧来の報酬判定+100を一度だけ適用して解除する。現行の大成功のおまもりはこの経路へ入らず、実点・記録・ランク・勧誘には旧予約の補正も加えない。

| 報酬判定 | 条件 | 結果 |
|---|---|---|
| 大成功 | 70以上 | せいちょう14、おとろえ-8、お楽しみ1個、基本5〜11コイン、12%でごほうび |
| ふつう | 30〜69 | せいちょう7、おとろえ-3、2コイン |
| 失敗 | 30未満 | おとろえ+8、命ダメージ2。スコアほけんはこの減少と元気消費を防ぐ |

実点の記録・ランク・勧誘は補正前。ラッキー・星・クローバー・大成功のおまもりはK節を参照。中断では報酬・スタンプ・予約効果を精算しない。

### J-4. 難易度（`ageDifficulty()`）

```js
base = clamp(currentAge() / MAX_DIFFICULTY_AGE(60), 0, 1)
return (pendingCompanionId && hasPerk(40)) ? base * 0.7 : base
```

### J-5. 時間設計の定数

| 定数 | 値 | 用途 |
|---|---|---|
| `MG_REVEAL_MS` | 480 | 判定と `onComplete` の最小間隔 |
| `MG_TIMED_CHOICE_GRACE_MS` | 700 | 問題を読む猶予（タイマー開始前） |
| `MG_TIMED_CHOICE_MIN_MS` | 2200 | 判断系の最低保証時間 |
| `MG_STEP_MIN_MS` | 2500 | めいろ／あしば系の最低保証時間 |
| `MG_ACTION_START_GRACE_MS` | 900 | アクション系の開始猶予 |

代表的な時間制限は `MG_TIMED_CHOICE_GRACE_MS + lerp(高難度前, 高難度後, difficulty)` の形。

### J-6. 全共通 UX ルール（コード内コメントとして明文化されているもの）

`script.js` の「ミニゲーム きょうつうの UXルール」コメントに 11 項目が記載されています。

1. 選択式は判定した瞬間に進めない。`revealAndProceed()` で結果を見せてから進む
2. 判定と `onComplete` を同一フレームで行わない（最低 `MG_REVEAL_MS`）
3. 誤タップを完全な無反応にしない
4. 回避／衝突系は判定成立と障害物消去のタイミングを分ける
5. 2 段階構成のゲームは最後の操作の後に必ず結果を見せる
6. 正解と不正解で同じ演出を使い回さない
7. 新カテゴリ追加時は `minigameCategoryOf` 登録ループを必ず通す
8. 色だけに頼らず ⭕/❌/✓ の記号でも正誤を伝える
9. 静止画面の判断系はタイマーを問題表示と同時に開始しない（`MG_TIMED_CHOICE_GRACE_MS`）
10. 高難度でも `MG_TIMED_CHOICE_MIN_MS` / `MG_STEP_MIN_MS` を最低保証する
11. （`makeSwipeThrowGame` にはスワイプ不成立時の時間制限あり）

### J-7. せいかくクイズ

`quiz` カテゴリ（7 変種）だけが `state.traitCounts[choice.trait] += 1` を行います。これが `mermaid` / `unicorn` / `ren` の解禁条件に直結する唯一の経路です。

---

## K. アイテム・ショップ・経済（2026-09-15更新）

最新決定は冒頭のV2仕様とお楽しみ廃止仕様を正本とする。2026-09-14の[設計](docs/superpowers/specs/2026-09-14-items-economy-design.md)・[カタログ](docs/superpowers/specs/2026-09-14-items-economy-catalog.json)は変更前の記録である。本節は他節に残る旧装備系列・即時購入効果・回復品の記述に優先する。全品の入口・実行処理・制限・保存テストは[QA対応表](docs/qa/items-economy-2026-09-14.md)。過去の監査資料は当時の記録のまま残す。

### K-1. 所有と購入と使用

通常装備14品は永久所有、購入時に装備し、同時に1枠。達成品4品は該当ゴールで自動取得し通常装備枠を使わない。使い切りは`lifetime.itemInventory`へ保存し、`state.items`は同じ在庫への互換参照。新人生・旧セーブ・再読み込み・無限モード往復でも残る。購入は入庫だけで、使用・対象確認時に1個消費する。予約・発動済みの効果はその人生限り。関係・旅の予約は発動まで在庫を減らさず、無効・取消なら不消費。

`CONSUMABLE_ITEMS`は12品（ラッキー1品・既存販売9品・新規救命と鏡2品）。旧`c_courtbig`は販売終了・履歴互換用。旧big求愛予約は350を一度だけ返金して解除する。旧セーブの他の支払い済み予約・所持・貯金・実績は没収しない。

### K-2. 通常装備14品（合計5640コイン）

| ID | 名前 | 価格 | 効果 |
|---|---|---:|---|
| `flower` | おはな | 120 | 成功率+10ポイントは維持。求愛時に花を差し出す演出と、効果が適用された表示を追加。 |
| `ribbon` | リボン | 120 | ごきげんが25以下で自動的に100へ回復。通常時の自然減軽減なし。 |
| `bowtie` | ちょうネクタイ | 180 | おなかが25以下で自動的に100へ回復。通常時の自然減軽減なし。 |
| `poop1` | トイレットペーパー | 240 | うんち3個以上で全部自動掃除。待ち時間なし。手動掃除回数・成長・掃除実績を増やさない。 |
| `scarf` | マフラー | 300 | 病気を通常の薬と同じ効果で自動治療。手動medicine回数を増やさない。発病率・冬雪補正は廃止。 |
| `glasses` | サングラス | 360 | 報酬・失敗判定を+10。実点、ランク、自己ベスト、仲間勧誘の条件は別に維持。 |
| `energy1` | げんきバンド | 360 | 自然減18%軽減を維持し、ゲーム終了時の元気消費を25%軽減（基準12→9）。 |
| `hat` | シルクハット | 540 | ゲームごとの変身メーターを+9（25→34）に変更。標準状態で4回→3回を明示。 |
| `travel1` | リュックサック | 480 | 旅のげんき・おなか消費0。連続旅行の疲れ、ごきげん、訪問記録、特別地域条件は維持。 |
| `sleepboost1` | ふかふかまくら | 360 | 「ねる」を押すと即げんき100。通常の睡眠状態は維持。 |
| `star` | スターバッジ | 360 | 通常成功の2コインだけ4コインへ。大成功・日次・その他のコインは変えない。 |
| `bond1` | おともだちバッジ | 600 | なかまのbondが25以下で自動的に100へ。通常の自然減は維持。じゃれる・加入記録・シール・実績を増やさない。 |
| `partner1` | らぶれたー | 720 | なかよし度が25以下で自動的に100へ。通常の自然減は維持。関係成立を自動化せず手紙の思い出を維持。 |
| `crown` | かんむり | 900 | 命ダメージ15%軽減を維持。身につけている時、けんこう0が続いて倒れる直前に、一生1回だけけんこうを30へ戻す。 |

### K-3. 使い切り・道具・達成品

| ID | 名前 | 価格 | 効果・取得 |
|---|---|---:|---|
| `c_coin2` | ラッキーコイン | 非売品 | ショップ販売を廃止。日次チャレンジの追加おみやげとして1日1個もらい、効果は次の大成功2倍を維持。 |
| `c_safety` | スコアほけん | 20 | 次の失敗1回で、おとろえ・命のペナルティと、そのゲームの元気消費を防ぐ。 |
| `c_mgsmall` | やる気のおまもり | 40 | 次のゲームの報酬・失敗判定に+25を維持し、価格を下げる。勧誘は実点で判定。 |
| `c_mgbig` | 大成功のおまもり | 120 | 次に実点70以上で完了したゲームで通常のせいちょう14に追加14（合計28）を得る。2倍中は合計56。専用ごほうびは付与しない。 |
| `c_sickshield` | びょうきよけのおふだ | 60 | 3回の予防を維持して60へ。発病を防いだ瞬間と残り枚数を明示。 |
| `c_growth` | せいちょうドリンク | 90 | 5分追加・最大10分・倍率2倍を維持して90へ。5分ぶん入る時に使い、入らなければ消費しない。 |
| `c_courtsmall` | こいのおまもり | 50 | 相互の恋愛対象が合う初回求愛の成功率に1回だけ+20ポイント。合計上限85%。 |
| `c_courtbig` | こいの大おまもり | 非売品 | 新規販売を終了し、こいのおまもりへ統合。旧bigが発動待ちのセーブは現行価格350を一度だけ返金して旧予約を解除。所有・使用履歴は残す。 |
| `c_breakhalf` | なかなおりのおまもり | 60 | すれちがい中の次の「向き合う」会話の進行を+1し、通常3回の修復を2回にする。 |
| `c_breakfull` | きずなのおまもり | 100 | なかよし度が0になった時、1回だけ度数を10へ戻し、60秒の話し合いの猶予を作る。 |
| `c_travel` | たびのおまもり | 70 | 次の旅の疲れを無効化し、その土地・環境に合う小イベントを2候補から1つ選んで体験する。 |
| `naoto_charm` | なおとのおまもり | 非売品 | 70歳以降の年齢由来リスク28%軽減を維持。説明を実効に合わせ、働いている時だけ小さな光を出す。 |
| `naoto_lantern` | なおとのランタン | 非売品 | 各訪問済み地域にランタン専用の短い寄り道を用意。育成10分に1回選べ、その地域のあかりの思い出を残せる。 |
| `naoto_ring` | なおとのリング | 非売品 | 達成記録として所有を維持。旧合言葉・専用特別デートの経路は廃止。新しい効果は未実装。 |
| `naoto_crown` | なおとのかんむり | 非売品 | 達成記録として所有を維持。お楽しみ7品への追加反応は廃止。新しい効果は未実装。 |
| `new_life_patch` | いのちのばんそうこう | 160 | 命が40以下のとき、命30・けんこう20を戻す。一生に1回。 |
| `new_transform_mirror` | へんしんのこかがみ | 80 | 変身候補が出たとき、1候補だけを合法な同じ候補プールから引き直す。1回の候補提示につき1個まで。 |
| `new_themed_pack` | テーマシールパック | 60 | 「けしき／なかま／あいてむ」など選んだ分類から3枚。重複救済は通常パックと同じ。 |

お楽しみ7品は販売・配布・使用をすべて廃止。旧在庫・所有道具は[廃止仕様](docs/superpowers/specs/2026-09-15-fun-items-retirement.md)に従い一度だけ返金する。専用ごほうびも廃止済み。通常のコイン報酬は維持する。

待ち時間は残存する機能ごとの活動tickで進む。かんむり・ばんそうこう・同じ相手へのきずな保護は一生1回。90歳の既存の奇跡がかんむりより先。命20以下の猶予・自然回復・100歳のお別れを変更しない。

### K-4. 記録・夢・コレクション

手紙・灯り・通常の旅の思い出は軽い構造化記録として永久保存する。お楽しみ専用の写真・曲・反応と花火由来の記録は廃止。既存BGM設定は無料。選んだ灯りや寄り道を自然観測実績へ数えない。

夢はそだち90でrare、100でnormalを1個。次の卵でnormal22種・rare8種を予約し、孵化成功時だけ消費する。隠しrenは選択対象外。シール330・色41・柄40、合計411の収集対象を維持する。色・柄は無料鑑賞。普通パック30で3枚、テーマパック60で分類指定3枚、かけら12で未所持優先3候補から1枚。取消は無料、全所持なら重複と表示する。旧装備シールの枚数・貼付位置は正規IDへ移し、旧キャラクターの履歴は変更しない。本編図鑑・加入・隠し条件をシールで飛ばせない。

### K-5. 収入とPERFECTへの費用

そだち30/40/50/60/70/80/90/100の固定支給は60/80/100/150/220/300/450/800、合計2160。倍率と100到達別枠5000は廃止。誕生日・段階変化・中年・日次・伝説・不在・シールお題の既存収入と条件は維持する。

ゲームの実点・自己ベスト・ランク・勧誘・日次スコアと報酬補正を分離。報酬判定30〜69で2コイン、70以上は従来の基本報酬5〜11（環境等で変化）、失敗・中断0。サングラス+10、やる気+25は報酬・失敗判定だけ。大成功のおまもりは実点70以上で発動する。専用ごほうびの抽選・確定付与は廃止。スターバッジは通常成功2コインのみ4コインへ変更する。

全アイテム実績は現在の通常装備14品の所有をIDで確認する。廃止されたお楽しみの所有・初使用を条件にせず、専用実績も削除する。全装備の現行価格合計は5640コイン。

> **2026-09-29 更新(RH-10・P1-8 ①、オーナー決定)**: 現在の `item-all` は、通常装備(V2 の 10 品。冒頭の V2 仕様が正本)を全部持っていることと、使い切り 12 品を「一度でも手に入れた」(使った記録か、いま持っている)ことで判定する。救命のおまもり(`c_life_charm`)は持っていれば数えるので、PERFECT に「一度死にかける」ことは要らない。PERFECT・解放済みの実績は取り消さない。上の「14品」は 2026-09-14 時点の記述。

クイックは全50本、通常ランも1本ずつも1ラン1ゲーム・1精算。記録区分を保持し、星は共通quick-run種。音声初期値はよみあげ、選択済み設定と読み上げ中の音量調整を保持する。

---

## L. 通信

### L-1. あいてコード（`GUEST_CODE_PREFIX = 'NAOTOCCHI1:'`）

- 新コードは任意の一生ごとのoriginIdを含み、旧コードも読み込める。旧コードの同じ姿の別個体・姿が変わった同一個体には識別の限界がある。オフラインコードの本人性を認証する機能ではない。
- `encodeGuestCode()`: `btoa(encodeURIComponent(JSON.stringify(payload)))` にプレフィックスを付与
- `decodeGuestCode(raw)` で `state.guest` に読み込み
- `state.guest` がいると、きゅうあい時に **60% の確率で優先的に**相手候補になります
- ゲストとこいびとになると、その種族・形態を `recordDiscoveryKey()` で図鑑に記録します（`partnersRecorded` には入らない）
- `state.guest` は一人生データ（周回で消える）

### L-2. うそつきしょうぶ

| 定数 | 値 |
|---|---|
| `DUEL_QUESTIONS` | 150 問 |
| `DUEL_MATCH_QUESTION_COUNT` | 5 |
| `DUEL_RECENT_HISTORY_LIMIT` | 20 |
| `DUEL_LIE_BUDGET` | 2 |
| `DUEL_WEIGHT_MIX` | `[1, 2, 2, 3, 3]` |
| `DUEL_CATEGORY_LIMIT` | 2 |
| `DUEL_MAX_BET` | 999,999 |
| `DUEL_TOTAL_REVEAL_STEPS` | 6（5問 + いちばんあやしいボーナス） |

コード形式（3 種）:
- `DUEL_CHALLENGE_PREFIX = 'NAOTOCCHIDUELC2:'`（挑戦コード）
- `DUEL_GUESS_PREFIX = 'NAOTOCCHIDUELG2:'`（推理コード）
- `DUEL_REVEAL_PREFIX = 'NAOTOCCHIDUELR2:'`（開示コード）

`DUEL_TRAIT_LABELS`（8 種）: 慎重派 / 行動派 / 嫉妬深い / ロマンチスト / 秘密主義 / 甘えん坊 / マイペース / 現実派

`DUEL_CONFIDENCE_LABELS`: `maybe` 🤔たぶん / `certain` 🔥ぜったい

**永続統計（`lifetime` に 13 フィールド）**:
`duelTraits`（8 特性のカウント。正直に答えたラウンドのみ加算） / `duelMatchesPlayed` / `duelWins` / `duelLosses` / `duelDraws` / `duelLiesUsed` / `duelLiesSucceeded` / `duelLiesFacedAsGuesser` / `duelLiesDetected` / `duelHonestAnswersGiven` / `duelHonestMisread` / `duelLongestLieStreak` / `duelRecentQuestionIds`

`state.duel`は進行中の対戦状態。開始・参加時にlifetime.duelStakesへ賭け金を予約し、買い物で使えないようにする。再読み込み・新人生でも予約を保持し、一度だけ精算する。主催者のコード表示前の取消のみ返金、表示後の中断は放棄。現行コードは対戦IDを含み、旧C1/G1/R1コードとは互換性がない。旧未予約の進行中対戦はお金を動かさず終了する。過去に完了した対戦記録と貯金は保持する。

---

## M. UI・演出

### 2026-09-14更新：全画面ムービー

- `playMovieBeats` が通常／特別デート・結婚記念日・伝説の字幕と動きを一つのタイムラインで進める。通常・伝説は3.5秒／文、特別・記念日は4秒／文を維持する。
- ムービー中だけ `dateOverlay` をbody直下へ移し、`movie.css` でブラウザ表示領域全体を覆う。家の操作部はinertにし、終了後は元の親と入力状態へ戻す。育成の停止は既存の `dateOpen` に従う。
- 背景の接近・光・粒子と、物語ごとの登場／おじぎ／接近／波紋等を字幕に同期。画面サイズやsafe-areaに合わせて字幕と44px以上のボタンの領域を確保する。動きを減らす設定ではアニメーションを止めても字幕・登場・消失が進む。
- `mirror` の保存IDと出現条件・報酬は維持。絵は同じ種族の⑧を水面に反射させる。別物語の最後は現在の段階へ表示だけを戻す。実個体の年齢・段階・性別・恋愛データは変更しない。`stairs` のムービーは3段の階段を描く。
- スキップは後続の字幕・動きの予約を解除し「おもいでにしまう」を出す。閉じる・別オーバーレイへ切り替える際にも全画面状態を解除する。ムービーのタイトルと字幕は絵文字を除いて表示する。

### 2026-09-14追加更新：ムービーの会話と話者表示

- `movie-dialogue.js` に通常10プラン×4本、深海専用5プラン×4本、恋人18体×3本の掛け合い、特別デート6本・指輪用3本、記念日4節目×3本・共有する思い出6本、伝説5種×4本を置く。恋人固有の既存記念日36台詞も使う。
- 小話と返事をセットで選び、同じ分類の候補を一巡するまで再選択しない。一巡後の最初も直前と同じものを避ける。履歴はそのプレイ中の表示用であり、保存データや実績には追加しない。
- 一枚の字幕は一人の発言、または情景説明。発言の前に小さいキャラ画像と名前を表示。現在の姿・恋人の専用PNG・伝説の絵を使い、旧恋人や通信相手は保存された印に対応する既存のイラストへフォールバックする。情景説明に話者は付けず、あかりの声は「あかりのむこうの声」とする。
- 通常デート7枚×3.5秒＋終了待ち0.5秒（指輪を持つ場合は9枚）、特別デート9枚×4秒＋0.5秒、現行恋人の記念日7枚×4秒＋0.8秒。指輪は通常・特別とも、思い出に保存される同じ合言葉を恋人の発言として表示する。伝説は5〜7枚の物語＋コインの字幕を3.5秒ずつ。報酬・消費・育成停止・スキップの扱いは既存処理に従う。
- 深海は小話だけでなく掛け合い・締めも水中と整合させる。水面の出会いは字幕データに波紋・消失・現在の顔への復帰を対応させる。

以下のM章は上記以外、過去の棚卸しを含む。

### M-1. 画面構成

`index.html` は id 付き要素 **264 個**、id 付き `<button>` **76 個**、オーバーレイ **19 個**。

**オーバーレイ一覧と z-index**:

| id | z-index |
|---|---|
| `gameClearOverlay` / `transformOverlay` / `minigameOverlay` / `storyFlash` | 5 |
| `dexOverlay` ほか `.dex-overlay` 系 | 6 |
| `farewellBar` | 7 |
| `companionInviteOverlay` | 8 |
| `dexDetailOverlay` | 10 |
| `lifeCardOverlay` | 20 |
| `wipeOverlay` / `wipeConfirmOverlay` | 30 |
| `pickerOverlay` | 50 |

その他: `dexOverlay`, `achOverlay`, `themeOverlay`, `itemOverlay`, `worldOverlay`, `seasonOverlay`, `travelOverlay`, `profileOverlay`, `commOverlay`, `duelOverlay`

### M-2. hidden 制御

**このプロジェクトには汎用の `.hidden { display:none }` ルールがありません。** `display` を持つ要素は個別に `.X.hidden` を書く必要があります。現在、`hidden` クラスを付ける要素で対応 CSS が欠けているものは **0 件**です（`#lifeMeterRow.hidden`, `.duel-choice-row.hidden`, `.companion-invite-overlay.hidden`, `.dex-detail-overlay.hidden`, `.world-date-hint.hidden`, `.ending-badge-tip.hidden` などが個別に定義されています）。

### M-3. メッセージ

- `setMessage(text)` → `#message`。`checkMeters()` が true（死亡）を返した場合は上書きしない書き方が全体で徹底されています（`if (!checkMeters()) setMessage(...)`）
- `#birthdayToast`: 毎年の誕生日。操作を止めない
- `#storyFlash`: 画面上部の帯（`pointer-events: none`、`STORY_FLASH_DURATION_MS = 4200`）。`STORY_EVENT_POOLS` は 8 プール計 36 件、発火率 `STORY_EVENT_CHANCE = 0.45`
- `IDLE_GREETINGS_STANDARD` 27 件 ＋ 方言・外国語プールの放置時ひとこと

### M-4. 人生イベントの演出強度

| 強度 | 対象 |
|---|---|
| トースト | 毎年の誕生日 |
| メッセージ欄 | 5さい／10さいのおいわい、たび、デート、でんせつの であい |
| 帯（storyFlash） | `STORY_EVENT_POOLS` の 8 コンテキスト、レア/通常なかまの紹介 |
| 全画面オーバーレイ | へんしん選択、なかまの さそい、ずかん詳細、人生記録カード、④⑤の祝い、完全リセット |

### M-5. オーラと ♾️ 表示

- `.rainbow-aura` / `.legend-aura` はいずれも `#pet` の `drop-shadow` フィルタ
- ♾️: `#ageLabel` = `ねんれい: ♾️`, `#sodachiLabel` = `そだち: ♾️`, `#lifeMeterRow` が `display:none`
- ゴールバッジ（`#endingBadges`）はタップで `#endingBadgeTip` に「🎉 ふつうクリア を たっせいずみ」等を 2.6 秒表示。タップ領域は `min-width/height: 34px`

---

## N. セーブ・旧セーブ移行・リセット

### N-1. SAVE_KEY

```js
const SAVE_KEY = 'naotocchi-save-v1';
```

`saveState()` は `state` 全体を `JSON.stringify` して保存し、その中で `recordDiscovery()` / `checkAchievements()` / `checkGrandGoals()` を呼びます。

### N-2. loadState()

```js
const merged = { ...freshState(), ...parsed };
merged.lifetime = { ...freshState().lifetime, ...(parsed.lifetime || {}) };
```

`lifetime` はネストしているため明示的に穴埋めします。→ **後から追加したフィールドは古いセーブでも `undefined` にならない**。

### N-3. 移行（migration）

**E. schemaVersion 4（1さい=1分化）** — v3 の `ageTicks` を `20/18` 倍して、表示年齢だけでなく「次の誕生日までの途中経過」も維持する。`infiniteReturn.ageTicks` も同じ比率で移行するため、♾️往復用に保存した人生も若返らない。

**A. 旧ステージ名の写像（`OLD_STAGE_MAP`）** — `adult_good` / `adult_bad` / `baby` / `child` / `teen` / `adult` / `elder` を `{stageIndex, species}` に変換

**B. gender 補完** — `stage === GROWING && !merged.gender` なら `rollIdentity()` で遡って生成

**C. companions 補完** — `parsed` に `companions` がなければ `lifetime.companionsRecruited` 全員を `bond: 100` で復元

**D. `schemaVersion < 3` の移行**:
```js
displayedAge = clamp(floor((parsed.age || 0) / 20), 0, 100)
merged.ageTicks   = displayedAge * 20        // 表示年齢を変えない
merged.stageIndex = stageForAge(displayedAge, merged.speciesLine)
merged.growth = 0; merged.decline = 0
merged.sodachi = 50; merged.maxSodachi = 50  // 途中から始まる子は中間値
if (parsed.freePlay) { lifetime.perfectCleared = true; merged.infinite = true; }
if (parsed.stage === 'clear') { stage = FAREWELL; ageTicks = 100*20; stageIndex = stageForAge(100, merged.speciesLine); }
merged.declineBaseline = lifetime.devolutions || 0
merged.schemaVersion = 3
pendingMigrationQuiet = true   // 移行時は演出を抑止
```

最後に旧フィールドを削除: `delete merged.age / evoMeter / devoMeter / freePlay`

例外時は `freshState()` を返します。

### N-4. 通常リセット（あたらしい たまご）

`#resetBtn` → A-7 のとおり。`lifetime` / `discoveredStages` / `achievementsUnlocked` を引き継ぎ、`lifetime.resets += 1`。

### N-5. 完全リセット（`doWipe()`）

`#softResetBtn` / `#wipeBtn` は「でざいん」画面の最下部（danger-zone）。

1. `#wipeBtn` → `#wipeOverlay`（失うものの実数表示 ＋「つぎへ」）
2. `#wipeNextBtn` → `#wipeConfirmOverlay`
3. `#wipeHoldBtn` を **3 秒長押し** → `doWipe()`

`doWipe()`: `localStorage.removeItem(SAVE_KEY)` ＋ `state = freshState()` ＋ 全オーバーレイを閉じる。

### N-6. ♾️ 往復スナップショット

`state.infiniteReturn` に `JSON.parse(JSON.stringify(state))` のディープコピーを格納し、`lifetime` / `discoveredStages` / `achievementsUnlocked` / `infiniteReturn` 自身を `delete` します。`state` の一部なのでセーブに乗り、リロードを挟んでも復帰できます。

`exitInfinite()` は `lifetime.resets` / `pastLives` / `clears` / 実績カウンタを**一切変更しません**。

---

## O. 数値・定数一覧

### O-1. 時間・年齢

| 定数 | 値 | 用途 |
|---|---|---|
| `TICK_MS` | 3000 | 1 tick = 3 秒 |
| `AGE_TICKS_PER_YEAR` | 20 | 1さい = 20 tick = 60 秒 |
| `GOAL_AGE` | 100 | 100さい = 1,800 tick = 90.0 分 |
| `MAX_DIFFICULTY_AGE` | 60 | ミニゲーム難易度が最大になる年齢 |
| `RECENT_ACTION_TICKS` | 20 | 「直近のお世話」判定（60 秒） |
| `DYING_GRACE_TICKS` | 40 | おわかれの まえぶれの猶予（2 分） |

### O-2. そだち

| 定数 | 値 |
|---|---|
| `SODACHI_START` | 20 |
| `SODACHI_MAX` | 100 |
| `HATCH_GROWTH` | 20 |
| `DECLINE_MAX` | 100 |
| `LIFE_CLEAR_SODACHI` | 70 |
| `SODACHI_COST_BANDS` | `≤19:9, ≤39:11, ≤59:20, ≤69:38, ≤79:55, ≤89:75, ≤99:100` |

### O-3. 恋愛・なかま

| 定数 | 値 |
|---|---|
| `RELATION_DECAY_YEARS` | 28 |
| `PARTNER_AFFECTION_DECAY_PER_TICK` | ≒0.1984 |
| `COMPANION_BOND_DECAY_PER_TICK` | ≒0.1984 |
| `PARTNER_FLIRT_AFFECTION_BOOST` | 30 |
| `COMPANION_PLAYWITH_BOND_BOOST` | 30 |
| `MARRIAGE_BOND_THRESHOLD` | 8 |
| `MISMATCH_REPAIR_NEEDED` | 3 |
| `QUESTIONING_RESOLVE_THRESHOLD` | 4 |
| `COMPANION_RECRUIT_THRESHOLD` | 50 |
| `RARE_COMPANION_CHANCE` | 0.35 |
| `BREAKUP_DEATH_PENALTY` | `{dating:10, married:20}` |
| `DEATH_METER_MULTIPLIER` | `{none:1, dating:0.75, married:0.5}` |
| `AFFECTION_SPAM_THRESHOLD` | 3 |
| `TRAVEL_SPAM_THRESHOLD` | 3 |

### O-4. デート・でんせつ

| 定数 | 値 |
|---|---|
| `DATE_COOLDOWN_TICKS` | 60（3 分） |
| `DATE_AFFECTION_BOOST` | 45 |
| `LEGEND_ENCOUNTER_CHANCE` | 0.012 / tick |
| `LEGEND_COIN_GIFT` | 200 |

### O-5. 体調・演出

| 定数 | 値 |
|---|---|
| `MAX_POOP` | 4 |
| `STORY_EVENT_CHANCE` | 0.45 |
| `STORY_FLASH_DURATION_MS` | 4200 |
| `MG_REVEAL_MS` / `MG_TIMED_CHOICE_GRACE_MS` / `MG_TIMED_CHOICE_MIN_MS` / `MG_STEP_MIN_MS` / `MG_ACTION_START_GRACE_MS` | 480 / 700 / 2200 / 2500 / 900 |

### O-6. コレクション件数

| 対象 | 件数 |
|---|---|
| 種族 | 21（通常 16 ＋ レア 5） |
| 形態 | 168（21 × 8） |
| 形態の説明文 | 168（すべて相異なる） |
| 地域 | 8 ＋ とくべつ 2 |
| こいびと候補 | 16 |
| 通常なかま / レアなかま | 10 / 5 |
| ミニゲーム（基本プール / カテゴリ） | 124 / 56 |
| 実績 | 75 |
| SHOP / NAOTO / CONSUMABLE / FUN / reward | 15 / 4 / 12 / 7 / 1（テーマパックはシール画面） |
| いろ | 41（常時21・tier0〜4は5/5/4/1/4・全達成のにじ1） |
| がら | 40（常時20・tier0〜4は5/5/4/1/4・全達成のにじ1） |

**でざいん実装ルール:** 本体の40柄と画面の40柄は、どの色テーマと組み合わせても視認できること。`.device.theme-*` の `background` shorthand は `background-image` を消すため、**本体柄の `background-image / background-size / background-position` は色テーマ定義より後で適用する**。
| 病気 | 10 |
| でんせつの であい | 5 |
| デートプラン | 10 |
| うそつきしょうぶの質問 | 150 |
| ストーリーイベント | 8 プール 36 件 |

---

## P. 現在 main に残る旧仕様・死にコード・到達不能処理

**修正していません。一覧のみです。**

### P-1. 移行専用コード（旧セーブのためだけに存在）

| 箇所 | 内容 |
|---|---|
| `OLD_STAGE_MAP` | `adult_good` / `adult_bad` / `baby` / `child` / `teen` / `adult` / `elder` の 7 種。現在のコードはこれらの値を書き込まない |
| `parsed.freePlay` | 現在は書き込まれない。読み取り後 `delete merged.freePlay` |
| `parsed.evoMeter` / `parsed.devoMeter` | 現在は書き込まれない。`delete` のみ |
| `parsed.age` | 現在は `ageTicks` を使う。`delete merged.age` |
| `parsed.stage === 'clear'` | `STAGE` に `CLEAR` は既に存在せず、この文字列は移行時にしか現れない |
| `companions` 欠落時の補完 | `parsed` に `companions` がない古いセーブ用 |
| `gender` 欠落時の遡り生成 | きゅうあい機能より前のセーブ用 |

これらはすべて `schemaVersion < 3` 系のパスにあり、**現行バージョンで新規に到達することはありません**。

### P-2. HTML にあるが `script.js` から一度も参照されない id（3 件）

| id | 用途（HTML 上） |
|---|---|
| `worldStatus` | `<div class="world-status">` — きせつ／ちいきラベルのラッパー。CSS からのみ使用 |
| `profileCompanionSection` | プロフィールのなかまセクションのラッパー。CSS からのみ使用 |
| `duelAnswerReviewLieRow` | うそつきしょうぶの「つかった うそコイン」行。子の `#duelAnswerReviewLieCount` は JS から更新されるが、行自体の id は未使用 |

いずれもレイアウト用のラッパーで、動作への影響は確認できません（**意図未確認**）。

### P-3. 夢カウンター（2026-09-14解消）

normal/rareは次の卵で選択する入口へ接続済み。孵化成功時だけ1個消費する（K-4）。

### P-4. 旧回復品（更新）

旧9回復品の表は現行の使用品一覧ではない。専用ごほうびとお楽しみ7品は廃止。日常のお世話は無料。現行の全品はK節を参照。

### P-5. `STAGE.CLEAR` の完全撤去

`STAGE` オブジェクトに `CLEAR` は存在せず、生きたコードからの参照も 0 件です。移行コードの `parsed.stage === 'clear'` という文字列比較のみが残ります。

---

## Q. 過去アイデア棚卸し（2026-09-06 main照合）

過去チャットで「未実装かもしれない」と残っていた案を現mainへ逆引きした結果。**現行仕様と将来候補を混ぜないための台帳**であり、未実装欄は自動的な実装指示ではありません。

### Q-1. 実装済みを確認

- そだち50 **デート**: `DATE_PLANS` 10種、恋人の性格別リアクション、クールダウン、人生記録まで実装済み
- そだち70 **特別な旅先**: `SPECIAL_REGIONS` と専用表示・移動処理あり
- そだち80 **レアなかま**: `RARE_COMPANIONS` 5人、通常10人と別コレクションで実装済み
- そだち90 **でんせつの であい**: 5イベント、未見優先、1人生1回の抽選まで実装済み
- **人生記録 / おもいで**: `lifeLog`、人生記録カード、`pastLives` まで実装済み
- **アロマンティック / クエスチョニング説明**: プロフィールの説明導線と、クエスチョニングの進行表示・収束処理まで実装済み
- 変身後の恋愛 **すれちがい**: 関係修復回数を持つ処理まで実装済み

### Q-2. 一部実装だが完成形ではない

- **キャラが自発的に話す**: `IDLE_GREETINGS` に加え、メイン画面の `#speechBubble` へ本人・恋人・なかまの話者付き放置会話を表示する。`#message` はシステム通知専用として残す
- **過去の行動を覚えた会話**: ✅ 実装済み。本人の放置会話の一部で、**現在の人生の `lifeLog` に実在する出来事だけ**を回想する。恋愛・結婚・デート・なかま・旅・変身・伝説・病気治療などを対象にし、履歴にない出来事は生成しない。病気を治した事実も全治療経路から `lifeLog` へ記録する
- ミニゲーム側には `.mg-comic-bubble`（顔＋吹き出し）があるが、メイン育成画面には未転用
- 恋人/なかまの放置会話は**話者アイコン付きの会話UI**へ対応済み。操作時リアクションの全件移行は今後必要なら段階的に行う

### Q-3. 未実装・今後の候補

- **メイン画面の吹き出し会話システム**: ✅ 実装済み。なおとっち本人 / 恋人 / なかまを話者付き吹き出し、システム通知は従来のメッセージ欄へ分離。放置会話は本人を基本に、現在いる恋人・なかまも時々話す
- **168形態の最終ドット絵**: 21×8の構造は実装済みだが、本番ビジュアル制作は不具合整理後に行う
- **図鑑説明文の最終リライト**: 現在168件の表示機能と文はあるが、最終ドット絵・正式名称確定後に内容を合わせる

### Q-4. 要判断として残すもの

- `IDLE_GREETINGS_DIALECT` は全地域共通プールに混ざっており、現在地でフィルタされない。地域演出として使うなら地域別化、単なるランダムな方言ネタなら現状維持

---

## R. 要確認事項（コードだけでは設計意図を判断できない箇所）

1. **`dreamEggs.normal` / `dreamEggs.rare` の「個数」の意味** — インクリメントのみでデクリメントがなく、実質「一度でも到達したか」の永続フラグとして機能しています。「1 個」という表現が在庫を意図したものか、永続解禁を意図したものかコードからは判断できません。

2. **`dogfood` と `catfood` の効果が完全同一である理由** — 種族によって出やすさを変える等の分岐は存在しません。フレーバーの差だけを意図したものか、片方が調整途中なのか判断できません。

3. **`aro`（アロマンティック）の人生でこいびとが作れないこと** — `attractedTo = []` により `mutualMatch` が常に false になります。プロフィールの説明文にはその旨が書かれていますが、`partnersRecorded` / `partnersMarried` を要する実績（`partner-1`, `married-1`, `married-3`, `perfect-life`）はその人生では進みません。これが意図された「その一生の個性」なのか判断できません。

4. **`phoenix` の解禁条件と「良いプレイ」の関係** — 条件は `sicknessCuredThisLife >= 5`（緩和 3）です。病気の発生自体は `neglected` 状態を必要とするため、4 ステータスを高く保ち続けるプレイでは病気がほとんど起きません。「レアごとに異なる育てかたを要求する」設計なのか、到達しやすさの調整途中なのか判断できません。

5. **`ren` の抽選率が `renEased`（そだち80）にのみ連動する理由** — 他の 4 種は `eased`（そだち60）です。隠しキャラとしての希少性を保つためと読めますが、コード上に根拠となる記述はありません。

6. **`worldStatus` / `profileCompanionSection` / `duelAnswerReviewLieRow` の id** — CSS セレクタとしても使われていません（クラスで指定されています）。将来の JS 参照を見越したものか、削除漏れか判断できません。

7. **`pastLives` の上限 100 件** — 超過分は `shift()` で捨てられます。`pastlives-10` 実績は 10 件で成立するため実害はありませんが、上限の根拠は不明です。

8. **`ot_regionvisit` の全地域訪問後の挙動** — 「好きな地域へその場でワープ」になります。`travelToRegion()` を通さないため `travelStreak` / `energy` / `hunger` / `happiness` が動きません。意図的な差別化か判断できません。

9. **`companion-active-5` 実績（そばにいるなかまが 5 人）** — bond 減衰があるため、5 人を同時に維持するには継続的な「じゃれる」が必要です。難易度の意図は判断できません。

10. **ミニゲームの `quiz` カテゴリだけが `traitCounts` を動かす設計** — 出現率は 56 カテゴリ中 1 つ（実測約 6%）です。他のカテゴリに性格を持たせない理由はコードからは読み取れません。

---

## S. コード → 仕様 逆引き監査

`script.js` / `index.html` / `style.css` に実在する要素が、本仕様書のどこかに記載されているかの確認結果です。

| 対象 | 実数 | 記載箇所 | 網羅 |
|---|---|---|---|
| id 付き `<button>` | 76 | E-1（お世話 9）/ A-7・A-9（reset・infinite）/ D-1（dex 系 3）/ G-8（date）/ H-3（invite 2）/ I-3（world・travel 系 4）/ L-1・L-2（通信・しょうぶ 30）/ M-1（各オーバーレイの ✕ 12）/ N-5（wipe 系 5）/ A-8（gameClear 2）/ G-3（orientationHelp）/ C-3（transformSkip）/ D-4（lifeCardNext・farewell） | ✅ 76/76 |
| オーバーレイ | 19 | M-1 に全 19 件を z-index 付きで列挙 | ✅ 19/19 |
| `state` フィールド | 62 + 2 恒久 | B-7 に全件列挙 | ✅ 64/64 |
| `lifetime` フィールド | 53 | B-7 に全件列挙 | ✅ 53/53 |
| `SHOP_ITEMS` | 15 | K-2、最終QA対応表 | 2026-09-14更新 |
| `NAOTO_ITEMS` | 4 | K-3 に全件 | ✅ 4/4 |
| `CONSUMABLE_ITEMS` | 12 | K-3（テーマパックは別入口） | 2026-09-14更新 |
| 専用ごほうび・FUN | 廃止 | K-3、お楽しみ廃止仕様 | 2026-09-15更新 |
| 実績 | 75 | D-2 に件数と条件の分類（個別 ID は `ACHIEVEMENTS` 配列を参照） | ⚠️ 分類のみ |
| 種族 | 21 | C-1 に全 ID と表示名 | ✅ 21/21 |
| 形態 | 168 | C-1 / C-2（21 × 8 の構造） | ✅ |
| 地域 | 8 + 2 | I-1 / I-2 に全件（候補込み） | ✅ 10/10 |
| こいびと候補 | 16 | I-1 に全 16 人（gender/orientation/trait 込み） | ✅ 16/16 |
| なかま | 10 + 5 | H-1 / H-2 に全件 | ✅ 15/15 |
| ミニゲームカテゴリ | 56 | J-1 に全 56 カテゴリの変種数 | ✅ 56/56 |
| ミニゲーム総数 | 124 | J-1 | ✅ |
| 地域限定ミニゲーム | 8 地域 34 件 | J-1 にカテゴリ名 | ✅ |
| 季節限定ミニゲーム | 4 季節 11 件 | J-1 に件数 | ⚠️ 件数のみ |
| ストーリーイベント | 8 プール 36 件 | M-3 / O-6 | ✅ |
| でんせつの であい | 5 | （C 章外・F-3 の 90 / O-6） | ✅ 5/5 |
| 病気 | 10 | E-3 / O-6 | ✅ |
| いろ / がら | 41 / 40 | D-3 / O-6（tier 分布込み） | ✅ |
| `ENDING_TIERS` | 4 | D-3 に全件 | ✅ 4/4 |
| ジェンダー × 恋愛タイプ | 3 × 6 | G-1 / G-2 に全 18 通りの `attractedTo` | ✅ 18/18 |
| 主要定数 | 40+ | O 章に名前・値・用途 | ✅ |
| `hidden` 制御 | — | M-2 | ✅ |
| 未参照 id | 3 | P-2 | ✅ 3/3 |

**⚠️ の 2 項目について**: 実績 75 件の個別 ID・条件式と、季節限定ミニゲーム 11 件の個別名は、本文に列挙すると分量が本文の 3 割を超えるため分類・件数の記載に留めています。いずれもコード上の配列（`ACHIEVEMENTS` / `SEASONAL_MINIGAMES`）が一次情報です。

---

*この文書は `794e6f2` 時点のコードから機械的に抽出して作成しました。コードの変更は一切行っていません。*

### 2026-09-17追加更新：ランタン・リング常時効果

現行の正本は `docs/superpowers/specs/2026-09-17-naoto-lantern-ring-passives.md`。上記の指輪による合言葉追加・デート延長は旧仕様で、現行効果ではない。なおとシリーズ全4品の確定効果を実装し、装備枠・価格・画像は変更しない。

### なおころ。の地域盤面と本人確認

地域盤面の景観は日本編の視点・色彩・キャラクターの接地感を基準にする。地形、道床、橋、駅前広場、マス、移動を同一座標で設計し、徒歩・鉄道・索道を場面の中で識別できるようにする。拡大時も稜線・建物・線路を鮮明に保つ。国固有の景観と登録済みのマス効果・正式アイコンを組み合わせる。新しい表現は代表区間を本人限定QAで比較し、方向性の確認を経て全域へ展開する。

ユングフラウ地方はiPhoneで確認したラウターブルンネン谷の12マスを正式な景観制作基準とし、全48マスの通常対戦に適用する。建物と道は同じ地面座標に接地させ、実際に描く経路に沿って駒と同行者を動かす。乗り換えで移動手段が変わっても、ゲーム上は接続先まで1歩として扱う。共有する描画処理では各国の地形・建築・効果色を保つ。

なおころ。の盤面・分岐は、地点の詳細を調べる操作と進路の決定を分ける。全ステージで同じマス説明・残り歩数予告を利用し、将来の分岐の候補、確定する増減値、抽選が必要な効果を区別する。正式仕様は [V4ゲーム仕様](docs/life-sugoroku/V4-SPEC.md) に記録する。
