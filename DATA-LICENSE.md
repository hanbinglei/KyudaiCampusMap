# 数据与素材来源

本项目代码沿用 MIT 许可。第三方数据、素材和库各自保留原许可与署名。

| 内容 | 来源 |
| --- | --- |
| 建筑轮廓、步行路网、设施点、公交站牌关系 | [© OpenStreetMap contributors · ODbL](https://www.openstreetmap.org/copyright)。公交站牌快照日期与关系编号见 `data/bus-platforms.json`。 |
| 建筑标高与城市模型 | [Project PLATEAU · 福岡市 2024](https://www.geospatial.jp/ckan/dataset/plateau-40130-fukuoka-shi-2024)。项目根据市模型和校园资料绘制建筑。 |
| 地形、航片与绿化分布 | [日本国土地理院](https://maps.gsi.go.jp/development/ichiran.html)。绿化按正射影像生成示意树冠。 |
| 停车区、楼层、建筑和设施资料 | 九州大学校园规划室、设施部及各院系公开资料。建筑和设施卡片中保留对应出处。 |
| 班次与站点时刻表 | 昭和バス、西鉄バス等运营方。站牌详情链接到运营方时刻表。 |
| 昭和巴士运行轨迹与班次 | [佐賀県バスのオープンデータ](http://opendata.sagabus.info/) · 昭和自動車株式会社，CC BY 4.0。从 GTFS 提取两条九大线路并匹配沿线站台，版本保存在 data/showa-trips.json。 |
| 巴士外观参考 | [F.Kana0217 · 福岡200か 35-09 · CC BY-SA 4.0](https://commons.wikimedia.org/wiki/File:福岡200か_35-09.jpg)，地图使用四向示意图。 |
| 地图引擎 | [Leaflet · BSD-2-Clause](https://github.com/Leaflet/Leaflet/blob/v1.9.4/LICENSE)。 |

建筑实拍资料、校方配置图和其他参考素材的权利归相应权利人。代码许可仅适用于项目代码。
