# みちライド（試作版）

実在の道を3Dで走る、室内サイクリングアプリです。スマートトレーナー（Wahoo KICKR COREなど）とBluetoothでつながり、坂の勾配に合わせて負荷が変わります。

## 使い方

1. AndroidかPCのChromeで、公開ページを開く
2. ZwiftやWahooのアプリを閉じ、トレーナーを少しこいで起こす
3. 「Wahooに接続」を押してトレーナーを選び、「走る」を押す

トレーナーがなくても「おためし」のスライダーで走れます。iPhoneのSafariはBluetooth接続に対応していません。

## 便利機能

- 心拍計、ケイデンスセンサーの接続（設定の「つなぐ機器」）
- 一定パワーでの練習（ERG）、自動停止、途中からの再開
- 走行記録、バックアップ、写真、GPXの読み込み

## 名所

日本平夢テラス、日本平デジタルタワー、IAIスタジアム日本平は、公表されている寸法と航空写真をもとに作った3Dモデルです。細部は推定で、実物とは異なります。

## 注意

- 試作版です。ライドポイントに実際の支払いはありません。
- 体重の設定、走行記録、愛車の写真は、使っている端末の中だけに保存されます。

## 直すとき

`src/` のファイルを直して `cd src && python3 build.py` を実行すると、`index.html` が作り直されます。

## 出典

- 地形、写真、地図：国土地理院 地理院タイル（標高タイル、全国最新写真、標準地図）を加工して作成 https://maps.gsi.go.jp/development/ichiran.html
- 建物、脇道、道路の縁：国土地理院最適化ベクトルタイルを加工して作成 https://github.com/gsi-cyberjapan/optimal_bvmap
- ルート検索、歩道、横断歩道、信号、店名：© OpenStreetMap contributors https://www.openstreetmap.org/copyright
- 建物の立体・高さ：[PLATEAU](https://www.mlit.go.jp/plateau/)（国土交通省、3D都市モデルを加工して利用）
- 天気：Open-Meteo（CC BY 4.0、非商用の無料枠） https://open-meteo.com/
- ライブラリ：three.js、Leaflet
