[日本語](../README.md) · [简体中文](README.zh.md) · [English](README.en.md) · **한국어** · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md) · [Tiếng Việt](README.vi.md) · [Bahasa Indonesia](README.id.md) · [ไทย](README.th.md)

# 규슈대학교 이토 캠퍼스 3D 지도

강의실 번호로 건물과 층을 찾고 식당까지 가는 길을 비교해 보세요. 규슈대 학생이 만든 비공식 웹 지도입니다.

**[지도 열기 ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ko)**　·　[오프라인 HTML 저장](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)　·　[수정 제안](https://github.com/hanbinglei/KyudaiCampusMap/issues/new)

> ⭐ **[강의실을 찾으셨나요? GitHub에서 Star를 눌러 지도 업데이트를 응원해 주세요!](https://github.com/hanbinglei/KyudaiCampusMap)**

## [2304 강의실에서 출발하기 ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ko&q=2304)

1. 검색 결과에서 2304를 선택하면 센터 2호관 3층이 열립니다. 평면도를 확대해 복도에서 강의실 위치를 확인하세요.
2. 강의실을 출발지로 지정한 후 ‘ビッグさんど’를 검색해 목적지로 설정하세요. 연결 통로와 실외 경로를 비교할 수 있습니다.

| [캠퍼스](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ko&view=centerbridges) | [평면도](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ko&q=2304) | 도보 경로 | [이토 게스트하우스](https://hanbinglei.github.io/KyudaiCampusMap/?lang=ko&model=guest) |
| :---: | :---: | :---: | :---: |
| ![캠퍼스](images/campus.jpg) | ![평면도](images/floor.jpg) | ![도보 경로](images/route.jpg) | ![이토 게스트하우스](images/guest.jpg) |

<sub>[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [PLATEAU 福岡市 · 国土地理院 · 九州大学](../DATA-LICENSE.md)</sub>

## 지도 조작

- 마우스 오른쪽 버튼으로 끌어 회전하거나 기울이고 휠로 확대하세요. 휴대폰에서는 두 손가락으로 돌리거나 간격을 조절하거나 위아래로 움직이세요.
- 식당이나 화장실을 누르면 목록이 열립니다. 지도 중심 또는 마지막 위치 기준으로 직선거리를 볼 수 있습니다. 영업시간은 공식 공지도 확인하세요.
- 검색창의 책갈피에서 즐겨찾기, 최근 본 장소와 시간표를 확인하세요. 강의실에서 수업을 추가할 수 있으며 이 브라우저에만 저장됩니다.
- 도보 경로는 위에서 보입니다. 비 오는 날에는 연결통로를 우선할 수 있습니다. 공유 링크에 현재 위치는 포함되지 않습니다. Hakata 등 목적지로 버스를 검색하세요.

## 참고 사항

- 일부 건물만 실내 안내를 제공합니다. 현장 표지를 우선하세요. 버스 위치는 시간표 기반 추정치이며 실시간 GPS가 아닙니다.
- 저장한 HTML을 브라우저에서 열면 오프라인 검색이 가능합니다. 외부 링크는 인터넷이 필요합니다.
- 말풍선으로 수정을 제안하세요. GitHub Issues는 공개되므로 개인정보는 적지 마세요.

## 개발 및 데이터

```sh
python -m http.server 8123 --bind 127.0.0.1
```

[localhost:8123](http://127.0.0.1:8123/?lang=ko) · [MIT](../LICENSE) · [Data & credits](../DATA-LICENSE.md) · [中文详细指南](../GUIDE.zh-CN.md)
