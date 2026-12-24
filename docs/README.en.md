[日本語](../README.md) · [简体中文](README.zh.md) · **English** · [한국어](README.ko.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [Tiếng Việt](README.vi.md) · [Bahasa Indonesia](README.id.md) · [ไทย](README.th.md)

# Kyushu University · Ito Campus 3D Map

Find your classroom by number, check the floor and compare ways to walk to lunch. This unofficial browser map was built by a Kyushu University student.

**[Open the map ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=en)**　·　[Download offline HTML](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)　·　[Suggest a fix](https://github.com/hanbinglei/KyudaiCampusMap/issues/new)

> ⭐ **[Found your classroom? Click Star on GitHub to support the next map update!](https://github.com/hanbinglei/KyudaiCampusMap)**

## [Start at room 2304 ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=en&q=2304)

1. Select 2304 in the results to see the third floor of Center 2. Expand the plan to see where the room sits along the corridor.
2. Set the room as your starting point, then search for “ビッグさんど” and choose it as your destination. Compare the walkway and outdoor routes.

| [Campus](https://hanbinglei.github.io/KyudaiCampusMap/?lang=en&view=centerbridges) | [Floor plan](https://hanbinglei.github.io/KyudaiCampusMap/?lang=en&q=2304) | Walking route | [Ito Guest House](https://hanbinglei.github.io/KyudaiCampusMap/?lang=en&model=guest) |
| :---: | :---: | :---: | :---: |
| ![Campus](images/campus.jpg) | ![Floor plan](images/floor.jpg) | ![Walking route](images/route.jpg) | ![Ito Guest House](images/guest.jpg) |

<sub>[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [PLATEAU 福岡市 · 国土地理院 · 九州大学](../DATA-LICENSE.md)</sub>

## Using the map

- Right-drag to rotate and tilt. Scroll to zoom. On a phone, twist, pinch or slide two fingers vertically.
- Tap Food or Toilets once for a list. Switch straight-line distances between the map centre and your last location. Check official notices for dining hours.
- Use the bookmark by the search field for saved places, recent visits and your timetable. Add classes from a room card. These stay in this browser.
- Walking routes open from above. Prefer walkways on rainy days or share a link without GPS coordinates. Search for a bus destination such as Hakata.

## Before you go

- Indoor guides cover selected buildings. Follow posted signs and floor plans. Bus positions are estimated from the timetable.
- Open the saved HTML in a browser to search offline. External links require a connection.
- Use the speech bubble to suggest a correction. GitHub Issues are public, so leave out personal details.

## Development and data

```sh
python -m http.server 8123 --bind 127.0.0.1
```

[localhost:8123](http://127.0.0.1:8123/?lang=en) · [MIT](../LICENSE) · [Data & credits](../DATA-LICENSE.md) · [中文详细指南](../GUIDE.zh-CN.md)
