# 出典と利用条件 · Sources and reuse · 数据与素材来源

九州大学の学生が個人で制作した非公式マップです。大学や交通事業者の公式サービスではありません。現地の掲示と運行会社の最新情報を優先してください。

This independent student project is unofficial. The [MIT license](LICENSE) covers the project code. The source data, plans, photos and third-party software have their own terms. See the map’s information panel for credits, including in the offline edition.

本项目为学生个人制作。代码使用 MIT 许可。第三方数据、图纸、照片和程序分别适用各自的许可及权利声明。

## 地図・地形 · Map and terrain

| 出典 / Source | 加工内容 / How it is used |
| --- | --- |
| [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | 建物、道路、施設、停留所を抽出して編集。OSM-derived database portions are available under the ODbL. Machine-readable downloads are linked below. |
| [国土交通省 Project PLATEAU・福岡市 3D都市モデル（2024年度）](https://www.geospatial.jp/ckan/dataset/plateau-40130-fukuoka-shi-2024) · [利用規約](https://www.mlit.go.jp/plateau/site-policy/) | 建物の形状・標高データを加工して作成。Building heights and selected footprints were adapted for this map. Roofs, façades and floor counts include estimates. |
| [国土地理院・地理院タイル（標高・全国最新写真）](https://maps.gsi.go.jp/development/ichiran.html) · [利用規約](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) | 標高タイルと空中写真を加工し、地形と緑地を作成。Terrain and vegetation were derived from elevation tiles and aerial imagery. Tree locations are illustrative. |

OSM 数据可从仓库下载。建筑及路网等源自 OSM 的数据库部分按 ODbL 1.0 提供。福冈市城市模型用于校正楼高及部分建筑轮廓，国土地理院的高程和航片经过处理用于地形与植被。树木、屋顶与外观为示意。

[Buildings](data/osm-buildings.geojson) · [Basemap](data/basemap.json) · [Walking graph](data/route-graph.json) · [Places](data/poi-points.json) · [Bus platforms](data/bus-platforms.json)

## 学内資料 · Campus information

[九州大学キャンパスマップ](https://campus.kyushu-u.ac.jp/map.php)および各部局の公開資料を参照して、建物、教室、駐車場や施設を案内しています。フロア図には簡略化と推定が含まれます。大学の原図・写真などの権利は各権利者に帰属します。図面の二次利用については、個別の利用条件をご確認ください。

The [floor plan data](data/classroom-plans.json) contains references to individual source documents in the **url** fields of the floor sheets. The [detailed guide](GUIDE.zh-CN.md) explains coverage and uncertainties. This project does not grant rights to reuse university plans or photographs. See [Kyushu University’s website policy](https://www.kyushu-u.ac.jp/ja/website/sitepolicy) and the terms of each source.

停车区、设施和教室参考校方公开资料。各楼层示意图包含简化和推断，请以该建筑室内平面图为准。未确认校方对全部图纸的改绘及再分发授权，引用来源不代表已获授权。

## 交通 · Transit

- [佐賀県バスのオープンデータ](http://opendata.sagabus.info/) · 昭和自動車株式会社（昭和バス） · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。九州大学関連の2路線を抽出し、停留所と対応付けました。The [processed timetable](data/showa-trips.json) records the source version in **version**. See the [GTFS importer](tools/import_showa_trips.py).
- 公開版のバス位置は時刻表からの推定です。昭和バス、西鉄バスなどの最新情報は各社の時刻表をご確認ください。The public map estimates bus locations from schedules. 公交位置为班次推算，请向运营方确认最新时刻。

## 画像とライブラリ · Artwork and software

- 現行版の建物外壁、図書館のテラス、バスの4方向画像は[描画コード](tools/draw_map_assets.cjs)で生成しています。The current façade atlas, library terrace and bus sprites are drawn from geometric primitives with no photographic inputs. The previous bus illustration referenced [F.Kana0217, 福岡200か 35-09](https://commons.wikimedia.org/wiki/File:福岡200か_35-09.jpg) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)). That credit is retained for earlier versions.
- [Leaflet 1.9.4](https://github.com/Leaflet/Leaflet/tree/v1.9.4) · [BSD 2-Clause, full notice](LICENSES/Leaflet.txt). The full notice is also included in the map’s information panel.

## 伊都の食堂 · Dining

- [九大生協 2026年12月営業日程](https://www.coop.kyushu-u.ac.jp/schedule/schedule_202612.php) · [月間メニュー](https://www.coop.kyushu-u.ac.jp/menu-monthly/) · [週定食](https://www.coop.kyushu-u.ac.jp/set_menu-weekly/)
- [九州大学の施設案内](https://www.kyushu-u.ac.jp/ja/education/life/institution/cafeteria/) · [Big Leaf](https://www.ito-bigleaf.com/gkitchen/)
- Hours in `js/dining.js` are schedule estimates in Japan time. Menus open on the provider's site. Dates outside the verified calendar require checking official notices.

## 訂正・権利に関する連絡 · Corrections and rights

[GitHub Issues](https://github.com/hanbinglei/KyudaiCampusMap/issues/new) は公開されます。該当ページと修正箇所のみお知らせください。Please identify the page and item. Avoid posting personal information or private documents. 请勿上传个人信息或非公开图纸。
