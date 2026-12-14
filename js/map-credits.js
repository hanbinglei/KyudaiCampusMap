// 原版 Leaflet 许可随网页和离线文件一起分发。
const MapCredits=(()=>{
  const leaflet="BSD 2-Clause License\n\nCopyright (c) 2010-2023, Volodymyr Agafonkin\nCopyright (c) 2010-2011, CloudMade\nAll rights reserved.\n\nRedistribution and use in source and binary forms, with or without\nmodification, are permitted provided that the following conditions are met:\n\n1. Redistributions of source code must retain the above copyright notice, this\n   list of conditions and the following disclaimer.\n\n2. Redistributions in binary form must reproduce the above copyright notice,\n   this list of conditions and the following disclaimer in the documentation\n   and/or other materials provided with the distribution.\n\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS \"AS IS\"\nAND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE\nIMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE\nDISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE\nFOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL\nDAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR\nSERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER\nCAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,\nOR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE\nOF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.";
  const copy={
  "ja": [
    "地図について",
    "九州大学の学生が個人で制作した非公式の伊都キャンパス地図です。建物やフロア図には推定が含まれます。現地の案内を優先してください。",
    "出典と加工内容",
    "建物・歩行経路・施設を抽出して編集",
    "建物の形状と高さを加工",
    "標高タイルと空中写真から地形・緑地を作成",
    "施設資料を参考に案内図を作成",
    "時刻表から運行位置を推定。実車のGPS位置ではありません。",
    "データとライセンス",
    "公開の問題報告に個人情報は書かないでください。",
    "閉じる"
  ],
  "zh": [
    "关于地图",
    "九大学生独立制作的非官方伊都校区地图。部分楼体和室内示意图为估绘，请以现场标识和室内平面图为准。",
    "来源与加工说明",
    "提取并整理建筑、步行路网和设施",
    "加工建筑轮廓和标高",
    "按高程瓦片及航拍生成地形与绿化",
    "参考校方资料制作导览示意图",
    "按时刻表推算车位，不代表车辆实时 GPS 位置。",
    "数据与许可",
    "公开反馈请勿填写个人信息。",
    "关闭"
  ],
  "en": [
    "About this map",
    "An unofficial guide to Ito Campus made by a Kyushu University student. Some buildings and floor plans are approximate. Follow signs and floor plans on site.",
    "Sources and changes",
    "Extracted and edited buildings, paths and facilities",
    "Adapted footprints and elevations",
    "Terrain and vegetation derived from elevation tiles and aerial imagery",
    "Schematics based on university information",
    "Bus positions are timetable estimates, not live GPS.",
    "Data and licences",
    "Keep personal information out of public reports.",
    "Close"
  ],
  "ko": [
    "지도 정보",
    "규슈대 학생이 만든 비공식 이토 캠퍼스 지도입니다. 건물과 평면도 일부는 추정치입니다. 현장 안내를 우선하세요.",
    "출처 및 가공 내역",
    "건물, 보행로, 시설 추출 및 편집",
    "건물 윤곽과 표고 가공",
    "표고 타일과 항공사진으로 지형과 녹지 제작",
    "대학 자료를 참고해 안내도 제작",
    "버스 위치는 시간표 기반 추정치이며 실시간 GPS가 아닙니다.",
    "데이터 및 라이선스",
    "공개 제보에 개인정보를 적지 마세요.",
    "닫기"
  ],
  "hi": [
    "मानचित्र के बारे में",
    "क्यूशू विश्वविद्यालय के एक छात्र का बनाया इतो परिसर का अनौपचारिक नक्शा। कुछ भवन और तल योजनाएँ अनुमानित हैं। परिसर के संकेतों को प्राथमिकता दें।",
    "स्रोत और बदलाव",
    "भवन, पैदल रास्ते और सुविधाएँ चुनी और संपादित की गईं",
    "भवनों की रूपरेखा और ऊँचाई का अनुकूलन",
    "ऊँचाई के डेटा और हवाई तस्वीरों से भूभाग और हरियाली बनाई गई",
    "विश्वविद्यालय की जानकारी पर आधारित रेखाचित्र",
    "बस की स्थिति समय सारिणी से अनुमानित है, लाइव GPS से नहीं।",
    "डेटा और लाइसेंस",
    "सार्वजनिक रिपोर्ट में निजी जानकारी न दें।",
    "बंद करें"
  ],
  "es": [
    "Acerca del mapa",
    "Guía no oficial de Ito creada por un estudiante de la Universidad de Kyushu. Algunos edificios y planos son aproximados. Sigue las indicaciones del campus.",
    "Fuentes y cambios",
    "Extracción y edición de edificios, caminos y servicios",
    "Adaptación de contornos y alturas",
    "Relieve y vegetación a partir de datos de elevación y fotos aéreas",
    "Esquemas basados en información de la universidad",
    "Posiciones estimadas según el horario, sin GPS en directo.",
    "Datos y licencias",
    "No incluyas datos personales en los avisos públicos.",
    "Cerrar"
  ],
  "fr": [
    "À propos du plan",
    "Plan non officiel du campus d’Ito créé par un étudiant de l’université de Kyushu. Certains bâtiments et plans sont approximatifs. Suivez la signalétique sur place.",
    "Sources et modifications",
    "Extraction et adaptation des bâtiments, chemins et services",
    "Adaptation des contours et des altitudes",
    "Relief et végétation issus de données altimétriques et de vues aériennes",
    "Schémas réalisés à partir des documents de l’université",
    "Positions estimées selon les horaires, sans GPS en direct.",
    "Données et licences",
    "Évitez les informations personnelles dans les signalements publics.",
    "Fermer"
  ],
  "vi": [
    "Về bản đồ",
    "Bản đồ không chính thức của cơ sở Ito do một sinh viên Đại học Kyushu tạo. Một số tòa nhà và sơ đồ tầng chỉ mang tính ước lượng. Hãy theo chỉ dẫn tại chỗ.",
    "Nguồn và cách xử lý",
    "Trích xuất và chỉnh sửa tòa nhà, lối đi bộ và tiện ích",
    "Điều chỉnh đường bao và cao độ",
    "Dựng địa hình và cây xanh từ dữ liệu độ cao và ảnh hàng không",
    "Vẽ sơ đồ theo tài liệu của trường",
    "Vị trí xe được ước tính từ lịch chạy, không phải GPS trực tiếp.",
    "Dữ liệu và giấy phép",
    "Không đưa thông tin cá nhân vào phản hồi công khai.",
    "Đóng"
  ],
  "id": [
    "Tentang peta",
    "Panduan tidak resmi Kampus Ito buatan mahasiswa Universitas Kyushu. Beberapa bangunan dan denah merupakan perkiraan. Ikuti petunjuk di lokasi.",
    "Sumber dan perubahan",
    "Ekstraksi dan penyuntingan gedung, jalur pejalan kaki, dan fasilitas",
    "Penyesuaian bentuk dan elevasi bangunan",
    "Medan dan vegetasi dari data ketinggian dan foto udara",
    "Denah berdasarkan informasi universitas",
    "Posisi bus diperkirakan dari jadwal, bukan GPS langsung.",
    "Data dan lisensi",
    "Jangan sertakan data pribadi dalam laporan publik.",
    "Tutup"
  ],
  "th": [
    "เกี่ยวกับแผนที่",
    "แผนที่วิทยาเขตอิโตะอย่างไม่เป็นทางการ จัดทำโดยนักศึกษามหาวิทยาลัยคิวชู อาคารและผังบางส่วนเป็นภาพโดยประมาณ โปรดยึดตามป้ายในสถานที่จริง",
    "แหล่งข้อมูลและการปรับแต่ง",
    "คัดและปรับข้อมูลอาคาร ทางเดิน และสิ่งอำนวยความสะดวก",
    "ปรับรูปทรงและระดับความสูงของอาคาร",
    "สร้างภูมิประเทศและพื้นที่สีเขียวจากข้อมูลความสูงและภาพถ่ายทางอากาศ",
    "วาดผังโดยอ้างอิงข้อมูลมหาวิทยาลัย",
    "ตำแหน่งรถประจำทางคำนวณจากตารางเวลา ไม่ใช่ GPS สด",
    "ข้อมูลและสัญญาอนุญาต",
    "อย่าใส่ข้อมูลส่วนบุคคลในรายงานสาธารณะ",
    "ปิด"
  ]
};
  const repo='https://github.com/hanbinglei/KyudaiCampusMap';
  const link=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+text+'</a>';
  const osm=link('https://www.openstreetmap.org/copyright','© OpenStreetMap contributors');
  const plateau=link('https://www.geospatial.jp/ckan/dataset/plateau-40130-fukuoka-shi-2024','PLATEAU 福岡市 2024');
  const gsi=link('https://maps.gsi.go.jp/development/ichiran.html','国土地理院');
  const odbl=link('https://opendatacommons.org/licenses/odbl/1-0/','ODbL 1.0');
  const sources=[
    osm+' · '+odbl,
    plateau+' · '+link('https://www.mlit.go.jp/plateau/site-policy/','PDL 1.0'),
    gsi+' · '+link('https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html','PDL 1.0'),
    link('https://campus.kyushu-u.ac.jp/map.php','九州大学'),
    link('http://opendata.sagabus.info/','昭和自動車株式会社 GTFS')+' · '+link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')
  ];
  function install(map,getLang){
    const about=document.getElementById('map-about');
    const attribution=L.control.attribution({prefix:false,position:'bottomleft'}).addTo(map);
    attribution.addAttribution(osm+' · '+link('https://www.mlit.go.jp/plateau/site-policy/','PLATEAU')+' · '+link('https://maps.gsi.go.jp/development/ichiran.html','GSI')+' · <button id="about-map" type="button" aria-haspopup="dialog"></button>');
    const btn=document.getElementById('about-map');
    function sync(){
      const a=copy[getLang()] || copy.en;
      btn.textContent=a[0];
      about.innerHTML='<header><h2 id="about-title">'+a[0]+'</h2><button type="button">×</button></header>'+
        '<p>'+a[1]+'</p><h3>'+a[2]+'</h3><ul>'+sources.map((s,i)=>'<li>'+s+'<br>'+a[3+i]+'</li>').join('')+
        '</ul><p lang="ja">福岡市の3D都市モデルと地理院タイル（標高・全国最新写真）を加工して作成。</p>'+
        '<p>'+link(repo+'/blob/main/DATA-LICENSE.md',a[8])+' · '+link(repo+'/blob/main/LICENSE','MIT')+' · '+link(repo+'/issues','GitHub Issues')+'</p>'+
        '<p>'+a[9]+'</p><details><summary>Leaflet 1.9.4 · BSD-2-Clause</summary><pre lang="en"></pre></details>';
      about.querySelector('pre').textContent=leaflet;
      const close=about.querySelector('button');
      close.setAttribute('aria-label',a[10]);
      close.onclick=()=>about.close();
    }
    btn.onclick=()=>{about.showModal();about.scrollTop=0;};
    about.onclick=e=>{if(e.target!==about)return;const r=about.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)about.close();};
    // 初次语言就绪和后续切换均由 applyLang 更新，避免地图创建时提前读取 lang。
    return sync;
  }
  return {install};
})();
