// 学生常用功能。地图只分享可在校内目录中重新解析的地点，不写入定位坐标。
const Student = (() => {
  const languages = ['zh','ja','en','ko','hi','es','fr','vi','id','th'];
  const words = {
    hub:'我的校园|マイキャンパス|My campus|내 캠퍼스|मेरा परिसर|Mi campus|Mon campus|Khuôn viên của tôi|Kampus saya|แคมปัสของฉัน',
    saved:'收藏|お気に入り|Saved|즐겨찾기|सहेजे गए|Guardados|Favoris|Đã lưu|Tersimpan|รายการโปรด',
    queries:'最近搜索|最近の検索|Recent searches|최근 검색|हाल की खोजें|Búsquedas recientes|Recherches récentes|Tìm kiếm gần đây|Pencarian terakhir|การค้นหาล่าสุด',
    recent:'最近查看|最近見た場所|Recently viewed|최근 본 장소|हाल ही में देखे गए|Recientes|Lieux récents|Đã xem gần đây|Terakhir dilihat|ดูล่าสุด',
    classes:'课表|時間割|Timetable|시간표|समय सारणी|Horario|Emploi du temps|Thời khóa biểu|Jadwal|ตารางเรียน',
    add:'加入课表|時間割に追加|Add class|수업 추가|कक्षा जोड़ें|Añadir clase|Ajouter un cours|Thêm lớp|Tambah kelas|เพิ่มวิชา',
    course:'课程名（选填）|授業名（任意）|Course (optional)|강의명 (선택)|पाठ्यक्रम (वैकल्पिक)|Curso (opcional)|Cours (facultatif)|Tên lớp (tùy chọn)|Mata kuliah (opsional)|ชื่อวิชา (ไม่บังคับ)',
    day:'星期|曜日|Day|요일|दिन|Día|Jour|Thứ|Hari|วัน',
    time:'上课时间（日本）|開始時刻（日本）|Start (Japan)|시작 시간 (일본)|समय (जापान)|Inicio (Japón)|Début (Japon)|Bắt đầu (Nhật Bản)|Mulai (Jepang)|เวลาเริ่ม (ญี่ปุ่น)',
    store:'保存|保存|Save|저장|सहेजें|Guardar|Enregistrer|Lưu|Simpan|บันทึก',
    device:'仅保存在本机浏览器|このブラウザーにのみ保存|Only saved in this browser|이 브라우저에만 저장|केवल इस ब्राउज़र में|Solo en este navegador|Sur ce navigateur uniquement|Chỉ lưu trên trình duyệt này|Hanya di peramban ini|เก็บในเบราว์เซอร์นี้เท่านั้น',
    temp:'存储不可用，刷新后将丢失|再読み込みで消えます|Temporary only. Lost on reload.|새로고침하면 삭제됩니다|रीलोड पर मिट जाएगा|Se perderá al recargar|Effacé au rechargement|Mất khi tải lại|Hilang jika dimuat ulang|โหลดใหม่แล้วข้อมูลจะหาย',
    tip:'搜索并打开教室，即可收藏或加入课表|教室を検索し、お気に入りや時間割に追加できます|Open a room to save it or add a class|강의실에서 즐겨찾기나 수업을 추가하세요|कमरा खोलकर सहेजें या कक्षा जोड़ें|Abre un aula para guardarla o añadir una clase|Ouvrez une salle pour l’enregistrer ou ajouter un cours|Mở phòng để lưu hoặc thêm lớp|Buka ruang untuk menyimpan atau menambah kelas|เปิดห้องเพื่อบันทึกหรือเพิ่มวิชา',
    share:'分享|共有|Share|공유|साझा करें|Compartir|Partager|Chia sẻ|Bagikan|แชร์',
    copied:'链接已复制|リンクをコピーしました|Link copied|링크 복사됨|लिंक कॉपी हुआ|Enlace copiado|Lien copié|Đã sao chép|Tautan disalin|คัดลอกลิงก์แล้ว',
    private:'仅分享地点，不含我的定位|場所のみ共有・現在地を除く|Share place only, location excluded|현재 위치 제외, 장소만 공유|केवल स्थान, मेरी स्थिति नहीं|Solo lugar, sin mi ubicación|Lieu seul, sans ma position|Chỉ chia sẻ địa điểm, không gồm vị trí của tôi|Hanya tempat, tanpa lokasi saya|แชร์เฉพาะสถานที่ ไม่รวมพิกัดของฉัน',
    map:'距地图中心 · 直线|地図中心からの直線距離|Straight line from map centre|지도 중심 기준 직선거리|नक्शे के केंद्र से सीधी दूरी|En línea recta desde el centro del mapa|À vol d’oiseau depuis le centre|Đường thẳng từ tâm bản đồ|Jarak lurus dari pusat peta|ระยะตรงจากกลางแผนที่',
    position:'我的位置|現在地|My location|내 위치|मेरा स्थान|Mi ubicación|Ma position|Vị trí của tôi|Lokasi saya|ตำแหน่งของฉัน',
    me:'距上次定位 · 直线|最終測位地点からの直線距離|Straight line from last fix|마지막 위치 기준 직선거리|पिछली स्थिति से सीधी दूरी|En línea recta desde mi última ubicación|À vol d’oiseau depuis ma dernière position|Đường thẳng từ vị trí gần nhất|Jarak lurus dari lokasi terakhir|ระยะตรงจากตำแหน่งล่าสุด',
    center:'地图中心|地図中心|Map centre|지도 중심|नक्शे का केंद्र|Centro del mapa|Centre de la carte|Tâm bản đồ|Pusat peta|กลางแผนที่',
    near:'附近|付近|Near|근처|पास|Cerca de|Près de|Gần|Dekat|ใกล้',
    manual:'选择出发建筑|出発する建物を検索|Find starting building|출발 건물 찾기|शुरुआती भवन खोजें|Buscar edificio de salida|Choisir le bâtiment de départ|Tìm tòa nhà xuất phát|Cari gedung awal|ค้นหาอาคารต้นทาง',
    rain:'雨天优先连廊|雨の日は連絡通路を優先|Prefer walkways in rain|우천 시 연결통로 우선|बारिश में गलियारों को प्राथमिकता|Priorizar pasarelas si llueve|Privilégier les passerelles par pluie|Ưu tiên cầu nối khi mưa|Utamakan penghubung saat hujan|เน้นทางเชื่อมเมื่อฝนตก',
    fallback:'未找到连廊方案，显示室外路线|通路経由なし・屋外経路を表示|No walkway found. Outdoor route shown.|연결통로 없음 · 실외 경로 표시|गलियारा नहीं मिला। बाहरी मार्ग|Sin pasarela. Ruta exterior|Pas de passerelle. Trajet extérieur|Không có cầu nối. Đi ngoài trời|Tidak ada penghubung. Rute luar|ไม่พบทางเชื่อม แสดงทางกลางแจ้ง',
    miss:'请补充楼栋和教室号|建物名と教室番号を入力してください|Include building and room number|건물명과 강의실 번호를 입력하세요|भवन और कक्ष संख्या दर्ज करें|Indica edificio y aula|Précisez le bâtiment et la salle|Nhập tòa nhà và số phòng|Masukkan gedung dan nomor ruang|ใส่ชื่ออาคารและเลขห้อง',
    remove:'移除|削除|Remove|삭제|हटाएँ|Quitar|Supprimer|Xóa|Hapus|ลบ',
    close:'关闭|閉じる|Close|닫기|बंद करें|Cerrar|Fermer|Đóng|Tutup|ปิด'
  };
  const t=k=>words[k].split('|')[languages.indexOf(lang)];
  const storage='ito.student.v1';
  let personal={saved:[],recent:[],classes:[],queries:[]},temporary=false;
  try {
    const data=JSON.parse(localStorage.getItem(storage));
    for(const k of Object.keys(personal))if(Array.isArray(data?.[k]))personal[k]=data[k].filter(v=>
      k==='classes'?typeof v?.key==='string' && typeof v.name==='string' && /^[0-6]$/.test(v.day) && /^\d\d:\d\d$/.test(v.time):typeof v==='string');
  }catch{temporary=true;}
  function write(){
    try{localStorage.setItem(storage,JSON.stringify(personal));temporary=false;}
    catch{temporary=true;}
  }
  const roomKey=r=>'r:'+JSON.stringify([Number(r.building),r.floor,r.code]);
  function placeKey(ref,point){
    if(typeof ref==='number' && ref>=0)return roomKey(classrooms[ref]);
    if(ref?.westRoom!=null)return roomKey(resolveRoutePlace(ref));
    if(ref?.office)return 'o:'+ref.office;
    if(ref?.building)return 'b:'+ref.building;
    if(typeof ref==='string')return 'f:'+ref;
    const at=p=>point && point[0]===p.lon && point[1]===p.lat;
    const p=pois.find(at);
    if(p)return 'p:'+p.num;
    const f=facilities.find(at);
    return f?'f:'+f.id:'';
  }
  function lookup(key){
    if(!key || key.length>256)return;
    const type=key.slice(0,2),id=key.slice(2);
    const bld=id=>buildings.find(b=>String(b.properties.id)===String(id));
    let obj,kind,ref=-1,point,label;
    if(type==='r:'){
      const i=classrooms.findIndex(r=>roomKey(r)===key || (r.source?.endsWith('/west34.html') &&
        [167423390,10019151272].some(building=>roomKey({...r,building})===key)));
      if(i<0)return;
      const r=classrooms[i],building=JSON.parse(id)[0];
      ref=r.source?.endsWith('/west34.html')?{westRoom:i,building}:i;
      obj=resolveRoutePlace(ref);
      const b=bld(building);
      if(!obj || !b)return;
      point=centroidOf(b);kind='room';label=obj.code+' · '+(obj.westRoom!=null?roomBuilding(obj,b):nameOf(b).replace(/\s*[（(][^()（）]*[）)]\s*$/,''))+' · '+roomFloor(obj);
    }else if(type==='b:'){
      obj=bld(id);if(!obj)return;
      point=centroidOf(obj);kind='building';ref={building:obj.properties.id};label=nameOf(obj);
    }else if(type==='o:'){
      obj=offices.find(o=>o.id===id);
      if(!obj || !bld(obj.building))return;
      kind='office';ref={office:id};point=centroidOf(bld(obj.building));label=poiName(obj);
    }else if(type==='f:'){
      obj=facilities.find(f=>f.id===id);if(!obj)return;
      kind='facility';point=[obj.lon,obj.lat];label=facName(obj);
      if(obj.building && (obj.position_precision==='building'||obj.type==='entrance'))ref=obj.id;
      if(obj.type==='toilets')label+=' · '+reference(obj);
    }else if(type==='p:'){
      obj=pois.find(p=>String(p.num)===id);if(!obj)return;
      kind='poi';point=[obj.lon,obj.lat];label=poiName(obj);
    }else return;
    return {kind,obj,point,ref,label};
  }
  let endpoints={},rain=false,return3D=false,activeKey='',toastTimer;
  const urlFor=(params,publicLink=false)=>{
    const url=new URL(publicLink&&location.protocol==='file:'?'https://hanbinglei.github.io/KyudaiCampusMap/':location.href);
    url.search='';url.hash='';
    for(const [k,v] of Object.entries({lang,...params}))if(v)url.searchParams.set(k,v);
    return url.href;
  };
  function sync(){
    const {from,to}=endpoints;
    const params=routeFrom||routeTo?
      (from&&to?{from,to,via:routePreference}:{place:to||from}):{place:activeKey};
    try{history.replaceState(null,'',urlFor(params));}catch{}
    return params;
  }
  function notice(msg){
    const bar=$('student-notice');
    bar.textContent=msg;bar.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>bar.hidden=true,2400);
  }
  async function share(params){
    const url=urlFor(params,true);
    try{
      if(navigator.share){await navigator.share({url});return;}
      await navigator.clipboard.writeText(url);
      notice(t('copied'));
    }catch(e){if(e.name!=='AbortError')window.prompt(t('share'),url);}
  }
  function openPlace(key){
    const h=lookup(key);
    if(!h){notice(T('emptySearch'));return;}
    $('q').value=h.kind==='room'?h.obj.code:h.label;
    clearCategory();
    gotoResult(h);
  }
  // 分享链接不带任意经纬度，也不触发定位授权。
  function restore(params){
    if(params.has('place'))return openPlace(params.get('place'));
    const keys={from:params.get('from'),to:params.get('to')};
    const a=lookup(keys.from),b=lookup(keys.to);
    if(!a || !b){notice(T('emptySearch'));return;}
    const via=params.get('via');
    endpoints=keys;
    rain=via==='rain';
    routeFrom=a.point;originPlace=resolveRoutePlace(a.ref)||null;
    routeTo=b.point;destinationPlace=resolveRoutePlace(b.ref)||null;
    startView();
    drawRoute(['bridge','outside','indoor','rain'].includes(via)?via:'shorter');
    sync();
  }
  function startView(){
    if(CampusAtlas.camera.active){
      return3D=true;
      $('atlas-mode').click();
    }
  }
  function begin(which,key){
    endpoints[which]=key;
    if(routeFrom && routeTo)startView();
  }
  function reset(){
    endpoints={};activeKey='';rain=false;
    if(return3D && !CampusAtlas.camera.active)$('atlas-mode').click();
    return3D=false;sync();
  }
  function swap(){
    [endpoints.from,endpoints.to]=[endpoints.to,endpoints.from];
  }
  function endpointLabel(index){
    const key=index?endpoints.to:endpoints.from;
    if(key)return lookup(key)?.label||'';
    const point=index?routeTo:routeFrom;
    return point && myPos && point[0]===myPos[0] && point[1]===myPos[1]?t('position'):'';
  }
  function routeTools(head){
    const {from,to}=endpoints;
    if(!from && !to)return;
    const label=from&&to?t('share'):t('private');
    const button=routeControl('route-share',label,'<svg class="map-symbol" viewBox="0 0 24 24"><path d="M12 15V3m-5 5 5-5 5 5M5 12v8h14v-8"/></svg>',()=>share(sync()));
    head.append(button);
  }
  function weather(summary,r){
    const button=routeControl('rain-route',t('rain'),'☂ '+busEsc(t('rain')),()=>{
      rain=!rain;
      drawRoute(rain?'rain':'shorter');
    });
    button.setAttribute('aria-pressed',String(rain));
    summary.append(button);
    if(rain && !r.bridges && !r.floorGuide){
      const note=document.createElement('small');note.textContent=t('fallback');summary.append(note);
    }
  }
  function chooseMode(mode){rain=mode==='rain';drawRoute(mode);}
  function buttons(key){
    if(!key)return '';
    const attribute='data-place-key="'+busEsc(key)+'"';
    const saved=personal.saved.includes(key);
    return '<div class="place-actions" '+attribute+'>'+
      '<button type="button" data-tool="save" aria-pressed="'+saved+'">'+(saved?'★ ':'☆ ')+t('saved')+'</button>'+
      (key.startsWith('r:')?'<button type="button" data-tool="course">＋ '+t('add')+'</button>':'')+
      '<button type="button" data-tool="share">↗ '+t('share')+'</button></div>';
  }
  function visit(popup){
    activeKey=popup.getElement()?.querySelector('[data-place-key]')?.dataset.placeKey||'';
    if(!activeKey)return;
    personal.recent=[activeKey,...personal.recent.filter(v=>v!==activeKey)].slice(0,12);
    write();sync();
  }
  function install(){
    // 只保留点开结果的搜索，不记录输入过程、无结果查询或跳转校方检索的词。
    $('results').addEventListener('click',e=>{
      const row=e.target.closest('.result-item,[data-room-alternative]');
      const query=$('q').value.trim();
      if(!row || !query || query.length>80 || row.closest('details') || row.matches('.result-item-off'))return;
      personal.queries=[query,...personal.queries.filter(q=>q!==query)].slice(0,8);
      write();
    },true);
    map.on('popupopen',e=>visit(e.popup));
    map.on('popupclose',()=>{if(activeKey){activeKey='';sync();}});
    $('student-hub').onclick=()=>panel();
    map.getContainer().addEventListener('click',event=>{
      const button=event.target.closest('[data-tool]');
      if(!button)return;
      const key=button.closest('[data-place-key]').dataset.placeKey;
      if(button.dataset.tool==='share')return share({place:key});
      if(button.dataset.tool==='course')return panel(key);
      const saved=personal.saved.includes(key);
      personal.saved=saved?personal.saved.filter(v=>v!==key):[key,...personal.saved];
      write();
      button.setAttribute('aria-pressed',String(!saved));
      button.textContent=(saved?'☆ ':'★ ')+t('saved');
      if(temporary)notice(t('temp'));
    },true);
  }
  function localize(){
    const b=$('student-hub');
    b.title=t('hub');b.setAttribute('aria-label',b.title);
    if(activeKey||routeFrom||routeTo)sync();
  }
  const dayName=i=>new Intl.DateTimeFormat(lang,{weekday:'short',timeZone:'Asia/Tokyo'}).format(Date.UTC(2024,0,1+i));
  function panel(key){
    const dialog=$('student-panel');
    dialog.innerHTML='<header><strong id="student-title">'+t(key?'add':'hub')+'</strong><button aria-label="'+t('close')+'">×</button></header><div class="student-content"></div>';
    dialog.querySelector('button').onclick=()=>dialog.close();
    const content=dialog.lastElementChild;
    if(key){
      const now=new Date(Date.now()+9*3600000);
      const day=(now.getUTCDay()+6)%7;
      content.innerHTML='<form><strong>'+busEsc(lookup(key).label)+'</strong><label>'+t('course')+'<input name="course" maxlength="50" autocomplete="off"></label><label>'+t('day')+
        '<select name="day">'+Array.from({length:7},(_,i)=>'<option value="'+i+'" '+(day===i?'selected':'')+'>'+dayName(i)+'</option>').join('')+'</select></label>'+
        '<label>'+t('time')+'<input type="time" name="time" value="08:40" required></label><button class="student-submit">'+t('store')+'</button></form>';
      content.querySelector('form').onsubmit=e=>{
        e.preventDefault();
        const form=new FormData(e.target);
        const entry={key,day:form.get('day'),time:form.get('time'),name:form.get('course').trim()};
        personal.classes=personal.classes.filter(x=>!(x.key===key && x.day===entry.day && x.time===entry.time));
        personal.classes.push(entry);
        personal.classes.sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time));
        write();panel();
      };
    }else{
      for(const group of ['classes','saved','queries','recent']){
        if(group==='queries'&&!personal.queries.length)continue;
        const title=document.createElement('h3');title.textContent=t(group);
        content.append(title);
        const items=personal[group];
        if(!items.length){
          const empty=document.createElement('small');empty.textContent=group==='classes'?t('tip'):'—';content.append(empty);
        }
        for(const item of items){
          const token=item.key||item;
          const h=group==='queries'?{label:token}:lookup(token);
          const row=document.createElement('div');row.className='student-row';
          const open=document.createElement('button');open.disabled=!h;
          if(item.key){
            const when=document.createElement('strong');
            when.textContent=dayName(Number(item.day))+' '+item.time+'　'+item.name;
            open.append(when);
          }
          open.append(h?.label||T('emptySearch'));
          open.onclick=()=>{dialog.close();if(group==='queries')searchCampusMap(token);else openPlace(token);};
          const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label',t('remove')+' '+open.textContent);
          remove.onclick=()=>{
            personal[group]=items.filter(x=>x!==item);write();
            if(group==='saved' && activeKey===token){
              const save=map._popup?.getElement()?.querySelector('[data-tool="save"]');
              if(save){save.setAttribute('aria-pressed','false');save.textContent='☆ '+t('saved');}
            }
            row.remove();if(!personal[group].length)panel();
          };
          row.append(open,remove);content.append(row);
        }
      }
    }
    const note=document.createElement('small');note.textContent=t(temporary?'temp':'device');
    content.append(note);
    if(!dialog.open)dialog.showModal();
    content.scrollTop=0;
  }
  // 没有楼层来源的点只提供附近建筑作参照，绝不参与室内寻路。
  const references=new WeakMap();
  function reference(f){
    if(f.building)return facilityWhere(f);
    if(f.type!=='toilets')return '';
    if(!references.has(f)){
      let closest=null,score=100;
      for(const b of buildings){
        if(!annotations[b.properties.id] || !nameOf(b))continue;
        const d=pointInPolygon([f.lon,f.lat],b.geometry)?0:distM(...centroidOf(b),f.lon,f.lat);
        if(d<score){closest=b;score=d;}
      }
      references.set(f,closest);
    }
    const b=references.get(f);
    return b?t('near')+' · '+nameOf(b):T('floorUnknown');
  }
  let useCenter=false;
  const located=()=>!useCenter && Boolean(myPos);
  const origin=()=>located()?L.latLng(myPos[1],myPos[0]):map.getCenter();
  function distanceBar(container,refresh){
    const line=document.createElement('div');line.className='distance-bar';
    line.textContent=t(located()?'me':'map');
    const b=document.createElement('button');b.type='button';
    b.textContent=located()?t('center'):t('position');
    b.onclick=()=>{
      useCenter=located();
      if(!useCenter&&!myPos)locateMe(()=>{if(line.isConnected)refresh();});
      else refresh();
    };
    line.append(b);container.prepend(line);
  }
  function manual(){
    clearCategory();map.closePopup();
    $('q').value='';$('q').focus();
  }
  return {t,install,localize,placeKey,buttons,restore,begin,swap,reset,sync,weather,chooseMode,routeTools,endpointLabel,manual,
    reference,distanceBar,origin,located:()=>{useCenter=false;},mode:()=>rain?'rain':'shorter'};
})();
function studentOrigin(){return Student.origin();}
