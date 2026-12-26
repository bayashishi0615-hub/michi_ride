# みちライド　無料β 1

清水の街から日本平へ。室内でスマートトレーナーのパワーを受信して走る、ブラウザ向けのサイクリングゲームです。登録・支払いは不要です。

[公開ページ](https://bayashishi0615-hub.github.io/michi_ride/)　[軽量で起動](https://bayashishi0615-hub.github.io/michi_ride/?light=1)　[不具合を報告](https://github.com/bayashishi0615-hub/michi_ride/issues/new)

## 最初の走り方

1. WebGL 2 対応ブラウザで開きます。ホームの「案内」で推奨環境、利用規約、プライバシーポリシー、出典を確認できます。
2. まずは「道を選ぶ」→「清水・平坦練習」→「体験走行」。画面下のスライダーで出力を変えます。平坦練習は日本平の序盤約1.1 kmの標高を一定にした仮想コースです。
3. 通常の日本平は約4.83 km、獲得標高約293 m（内蔵データ）。日本平の下りも選べます。外部地図の道路補正によって数値は変わります。
4. 「停止」から終了・再開できます。走行履歴と自己ベストは体験と実機を分けて保存します。TCX出力は実機の結果画面のみ。TCXの時刻は開始時刻に走行時間を足したものです。停止時間を除き、消費カロリーは未計測のため0です。
5. 「内蔵地図」または「案内」から「外部地図を利用する」を選び「この設定で閉じる」と、再読み込み後に実在の建物や道路の情報、地図検索などが使えます。初期状態はオフです。内蔵地図の建物等は推定です。軽量起動時は外部地図を使いません。

## Bluetooth で走る

Android か Windows の Chrome で HTTPS のページを直接開いてください。iPhone の Safari は体験用です。トレーナーを他のアプリから切断し、起動して「機器を接続」を押します。出力の受信を確認し「実機で走る」を押してください。

| 接続方式 | β版の扱い |
| --- | --- |
| FTMS Indoor Bike Data | パワー受信。制御点がある場合だけ負荷制御を試せます |
| Cycling Power Service | パワー受信のみ。Wahoo 独自の未確認コマンドは送信しません |
| Heart Rate / Cycling Speed and Cadence | 設定から追加接続 |
| ANT+ のみ | 非対応 |

機種ごとの実機検証は完了していません。**通常は受信のみで使用してください。** FTMS 負荷制御は、対応機器を接続して設定で明示的に選択し、走行開始時に確認した場合のみ動作する検証用機能です。停止時は停止・リセット応答を確認しますが、通信切断やブラウザ終了時の機器の停止は保証できません。異常時は運動を中止し、機器の説明書に従ってください。屋外のナビゲーションや医療判断には使えません。

## 保存・プライバシー

- 体重、平均心拍、走行記録、コース、愛車写真などはブラウザの IndexedDB に保存します。旧記録は入力元不明として区別します。端末やブラウザ、配信元が変わると保存領域も変わる場合があります。
- 「記録」からバックアップ・復元・削除できます。復元は今のデータを置き換えます。移行前に旧版でバックアップを保存してください。API のキャッシュはバックアップに含めません。
- 外部地図オン時は地図の範囲、地名、経路に含まれる座標などが外部サービスに渡ります。GPXファイルそのものは送信しません。標高付き GPX は外部地図オフでも簡易地形で利用できます。
- 提供者は bayashishi0615-hub です。問い合わせは [GitHub Issues](https://github.com/bayashishi0615-hub/michi_ride/issues) へ。公開されるので、氏名・住所・体調・写真・心拍・詳細な経路・バックアップは投稿しないでください。
- 詳しいプライバシーポリシー、利用規約、クレジットはアプリ内「案内」と [src/info.html](src/info.html) に記載しています。

## 出典

- [国土地理院 地理院タイル](https://maps.gsi.go.jp/development/ichiran.html) 標高タイル、全国最新写真、標準地図および [最適化ベクトルタイル](https://github.com/gsi-cyberjapan/optimal_bvmap) を加工。データソース：Landsat8画像（GSI,TSIC,GEO Grid/AIST）, Landsat8画像（courtesy of the U.S. Geological Survey）, 海底地形（GEBCO）。該当地域では GRUS画像（© Axelspace）。
- 建物の形・高さは [国土交通省 PLATEAU](https://www.mlit.go.jp/plateau/) の3D都市モデルを加工。日本平夢テラス、日本平デジタルタワー、IAIスタジアム日本平の専用モデルは公表寸法と航空写真をもとにした推定です。
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL）。道路・店名等に利用。経路は [OSRM / FOSSGIS](https://routing.openstreetmap.de/about.html)。[地図の修正](https://www.openstreetmap.org/fixthemap)。
- 天気は [Open-Meteo](https://open-meteo.com/)（[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)、天気種別に加工）。地図は [Leaflet](https://leafletjs.com/)。描画は [Three.js r170](src/vendor/THREE-LICENSE.txt)。
- アプリは外部サービスの公認を示すものではありません。

## 開発

配布用の index.html はビルド済みです。Python 3 でリポジトリのルートから `python src/build.py` を実行すると再生成できます。ブラウザの動作確認には `python -m http.server 8080 --bind 127.0.0.1` を使い、同じPCで http://127.0.0.1:8080/ を開きます。実機検証と公開手順は [BETA.md](BETA.md) を参照してください。
