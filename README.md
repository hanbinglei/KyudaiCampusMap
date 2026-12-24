**日本語** · [简体中文](docs/README.zh.md) · [English](docs/README.en.md) · [한국어](docs/README.ko.md) · [हिन्दी](docs/README.hi.md) · [Español](docs/README.es.md) · [Français](docs/README.fr.md) · [Tiếng Việt](docs/README.vi.md) · [Bahasa Indonesia](docs/README.id.md) · [ไทย](docs/README.th.md)

# 九州大学 伊都キャンパス 3Dマップ

次の授業はどこ？ 教室番号から建物と階を探して、食堂までの道も比べられます。九大生が作った非公式のブラウザ地図です。

**[地図を開く ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ja)**　·　[オフライン版を保存](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)　·　[改善を提案](https://github.com/hanbinglei/KyudaiCampusMap/issues/new)

> ⭐ **[この地図が役に立ったら、GitHub で「Star」を押して開発を応援してください！](https://github.com/hanbinglei/KyudaiCampusMap)**

[![九州大学 伊都キャンパス 3Dマップ](ito-campus-social.jpg)](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ja)

## [2304 教室から歩いてみる ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ja&q=2304)

1. 検索結果の「2304」を選ぶと、センター2号館の3階が開きます。フロア図を拡大して、教室と廊下の位置を確認できます。
2. 「ここから出発」を押し、「ビッグさんど」を検索して目的地に設定します。連絡通路を使う場合と屋外を歩く場合の経路を比較できます。

| [キャンパス](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ja&view=centerbridges) | [フロア図](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ja&q=2304) | 徒歩ルート | [伊都ゲストハウス](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ja&model=guest) |
| :---: | :---: | :---: | :---: |
| ![キャンパス](docs/images/campus.jpg) | ![フロア図](docs/images/floor.jpg) | ![徒歩ルート](docs/images/route.jpg) | ![伊都ゲストハウス](docs/images/guest.jpg) |

<sub>[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [PLATEAU 福岡市 · 国土地理院 · 九州大学](DATA-LICENSE.md)</sub>

## 地図の操作

- PC では右ドラッグで回転・傾斜、ホイールで拡大縮小。スマホでは指2本で回転・ピンチ・上下スライドができます。
- 食堂やトイレを押すと一覧が開きます。直線距離の基準は地図の中心と最後に取得した現在地で切り替えられます。食堂の営業時間は公式案内もご確認ください。
- 検索欄のしおりからお気に入り、履歴、時間割を開けます。教室から授業を追加できます。保存先はこのブラウザーのみです。
- 徒歩経路は上から表示します。雨の日は連絡通路を優先できます。共有リンクには現在地を含めません。バスは「九大学研都市駅」など行き先で検索できます。

## 使う前に

- 教室やフロア図は一部の建物のみです。現地の案内を優先してください。バスの位置は時刻表による推定です。
- 保存した HTML をブラウザで開くと通信なしで検索できます。外部リンクには接続が必要です。
- 地図上の吹き出しから修正案を送れます。GitHub Issues は公開されるため、個人情報は書かないでください。

## 開発とデータ

```sh
python -m http.server 8123 --bind 127.0.0.1
```

[localhost:8123](http://127.0.0.1:8123/?lang=ja) · [MIT](LICENSE) · [Data & credits](DATA-LICENSE.md) · [中文详细指南](GUIDE.zh-CN.md)
