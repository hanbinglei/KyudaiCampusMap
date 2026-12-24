/* 从校内找出发站。与站牌弹窗共用 busTimesAt 的日本服务日和逐站时刻。 */
const DestinationBus = (() => {
  const showa = {operator:'昭和バス', url:'https://transfer.navitime.biz/showa-bus/pc/'};
  const nishitetsu = {operator:'西鉄バス', url:'https://jik.nishitetsu.jp/'};
  const destinations = [
    {...showa, ja:'九大学研都市駅', zh:'九大学研都市站', en:'Kyudai-Gakkentoshi',
      lines:['gakuen-town','yokohama-nishi-town','shusenji-town'], stop:'九大学研都市駅',
      alias:/^(?:(?:九大|九州大学)?学研(?:都市)?|(?:きゅうだい)?がっけんとし|(?:kyu+dai|kyushu(?:university|univ)?)?gak{1,2}en(?:toshi|tosi)?|kyudaiacademiccity)$/},
    {...nishitetsu, ja:'博多駅', zh:'博多站', en:'Hakata',
      lines:['k-town','k-town2'], stop:'博多駅センタービル前Ｅ',
      alias:/^(?:博多|はかた|hakata)$/},
    {...nishitetsu, ja:'天神', zh:'天神', en:'Tenjin',
      lines:['k-town','k-town2'], stop:'天神ワンビル前',
      alias:/^(?:天神(?:北|わんびる前)?|てんじん|tenjin(?:kita)?)$/},
    {...showa, ja:'周船寺駅', zh:'周船寺站', en:'Susenji',
      lines:['shusenji-town'], stop:'周船寺（バス）',
      alias:/^(?:周船寺|すせんじ|しゅうせんじ|susenji|shu+senji|susenzi)$/}
  ];

  // 只匹配完整地名和出发问法，避免劫持「博多駅から九大」「天神附近餐厅」等搜索。
  function find(query) {
    const raw = PlaceSearch.normalize(query);
    if (!raw || raw.length>100) return;
    const name = raw
      .replace(/^(?:从|從|from)?(?:九大から|九州大学から|九大伊都(?:校区|きゃんぱす)?|伊都校区|伊都きゃんぱす|(?:kyudai)?itocampus|kyudai(?=to)|九大(?=去|到|往))(?:から)?/, '')
      .replace(/^(?:怎么去|怎麼去|前往|开往|開往|回到|去|到|往|回|坐|搭|乘|直达|直達|公交车?|公车|公車|巴士|大巴|西铁|西鉄|昭和|急行k|ばすで?|行き先|時刻表|时刻表|どうやって|howtogetto|howdoigetto|next|buses|busstop|bus|rapidk|to|for|jr|快速)+/, '')
      .replace(/(?:station|sta|st|eki|駅|站|驛|車站|车站|えき|まで|行き|ゆき|行|方面|へ|に|の|いき|ばす停?|行きたい|行く|乗り場|のりば|時刻表|时刻表|的|公交车?|公车|公車|巴士|大巴|怎么走|怎么去|怎么坐车|在哪坐车|busstop|buses|bus|bound|schedule|timetable|bybus)+$/, '');
    const dest = destinations.find(d=>d.alias.test(name));
    if (dest && /^(?:天神北|tenjinkita)$/.test(name)) return {...dest,stop:'天神北［ミーナ天神前］'};
    return dest;
  }

  // 其余语言沿用地图上的罗马字地名，保留日文站牌原文供现场核对。
  const labels = {
    zh:['按目的地找公交','下车','本地时刻表无可用数据','未确认直达 JR 周船寺站，请核对下车后的路线。'],
    ja:['行き先からバスを探す','下車','利用できる時刻表がありません','JR周船寺駅への直通は未確認です。降車後の経路をご確認ください。'],
    en:['Find a bus by destination','Get off at','No local timetable available','Direct service to JR Susenji Station is unconfirmed. Check the route from the bus stop.'],
    ko:['목적지별 버스 찾기','하차','이용 가능한 시간표가 없습니다','JR 스센지역 직행 여부는 확인되지 않았습니다. 하차 후 경로를 확인하세요.'],
    hi:['गंतव्य से बस खोजें','यहाँ उतरें','स्थानीय समय सारणी उपलब्ध नहीं है','JR Susenji स्टेशन तक सीधी सेवा की पुष्टि नहीं हुई है। बस स्टॉप से आगे का रास्ता जाँचें।'],
    es:['Buscar autobús por destino','Bajar en','No hay horario local disponible','No se ha confirmado un servicio directo a la estación JR Susenji. Comprueba el trayecto desde la parada.'],
    fr:['Chercher un bus par destination','Descendre à','Aucun horaire local disponible','La desserte directe de la gare JR Susenji reste à confirmer. Vérifiez le trajet depuis l’arrêt.'],
    vi:['Tìm xe buýt theo điểm đến','Xuống tại','Chưa có lịch xe trong bản đồ','Chưa xác nhận có xe đến thẳng ga JR Susenji. Hãy kiểm tra đường đi từ trạm xe buýt.'],
    id:['Cari bus berdasarkan tujuan','Turun di','Jadwal lokal tidak tersedia','Layanan langsung ke Stasiun JR Susenji belum terkonfirmasi. Periksa rute dari halte.'],
    th:['ค้นหารถบัสตามปลายทาง','ลงที่','ไม่มีตารางเดินรถในแผนที่','ยังไม่ยืนยันว่ามีรถไปถึงสถานี JR Susenji โดยตรง โปรดตรวจสอบเส้นทางจากป้ายรถบัส']
  };
  const title = d => d[lang] || d.en;
  const station = f => f.bus_name || f.name;

  function boardingStops(d) {
    if (!busSchedule || !busRoutes || !busHolidaySet || !busHolidayLast) return [];
    const origin = studentOrigin();
    const byName = new Map(), groups = new Map();
    for (const f of facilities) {
      if (f.type!=='bus_stop' || !Number.isFinite(f.lat) || !Number.isFinite(f.lon)) continue;
      const name = station(f);
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(f);
    }
    for (const line of busSchedule.lines) {
      if (!d.lines.includes(line.id) || line.operator!==d.operator || line.toward!=='town') continue;
      const route = busRoutes.routes[line.id];
      if (route?.toward!=='town') continue;
      const end = route.stops.findIndex(s=>s.name===d.stop);
      if (end<0) continue;
      for (const [name,poles] of byName) {
        if (!line.stopTimetables?.[name]) continue;
        const start = route.stops.findIndex(s=>s.name===name);
        if (start>=end) continue;
        // 支线时刻可能包含主线几何之外的站。没有逐线站牌时，不在同名的两侧猜选。
        const key = line.id+'@'+name;
        let pole = busPlatforms.get(key);
        const confirmed = !!pole;
        if (!busPlatforms.has(key)) {
          const choices = poles.filter(f=>f.bus_dir==='town' || (!f.bus_dir && poles.length===1));
          if (choices.length===1 && (start>=0 || poles.length===1)) pole=choices[0];
        }
        if (!pole) continue;
        if (!groups.has(pole)) groups.set(pole, {pole,lines:[],confirmed,
          distance:distM(origin.lng,origin.lat,pole.lon,pole.lat)});
        const group = groups.get(pole);
        group.lines.push(line);
        group.confirmed = group.confirmed && confirmed;
      }
    }
    const rows = [];
    for (const group of groups.values()) {
      const board = busTimesAt(station(group.pole),group.lines);
      const next = board.town[0];
      const ended = !next && board.listed.town && !board.missing.town.length;
      rows.push({...group, next, ended});
    }
    return rows.sort((a,b)=>Number(!!b.next)-Number(!!a.next) || a.distance-b.distance);
  }

  function element(tag,klass,text) {
    const el = document.createElement(tag);
    el.className = klass;
    if (text) el.textContent = text;
    return el;
  }

  function render(container,query) {
    const dest = find(query);
    if (!dest && String(query??'').trim()) return;
    // 只替换本模块的内容，保留公交分类的站点列表及其事件。
    const panel = element('section','destination-bus');
    container.append(panel);
    function show(d) {
      const [prompt,off,missing,caution] = labels[lang] || labels.en;
      panel.replaceChildren();
      const head = element('div','result-header',d ? '→ '+title(d) : prompt);
      if (!dest) head.style.position='static';
      panel.append(head);
      if (!d) {
        const choices = element('div','');
        choices.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:6px 12px';
        destinations.forEach((item,i)=>{
          const btn = element('button','r-tag',title(item));
          btn.style.cssText='border:0;min-height:40px;font-size:13px;cursor:pointer;overflow-wrap:anywhere';
          btn.type='button';
          btn.dataset.i='bus-destination-'+i;
          btn.onclick=()=>show(item);
          choices.append(btn);
        });
        panel.append(choices);
        return;
      }
      const back = element('button','close-results','↩');
      back.type='button';
      back.title=prompt;
      back.onclick=()=>show();
      head.append(back);
      const info = element('div','r-sub',off+' · '+d.stop);
      info.style.cssText='padding:6px 14px;line-height:1.5';
      if (d.stop==='周船寺（バス）') info.append(element('div','',caution));
      const link = element('a','',d.operator+' · '+MapUI[lang].officialTimes+' ↗');
      link.href=d.url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      info.append(element('div','',TB('datasets').schedule+' · '+tokyoNow().iso+' · JST'),link);
      panel.append(info);

      const rows = boardingStops(d);
      if (!rows.some(row=>row.next)) {
        const loading = busDataState==='loading';
        const ended = rows.length && rows.every(row=>row.ended);
        const status = loading ? TB('loading') : ended ? TB('none') : missing;
        info.append(element('div','r-name',status));
        if (loading) map.once('busdatachange',()=>{
          if (panel.isConnected && info.parentNode===panel) show(d);
        });
        if (!rows.some(row=>row.ended)) return;
      }
      rows.forEach(({pole,distance,next,confirmed,ended},i)=>{
        const btn = element('button','result-item');
        btn.type='button';
        btn.dataset.i='bus-stop-'+i;
        const name=facName(pole);
        const sign=name===station(pole) ? '' : ' · '+station(pole);
        btn.append(element('span','r-name',name+sign));
        const text=next ? TB('next')+' '+busHHMM(next.at)+' · '+busLineName(next.line)
          : ended ? TB('none') : missing;
        btn.append(element('span','r-sub',text));
        const direction = next ? '→ '+busDestinationLabel(next.dest) : TB('toTown');
        btn.append(element('span','r-sub',direction+(confirmed?'':' · '+TB('unknownPole'))));
        btn.append(element('span','r-floor',Math.round(distance)+' m'));
        btn.onclick=()=>gotoResult({kind:'facility',obj:pole});
        panel.append(btn);
      });
    }
    show(dest);
  }
  return {matches:query=>!!find(query),render};
})();
