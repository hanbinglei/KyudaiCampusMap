# KyudaiCampusMap · 九州大学伊都校区地图

[打开交互地图](https://hanbinglei.github.io/KyudaiCampusMap/) · [下载离线地图](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)

九州大学伊都校区的非官方 H5 地图。可以按楼名、教室号或设施搜索，在倾斜视图中辨认楼栋和连廊，查询步行路线、停车区和公交班次。

- 在桌面用滚轮缩放指针所在位置，用右键拖动或 Ctrl 加拖动旋转视角。在手机上用双指旋转、捏合或上下滑动。
- 地图先显示建筑和道路。教室与办公室目录载入后，当前搜索结果会自动更新。已打开的教室信息卡也会自动补上楼层图。
- 搜索 **2304** 可以查看教室所在楼层。室外步行导航通往楼栋附近。Center 1、2、3 号馆、Big Sand、West 1、West 2 和 Big Leaf 之间可比较连廊与室外方案。Center 2 的建筑卡和教室图标有校方平面图上的通行方向，3F 在 2310 旁指向 West 1，2F 在 2214 旁指向 Big Sand。3F 西端至室外步道的接点仍待核实。从 Center 1 经 Center 2 去 Big Sand，路线会提示在 Center 2 从 3F 换到 2F。反向走会调换顺序。选择教室为起点或终点时，地图也会比较教室和桥口的已知楼层。选择同一楼栋的室内设施和教室时，路线卡按行进方向列出地点和已知楼层。从事务窗口、办公室或教师公开联系点发起导航时，路线卡保留已记录的房号和地点性质。跨楼走连廊时，起终点的已知楼层也会用于提示换层。目录合列 West 3、4 号馆而无法确定具体楼栋时，区内导航提示先确认楼栋。[西区连桥](https://pr-platform.kyushu-u.ac.jp/pr-student/publications/1304)连接 West 1 的 9 楼和 West 2 的 7 楼。里程按平面估算，楼内虚线连接建筑代表点与桥头，换层和开放时间须现场确认。[校方中央区楼层图](https://www.artsci.kyushu-u.ac.jp/campus_life/pdf/2026youkou.pdf#page=202)
- 点公交站查看下一班与乘车侧。昭和巴士按官方 GTFS 的运行日、停站时间和道路轨迹显示推算位置，相邻站时刻相同时，动画按道路里程分配相邻区间的行驶时间，原始时刻表保持不变。班次图标按时刻表的整秒出现和移除。点 🚌 查看校区当前班次。接入定位服务后，列表还会显示校区附近已上报 GPS 的班次，超出地图范围的车辆标出发车时刻、方向和定位时间。从列表选车会定位到点选时的车位，打开的信息卡随车移动，并同步显示 GPS 或时刻表推算状态。车辆外观为昭和巴士四向示意图，站牌资料不足的班次会标注「站牌待确认」。
- 公交数据下载失败时，点 🚌 或原站牌卡里的「重试」。已载入的资料仍可查看，重试成功后原卡片会显示班次。
- [查看 HE10 建筑模型](https://hanbinglei.github.io/KyudaiCampusMap/?model=he10) · [查看中央区连廊](https://hanbinglei.github.io/KyudaiCampusMap/?view=center12) · [查看停车区](https://hanbinglei.github.io/KyudaiCampusMap/?view=parking)

支持 WebGL 2 的设备会复用全校地表纹理和高程网格，视角不变且平移未超出缓冲区时不重绘地形。其他设备或显卡上下文丢失时回退到地形图块缓存。视角不变的小幅平移会复用建筑和树木的画布。平移超出缓冲范围后更新画面，同时保留仍可见的楼名标签。

West 3、4 与 West 1、2 之间以及 West 3 和 4 之间可选择「馆内走法」。West 2 的 8F 平接 West 3、4 的 7F。去 West 1 时，在 West 2 内换到 7F 再走连桥。校方资料确认了通行层，楼内实际走廊里程仍待核实。[工学部设施说明](https://www.eng.kyushu-u.ac.jp/about/facilities/)

室外地点也可经已标注的 West 1 东侧入口或 Center 1 正门接入连廊。组合方案的水平距离比全室外更短时，地图给出两种路线，街道路段沿地面绘制，桥跨在通行层高亮。连廊路线单列水平距离，换层和候梯时间需另计。路线经过底图已记录的室外台阶时，地图用浅橙短划标出实际经过的部分，并在路线卡中列出长度。

West 1 的东侧阶梯入口可按「West 1 东门」搜索。入口位置取东立面中点，门位和无台阶路线仍需现场确认。选择连廊路线时，路线卡按行走方向列出已核实的两端楼层。[校方建筑照片](https://shisetsu.jimu.kyushu-u.ac.jp/ippan/saikin/data/H27/west1.pdf)

用手机打开[性能测试页](https://hanbinglei.github.io/KyudaiCampusMap/?benchmark=1)。记录机型、浏览器和冷启动或再次打开，展开右下角的「地图性能测试」，分别在相同视角静置、平移、旋转和缩放 6 秒。动态场景从画面首次发生所选变化开始计时，结果附实际采样时长与累计位移、转角或缩放量。两次变化之间的停顿计入帧间隔，末次变化保留到下一帧，其余尾部静置不计。静置场景中移动地图或切到后台需重新记录。地图就绪时间从导航开始计时，帧率与 P95 衡量前台浏览器的动画回调间隔。

步行路网单独载入。等候期间可以浏览地图、搜索教室并选择起终点。路网下载失败时，在路线卡点「重试」即可沿用当前选择。

## 本地运行

在仓库根目录运行以下命令，再打开[本地地图](http://127.0.0.1:8123/)。

    python -m http.server 8123 --bind 127.0.0.1

静态网页及离线版用时刻表推算。若要接入车载定位，在本地安装 `gtfs-realtime-bindings`，运行 `python tools/serve_map.py` 并打开同一地址。每 30 秒读取一次官方 GTFS-RT，只有匹配九大线路班次且在 120 秒内更新的定位才标记为 GPS。连续两次定位都能匹配线路时，图标沿道路播放到最近一次报告的位置，按两次有效报告的时间差播放（最长 90 秒），播放结束后等待新定位，缺少实测方位时保持驶入方向。返回前台时会补取已到刷新时间的定位。只有单点或无法可靠匹配时显示报告原位。定位省略运行日时，按上报时刻匹配班次，跨午夜的末班车沿用发车日。某次轮询缺报时保留该车最后的有效定位，并显示原定位时间。定位超过 120 秒后回到时刻表推算。两种位置相距较远时，车标在原位淡出、在新位置出现。更新静态班次可下载[佐賀県公交 GTFS](http://opendata.sagabus.info/)，运行 `python tools/import_showa_trips.py 数据包.zip` 后重新生成离线版。

## 测试与离线版

    node --test tools/test_map_routes.js tools/test_map_search.js tools/test_map_occlusion.js tools/test_map_benchmark.js
    python tools/build_offline.py

生成的 `dist/kyudaimap-offline.html` 可直接双击打开。建筑标高、部分外观和树冠包含示意建模，公交班次以运营方最新公告为准。

[代码许可](LICENSE) · [数据与素材来源](DATA-LICENSE.md)
