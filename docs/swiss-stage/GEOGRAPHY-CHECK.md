# 48地点の地理照合

盤面の経緯度と、スイス連邦の地名検索で現地名に一致した上位15候補のうち最寄りの座標を比較。距離は現地緯度での平面近似。都市の駅・地区・住所は代表点が異なるため、数値は地域の同定に使う。鉄道の線形を測量した誤差ではない。

[連邦地理検索API](https://api3.geo.admin.ch/rest/services/api/SearchServer)

| ID | 地点 | 検索名 | 結果 | 距離（km） |
|---:|---|---|---|---:|
| 0 | チューリッヒ | Zürich HB | Zug Zürich HB | 0.03 |
| 1 | ツーク | Zug | Zug (ZG) - Steinhausen,Baar,Zug | 0.22 |
| 2 | ルツェルン | Luzern | Luzern (LU) - Ebikon,Malters,Kriens,Luzern,Horw,Adligenswil,Meggen,Emmen | 0.40 |
| 3 | エンゲルベルク | Engelberg | Ort Engelberg (OW) - Engelberg | 0.31 |
| 4 | ティトリス | Klein Titlis | Kleintitlis 1.7 6390 Engelberg | 0.07 |
| 5 | ブリューニック峠 | Brünigpass | Pass Brünigpass (BE) - Meiringen | 0.22 |
| 6 | ブリエンツ | Brienz BE | Bus Brienz BE, Bahnhof | 0.13 |
| 7 | インターラーケン | Interlaken Ost | Bus Interlaken Ost, Bahnhof | 0.04 |
| 8 | ラウターブルンネン | Lauterbrunnen | Uebrige Bahnen Lauterbrunnen (Seilbahn) (BE) - Lauterbrunnen | 0.07 |
| 9 | ヴェンゲン | Wengen | Zahnradbahn Wengen | 0.01 |
| 10 | クライネ・シャイデック | Kleine Scheidegg | Kleine Scheidegg 1 3823 Kleine Scheidegg | 0.02 |
| 11 | ユングフラウヨッホ | Jungfraujoch | Jungfraujoch 1 3801 Jungfraujoch | 0.16 |
| 12 | グリンデルワルト | Grindelwald | Ort Grindelwald (BE) - Grindelwald | 0.40 |
| 13 | トゥーン | Thun | Thun | 0.81 |
| 14 | ベルン | Bern | Bern (BE) - Bremgarten bei Bern,Bern,Muri bei Bern,Köniz,Ostermundigen | 0.18 |
| 15 | フリブール | Fribourg | Fribourg (FR) - Fribourg,Düdingen,Tafers,Givisiez,Granges-Paccot,Villars-sur-Glâne | 0.57 |
| 16 | ローザンヌ | Lausanne | Lausanne (VD) - Le Mont-sur-Lausanne,Epalinges,Prilly,Lausanne,Pully,Saint-Sulpice (VD),Ecublens (VD),Renens (VD),Chavannes-près-Renens | 0.92 |
| 17 | モントルー | Montreux | Bus Montreux, rue de la Gare | 0.15 |
| 18 | シヨン城 | Château de Chillon | Historisches Areal Château de Chillon (VD) - Veytaux | 0.07 |
| 19 | マルティニー | Martigny | Martigny (VS) - Martigny-Combe,Martigny | 0.19 |
| 20 | シオン | Sion | Sion (VS) - Grimisuat,Savièse,Sion,Conthey,Nendaz | 0.10 |
| 21 | フィスプ | Visp | Visp (VS) - Visp,Lalden,Visperterminen | 0.05 |
| 22 | テッシュ | Täsch | Bus Täsch, Bahnhof | 0.05 |
| 23 | ツェルマット | Zermatt | Heliport Zermatt (VS) - Zermatt | 0.67 |
| 24 | ゴルナーグラート | Gornergrat | Gebaeude 3100 Kulmhotel Gornergrat (VS) - Zermatt | 0.05 |
| 25 | ブリーク | Brig | Verladestation Brig (VS) - Brig-Glis | 0.42 |
| 26 | アンデルマット | Andermatt | Ort Andermatt (UR) - Andermatt | 0.11 |
| 27 | ゲシェネン | Göschenen | haltestellen_ Göschenen MG Bahn | 0.08 |
| 28 | アイロロ | Airolo | Zug Airolo | 0.12 |
| 29 | ベリンツォーナ | Bellinzona | Bellinzona (TI) - Arbedo-Castione,Bellinzona | 0.24 |
| 30 | ロカルノ | Locarno | haltestellen_bus / zug Locarno FART | 0.21 |
| 31 | アスコーナ | Ascona | Ort Ascona (TI) - Ascona | 0.32 |
| 32 | ルガーノ | Lugano | Lugano (TI) - Porza,Savosa,Canobbio,Massagno,Lugano,Sorengo,Paradiso,Collina d'Oro | 0.59 |
| 33 | キアッソ | Chiasso | Zollamt 24h 24h Chiasso Strada (TI) - Chiasso | 0.24 |
| 34 | ディセンティス | Disentis/Mustér | Bus Disentis/Mustér, Vitg Dorfzen | 0.08 |
| 35 | クール | Chur | Chur (GR) - Churwalden,Chur | 0.31 |
| 36 | トゥージス | Thusis | Bus Thusis, Bahnhof | 0.07 |
| 37 | ティーフェンカステル | Tiefencastel | Viglia veia Gelgia 1 7450 Tiefencastel | 0.18 |
| 38 | ランドヴァッサー橋 | Landwasserviadukt | Schmalspur Landwasserviadukt (GR) - Schmitten (GR),Bergün Filisur | 0.08 |
| 39 | フィリズール | Filisur | Bus Filisur, Schöntal | 0.13 |
| 40 | ベルギューン | Bergün | Ort Bergün/Bravuogn (GR) - Bergün Filisur | 0.16 |
| 41 | サンモリッツ | St. Moritz | Ort St. Moritz S. Murezzan (GR) - St. Moritz | 1.02 |
| 42 | ベルニナ峠 | Ospizio Bernina | Gebaeude Bahnhofbuffet Ospizio Bernina (GR) - Poschiavo | 0.03 |
| 43 | ポスキアーヴォ | Poschiavo | Bus Poschiavo, Cologna Fontana | 0.95 |
| 44 | ダヴォス | Davos Platz | Zug Davos Platz | 0.03 |
| 45 | ラントクアルト | Landquart | Ausfahrt Landquart (GR) - Zizers | 0.35 |
| 46 | ラッパースヴィール | Rapperswil SG | Zug Rapperswil SG | 0.06 |
| 47 | チューリッヒ帰還 | Zürich Bürkliplatz | Bürkliplatz 4 8001 Zürich | 0.36 |

ティトリスは乗車できるクライン・ティトリスの山上施設、ベルニナ峠はオスピツィオ・ベルニナ駅に対応。帰還はチューリッヒ中央駅と区別し、旧市街の湖側に配置した。
