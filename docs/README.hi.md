[日本語](../README.md) · [简体中文](README.zh.md) · [English](README.en.md) · [한국어](README.ko.md) · **हिन्दी** · [Español](README.es.md) · [Français](README.fr.md) · [Tiếng Việt](README.vi.md) · [Bahasa Indonesia](README.id.md) · [ไทย](README.th.md)

# क्यूशू विश्वविद्यालय · इतो परिसर का 3D नक्शा

कक्षा के नंबर से भवन और मंज़िल खोजें और कैंटीन तक पैदल जाने के रास्तों की तुलना करें। यह क्यूशू विश्वविद्यालय के एक छात्र का बनाया अनौपचारिक वेब नक्शा है।

**[नक्शा खोलें ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=hi)**　·　[ऑफ़लाइन HTML सहेजें](https://github.com/hanbinglei/KyudaiCampusMap/raw/refs/heads/main/dist/kyudaimap-offline.html)　·　[सुधार सुझाएँ](https://github.com/hanbinglei/KyudaiCampusMap/issues/new)

> ⭐ **[कक्षा मिल गई? नक्शे को बेहतर बनाने में साथ देने के लिए GitHub पर Star दबाएँ!](https://github.com/hanbinglei/KyudaiCampusMap)**

## [कक्षा 2304 से शुरुआत करें ↗](https://hanbinglei.github.io/KyudaiCampusMap/?lang=hi&q=2304)

1. खोज परिणामों में 2304 चुनें। सेंटर 2 की तीसरी मंज़िल का नक्शा बड़ा करके गलियारे में कक्षा की जगह देखें।
2. कक्षा को शुरुआती बिंदु बनाएँ। “ビッグさんど” खोजकर गंतव्य चुनें और इमारतों को जोड़ने वाले गलियारे के रास्ते की तुलना बाहरी रास्ते से करें।

| [परिसर](https://hanbinglei.github.io/KyudaiCampusMap/?lang=hi&view=centerbridges) | [मंज़िल](https://hanbinglei.github.io/KyudaiCampusMap/?lang=hi&q=2304) | पैदल रास्ता | [इतो गेस्ट हाउस](https://hanbinglei.github.io/KyudaiCampusMap/?lang=hi&model=guest) |
| :---: | :---: | :---: | :---: |
| ![परिसर](images/campus.jpg) | ![मंज़िल](images/floor.jpg) | ![पैदल रास्ता](images/route.jpg) | ![इतो गेस्ट हाउस](images/guest.jpg) |

<sub>[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [PLATEAU 福岡市 · 国土地理院 · 九州大学](../DATA-LICENSE.md)</sub>

## नक्शा कैसे चलाएँ

- घुमाने या झुकाने के लिए माउस का दायाँ बटन दबाकर खींचें। ज़ूम के लिए पहिया घुमाएँ। फ़ोन पर दो उँगलियों को घुमाएँ, पास या दूर करें या ऊपर-नीचे खिसकाएँ।
- भोजन या शौचालय पर टैप करें। सीधी दूरी के लिए नक्शे का केंद्र या पिछली स्थिति चुनें। भोजन का समय आधिकारिक साइट पर जाँचें।
- खोज के बगल में बुकमार्क से सहेजे गए स्थान, हाल के स्थान और समय सारणी देखें। कमरे के कार्ड से कक्षा जोड़ें। जानकारी सिर्फ़ इसी ब्राउज़र में रहती है।
- पैदल रास्ते ऊपर से दिखते हैं। बारिश में गलियारों को प्राथमिकता दे सकते हैं। साझा लिंक में GPS स्थान नहीं होता। बस के लिए Hakata जैसे गंतव्य खोजें।

## ध्यान रखें

- कुछ भवनों के ही अंदरूनी नक्शे हैं। परिसर के संकेत देखें। बस की स्थिति समय सारिणी से अनुमानित है, लाइव GPS से नहीं।
- सहेजी गई HTML फ़ाइल ब्राउज़र में खोलकर ऑफ़लाइन खोजें। बाहरी लिंक के लिए इंटरनेट चाहिए।
- संदेश चिह्न से सुधार सुझाएँ। GitHub Issues सार्वजनिक हैं, इसलिए निजी जानकारी न दें।

## विकास और डेटा

```sh
python -m http.server 8123 --bind 127.0.0.1
```

[localhost:8123](http://127.0.0.1:8123/?lang=hi) · [MIT](../LICENSE) · [Data & credits](../DATA-LICENSE.md) · [中文详细指南](../GUIDE.zh-CN.md)
