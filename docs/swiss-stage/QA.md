# 試遊と検証

本人用パッケージのトップで「スイス」を選んで出発。途中で終了した場合は同じ国の「つづきから」で再開する。開発用の qa.html では地点を選んで「現在地へ」、分岐地点では「分岐を試す」、イベントは題名を選んで「選択肢へ」。試遊室の対戦とアルバムには専用の保存キーを使う。

## 実施結果

* 全48地点の次辺と周回、15効果の配分、6分岐の両側について、保存された残り1歩から実際に着地し、停止状態の保存復帰を確認。
* Chromiumで46イベントすべての提示・選択、12本の分岐ボタンと到着IDを照合。地域に合わせて8枚の現在地画面を取得。
* スイスの4人CPU対戦を15ラウンド完走。公式ホストでゲームを6回実行。復帰・受賞後の進行に使用するのは共通ランタイム。記録は browser-match.json。
* Chromium・WebKitで日本→スイス、開始、再読込からの再開をタッチ操作。320・375・390・430 × 844および各横向きで、48マスの存在とページ幅超過がないことを検査。本人のiPhone Safari実機は未検証。
* 比較画像は japan.png、overview.png、地域別の region-*.png。地理・出典・設計変更は DESIGN.md、全地点は LAYOUT.md、全文章は STORIES.md、観光・直行の実測比較は BALANCE.md。

## 基準mainからの未解決事項

official-v4.test.mjs の「正式バイトがmainと一致」検査は、基点 f6ddf29b の時点で games.js のGit blobが 87e1cc0e、公式ホスト側の games.js が a93847e0 と異なる。全件実行ではこのファイルのプロセスが異常終了。ミニゲーム移植と重なる2ファイルの内容は基点と同じ。通し対戦・他の独立した検査結果と区別して扱う。

## 再開手順

1. このDraftのブランチを取得し、node --test tests/life-sugoroku/swiss-stage.test.mjs を実行。
2. リポジトリ直下から node tests/life-sugoroku/swiss/prepare-preview.mjs /tmp/naokoro-trial で空の出力先に専用パッケージを生成。この出力のみを本人用HTTPプレビューのルートにする。
3. QAを再現するにはPlaywright PythonとChromiumを用意し、NAOKORO_PREVIEW_URLと必要に応じてCHROMIUM_PATHを設定して python tests/life-sugoroku/swiss/browser-qa.py を実行。
