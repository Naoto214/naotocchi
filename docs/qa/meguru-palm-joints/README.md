# 海エリアのヤシの接続確認

対象は main f6ddf29 の sea:72。生成した海のヤシで、幹の横ずれが最大の個体を選んだ。同じ個体とカメラ設定を修正の前後で使った。

![上段が修正前、下段が修正後。左から近景、別方向、遠景。](comparison.jpg)

[一周するカメラで見る（4秒）](orbit.mp4) · [ゲーム内の夏の砂浜](beach.jpg) · [13地域の静的監査](geometry-audit.txt)

撮影は Chromium と Three.js。比較画像・動画はモデル単体、砂浜の画像は 390 × 844 の画面で「たび」から「めぐる」へ入って撮影した。近景は前後とも描画11回・4,746三角形。斜面は自動テストで検証する。

## 再現

リポジトリのルートで Playwright と Chromium を利用し、必要に応じて PLAYWRIGHT_CHROMIUM で実行ファイルを指定する。

```sh
node tools/meguru-3d-qa/object-gallery.cjs . /tmp/meguru-gallery docs/qa/meguru-palm-joints/shots.json
node tools/meguru-3d-qa/shot.cjs . /tmp/meguru-beach '[{"region":"sea","spot":"beach","yaw":30,"env":["day","sunny","summer"],"name":"beach","jpg":true}]'
node tools/meguru-3d-qa/geometry-audit.cjs
node --test tests/meguru-3d-art-direction-test.cjs
```

shot.cjs の env は時間帯・天候・季節の順。テスト用ブラウザーのセーブにのみ適用する。風向きの独立指定と実機での iPhone Safari 検証は後続段階の対象。

静的監査では海の接地1,603部品で浮き・埋まり候補とも0件。全地域で浮き4件・埋まり21件の候補があり、特に砂漠の遺跡周辺の盛り土やジャングルの下草を次の現地確認対象とする。交差部18か所はすべて既存監査の条件を満たした。

## 接地監査の現地点検

浮き4件と埋まり21件には重複が3件ある。22地点を縦画面のゲーム内で撮影した。[全地点](ground-before.jpg) · [畑と桟橋の修正前後](ground-changes.jpg) · [風車の修正前後](windmill.jpg)

| 地域 | 地点 | 判断 |
|---|---:|---|
| いなか | 2 | 畑の薄い土板の一部が斜面に消えていたため、畝の地面色を地形面に焼き付ける。作物は従来の位置。背景で発見した風車も、4枚の羽根を同じ面の軸に接続した。 |
| 森 | 1 | 川岸の倒木。中心と周辺の高低差があり、岸に食い込む形を維持。 |
| 山 | 2 | 岩の裾の盛り土。斜面との境にある地形の一部として維持。 |
| 川と湖 | 1 | 桟橋の床が水底の高さに沈んでいた。岸に合わせた水平な床と水底に達する杭に変更。 |
| ジャングル | 7 | 遺跡の土4地点は壁の根元に続く。大木の下草3地点には遮蔽があり、根元の接地は既存の地形座標テストも併用。 |
| 砂漠 | 9 | 遺跡の壁に沿った砂の堆積。土台と砂の接触を維持。 |
