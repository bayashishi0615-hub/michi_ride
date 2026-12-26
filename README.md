# みちライド（試作版）

実在の道を3Dで走る、室内サイクリングアプリです。スマートトレーナー（Wahoo KICKR COREなど）とBluetoothでつながり、坂の勾配に合わせて負荷が変わります。

## 使い方

1. AndroidかPCのChromeで、公開ページを開く
2. ZwiftやWahooのアプリを閉じ、トレーナーを少しこいで起こす
3. 「Wahooに接続」を押してトレーナーを選び、「走る」を押す

トレーナーがなくても「おためし」のスライダーで走れます。iPhoneのSafariはBluetooth接続に対応していません。

## 注意

- 試作版です。課金石に実際の支払いはありません。
- 体重の設定、走行記録、愛車の写真は、使っている端末の中だけに保存されます。

## 直すとき

`src/` のファイルを直して `cd src && python3 build.py` を実行すると、`index.html` が作り直されます。

## 出典

- 地形、写真、地図：国土地理院 地理院タイル（標高タイル、全国最新写真、標準地図）を加工して作成 https://maps.gsi.go.jp/development/ichiran.html
- 道路、建物：© OpenStreetMap contributors https://www.openstreetmap.org/copyright
- ライブラリ：three.js、Leaflet
