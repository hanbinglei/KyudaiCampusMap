// 伊都餐饮。仅按原始设施 id 匹配，独立于页面、网络和设备时区。
// 2026-12-24 核对 https://www.coop.kyushu-u.ac.jp/schedule/schedule_202612.php
// 更新时按各店逐日核对 ○、□、◎、×。未知月份、缺失日期均不套用工作日规则。
const Dining = (() => {
  const coop = 'https://www.coop.kyushu-u.ac.jp/';
  const university = 'https://www.kyushu-u.ac.jp/ja/education/life/institution/cafeteria/';
  const month = '2026-12';
  const checked = '2026-12-24';
  const regular = '○○○○××○○○○○××○○○○○××○○○○○××××××';
  const sand =    '○○○○□×○○○○○□◎○○○○○□◎○○○○○××××××';
  // 各时段依次为开店、闭店、最后点餐（仅在早于闭店时另列）。
  const lunch = [['11:00','14:00']];
  const shops = new Map([
    ['w770575331', {zone:'s01', hours:lunch, menu:'big_sky', weekly:true}],
    ['w165694557', {zone:'s02', hours:[['11:30','13:30']], menu:'big_orange'}],
    ['n3362698194', {zone:'s02', hours:[['11:00','13:45','13:30']], menu:'qasis'}],
    ['w166556363', {zone:'s02', menu:'main_dining', weekly:true, calendar:sand,
      hours:[['08:00','15:00'],['16:00','20:45','20:30']],
      special:{'□':[['11:00','14:00'],['16:30','18:45','18:30']], '◎':lunch}}],
    ['indoor-big-dining', {zone:'s02', hours:[['11:00','13:30']], menu:'big_dining', weekly:true}],
    ['indoor-sand-takeout', {zone:'s02', hours:lunch}],
    ['indoor-libca', {zone:'s03', hours:[['12:00','13:00']]}],
    ['n6849320892', {zone:'s03', hours:[['08:00','20:15','20:00']], menu:'ecafe'}],
    ['w166556131', {zone:'s03', hours:[['11:00','14:00'],['17:00','19:30','19:15']], menu:'big_dora', weekly:true}],
    ['n6849320891', {zone:'s03', hours:lunch, menu:'agri', weekly:true}],

    // 非生协。运营方/学校只列常规时间，不推断当天开闭店。
    ['w494148473', {source:'https://www.ito-bigleaf.com/gkitchen/', weekdays:true, hours:[['10:00','19:00','18:30']]}],
    ['w494148475', {source:university, hours:[['10:00','17:30']], brandMenu:'https://www.mos.jp/menu/'}],
    ['n6849319936', {source:university, hours:[['09:00','16:00']]}]
  ]);

  const labels = {
    zh: {
      open:'营业中', until:'至 %', starts:'% 开始营业', resumes:'% 恢复营业', last:'最后点餐',
      ended:'已停止点餐', done:'今日营业结束', closed:'今日休业', check:'今日时间请查官网',
      plan:'按营业表，可能临时调整', ref:'仅供参考，节假日或假期可能调整', weekday:'工作日',
      hours:'营业时间', menu:'月菜单', weekly:'本周定食', brand:'品牌菜单'
    },
    ja: {
      open:'営業中', until:'% まで', starts:'% 開店', resumes:'% 再開', last:'ラストオーダー',
      ended:'注文受付終了', done:'本日の営業終了', closed:'本日休業', check:'本日は公式サイトで確認',
      plan:'営業予定です。変更の場合があります', ref:'参考情報です。祝日・休暇中は変更の場合があります', weekday:'平日',
      hours:'営業時間', menu:'今月のメニュー', weekly:'今週の定食', brand:'チェーンのメニュー'
    },
    en: {
      open:'Open', until:'until %', starts:'Opens at %', resumes:'Reopens at %', last:'Last order',
      ended:'Last orders over', done:'Closed for the day', closed:'Closed today', check:'Check today’s hours online',
      plan:'Scheduled hours may change', ref:'For reference only. Holidays and breaks may differ', weekday:'Weekdays',
      hours:'Official hours', menu:'Monthly menu', weekly:'Weekly set meals', brand:'Chain menu'
    },
    ko: {
      open:'영업 중', until:'%까지', starts:'% 영업 시작', resumes:'% 영업 재개', last:'마지막 주문',
      ended:'주문 마감', done:'오늘 영업 종료', closed:'오늘 휴무', check:'오늘 영업시간은 공식 사이트 확인',
      plan:'예정된 영업시간은 변경될 수 있습니다', ref:'참고용입니다. 공휴일과 방학 중에는 달라질 수 있습니다', weekday:'평일',
      hours:'영업시간', menu:'이달의 메뉴', weekly:'이번 주 정식', brand:'브랜드 메뉴'
    },
    hi: {
      open:'खुला है', until:'% तक', starts:'% पर खुलेगा', resumes:'% पर फिर खुलेगा', last:'अंतिम ऑर्डर',
      ended:'ऑर्डर लेना बंद', done:'आज के लिए बंद', closed:'आज बंद', check:'आज का समय वेबसाइट पर देखें',
      plan:'तय समय बदल सकता है', ref:'केवल संदर्भ के लिए। छुट्टियों में समय बदल सकता है', weekday:'कार्यदिवस',
      hours:'आधिकारिक समय', menu:'मासिक मेन्यू', weekly:'साप्ताहिक थाली', brand:'ब्रांड का मेन्यू'
    },
    es: {
      open:'Abierto', until:'hasta las %', starts:'Abre a las %', resumes:'Reabre a las %', last:'Último pedido',
      ended:'Ya no se admiten pedidos', done:'Cerrado por hoy', closed:'Hoy cerrado', check:'Consulta el horario de hoy en la web',
      plan:'El horario previsto puede cambiar', ref:'Horario orientativo. Puede variar en festivos y vacaciones', weekday:'Días laborables',
      hours:'Horario oficial', menu:'Menú mensual', weekly:'Menús de la semana', brand:'Menú de la cadena'
    },
    fr: {
      open:'Ouvert', until:'jusqu’à %', starts:'Ouverture à %', resumes:'Réouverture à %', last:'Dernière commande',
      ended:'Commandes terminées', done:'Service terminé pour aujourd’hui', closed:'Fermé aujourd’hui', check:'Vérifier les horaires du jour en ligne',
      plan:'Horaires prévus sous réserve de modification', ref:'Horaires indicatifs. Ils peuvent varier les jours fériés et pendant les vacances', weekday:'Jours ouvrés',
      hours:'Horaires officiels', menu:'Menu du mois', weekly:'Formules de la semaine', brand:'Menu de la chaîne'
    },
    vi: {
      open:'Đang mở', until:'đến %', starts:'Mở lúc %', resumes:'Mở lại lúc %', last:'Gọi món trước',
      ended:'Đã ngừng nhận món', done:'Đã đóng cửa hôm nay', closed:'Hôm nay nghỉ', check:'Xem giờ hôm nay trên trang chính thức',
      plan:'Giờ dự kiến có thể thay đổi', ref:'Chỉ để tham khảo. Giờ có thể thay đổi vào ngày lễ và kỳ nghỉ', weekday:'Ngày làm việc',
      hours:'Giờ mở cửa', menu:'Thực đơn tháng', weekly:'Suất ăn tuần này', brand:'Thực đơn của chuỗi'
    },
    id: {
      open:'Buka', until:'hingga %', starts:'Buka pukul %', resumes:'Buka lagi pukul %', last:'Pesanan terakhir',
      ended:'Pemesanan ditutup', done:'Sudah tutup hari ini', closed:'Hari ini tutup', check:'Cek jam hari ini di situs resmi',
      plan:'Jadwal dapat berubah', ref:'Hanya sebagai acuan. Jam dapat berubah saat hari libur dan libur kuliah', weekday:'Hari kerja',
      hours:'Jam resmi', menu:'Menu bulanan', weekly:'Paket minggu ini', brand:'Menu jaringan restoran'
    },
    th: {
      open:'เปิดอยู่', until:'ถึง %', starts:'เปิด %', resumes:'เปิดอีกครั้ง %', last:'สั่งอาหารได้ถึง',
      ended:'ปิดรับออเดอร์แล้ว', done:'ปิดให้บริการแล้ววันนี้', closed:'วันนี้หยุด', check:'ดูเวลาวันนี้ที่เว็บไซต์ทางการ',
      plan:'เวลาเปิดตามตารางอาจเปลี่ยนแปลง', ref:'ใช้เพื่ออ้างอิงเท่านั้น เวลาอาจเปลี่ยนในวันหยุดและช่วงปิดเทอม', weekday:'วันทำการ',
      hours:'เวลาเปิดทำการ', menu:'เมนูประจำเดือน', weekly:'ชุดอาหารสัปดาห์นี้', brand:'เมนูของแบรนด์'
    }
  };

  // 在日本时间按分钟比较 HH:mm，闭店和停止点餐均取右开区间。
  function status(slots, time, t) {
    if (!slots) return t.check;
    if (!slots.length) return t.closed;
    for (const [i, [start, end, last]] of slots.entries()) {
      if (time < start) return (i ? t.resumes : t.starts).replace('%', start);
      if (time >= end) continue;
      if (last && time >= last) return t.ended;
      return t.open + ' · ' + (last ? t.last + ' ' + last : t.until.replace('%', end));
    }
    return t.done;
  }

  function lookup(f, lang) {
    const shop = shops.get(f?.id);
    if (!shop) return null;
    const t = typeof lang === 'string' && Object.hasOwn(labels, lang) ? labels[lang] : labels.en;
    const now = new Date(Date.now() + 9 * 3600000).toISOString();
    const date = now.slice(0, 10);
    const time = now.slice(11, 16);
    let slots;
    if (shop.zone && date.slice(0, 7) === month) {
      const mark = (shop.calendar || regular)[Number(date.slice(8)) - 1];
      slots = mark === '×' ? [] : mark === '○' ? shop.hours : shop.special?.[mark];
    }
    return {shop, t, date, time, slots, text:status(slots, time, t)};
  }

  function brief(f, lang) {
    return lookup(f, lang)?.text || '';
  }

  // 所有链接、文字均来自模块常量和日期。设施对象只用于 Map 查找。
  function link(url, label) {
    return '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + ' ↗</a>';
  }

  function detail(f, lang) {
    const info = lookup(f, lang);
    if (!info) return '';
    const {shop, t, date, time, slots, text} = info;
    const links = [];
    if (shop.zone) {
      links.push(link(coop + 'schedule/#' + shop.zone, '九大生協 · ' + t.hours));
      if (shop.menu) links.push(link(coop + 'menu-monthly/#' + shop.menu, t.menu));
      if (shop.weekly) links.push(link(coop + 'set_menu-weekly/', t.weekly));
    } else {
      links.push(link(shop.source, (shop.source === university ? '九州大学' : 'Garden Kitchen') + ' · ' + t.hours));
      if (shop.brandMenu) links.push(link(shop.brandMenu, 'MOS · ' + t.brand));
    }

    // 过期只展示明确标注月份的历史工作日样例，不当作今天的营业时间。
    const hours = (slots || shop.hours).map(([start, end, last]) =>
      start + '–' + end + (last ? ' (' + t.last + ' ' + last + ')' : '')
    ).join('<br>');
    const source = shop.zone
      ? link(coop + 'schedule/schedule_' + month.replace('-', '') + '.php#' + shop.zone, month)
      : checked;
    const note = slots ? t.plan : t.ref;
    const day = !slots && (shop.zone || shop.weekdays) ? ' · ' + t.weekday : '';
    return '<div style="margin:6px 0;line-height:1.5;overflow-wrap:anywhere">' +
      '<strong>' + text + '</strong> <small>' + date + ' ' + time + ' JST</small>' +
      '<div><small>' + source + day + ' · ' + note + '</small></div>' +
      (hours ? '<div>' + hours + '</div>' : '') +
      '<div>' + links.join(' · ') + '</div></div>';
  }

  return {brief, detail};
})();
