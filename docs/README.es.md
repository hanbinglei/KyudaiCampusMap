[日本語](../README.md) · [简体中文](README.zh.md) · [English](README.en.md) · [한국어](README.ko.md) · [हिन्दी](README.hi.md) · **Español** · [Français](README.fr.md) · [Tiếng Việt](README.vi.md) · [Bahasa Indonesia](README.id.md) · [ไทย](README.th.md)

# Universidad de Kyushu · Mapa 3D del campus de Ito

Busca un aula por su número, localiza la planta y compara rutas a pie hasta el comedor. Este mapa web no oficial es obra de un estudiante de la Universidad de Kyushu.

**[Abrir el mapa ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=es)**　·　[Descargar el HTML sin conexión](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)　·　[Sugerir una corrección](https://github.com/hanbinglei/KyudaiCampusMap/issues/new)

> ⭐ **[¿Encontraste el aula? Pulsa Star en GitHub para apoyar las próximas mejoras del mapa.](https://github.com/hanbinglei/KyudaiCampusMap)**

## [Empieza en el aula 2304 ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=es&q=2304)

1. Elige 2304 en los resultados para ver la tercera planta de Center 2. Amplía el plano para ubicar el aula en el pasillo.
2. Marca el aula como origen y busca «ビッグさんど» como destino. Compara la ruta por la pasarela con el recorrido al aire libre.

| [Campus](https://hanbinglei.github.io/KyudaiCampusMap/?lang=es&view=centerbridges) | [Plano de planta](https://hanbinglei.github.io/KyudaiCampusMap/?lang=es&q=2304) | Ruta a pie | [Casa de huéspedes de Ito](https://hanbinglei.github.io/KyudaiCampusMap/?lang=es&model=guest) |
| :---: | :---: | :---: | :---: |
| ![Campus](images/campus.jpg) | ![Plano de planta](images/floor.jpg) | ![Ruta a pie](images/route.jpg) | ![Casa de huéspedes de Ito](images/guest.jpg) |

<sub>[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [PLATEAU 福岡市 · 国土地理院 · 九州大学](../DATA-LICENSE.md)</sub>

## Uso del mapa

- Arrastra con el botón derecho para girar o inclinar el mapa. Usa la rueda para el zoom. En el móvil, gira, pellizca o desliza dos dedos en vertical.
- Toca Comida o Aseos para ver la distancia en línea recta desde el centro del mapa o tu última ubicación. Confirma los horarios en la página oficial.
- El marcador junto al buscador abre tus favoritos, lugares recientes y horario. Añade clases desde el aula. Los datos se guardan solo en este navegador.
- Los recorridos se muestran desde arriba. Puedes priorizar pasarelas si llueve y compartir sin coordenadas GPS. Busca autobuses por destino, por ejemplo Hakata.

## Antes de salir

- Solo algunos edificios tienen planos interiores. Sigue la señalización del campus. Las posiciones de los autobuses se estiman a partir de los horarios.
- Abre el HTML guardado en tu navegador para buscar sin conexión. Los enlaces externos requieren internet.
- Usa el bocadillo del mapa para sugerir cambios. Las incidencias de GitHub son públicas, así que evita los datos personales.

## Desarrollo y datos

```sh
python -m http.server 8123 --bind 127.0.0.1
```

[localhost:8123](http://127.0.0.1:8123/?lang=es) · [MIT](../LICENSE) · [Data & credits](../DATA-LICENSE.md) · [中文详细指南](../GUIDE.zh-CN.md)
