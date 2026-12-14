// 直接读取网页使用的词典，避免测试维护另一份文案。
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('index.html');
function section(start,end) {
  const i=html.indexOf(start), j=html.indexOf(end,i);
  assert.ok(i>=0 && j>i,start);
  return html.slice(i,j);
}
const languages = ['zh','ja','en','ko','hi','es','fr','vi','id','th'];
const {I18N,BUS_I18N,MapUI,mapLanguage,FacadeNotes,CampusFacades} = vm.runInNewContext([
  read('js/map-ui.js'),read('campus-levels.js'),read('facade-survey.js'),read('js/facade-notes.js'),
  section('const I18N =','let lang ='),section('const BUS_I18N =','const TB ='),
  '({I18N,BUS_I18N,MapUI,mapLanguage,FacadeNotes,CampusFacades})'
].join('\n'));

function checkKeys(value,base,label){
  assert.equal(typeof value,typeof base,label);
  if(typeof base==='object'){
    assert.equal(Array.isArray(value),Array.isArray(base),label);
    assert.deepEqual(Object.keys(value).sort(),Object.keys(base).sort(),label);
    for(const key in base)checkKeys(value[key],base[key],label+'.'+key);
  }else if(typeof base==='string')assert.ok(value.trim(),label);
}
for(const [name,table] of Object.entries({I18N,BUS_I18N,MapUI})){
  test(name+' 所有语言的键、嵌套项和类型完整',()=>{
    assert.deepEqual(Object.keys(table).sort(),languages.slice().sort());
    for(const code of languages)checkKeys(table[code],table.en,name+'.'+code);
  });
}
test('自动选择浏览器语言、手动偏好、未知语言和旧设置',()=>{
  for(const code of languages)assert.equal(mapLanguage(code+'-XX'),code);
  assert.equal(mapLanguage('de-DE'),'en');
  assert.equal(mapLanguage('ja-JP','vi'),'vi');
  assert.equal(mapLanguage('ja','constructor'),'en');
  assert.equal(mapLanguage('id_ID'),'id');
});
test('各语言的距离、时间与房号可插值，控件没有回退到中文',()=>{
  for(const l of languages){
    const t=I18N[l];
    assert.match(t.floorPattern,/\{n\}/);
    assert.match(t.locFar(83),/83/);
    assert.match(t.route(431,79),/431/);
    assert.match(t.route(431,79),/79/);
    assert.match(BUS_I18N[l].inMin(17),/17/);
    if(!['zh','ja'].includes(l))assert.doesNotMatch(JSON.stringify(MapUI[l]),/\p{Script=Han}/u);
    if(l!=='zh')assert.notEqual(MapUI[l].overview,MapUI.zh.overview);
  }
});
test('具名设施英文显示名、调查建筑日英摘要和三语楼名完整',()=>{
  for(const f of JSON.parse(read('data/facilities.json')))
    if(f.name||f.name_ja||f.name_zh)assert.ok(f.name_en?.trim(),f.id);
  for(const [id,a] of Object.entries(JSON.parse(read('data/annotations-claude.json'))))
    for(const code of ['zh','ja','en'])assert.ok(a['name_'+code]?.trim(),id);
  for(const id in CampusFacades){
    assert.ok(FacadeNotes[id]?.ja && FacadeNotes[id]?.en,id);
    assert.doesNotMatch(FacadeNotes[id].en,/\p{Script=Han}/u);
  }
});
test('主界面和公交实际引用的词条均有定义',()=>{
  for(const [,fn,key] of html.matchAll(/\b(TB?)\(['"]([\w]+)['"]\)/g)){
    const table=fn==='T'?I18N:BUS_I18N;
    for(const l of languages)assert.ok(Object.hasOwn(table[l],key),l+'.'+key);
  }
});

test('定位提示换语言时保留计时器，超时后不会被重新显示',()=>{
  const api=vm.createContext({
    setTimeout(fn,ms){api.expire=fn;api.ms=ms;return 1;},
    clearTimeout(){},setBarPart(id,text){assert.equal(id,'location-status');api.text=text;}
  });
  vm.runInContext(section('let locationTimer', 'let locationRequest'),api);
  api.lang='vi';
  api.locSay(()=>I18N[api.lang].locating,6000);
  const expire=api.expire;
  assert.equal(api.text,I18N.vi.locating);
  api.lang='th';
  api.refreshLocationStatus();
  assert.equal(api.text,I18N.th.locating);
  assert.equal(api.expire,expire);
  assert.equal(api.ms,6000);
  expire();
  assert.equal(api.text,'');
  assert.equal(vm.runInContext('locationMessage',api),null);
});

const feedback = vm.runInNewContext(read('js/map-feedback.js')+';MapFeedback',{URL});
test('Star 引导覆盖所有语言，只打开独立地图仓库',()=>{
  for(const code of languages){
    const prompt=MapUI[code].feedback.star;
    assert.match(prompt,/GitHub/);
    assert.match(prompt,/Star/);
  }
  const anchor=section('<a class="project-star"', '</a>');
  assert.match(anchor,/href="https:\/\/github\.com\/hanbinglei\/KyudaiCampusMap"/);
  assert.match(anchor,/target="_blank" rel="noopener noreferrer"/);
  assert.match(anchor,/data-feedback="star"/);
});

test('反馈草稿需要正文，保留换行与特殊字符，不拼接用户网址参数',()=>{
  assert.equal(feedback.draft('   ','ja','2304'),null);
  const message='入口 A & B #3 ?labels=bug\nhttps://example.org/?a=1&b=2';
  for (const lang of languages) {
    const data=feedback.draft(message,lang,'');
    const link=new URL(data.url);
    assert.equal(link.origin+link.pathname,'https://github.com/hanbinglei/KyudaiCampusMap/issues/new');
    assert.deepEqual([...link.searchParams.keys()],['title','body']);
    assert.equal(link.searchParams.get('body'),message);
    assert.equal(link.searchParams.get('title'),'['+lang+'] 入口 A & B #3 ?labels=bug');
    assert.equal(link.hash,'');
  }
});

test('附加地点仅限楼名与教室号，保留尚未分栋的房号信息',()=>{
  const labels=JSON.parse(read('data/annotations-claude.json'));
  const rooms=JSON.parse(read('data/classrooms.json'));
  const shared=rooms.find(r=>r.source?.endsWith('/west34.html'));
  assert.equal(feedback.placeLabel(shared,labels,'zh'),'West 3 / West 4 · '+shared.code);
  const choice={...shared,westRoom:0,building:167423390};
  assert.equal(feedback.placeLabel(choice,labels,'ja'),labels[choice.building].name_ja+' · '+choice.code);
  const room=rooms.find(r=>r.code==='2304');
  const place=feedback.placeLabel({...room,lat:33,lon:130,name:'private'},labels,'ja');
  assert.equal(place,'センター2号館 · 2304');
  assert.equal(feedback.draft('出入口','ja',place).body,place+'\n\n出入口');
  for(const p of [null,{lat:33,lon:130},{building:'unknown'},{building:room.building,buildingId:'faculty'}]){
    assert.equal(feedback.placeLabel(p,labels,'ja'),'');
  }
});

test('公交牌显示名随语言切换，日文站牌与官方线路匹配键保持原样',()=>{
  const schedule=JSON.parse(read('data/bus-schedule.json'));
  const routes=JSON.parse(read('data/bus-routes.json'));
  const api=vm.createContext({busRoutes:routes});
  vm.runInContext(section('const busPlaceNames=', 'function busDepartures('),api);
  for(const line of schedule.lines){
    api.lang='ja';
    const name=api.busLineDest(line);
    for(const code of languages){
      api.lang=code;
      api.TB=key=>BUS_I18N[code][key];
      assert.equal(api.busLineDest(line),name);
      assert.ok(api.busLineDir(line));
      for(const raw of Object.values(line.stopDirections||{})){
        const label=api.busDestinationLabel(raw);
        if(code==='ja'||code==='zh')assert.equal(label,raw);
        else assert.doesNotMatch(label,/[\p{Script=Han}\p{Script=Katakana}]/u);
      }
    }
  }
});
