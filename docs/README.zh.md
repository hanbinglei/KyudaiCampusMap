[日本語](../README.md) · **简体中文** · [English](README.en.md) · [한국어](README.ko.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [Tiếng Việt](README.vi.md) · [Bahasa Indonesia](README.id.md) · [ไทย](README.th.md)

# 九州大学伊都校区 3D 地图

输入教室号，找到楼栋、楼层和走廊，再看看去食堂走哪条路更近。这是九大学生制作的非官方浏览器地图。

**[打开地图 ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=zh)**　·　[下载离线版](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)　·　[提出反馈](https://github.com/hanbinglei/KyudaiCampusMap/issues/new)

> ⭐ **[地图帮你找到了教室？去 GitHub 点一下「Star」，支持我继续更新伊都地图！](https://github.com/hanbinglei/KyudaiCampusMap)**

## [从 2304 教室出发 ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=zh&q=2304)

1. 在结果中点选 2304，打开 Center 2 号馆三楼。放大楼层图，看看教室在走廊的哪一侧。
2. 点「从这里出发」，搜索「ビッグさんど」并设为终点，即可比较连廊和室外两条路线。

| [校园](https://hanbinglei.github.io/KyudaiCampusMap/?lang=zh&view=centerbridges) | [楼层图](https://hanbinglei.github.io/KyudaiCampusMap/?lang=zh&q=2304) | 步行路线 | [伊都迎宾馆](https://hanbinglei.github.io/KyudaiCampusMap/?lang=zh&model=guest) |
| :---: | :---: | :---: | :---: |
| ![校园](images/campus.jpg) | ![楼层图](images/floor.jpg) | ![步行路线](images/route.jpg) | ![伊都迎宾馆](images/guest.jpg) |

<sub>[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [PLATEAU 福岡市 · 国土地理院 · 九州大学](../DATA-LICENSE.md)</sub>

## 操作方法

- 电脑上右键拖动旋转和倾斜，滚轮缩放。手机上用双指旋转、捏合或上下滑动。
- 点食堂、厕所等分类直接查看列表，可切换以地图中心或上次定位为基准的直线距离。营业时间请同时核对官方公告。
- 点搜索栏的书签打开收藏、最近查看和课表。可从教室卡添加课程，数据仅保存在本机浏览器。
- 导航默认俯视，雨天可优先走连廊。分享链接不含定位坐标。查公交可以直接搜「九大学研都市站」等目的地。

## 使用说明

- 仅部分楼栋有室内导览，请以现场标识和平面图为准。公交位置由时刻表估算，网页不提供实时 GPS。
- 下载 HTML 文件后，用浏览器打开即可离线搜索。访问外部链接需要联网。
- 用地图上的对话气泡提交更正。GitHub Issues 公开可见，请勿填写个人信息。

## 开发与数据

```sh
python -m http.server 8123 --bind 127.0.0.1
```

[localhost:8123](http://127.0.0.1:8123/?lang=zh) · [MIT](../LICENSE) · [Data & credits](../DATA-LICENSE.md) · [中文详细指南](../GUIDE.zh-CN.md)
