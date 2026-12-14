# なおころ。スイス全国編

最新mainの基点は f6ddf29bec24cd752595d4fe6b54551a5b81e574。FIRST START #511 は統合済み。並行作業 #553 のブランチには変更を加えていない。実行時の共通抽選プールはクイック45・通常15。登録やCPU、公式ホストは両国共通。

## 地理と乗換

全国図はswissALTI3Dの陰影（ch.swisstopo.swissalti3d-reliefschattierung）とSWISSIMAGEの地表色を合成し、[Natural Earth](https://www.naturalearthdata.com/) の国境（1:50,000,000）・湖岸（1:10,000,000）を重ねた。背景画像はEPSG:4326の共通範囲に投影。通常表示は同じ範囲の地表色と湖岸をもとに描いた絵地図に切り替わり、48地点の建物・地形と移動経路を重ねる。現在地では12地点の描き下ろし風景画を、実際の眺望地点名とともに表示する。北を上に、東経5.85〜10.65度、北緯45.78〜47.85度の範囲を描画する。背景と停車地点は同じ変換を使う。2つのチューリッヒは中央駅と旧市街・湖側の帰還地点として区別。赤線はゲームの旅程の略図で、線路中心線の測量データではない。中間地点は歩数・停止・報酬に含めない。

| 出発 | 再合流・帰還の扱い |
|---|---|
| ルツェルン | エンゲルベルクからティトリスへ山岳交通で上り、同じ谷を戻る。ヘルギスヴィル方面からブリューニック線へ。 |
| インターラーケン | ラウターブルンネンからヴェンゲン経由で登山。ユングフラウヨッホからクライネ・シャイデック方面へ下り、グリンデルワルトで合流。トゥーンへはインターラーケン・シュピーツ経由。 |
| フィスプ | マッター谷でテッシュ・ツェルマットを経てゴルナーグラートへ。山頂から往路を戻り、フィスプを経てブリークへ。 |
| アンデルマット | ゲシェネンへ下りゴッタルド鉄道トンネル経由でティチーノへ。キアッソから北へ戻り、ゲシェネン・アンデルマットを経てオーバーアルプ峠越え。 |
| クール | アルブラ線経由でエンガディンへ。短縮側はラントクアルト・クロスタース経由でダヴォスへ。 |
| サンモリッツ | ポントレジーナからベルニナ峠・ポスキアーヴォへ。谷を折り返しサメーダンからアルブラ線、フィリズールでダヴォス方面へ。短縮側はベルニナ往復を省く。 |

地図 © swisstopo。使用レイヤー [スイス連邦WMS](https://wms.geo.admin.ch/?SERVICE=WMS&REQUEST=GetCapabilities)、[連邦地図](https://map.geo.admin.ch/)。中央部は [Zentralbahn](https://www.zentralbahn.ch/en) と [TITLIS](https://www.titlis.ch/en)、登山経路は [Jungfrau Railways](https://www.jungfrau.ch/en-gb/jungfraujoch-top-of-europe/) と [Gornergrat Bahn](https://www.gornergrat.ch/en/)。谷から峠にかけては [Matterhorn Gotthard Bahn](https://www.matterhorngotthardbahn.ch/en/) と [Glacier Express](https://glacierexpress.ch/en)、東部は [Rhätische Bahn](https://www.rhb.ch/en/panoramic-journeys/bernina-express/)。一般交通の照合先は [SBB](https://www.sbb.ch/en)。

## 配置の調整

地点、訪問順、分岐・再合流IDは原案通り。直行にそだち加点が集中したため、エンゲルベルクとなかま／そだち＋5をシオンと交換。ティーフェンカステルと帰還地点のそだち−5／＋5も交換。戦略別の実測値は同梱の balance-before.json と balance-after.json に記録。各条件48個の固定seed。席順による偏りを減らすため方針を交互に割り当てた。公式ホストのゲーム技量は固定得点で代用した。1位率には同順位を含む。

## 引き継ぎ

stage-registry.mjs に表示情報、盤面、寸法、描画、経由地点、イベント、短文を登録する。日本編の地図・マス配列・描画を既定値として利用する。国別の保存キーと対戦コード読込時のステージ照合を維持する。公式抽選・ゲーム起動・得点・CPUを変更する必要はない。並行作業で競合し得るのは main-v4.mjs と engine-v4.mjs の共通呼出部分。

実装表は LAYOUT.md、全イベントは prototypes/life-sugoroku/swiss/events.mjs、短文は numeric.mjs。再現は node --test tests/life-sugoroku/*.test.mjs と node tests/life-sugoroku/swiss/balance.mjs。原案比較には --original を付与。試遊室のソースは tests/life-sugoroku/swiss/qa.html。本人用プレビューに限り qa.html を配信し、QA用保存キーを使う。
