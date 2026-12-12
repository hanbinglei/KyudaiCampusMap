// 用实际发布数据和页面检索函数做回归。界面点击另在浏览器验证。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');

const mapDir = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(mapDir, 'index.html'), 'utf8');
function section(start, end) {
  const i = html.indexOf(start), j = html.indexOf(end, i);
  assert.ok(i >= 0 && j > i, '页面模块不存在：' + start);
  return html.slice(i,j);
}
const read = name => JSON.parse(fs.readFileSync(path.join(mapDir, 'data', name), 'utf8'));
const { offices, elsewhere } = read('offices.json');
// 虚构教师仅在测试上下文使用；以真实地图中的两个建筑验证坐标和路由按钮。
const sampleOffice = {
  id:'fixture-1', name:'例野 葵', reading:'レイノ アオイ', english:'Aoi Reino', department:'Fixture A',
  buildingId:String(offices[0].building), floor:'3', room:'', kind:'office',
  sources:[{url:'https://example.org/a?x=1&y=2', label:'A & B'}]
};
const sampleContact = {...sampleOffice, id:'fixture-2', name:'例野 光', reading:'れいの ひかる',
  english:'Reino Hikari', department:'Fixture B', buildingId:String(offices.find(o=>o.building!==offices[0].building).building),
  floor:'', room:'B-07', kind:'contact'};
const facultyFixtures = [sampleOffice, sampleContact, {...sampleOffice,id:'fixture-missing',buildingId:'missing'}];
const sampleUnlocated = {id:'fixture-u', name:'例野 綾', reading:'レイノ アヤ', english:'Reino Aya',
  department:'Fixture C', profile:'https://example.org/profile/u'};
const unlocatedFixtures = [sampleUnlocated, {...sampleUnlocated,id:'fixture-homonym',name:sampleContact.name},
  {...sampleUnlocated,id:sampleOffice.id,name:sampleOffice.name}];
const ctx = vm.createContext({
  offices, elsewhere, facultyOffices:facultyFixtures, facultyUnlocated:unlocatedFixtures,
  classrooms: read('classrooms.json'), buildings: read('osm-buildings.geojson').features,
  annotations: read('annotations-claude.json'),
  facilities: read('facilities.json').filter(f=>!/^off_parking_\d+$/.test(f.id)).concat(read('parking-areas.json')),
  pois: read('poi-points.json'), MLON: 92720, MLAT: 111320,
  map: {getCenter: () => ({lng:130.2185,lat:33.5955})}
});
vm.runInContext([
  fs.readFileSync(path.join(mapDir,'js/place-search.js'),'utf8'),
  section('const I18N =', 'let lang ='), section('const CATS =','const $ ='),
  section('function nameOf(f)', 'function styleOf(f)'), section('function distM(', 'function setCategory('),
  section('function norm(s)', 'const resultsDiv'),
  section('const busEsc =','/** 东京时间'), section('function roomFloor(room)', 'function roomExtraName(room)'),
  section('function routeButtons(', 'function openFeaturePopup('),
  section('function gotoResult(r)', '/* ================= 语言切换'),
  "let lang='zh'; const T=k=>I18N[lang][k]; buildPlaceSearch();"
].join('\n'),ctx);

test('教室卡片为楼顶留空间，旋转后不越过顶部栏，紧凑屏不产生负偏移',()=>{
  const lift=vm.runInNewContext(section('function roomLift(', 'const RoomPopup=')+';roomLift');
  assert.equal(lift(86.7,400),86);
  assert.equal(lift(270,480),140);
  assert.equal(lift(125,82),41);
  assert.equal(lift(125,400,24),24);
  assert.equal(lift(125,400,-8),0);
  assert.equal(lift(-25,240),0);
  assert.equal(lift(92,-4),0);
});

test('房号、楼层、楼栋换序及号室简写仍限定同一栋，楼层冲突不跨楼',()=>{
  for(const q of ['305 W2','305室, W2','W2 305室','W2 305号','西2号楼305室','305 W2 3F','305 3F W2',
    '3F W2 305','305室 ウエスト2号館 3階','W2 305 (3F)','Room 305 West 2','Ｗ２ ３階 ３０５室']){
    const hits=ctx.searchAll(q);
    assert.equal(hits.length,1,q);
    assert.equal(hits[0].obj.building,10019151271,q);
    assert.equal(hits[0].obj.code,'305',q);
    assert.ok(hits[0].exact,q);
  }
  for(const q of ['305 W1','W2 305A','305 W2 5F','5F W2 305','W2 305室 (5F)','2304 西二']){
    assert.equal(ctx.searchAll(q).length,0,q);
  }
  for(const q of ['305室','305号','３０５号教室']){
    const hits=ctx.searchAll(q);
    assert.equal(hits.length,2,q);
    assert.ok(hits.every(r=>r.obj.code==='305' && r.exact),q);
  }
  assert.equal(ctx.searchAll('C210 E1')[0].obj.code,'C-210');
  assert.equal(ctx.searchAll('W2-3O5室')[0].fuzzy,true);
  for(const query of ['ウエスト2号館','W2号館','W2号楼']){
    const [hit]=ctx.searchAll(query);
    assert.equal(hit.kind,'building',query);
    assert.equal(hit.obj.properties.id,10019151271,query);
  }
});

test('分区词按同楼的字母房号筛选，显式分区冲突时不推荐其他楼或字母',()=>{
  for(const q of ['E1 A区101','イースト1号館 A棟 101号室','E1 A棟 1階 101','East 1 1F A wing 101',
    'Ｅ１：Ａ棟１０１（１Ｆ）','E1 A座 A-101','E1 A栋教室101','E1 (A-101)']){
    const hits=ctx.searchAll(q);
    assert.equal(hits.length,1,q);
    assert.equal(hits[0].obj.code,'A-101',q);
    assert.ok(hits[0].exact,q);
  }
  for(const q of ['W-2 305','W2：305','W2 ３Ｆー３０５','ウエスト2号館の305号室','W2（305）','W2_305']){
    assert.deepEqual(Array.from(ctx.searchAll(q),hit=>hit.obj.code),['305'],q);
  }
  for(const q of ['E2 A棟101','E1 A棟B-101','E1 D区103','W2 A区305','E1 A区101 2F','W-2 5F 305']){
    assert.equal(ctx.searchAll(q).length,0,q);
  }
  assert.deepEqual(Array.from(ctx.alternateRoomFloors(ctx.roomScope('E1 A区101 2F')),r=>r.obj.code),['A-101']);
  for(const room of ctx.classrooms){
    const match=room.code.match(/^(?:W1-)?([A-Z])-(\d{3})$/);
    if(!match)continue;
    const block=ctx.shortCodes(ctx.annotations[room.building].name_ja).find(c=>/^[ewc][1-9]$/.test(c));
    const q=block+' '+match[1]+'棟 '+match[2];
    const hits=ctx.searchAll(q);
    assert.ok(hits.some(r=>r.exact && r.obj===room),q);
    assert.ok(hits.every(r=>r.obj.code===room.code && r.obj.building===room.building),q);
  }
});

test('目录教室名和所在楼栋组合精确命中，保留同名楼栋和同楼多个候选',()=>{
  for(const room of ctx.classrooms){
    const label=ctx.annotations[room.building]?.name_ja || '';
    const block=ctx.shortCodes(label).find(c=>/^[ewc][1-9]$/.test(c));
    const name=room.name_ja || room.code;
    const q=block && !name.includes('号館') ? block+' '+name : name;
    const hits=ctx.searchAll(q);
    assert.ok(hits.some(r=>r.exact && r.obj===room),q);
    assert.ok(hits.every(r=>r.exact && (!block || r.obj.building===room.building)),q);
  }
  const codes=q=>Array.from(ctx.searchAll(q),r=>r.obj.code);
  for(const q of ['イースト1号館 演習室A-101','E1 A区 演习室101','E1 A棟1階演習室A-101','演習室A-101'])
    assert.deepEqual(codes(q),['A-101'],q);
  assert.deepEqual(codes('W1 中講義室'),['C-512','C-513']);
  assert.deepEqual(codes('W1 大会議室'),['C-408']);
  for(const q of ['E2 演習室A-101','E1 2F 演習室A-101','W1 C-408／小会議室','W2 311講義室（機械1）'])
    assert.deepEqual(codes(q),[],q);
  assert.ok(ctx.searchAll('大講義室Ⅰ').some(r=>r.kind==='building' && r.exact));
});

test('教室卡片轻微越界时贴边，尖角可指向原位置，完全移出仍可找回',()=>{
  const shift=vm.runInNewContext(section('function roomCardShift(', 'const RoomPopup=')+';roomCardShift');
  assert.equal(shift(333,261,420),-53);
  assert.equal(shift(87,261,420),54);
  assert.equal(shift(210,261,420),0);
  for(const x of [-150,0,87,210,333,420,570]){
    const dx=shift(x,261,420),left=x-131+dx;
    assert.ok(Math.abs(dx)<=106);
    if(x>=40 && x<=380)assert.ok(left>=10 && left+261<=410);
    else assert.ok(left<0 || left+261>420);
  }
});

test('教室移出可用地图区域或缩到全校时收起，正常视角和像素舍入不触发',()=>{
  const outside=vm.runInNewContext(section('function roomOutOfView(', 'const RoomPopup=')+';roomOutOfView');
  const check=(change={},zoom=18,minZoom=13)=>outside(
    {left:36,right:337,top:104.5,bottom:481,...change},{x:375,y:740},105,100,zoom,minZoom);
  assert.equal(check(),false);
  assert.equal(check({},17),false);
  assert.equal(check({},13),true);
  assert.equal(check({},16,16),true);
  assert.equal(check({},18,18),false);
  for(const change of [{left:-41},{right:504},{top:65},{bottom:690}])assert.equal(check(change),true);
});

test('有楼栋限定时可省略房号字母，按已知楼层列全候选但不自动跳转',()=>{
  const codes=q=>Array.from(ctx.searchAll(q),hit=>hit.obj.code);
  assert.deepEqual(codes('E1 101'),['A-101','B-101']);
  assert.deepEqual(codes('101 East 1 1F'),['A-101','B-101']);
  assert.deepEqual(codes('E2 103'),['D-103','E-103']);
  assert.deepEqual(codes('W1 2F 210'),['W1-B-210']);
  assert.deepEqual(codes('W1 6F 516'),['C-516']);
  assert.deepEqual(codes('E1 2F 101'),[]);
  assert.deepEqual(codes('E1 1F 212'),[]);
  assert.deepEqual(codes('E1 2F 212'),['A-212','C-212']);
  assert.deepEqual(codes('E1 A'),codes('E1 A-'));
  assert.ok(codes('E1 A').length>0 && codes('E1 A').every(code=>code.startsWith('A-')));
  for(const room of ctx.classrooms){
    const match=room.code.match(/^(?:W1-)?[A-Z]-(\d{3})$/);
    if(!match)continue;
    const block=ctx.shortCodes(ctx.annotations[room.building].name_ja).find(c=>/^[ewc][1-9]$/.test(c));
    for(const n of [1,2,3]){
      const query=block+' '+room.floor+'F '+match[1].slice(0,n);
      const hits=ctx.searchAll(query);
      assert.ok(hits.some(r=>r.obj===room),query);
      assert.ok(hits.every(r=>r.kind==='room' && r.obj.building===room.building && r.obj.floor===room.floor &&
        !r.exact && !r.fuzzy),query);
    }
  }
});

test('不把分隔开的楼栋和部分房号拼成其他楼的精确教室号',()=>{
  for(const q of ['E1 01','Ｅ１－０２','C2 10','C2 10室','C2 11','C5 01'])assert.equal(ctx.searchAll(q).length,0,q);
  for(const q of ['C-210','C210','E-101','E101']){
    const hits=ctx.searchAll(q);
    assert.equal(hits.length,1,q);
    assert.ok(hits[0].exact,q);
  }
});

test('楼层冲突需另行选择，仅提供同楼已录入的完整房号，缺失楼层保持未知',()=>{
  const options=q=>Array.from(ctx.alternateRoomFloors(ctx.roomScope(ctx.placeQuery(q))));
  for(const [q,expected] of [
    ['W2 5F 305',['W2 3F 305']],['E1 2F 101',['E1 1F A-101','E1 1F B-101']],
    ['W1 5F C516',['W1 6F C-516']],['W2 2F 209',['W2 209']],
    ['请问C2 2F 2304在哪里',['C2 3F 2304']],['W2 5F 2304',[]],['W2 4F 30',[]],['W2 4F',[]]
  ]){
    assert.equal(ctx.searchAll(q).length,0,q);
    const items=options(q);
    assert.deepEqual(items.map(x=>x.alternate),expected,q);
    for(const item of items){
      assert.equal(item.exact,false);
      assert.ok(ctx.searchAll(item.alternate).some(hit=>hit.obj===item.obj && hit.exact),q);
    }
  }
});

const cases = [
  ['2304','room','2304'], ['２３Ｏ４','room','2304'], ['西二３０５教室','room','305'], ['salle 2304','room','2304'],
  ['कक्षा 2304','room','2304'], ['강의실2304','room','2304'], ['A101','room','A-101'],
  ['W2-3O5','room','305'], ['Center 2 room 2304','room','2304'],
  ...['留学棵','国際部留学課','liuxueke','internatonal office','bureau international','국제학생처',
    'oficina internacional','अंतरराष्ट्रीय छात्र कार्यालय'].map(q=>[q,'office','off-intl-ryugaku']),
  ['祈祷室','office','off-intl-multiroom'], ['在学证明','office','off-cert-0'],
  ...['中央图书官','中央圖書館','Central Libary','bibliothèque centrale','중앙도서관'].map(q=>[q,'building','Central Library']),
  ['といれ','category','toilet'], ['厕所在哪','category','toilet'], ['where is the nearest restroom','category','toilet'],
  ['食唐','category','eat'], ['cafetria','category','eat'], ['学校里哪里能取钱','category','atm'],
  ['TSUTYA','facility','TSUTAYA'], ['ロ一ソン','facility','ローソン']
];
for(const [q,kind,id] of cases) test('首位：'+q,()=>{
  const [hit]=ctx.searchAll(q);
  assert.equal(hit?.kind,kind);
  const value=hit.obj;
  const key=kind==='building'?ctx.annotations[value.properties.id]?.name_en:
    kind==='facility'?value.name:value.code||value.id||value;
  assert.equal(key,id);
});

test('教室和办公室分批载入后可分别检索',()=>{
  const rooms=ctx.classrooms;
  try {
    ctx.classrooms=[];
    ctx.offices=[];
    ctx.buildPlaceSearch();
    assert.ok(!ctx.searchAll('2304').some(r=>r.kind==='room'));
    ctx.classrooms=rooms;
    vm.runInContext('placeIndexDirty=true',ctx);
    assert.equal(ctx.searchAll('2304')[0].kind,'room');
    assert.ok(!ctx.searchAll('国際部留学課').some(r=>r.kind==='office'));
    ctx.offices=offices;
    vm.runInContext('placeIndexDirty=true',ctx);
    assert.equal(ctx.searchAll('国際部留学課')[0].kind,'office');
  } finally {
    ctx.classrooms=rooms;
    ctx.offices=offices;
    ctx.buildPlaceSearch();
  }
});
test('楼栋和楼层限制教室范围，房号相同也不跨楼推荐',()=>{
  for(const q of ['W2 3F 305','西二三楼305教室','ウエスト２号館３階３０５','West 2 Room 305']){
    const hits=ctx.searchAll(q);
    assert.equal(hits.length,1,q);
    assert.equal(hits[0].obj.building,10019151271,q);
    assert.equal(hits[0].obj.code,'305',q);
    assert.ok(hits[0].exact,q);
  }
  assert.equal(ctx.searchAll('2304').length,1);
  assert.equal(ctx.searchAll('305').length,2);
  assert.equal(ctx.searchAll('W2-2304').length,0);
  assert.equal(ctx.searchAll('W2 5F 305').length,0);
  assert.equal(ctx.searchAll('W4 311')[0].obj.code,'311講義室');
  assert.equal(ctx.searchAll('E1 1F A101')[0].obj.code,'A-101');
  assert.equal(ctx.searchAll('W1 2F B210')[0].obj.code,'W1-B-210');
  assert.equal(ctx.searchAll('W2-3O5')[0].fuzzy,true);
});

test('同楼逐字补全房号，房号在前和日文号室后缀均保留楼栋约束',()=>{
  for(const [q,id,prefix] of [['W2 3',10019151271,'3'],['W2 3F 30',10019151271,'30'],
    ['C2 230',165694554,'230'],['E1 A1',770575334,'A-1']]){
    const hits=ctx.searchAll(q);
    assert.ok(hits.length,q);
    assert.ok(hits.every(r=>r.kind==='room' && r.obj.building===id && !r.exact &&
      !r.fuzzy && r.obj.code.startsWith(prefix)),q);
  }
  for(const q of ['Ｗ２ ３０５号室','西二305号教室','W2 305 3F','ウエスト2号館305号室 3階']){
    const hits=ctx.searchAll(q);
    assert.equal(hits.length,1,q);
    assert.equal(hits[0].obj.building,10019151271,q);
    assert.equal(hits[0].obj.code,'305',q);
    assert.ok(hits[0].exact,q);
  }
  assert.equal(ctx.searchAll('W2 305 5F').length,0);
  assert.equal(ctx.searchAll('2304号室')[0].exact,true);
});

test('按楼层列出全部教室，不推断缺失楼层或截断长列表',()=>{
  for(const [q,building,floor] of [['C2 3F',165694554,'3'],['センター2号館3階',165694554,'3'],['W2 5F',10019151271,'5']]){
    const hits=ctx.searchAll(q),rooms=ctx.classrooms.filter(r=>r.building===building && r.floor===floor);
    assert.ok(rooms.length);
    assert.equal(hits.length,rooms.length);
    assert.ok(hits.every(r=>rooms.includes(r.obj) && !r.exact && !r.fuzzy));
  }
  assert.equal(ctx.searchAll('W2 2F 209').length,0);
});

test('教室逐条按房号检索；同号必须保留所在楼',()=>{
  const cache=new Map();
  for(const room of ctx.classrooms) {
    if(!cache.has(room.code))cache.set(room.code,ctx.searchAll(room.code));
    assert.ok(cache.get(room.code).some(r=>r.exact && r.obj===room),room.name_ja);
  }
});
test('按楼栋短码和已知楼层检索，保留完整官方教室名',()=>{
  for(const room of ctx.classrooms){
    const block=ctx.shortCodes(ctx.annotations[room.building].name_ja).find(c=>/^[ewc][1-9]$/.test(c));
    if(!block || !room.floor)continue;
    const level=room.floor+'F';
    const code=room.code;
    for(const terms of [[block,level,code],[block,code,level],[level,block,code],
      [level,code,block],[code,block,level],[code,level,block]]){
      const query=terms.join(' ');
      assert.ok(ctx.searchAll(query).some(r=>r.obj===room && r.exact),query);
    }
  }
});

test('办公室逐条按正式名称检索并检查建筑引用',()=>{
  const ids=new Set(ctx.buildings.map(f=>f.properties.id));
  for(const o of offices) {
    assert.ok(ctx.searchAll(o.name_ja).some(r=>r.exact && r.obj===o),o.id);
    assert.ok(ids.has(o.building),o.id);
  }
});
test('所有收录设施都能通过类别定位，有名字的也可按名称检索',()=>{
  const reachable=vm.runInContext('new Set(Object.keys(CATS).flatMap(k=>catItems(k).map(r=>r.obj)))',ctx);
  for(const f of ctx.facilities) {
    assert.ok(reachable.has(f) && Number.isFinite(f.lat) && Number.isFinite(f.lon),f.id);
    const name=f.name||f.name_en;
    if(name) {
      // AED 的英文名是宿主建筑名，搜索时必须带上 AED 才能与建筑本身区分。
      const q=f.type==='aed'?'AED '+name:name;
      assert.ok(ctx.searchAll(q).some(r=>r.obj===f),f.id+' '+q);
    }
  }
});
test('复合查询按距指定地标的直线距离排序',()=>{
  for(const q of ['中央图书馆附近的厕所','toilets near Central Library']){
    const hits=ctx.searchAll(q);
    assert.ok(hits.length>1);
    assert.ok(hits.every((r,i)=>r.obj.type==='toilets' && r.near && (!i || r.d>=hits[i-1].d)));
  }
});
test('陌生输入不会当作准确命中；浏览建议来自真实地点',()=>{
  assert.equal(ctx.searchAll('🛸xyz9087abc').length,0);
  const places=vm.runInContext('suggestedPlaces',ctx);
  assert.ok(places.some(r=>r.kind==='room') && places.some(r=>r.kind==='office') && places.some(r=>r.kind==='facility'));
});

test('按教师全名、倒序英文、假名和带称谓的姓氏查找，忽略无对应楼栋的记录',()=>{
  for (const q of ['例野葵','Aoi Reino','Reino, Aoi','レイノ アオイ','れいのあおい','Prof. Aoi Reino']) {
    assert.equal(ctx.searchAll(q)[0].obj, sampleOffice, q);
  }
  for (const q of ['例野老师','例野先生の研究室','例野教授的办公室','例野准教授','Reino 교수님','Dr.Reino','Professeur Reino','Profesor Reino','डॉ. Reino','れいの','ﾚｲﾉ','Reino']) {
    const hits = ctx.searchAll(q).filter(r=>r.kind==='faculty');
    assert.deepEqual(Array.from(hits,r=>r.obj.id),['fixture-1','fixture-2'],q);
  }
});

test('七语结果和弹窗分别标注两类地点，独立显示楼层、房号和可打开的来源',()=>{
  const hits = ctx.searchAll('例野').filter(r=>r.kind==='faculty');
  for (const lang of ['zh','ja','en','ko','hi','es','fr']) {
    const dict = vm.runInContext(`lang='${lang}'; I18N[lang]`,ctx);
    assert.ok(dict.facultyOffice && dict.facultyContact && dict.facultySource && dict.facultyRoom && dict.facultyPick);
    assert.ok(dict.facultyUnverified && dict.facultyProfile);
    assert.notEqual(dict.facultyOffice,dict.facultyContact);
    for (const hit of hits) {
      const personal = hit.obj.kind==='office';
      const details = ctx.facultyDetails(hit);
      assert.ok(details.includes(personal ? dict.facultyOffice : dict.facultyContact));
      assert.equal(details.includes(dict.floorPattern.replace('{n}','3')),personal);
      assert.equal(details.includes(dict.facultyRoom+' B-07'),!personal);
      assert.ok(!details.includes(dict.floorUnknown));
      assert.ok(details.includes(hit.obj.department) && details.includes(ctx.nameOf(hit.building)));
      const source = ctx.facultySources(hit.obj);
      assert.match(source,/href="https:\/\/example.org\/a\?x=1&amp;y=2"/);
      assert.ok(source.includes(dict.facultySource) && source.includes('A &amp; B'));
    }
  }
  vm.runInContext("lang='zh'",ctx);
});

test('全校未定位教师仅匹配全名，保留同名异人，按 ID 排除已定位的重复记录',()=>{
  for (const q of ['例野 綾','例野綾先生','れいのあや','Prof. Aya Reino','REINO AYA']) {
    const hits = ctx.searchAll(q);
    assert.ok(hits.every(r=>r.kind==='unlocated' && r.exact && !r.building),q);
    assert.ok(hits.some(r=>r.obj===sampleUnlocated),q);
  }
  for (const q of ['例野','例野教授','Reino','れいの','綾','Reino Ay','Reino Ayaa','Fixture C','中央图书馆']) {
    assert.ok(!ctx.searchAll(q).some(r=>r.kind==='unlocated'),q);
  }
  assert.deepEqual(Array.from(ctx.searchAll('例野光'),r=>r.obj.id),[sampleContact.id,'fixture-homonym']);
  assert.ok(!ctx.searchAll('例野葵').some(r=>r.kind==='unlocated'));
});

test('来源别名、假名和新旧汉字含简体可匹配，错字只标为相近，共用接待处独立标注',()=>{
  const shared = {...sampleContact, id:'fixture-shared', shared:true, name:'SUN LINJING', english:'Sun Linjing',
    aliases:['孫琳浄','ソン リンジン']};
  const office = {...sampleOffice, name:'廣田 知良', aliases:['王健']};
  ctx.facultyOffices=[office,shared];
  try {
    ctx.indexFaculty();
    for (const [q,p] of [['广田知良',office],['広田知良',office],['王健',office],['孙琳净',shared],['そんりんじん',shared]]) {
      assert.ok(ctx.searchAll(q).some(r=>r.obj===p && r.exact && !r.fuzzy),q);
    }
    assert.ok(ctx.searchAll('孙琳').some(r=>r.obj===shared && !r.exact));
    assert.ok(ctx.searchAll('孫林浄').some(r=>r.obj===shared && !r.exact && r.fuzzy));
    const hit=ctx.searchAll('孫琳浄')[0];
    for (const lang of ['zh','ja','en','ko','hi','es','fr']) {
      const dict=vm.runInContext(`lang='${lang}'; I18N[lang]`,ctx);
      assert.ok(dict.facultyShared && dict.facultyShared!==dict.facultyContact && dict.facultyShared!==dict.facultyOffice);
      assert.ok(ctx.facultyDetails(hit).includes(dict.facultyShared));
    }
  } finally {
    ctx.facultyOffices=facultyFixtures;
    ctx.indexFaculty(); vm.runInContext("lang='zh'",ctx);
  }
});

test('地图手势收起搜索，重新聚焦保留房号和滚动位置，换词则重置',()=>{
  const listeners={},gesture={};
  const input={value:'305室',addEventListener:(type,fn)=>{listeners[type]=fn;},
    dispatchEvent:e=>listeners[e.type](e),blur(){doc.activeElement=null;}};
  const doc={activeElement:input};
  const rows=[0,1].map(i=>({dataset:{i:String(i),roomIndex:String(i)},classList:{add(){},remove(){}},
    addEventListener(){},scrollIntoView(){}}));
  const results={style:{},dataset:{},querySelectorAll:()=>rows,
    querySelector:sel=>rows.find(r=>sel==='[data-room-index="'+r.dataset.roomIndex+'"]')};
  const map={getContainer:()=>({addEventListener:(type,fn)=>{gesture[type]=fn;}})};
  const rooms=ctx.classrooms.filter(r=>r.code==='305');
  const app=vm.createContext({map,document:doc,$:()=>input,resultsDiv:results,Event,
    classrooms:rooms,buildings:ctx.buildings,activeCat:null,searchDirectories:[],
    searchAll:()=>rooms.map(obj=>({obj,kind:'room',exact:true})),
    T:s=>s,busEsc:String,roomExtraName:()=>'',roomBuilding:()=>'',roomFloor:()=>'',showDirectoryStatus(){}});
  vm.runInContext(section('let selectedResult=null','const CAMPUS_TEXT'),app);
  listeners.input();
  listeners.keydown({key:'ArrowUp',preventDefault(){}});
  results.scrollTop=175;
  for(const type of ['pointerdown','wheel']){
    doc.activeElement=input;
    gesture[type]({target:{closest:()=>true}});
    assert.equal(results.style.display,'block');
    gesture[type]({target:{closest:()=>false}});
    assert.equal(doc.activeElement,null);
    assert.equal(results.style.display,'none');
    results.scrollTop=0;
    listeners.focus();
    assert.equal(results.scrollTop,175);
    assert.equal(vm.runInContext('selectedResult',app),rows[1]);
  }
  input.value='W2 305室';listeners.input();
  assert.equal(results.scrollTop,0);
  assert.equal(vm.runInContext('selectedResult',app),null);
});

test('同姓选择列表点第二人，起终点按钮保留该联系点及其楼栋坐标',()=>{
  const callbacks = [], views = [];
  let input, popupContent, popupPoint;
  const results = { style:{}, dataset:{}, querySelectorAll:()=>callbacks.map((_,i)=>({
    dataset:{i:String(i)}, addEventListener:(_,fn)=>{callbacks[i]=fn;}
  })) };
  callbacks.push(null,null);
  const query = {value:'例野教授',addEventListener:(_,fn)=>{input=fn;},blur(){}};
  ctx.$ = id => id==='results' ? results : query;
  ctx.activeCat = null;
  ctx.adjIndex = {};
  ctx.map.getContainer = ()=>({addEventListener(){}});
  ctx.map.setView = point=>views.push(Array.from(point));
  ctx.L = {popup:()=>({setLatLng(p){popupPoint=Array.from(p);return this;},
    setContent(fn){popupContent=fn;return this;},openOn(){}})};
  vm.runInContext(section('const resultsDiv =', 'const CAMPUS_TEXT'),ctx);
  input();
  assert.equal(views.length,0);
  assert.match(results.innerHTML,/请选择要查找的教师/);
  assert.match(results.innerHTML,/个人办公室/);
  assert.match(results.innerHTML,/公开联系地点/);
  assert.match(results.innerHTML,/href="https:\/\/example.org/);
  callbacks[1]();
  const building = ctx.buildings.find(b=>String(b.properties.id)===sampleContact.buildingId);
  const [lon,lat] = ctx.centroidOf(building);
  assert.deepEqual(views,[[lat,lon]]);
  assert.deepEqual(popupPoint,[lat,lon]);
  const content = popupContent();
  for (const s of ['例野 光','公开联系地点','B-07','室外路线到建筑附近','A &amp; B'])
    assert.ok(content.includes(s),s);
  const ref=vm.runInContext('busEsc',ctx)(JSON.stringify({faculty:sampleContact.id}));
  for(const side of ['from','to'])assert.ok(content.includes(`setRoute('${side}', ${lon}, ${lat}, ${ref})`));
  assert.ok(!content.includes('个人办公室'));
});

// 发布所需的两份名单须同时存在，以实际数据检查建筑引用和姓名检索。
test('正式教师名单可逐条关联楼栋、显示来源并通过姓名查询',()=>{
  const people = read('faculty-offices.json');
  assert.ok(Array.isArray(people) && people.length > 0);
  ctx.facultyOffices = people;
  try {
    ctx.indexFaculty();
    for (const p of people) {
      const hit = ctx.findFaculty(p.name).find(r=>r.exact && r.obj===p);
      assert.ok(hit, p.id);
      assert.equal(String(hit.building.properties.id),p.buildingId);
      assert.match(ctx.facultySources(p),/href="https?:\/\//,p.id);
      for (const alias of p.aliases || []) {
        assert.ok(ctx.findFaculty(alias).some(r=>r.exact && r.obj===p),alias);
      }
    }
  } finally {
    ctx.facultyOffices = facultyFixtures;
    ctx.indexFaculty();
  }
});

test('正式未定位全校名录的全名索引保留每条校方档案',()=>{
  const people = read('faculty-unlocated.json');
  assert.ok(Array.isArray(people) && people.length>0);
  ctx.facultyUnlocated=people;
  try {
    ctx.indexFaculty();
    for (const p of people) {
      assert.ok(ctx.findFaculty(p.name).some(r=>r.obj===p && r.kind==='unlocated' && r.exact),p.id);
      assert.match(p.profile,/^https?:\/\//,p.id);
    }
  } finally {
    ctx.facultyUnlocated=unlocatedFixtures; ctx.indexFaculty();
  }
});

test('搜索目录重试仅请求失败项，进行中的请求可独立完成',async()=>{
  const calls=[],responses=new Map();
  const app=vm.createContext({AbortController,setTimeout,clearTimeout,console:{warn(){}},
    T:()=>['','','faculty','unlocated'],refreshDirectoryResults(){},map:{},loadData(name){
      calls.push(name);
      return new Promise((resolve,reject)=>responses.set(name,{resolve,reject}));
    }});
  vm.runInContext('let classrooms=[],offices=[],elsewhere=[],facultyOffices=[],facultyUnlocated=[],facultyIndexDirty=false,placeIndexDirty=false;'+
    section('const searchDirectories=', 'let directoryRefreshFrame=')+
    section('function loadSearchDirectories()', 'function showDirectoryStatus()'),app);
  const first=app.loadSearchDirectories();
  responses.get('classrooms').reject(Error('offline'));
  responses.get('offices').resolve({offices:[{id:'ok'}],elsewhere:[]});
  responses.get('faculty-offices').resolve([{id:'known'}]);
  await new Promise(resolve=>setImmediate(resolve));
  const retry=app.loadSearchDirectories();
  await app.loadSearchDirectories();
  assert.deepEqual(calls,['classrooms','offices','faculty-offices','faculty-unlocated','classrooms']);
  responses.get('classrooms').resolve([{code:'2304'}]);await retry;
  assert.equal(vm.runInContext('classrooms[0].code',app),'2304');
  assert.equal(vm.runInContext('offices[0].id',app),'ok');
  assert.equal(vm.runInContext("searchDirectories[3].state",app),'loading');
  responses.get('faculty-unlocated').resolve([]);await first;
  assert.equal(vm.runInContext("searchDirectories.every(d=>d.state==='ready')",app),true);
});
