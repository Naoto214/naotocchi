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

`compare.html` を `/engine-frame/` として配信し、同階層に生成済みの `frame.glb`、`frame-camera.json`、`three.png`、`babylon.png` を配置する。既存のThreeモジュールは `/expedition/vendor/three-0.170.0/` を使用。Babylon.js本体とローダーは公式npm版7.54.3を試遊室の同一オリジンの `/engine-frame/runtime/` から配信し、SHA-384 SRIで照合する。同じ場所に公式パッケージのApache-2.0ライセンス全文と著作権表示を保存する。標準のGitHub Pages配信物には含めない。切替先のURLは `?engine=three` と `?engine=babylon`。

## 更新版の港と移動カメラ

比較は市場・船・石灰岩のアーチを新しく収録した95バッチ、94,851三角形、4,033,864バイトのGLBを使用する。両エンジンに同じ頂点色、投影行列、回転中心を渡し、5秒間に同じ振幅と周期で水平・垂直に見回す。カメラは計測後に撮影位置に戻る。原寸338×352と237×246のレンダーターゲットを、同じ縦横比と表示寸法で切り替えられる。

共有環境でゲームの検証も並行したLinux版WebKitの測定。各条件1回。「静止/見回し」の順に表示する。fpsはフレーム間隔から求めた値。実際の試遊で地形と波を描く負荷は別途測る。

| エンジン | 338×352 fps | 237×246 fps | 原寸の見回し p95 |
| --- | ---: | ---: | ---: |
| Three.js r170 | 9.4 / 10.4 | 9.9 / 8.8 | 137 ms |
| Babylon.js 7.54.3 | 10.3 / 11.3 | 13.6 / 17.3 | 151 ms |

負荷の軽い以前の固定フレームではエンジンの順序が入れ替わっている。端末で両方の「5秒間見回して計測」を使うと、その端末の解像度別の値を確認できる。波、季節、音、キャラクターの更新を含むゲーム全体については既存のThree.js試遊に計測器を用意した。

[同一フレームの全測定値](waterfront-motion.json) ・ [ゲーム動作の計測方法と結果](../expedition/SURFACE-PROFILE.md)

## 焼き込みと、材質を照らす港の比較

`--materials` を付けると、ゲームの同じ1フレームから「焼き込み」と「材質と光」の2つのGLBを同時に取り出す。画面で材質を選び、光の向きは西と東を切り替えられる。同じ明るさ・色温度の主光源を向きだけ変えて比較する。空からの補助光と砂からの照り返しは共通。キャラクターの位置、ポーズ、投影行列、ウィンドウの大きさも共通である。

材質側には現在の頂点法線、インスタンス色、頂点色、元の材質のベースカラー・発光色・メタリック・粗さを格納する。金属性・粗さを持たない元材質には0と0.86を使用する。スキン付きメッシュはポーズを反映して法線を変換する。ゲーム専用シェーダーの水面には比較用の基準色を使う。標準glTFのmetallic-roughnessと `KHR_lights_punctual` を各エンジンのローダーで読み、光源とマテリアルの応答を描画する。テクスチャ、法線マップ、空・水のシェーダー、影、環境反射、風、音、ゲームの進行は比較範囲外である。

```sh
python tools/meguru-3d-qa/engine-frame/run.py --materials --out /tmp/meguru-frame --runtime-dir /tmp/meguru-babylon
```

比較画像にはPythonのPillowを使用する。ソフトウェア描画のWebKitで収録した港の2モデルは94バッチ、93,651三角形。両ファイルの全プリミティブで頂点座標配列とインデックス配列がバイト単位で一致した。材質側は61材質、主光2灯と補助光2灯を含む。西から東へ切り替えたとき、色の平均絶対差（255階調）はThree.jsで19.58、Babylon.jsで16.73だった。エンジン間の平均絶対差は西日で2.18階調、東日で5.89階調だった。

| 固定モデルを描く条件 | Three.js r170 | Babylon.js 7.54.3 |
|---|---:|---:|
| 338×352、焼き込み・静止 | 10.2 fps | 11.0 fps |
| 338×352、材質と光・静止 | 14.7 fps | 7.6 fps |
| 338×352、材質と光・見回し | 17.2 fps | 8.0 fps |
| 237×246、材質と光・見回し | 14.9 fps | 11.7 fps |

各4秒の試験を共有Linuxホストで実施。時間帯ごとの実行負荷には幅があり、iPhone実機の測定は別途必要である。照明を追加する過程で、Babylon.jsの砂が黒くなる事例を確認した。ネイティブカメラに位置と注視点を渡すと、PBRが参照する視点が撮影位置と一致し、この欠けが解消した。撮影時のビュー行列との最大成分差は0.000168。

配信時は新しい `compare.html` と同階層に、`lit-frame-camera.json`、`lit-baked.glb`、`lit-frame.glb`、`lit-baked-three.png`、`lit-baked-babylon.png`、`lit-three.png`、`lit-babylon.png`、`lit-three-east.png`、`lit-babylon-east.png` を置く。焼き込み側もこの新しい撮影のGLBとカメラを使う。西日と東日を並べた `lit-light-compare.jpg`、元のゲーム画面 `lit-game.png`、実測結果 `lit-report.json` も同じ出力ディレクトリに保存する。以前の測定用ファイルはそのまま使える。
