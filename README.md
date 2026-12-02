# KyudaiCampusMap · 九州大学伊都校区地图

[打开交互地图](https://hanbinglei.github.io/KyudaiCampusMap/) · [下载离线地图](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)

九州大学伊都校区的非官方 H5 地图。可以按楼名、教室号或设施搜索，在倾斜视图中辨认楼栋和连廊，查询步行路线、停车区和公交班次。

- 在桌面用右键拖动或 Ctrl 加拖动旋转视角，在手机上用双指旋转、捏合或上下滑动。
- 搜索 **2304** 可以查看教室所在楼层。步行导航通往楼栋附近。
- 点公交站查看下一班与乘车侧。发车图标按时刻表显示，站牌资料不足的班次会标注「站牌待确认」。
- [查看 HE10 建筑模型](https://hanbinglei.github.io/KyudaiCampusMap/?model=he10) · [查看中央区连廊](https://hanbinglei.github.io/KyudaiCampusMap/?view=center12) · [查看停车区](https://hanbinglei.github.io/KyudaiCampusMap/?view=parking)

## 本地运行

在仓库根目录运行以下命令，再打开[本地地图](http://127.0.0.1:8123/)。

    python -m http.server 8123 --bind 127.0.0.1

## 测试与离线版

    node --test tools/test_map_routes.js tools/test_map_search.js
    python tools/build_offline.py

生成的 `dist/kyudaimap-offline.html` 可直接双击打开。建筑标高、部分外观和树冠包含示意建模，公交班次以运营方最新公告为准。

[代码许可](LICENSE) · [数据与素材来源](DATA-LICENSE.md)
