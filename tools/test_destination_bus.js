// node --test tools/test_destination_bus.js
// 使用 H5 原有的日历、时刻表、距离和翻译函数，只替代 DOM、当前时间和页面接线。
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const data = key => JSON.parse(read('data/'+key+'.json'));
const html = read('index.html');
function section(start,end) {
  const i=html.indexOf(start), j=html.indexOf(end,i);
  assert.ok(i>=0 && j>i,start);
  return html.slice(i,j);
}
const source = [
  read('js/place-search.js'), read('js/map-ui.js'), read('js/destination-bus.js'),
  section('function distM(', 'function facName('),
  section('function facName(', '\n}')+'\n}',
  section('const BUS_I18N =','const busEsc ='),
  section('function tokyoNow(', 'function busDayType('),
  section('function busDayType(', '\n}')+'\n}',
  section('function busLineName(', 'function busFrames('),
  section('function busFrames(', '\n}')+'\n}',
  section('function indexBusPlatforms(', '\n}')+'\n}',
  section('function stationBoard(', 'function scheduledVehicles('),
  section('function busTimesAt(', '\n}')+'\n}',
  'const busPlatforms=indexBusPlatforms(platforms,facilities,busRoutes.routes);',
  'Date.now=()=>epoch; DestinationBus'
].join('\n');

class Element {
  constructor(tag) {
    this.tag=tag;
    this.style={};
    this.dataset={};
    this.children=[];
    this.textContent='';
    this.isConnected=true;
  }
  append(...items) {
    for (const el of items) { el.parentNode=this; this.children.push(el); }
  }
  replaceChildren() {
    for (const el of this.children) el.parentNode=null;
    this.children=[];
  }
  all() { return [this,...this.children.flatMap(el=>el.all())]; }
  text() { return this.all().map(el=>el.textContent).join(' '); }
  items() { return this.all().filter(el=>el.className==='result-item'); }
  links() { return this.all().filter(el=>el.tag==='a'); }
}

function page() {
  const holidays=data('jp-holidays').holidays;
  const ctx=vm.createContext({
    lang:'zh', MLON:92720, MLAT:111320, busDataState:'ready',
    busRoutes:data('bus-routes'), busSchedule:data('bus-schedule'), facilities:data('facilities'),
    platforms:data('bus-platforms'), busHolidaySet:new Set(holidays), busHolidayLast:holidays.at(-1),
    epoch:Date.parse('2026-12-08T16:05:00+09:00'),
    document:{createElement:tag=>new Element(tag)},
    studentOrigin:()=>({lng:ctx.start.lon,lat:ctx.start.lat}),
    gotoResult:hit=>{ ctx.hit=hit; },
    map:{once:(name,cb)=>{assert.equal(name,'busdatachange');ctx.refresh=cb;}}
  });
  ctx.start=ctx.facilities.find(f=>f.name==='九大工学部' && f.bus_dir==='town');
  const api=vm.runInContext(source,ctx);
  function render(query) {
    const root=new Element('div');
    api.render(root,query);
    return root;
  }
  return {ctx,api,render};
}

const routes = [
  ['九大学研都市駅','九大学研都市駅','transfer.navitime.biz',['gakuen-town','yokohama-nishi-town','shusenji-town']],
  ['博多駅','博多駅センタービル前Ｅ','jik.nishitetsu.jp',['k-town','k-town2']],
  ['天神','天神ワンビル前','jik.nishitetsu.jp',['k-town','k-town2']],
  ['周船寺駅','周船寺（バス）','transfer.navitime.biz',['shusenji-town']]
];

test('中日英地名、词序、假名、全角和标点，排除反向、无关搜索',()=>{
  const {api}=page();
  for (const q of [
    '九大学研都市駅','九大学研都市站','学研都市','九大学研','九大學研都市站','学研都市駅行きのバス',
    'きゅうだいがっけんとしえき','バスで九大学研都市駅へ','JR Kyudai-Gakkentoshi Sta.',
    'bus to Gakkentoshi Station','Ｋｙｕｄａｉ　Ｇａｋｋｅｎ－ｔｏｓｈｉ','Kyūdai Gakkentoshi',
    '博多','去博多站的公交','博多駅までのバス','九大から博多駅まで','从九大去博多','九大伊都キャンパスから博多へ','博多駅行き','はかたえき','Hakata Station','bus for Hakata',
    '天神','到天神的巴士','てんじん','天神方面','Tenjin bus stop','Kyudai to Tenjin','天神北','天神ワンビル前','How to get to Tenjin?',
    '周船寺駅','去周船寺站','周船寺へのバス','スセンジ','Susenji station','Shusenji','Shūsenji'
  ]) assert.equal(api.matches(q),true,q);
  for (const q of [undefined,null,'','  ','バス','bus','公交','博多駅から九大','from Tenjin','天神餐厅',
    '九大工学部','周船寺小学校前','学研都市駅→九大','aimo','2304','<img src=x>']) {
    assert.equal(api.matches(q),false,String(q));
  }
});

test('公交分类快捷选项独立切换、返回并保留外部列表',()=>{
  const {api,ctx}=page();
  const root=new Element('div');
  api.render(root,'');
  const other=new Element('aside');
  root.append(other);
  for (const [i,[,stop,host]] of routes.entries()) {
    const choices=root.all().filter(el=>el.tag==='button');
    assert.equal(choices.length,4);
    choices[i].onclick();
    assert.ok(root.text().includes(stop));
    assert.equal(new URL(root.links()[0].href).hostname,host);
    root.items()[0].onclick();
    assert.equal(ctx.hit.kind,'facility');
    assert.equal(ctx.hit.obj,ctx.start);
    root.all().find(el=>el.className==='close-results').onclick();
    assert.equal(root.children.at(-1),other);
  }
});

test('从相反侧出发也只跳到出校侧，按学生位置重排，对不确定站牌明确提示',()=>{
  const {ctx,render}=page();
  ctx.start=ctx.facilities.find(f=>f.bus_name==='九大ビッグオレンジ' && f.bus_dir==='campus');
  const items=render('Tenjin').items();
  items[0].onclick();
  assert.equal(ctx.hit.obj.name,'九大センターゾーン入口');
  assert.match(items[0].text(),/104 m/);
  const orange=items.find(row=>row.text().includes('九大ビッグオレンジ'));
  orange.onclick();
  assert.equal(ctx.hit.obj.id,'n1772366059');
  assert.match(orange.text(),/站牌待确认/);
  ctx.start=ctx.facilities.find(f=>f.name==='九大センターゾーン入口');
  const next=render('博多').items()[0];
  next.onclick();
  assert.equal(ctx.hit.obj,ctx.start);
  assert.match(next.text(),/ 0 m/);
  assert.match(next.text(),/16:11/);
  assert.match(render('Tenjin Kita').text(),/天神北［ミーナ天神前］/);
});

test('直接从逐站时刻表复核每个按钮的最近班次、方向、站点和线路',()=>{
  const {ctx,render}=page();
  for (const [date,day] of [['2026-12-08','weekday'],['2026-12-12','saturday'],['2027-01-11','holiday']]) {
    ctx.epoch=Date.parse(date+'T16:05:30+09:00');
    for (const [q,stop,,ids] of routes) {
      const root=render(q);
      assert.ok(root.text().includes(stop));
      const buttons=root.items();
      assert.ok(buttons.length>=7,q);
      const seen=new Set();
      for (const button of buttons) {
        button.onclick();
        const f=ctx.hit.obj, name=f.bus_name||f.name;
        assert.ok(ctx.facilities.includes(f) && f.type==='bus_stop' && f.bus_dir!=='campus');
        assert.ok(!seen.has(f.id));
        seen.add(f.id);
        const options=[];
        for (const line of ctx.busSchedule.lines.filter(l=>ids.includes(l.id))) {
          const stops=ctx.busRoutes.routes[line.id].stops.map(s=>s.name);
          assert.ok(stops.includes(stop) && stops.indexOf(name)<stops.indexOf(stop));
          for (const [h,minutes] of Object.entries(line.stopTimetables[name]?.[day]||{})) {
            for (const m of minutes) if (60*h+m>965) options.push({line,at:60*h+m});
          }
        }
        const next=options.sort((a,b)=>a.at-b.at)[0];
        if (!next) { assert.doesNotMatch(button.text(),/\d\d:\d\d/); continue; }
        const time=new Date(next.at*60000).toISOString().slice(11,16);
        assert.ok(button.text().includes(time) && button.text().includes(next.line.name_zh),button.text());
        assert.ok(button.text().includes(next.line.stopDirections?.[name]||'博多駅センタービル前Ｅ'));
      }
    }
  }
});

test('西铁两条 K 线的逐站发车分钟在同一班车上均可到达天神及博多',()=>{
  const {ctx}=page();
  for (const line of ctx.busSchedule.lines.filter(l=>routes[1][3].includes(l.id))) {
    const names=ctx.busRoutes.routes[line.id].stops.map(s=>s.name);
    const tenjin=names.indexOf(routes[2][1]), hakata=names.indexOf(routes[1][1]);
    assert.ok(tenjin>0 && hakata>tenjin);
    for (const [day,trips] of Object.entries(line.trips)) {
      for (const trip of trips) assert.ok(trip[tenjin]<trip[hakata]);
      names.slice(0,tenjin).forEach((name,i)=>{
        const times=Object.entries(line.stopTimetables[name][day]).flatMap(([h,mm])=>mm.map(m=>60*h+m));
        assert.deepEqual(times.sort(),trips.map(t=>t[i]).sort());
      });
    }
  }
});

test('昭和三条线路按日型对照 GTFS 车头目的地及全部本地乘车站发车分钟',()=>{
  const {ctx}=page(), feed=data('showa-trips');
  const poles=ctx.facilities.filter(f=>f.type==='bus_stop');
  for (const [day,service] of [['weekday','3_平日'],['saturday','3_土曜'],['holiday','3_日祝']]) {
    const times=new Map();
    for (const [,sid,pattern,,head,seconds] of feed.trips) {
      if (sid!==service || !head.includes('九大学研都市駅')) continue;
      const id=head.startsWith('1')?'shusenji-town':head.startsWith('2')?'yokohama-nishi-town':'gakuen-town';
      if (id==='shusenji-town') assert.ok(head.includes('周船寺'));
      const [shape,places]=feed.patterns[pattern];
      places.forEach((v,i)=>{
        // GTFS 导入时只留了轨迹索引，用 50 m 范围内唯一的站名核对，不据此认定站牌侧别。
        const [x,y]=feed.shapes[shape][Math.round(v)];
        const names=new Set(poles.filter(f=>ctx.distM(f.lon,f.lat,x,y)<50).map(f=>f.bus_name||f.name));
        if (!names.size) return;
        assert.equal(names.size,1);
        const key=id+'@'+[...names][0];
        if (!times.has(key)) times.set(key,[]);
        times.get(key).push(seconds[2*i+1]/60);
      });
    }
    for (const line of ctx.busSchedule.lines.filter(l=>routes[0][3].includes(l.id))) {
      for (const [name,table] of Object.entries(line.stopTimetables)) {
        if (!poles.some(f=>(f.bus_name||f.name)===name)) continue;
        const minutes=Object.entries(table[day]).flatMap(([h,mm])=>mm.map(m=>60*h+m));
        const key=line.id+'@'+name;
        assert.deepEqual(minutes.sort(),(times.get(key)||[]).sort(),day+' '+key);
      }
    }
  }
});

test('十种语言的四个目的地均显示原站名、正确运营方入口、时刻或缺失提示',()=>{
  const {ctx,render}=page();
  const warnings=new Set(), messages=new Set();
  for (const lang of ['zh','ja','en','ko','hi','es','fr','vi','id','th']) {
    ctx.lang=lang;
    for (const [q,stop,host] of routes) {
      const panel=render(q);
      assert.doesNotMatch(panel.text(),/aimo|undefined|null/i);
      assert.ok(panel.text().includes(stop));
      assert.match(panel.items()[0].text(),/\d\d:\d\d/);
      const link=panel.links()[0];
      assert.equal(new URL(link.href).origin,'https://'+host);
      if (q==='周船寺駅') warnings.add(panel.all().find(el=>el.textContent.includes('JR')).textContent);
      const old=ctx.busSchedule;
      ctx.busSchedule=null;
      const missing=render(q);
      assert.equal(missing.items().length,0);
      assert.equal(missing.links()[0].href,link.href);
      messages.add(missing.all().find(el=>el.className==='r-name').textContent);
      ctx.busSchedule=old;
    }
  }
  assert.equal(warnings.size,10);
  assert.equal(messages.size,10);
});

test('区分过末班、排除日、过期日历与数据尚在加载，加载回调不覆盖新选择',()=>{
  const {ctx,render}=page();
  ctx.epoch=Date.parse('2026-12-08T23:59:00+09:00');
  assert.match(render('博多').text(),/今日已无班次/);
  for (const [q,day] of [['周船寺','2026-12-31'],['天神','2026-11-22'],['学研都市','2028-01-04']]) {
    ctx.epoch=Date.parse(day+'T09:00:00+09:00');
    const root=render(q);
    assert.match(root.text(),/无可用数据/);
    assert.doesNotMatch(root.text(),/今日已无班次|下一班|\d\d:\d\d/);
    assert.equal(root.items().length,0);
    assert.equal(root.links().length,1);
  }
  ctx.epoch=Date.parse('2026-12-08T16:05:00+09:00');
  const old=ctx.busRoutes;
  ctx.busRoutes=null;
  ctx.busDataState='loading';
  const root=render('天神');
  assert.match(root.text(),/载入中/);
  const refresh=ctx.refresh;
  const other=render('博多');
  other.all().find(el=>el.className==='close-results').onclick();
  ctx.busRoutes=old;
  ctx.busDataState='ready';
  refresh();
  ctx.refresh();
  assert.match(root.items()[0].text(),/16:07/);
  assert.equal(other.items().length,0);
});

test('缺少出校方向或线路没有目标站时，不以反向和无关班次补齐',()=>{
  const {ctx,render}=page();
  ctx.busRoutes.routes['k-town'].stops=ctx.busRoutes.routes['k-town'].stops.filter(s=>s.name!=='天神ワンビル前');
  ctx.busRoutes.routes['k-town2'].toward='campus';
  const tenjin=render('Tenjin');
  assert.equal(tenjin.items().length,0);
  assert.match(tenjin.text(),/无可用数据/);
  assert.match(render('Hakata').items()[0].text(),/16:17/);
  ctx.busSchedule.lines=ctx.busSchedule.lines.filter(line=>line.id!=='shusenji-town');
  assert.equal(render('周船寺站').items().length,0);
  assert.match(render('学研都市').items()[0].text(),/16:12/);
});
