# 同一の港を Three.js と Babylon.js で描く

試遊版で使っている海岸の地形、表示中の店、旅客船、植生、なおとっちの体とポーズを、その場で1枚の静止フレームに固定する。両エンジンに同一のGLBとカメラ行列を渡す。既存ゲーム、セーブデータ、本番ビルドへの追加依存はない。

## 再現

Python 3、Node.js、Python版PlaywrightとそのWebKitがある環境で、リポジトリのルートから実行する。ランタイムを持つのは計測用の一時ディレクトリのみ。スクリプトはダウンロードした2本のSHA-256を検証する。

```sh
mkdir -p /tmp/meguru-babylon
curl -fLsS https://cdn.jsdelivr.net/npm/babylonjs@7.54.3/babylon.js -o /tmp/meguru-babylon/babylon.js
curl -fLsS https://cdn.jsdelivr.net/npm/babylonjs-loaders@7.54.3/babylonjs.loaders.min.js -o /tmp/meguru-babylon/loaders.js
python tools/meguru-3d-qa/engine-frame/run.py --out /tmp/meguru-frame --runtime-dir /tmp/meguru-babylon
```

既に起動済みで自動入場するローカル試遊室には `--game-url` で接続できる。`--mode capture` はゲームからの静止フレーム取り出しのみ。`--mode compare` は保存済みのフレームを再利用する。Chromiumで確認する場合は `--browser chromium` を指定する。

## 出力と測定範囲

- `game.png` は元のゲームの画面。`three.png` と `babylon.png` は同じGLBの描画結果。
- `frame.glb` はカメラに見えるメッシュとインスタンスをワールド座標へ変換した glTF 2.0 ファイル。`frame-camera.json` は元の非対称透視投影、ビュー行列、画面寸法、三角形数を含む。
- 色・陰影は頂点に焼き込み、標準の `KHR_materials_unlit` マテリアルを使用。海面は元の形状を静止状態で収録する。HDR空、波・風・季節のシェーダー、テクスチャ、半透明の効果、音、入力、NPCの更新は移植していない。
- 各エンジンを新しいブラウザープロセスで起動。DPR 1、アンチエイリアスなしの同一キャンバスで8フレームの準備描画を経て計測し、描画三角形数が出力GLBと一致することを確認する。
- `report.json` の `initialMs` はライブラリ読み込み・GLB読み込み・シェーダー準備と初回の描画送信を含む。`fps` と `p95FrameMs` は requestAnimationFrame の間隔、`medianSubmitMs` はCPU側の描画呼び出し時間。GPU単体の時間やiPhone実機の発熱を示す数値ではない。既存のゲーム実測は別に記録する。

`browserPssMiB` はLinuxでpsutilが使用できるときのブラウザープロセス群の比例配分メモリ。ゲーム・エンジンのJSヒープやiPhoneのメモリ上限を表す値ではない。ヘッドレスWebKitにはiPhone実機と異なるGPU経路があり、採用判断には同じ試遊版の実機測定も必要になる。

## 今回の実測

市場の入口で展望デッキと岬を見渡す夏の夕方を使用。静止フレームは115,573三角形、95描画バッチ、GLBは4,860,016バイト。338×352画素で、両エンジンが同じ三角形数・バッチ数を描いた。2枚の画像の1チャネルあたり平均絶対差は1.16〜1.39階調（255階調換算）。

| LinuxのヘッドレスWebKit | Three.js r170 | Babylon.js 7.54.3 |
| --- | ---: | ---: |
| 約5秒間の表示フレーム数 | 232 | 167 |
| 平均fps | 46.2 | 33.4 |
| フレーム間隔 p95 | 27 ms | 42 ms |
| 初回の描画送信まで | 679 ms | 1,167 ms |
| ブラウザー群のPSS | 336.2 MiB | 460.0 MiB |

いずれもローカル配信で各1回。GLBに焼いた光と固定形状で、描画処理の移植可能性を確認した結果である。

## 本人限定試遊室での表示

`compare.html` を `/engine-frame/` として配信し、同階層に生成済みの `frame.glb`、`frame-camera.json`、`three.png`、`babylon.png` を配置する。既存のThreeモジュールは `/expedition/vendor/three-0.170.0/` を使用。Babylon.js本体とローダーはApache-2.0の公式npm版を固定URLとSHA-384 SRIで参照する。標準のGitHub Pages配信物には含めない。切替先のURLは `?engine=three` と `?engine=babylon`。

## 更新版の港と移動カメラ

比較は市場・船・石灰岩のアーチを新しく収録した95バッチ、94,851三角形、4,033,864バイトのGLBを使用する。両エンジンに同じ頂点色、投影行列、回転中心を渡し、5秒間に同じ振幅と周期で水平・垂直に見回す。カメラは計測後に撮影位置に戻る。原寸338×352と237×246のレンダーターゲットを、同じ縦横比と表示寸法で切り替えられる。

共有環境でゲームの検証も並行したLinux版WebKitの測定。各条件1回。「静止/見回し」の順に表示する。fpsはフレーム間隔から求めた値。実際の試遊で地形と波を描く負荷は別途測る。

| エンジン | 338×352 fps | 237×246 fps | 原寸の見回し p95 |
| --- | ---: | ---: | ---: |
| Three.js r170 | 9.4 / 10.4 | 9.9 / 8.8 | 137 ms |
| Babylon.js 7.54.3 | 10.3 / 11.3 | 13.6 / 17.3 | 151 ms |

負荷の軽い以前の固定フレームではエンジンの順序が入れ替わっている。端末で両方の「5秒間見回して計測」を使うと、その端末の解像度別の値を確認できる。波、季節、音、キャラクターの更新を含むゲーム全体については既存のThree.js試遊に計測器を用意した。

[同一フレームの全測定値](waterfront-motion.json) ・ [ゲーム動作の計測方法と結果](../expedition/SURFACE-PROFILE.md)
