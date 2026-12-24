// node --test tools/test_dining.js。只读实际设施数据，时钟仅替换在测试 VM 内。
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const facilities = require('../data/facilities.json');
const source = fs.readFileSync(path.join(__dirname, '../js/dining.js'), 'utf8');
const byId = new Map(facilities.map(f => [f.id, f]));

function facility(id) {
  const f = byId.get(id);
  assert.ok(f && ['restaurant','cafe','fast_food'].includes(f.type), id);
  return f;
}

function at(instant) {
  const epoch = Date.parse(instant);
  assert.ok(Number.isFinite(epoch), instant);
  class Clock extends Date {
    static now() { return epoch; }
  }
  const context = vm.createContext({Date:Clock});
  vm.runInContext(source, context);
  return vm.runInContext('Dining', context);
}

const jst = (day, time) => at('2026-12-' + String(day).padStart(2,'0') + 'T' + time + ':00+09:00');
const main = facility('w166556363');
const basement = facility('indoor-big-dining');
const takeout = facility('indoor-sand-takeout');
const qasis = facility('n3362698194');
const dora = facility('w166556131');
const langs = ['zh','ja','en','ko','hi','es','fr','vi','id','th'];
// 对照生协 2026 年 12 月营业表和月菜单的店名、营业区间、锚点及周定食入口。
const coop = [
  ['w770575331', 's01', '11:00–14:00', 'big_sky', true],
  ['w165694557', 's02', '11:30–13:30', 'big_orange', false],
  ['n3362698194', 's02', '11:00–13:45', 'qasis', false],
  ['w166556363', 's02', '08:00–15:00', 'main_dining', true],
  ['indoor-big-dining', 's02', '11:00–13:30', 'big_dining', true],
  ['indoor-sand-takeout', 's02', '11:00–14:00', null, false],
  ['indoor-libca', 's03', '12:00–13:00', null, false],
  ['n6849320892', 's03', '08:00–20:15', 'ecafe', false],
  ['w166556131', 's03', '11:00–14:00', 'big_dora', true],
  ['n6849320891', 's03', '11:00–14:00', 'agri', true]
];

test('普通脚本同步暴露两个接口，无 DOM、网络或其他地图脚本依赖', () => {
  const api = jst(24,'12:00');
  assert.deepEqual(Object.keys(api).sort(), ['brief','detail']);
  for (const [id, zone, hours, menu, weekly] of coop) {
    const html = api.detail(facility(id),'zh');
    assert.ok(html.includes(hours), id);
    assert.ok(html.includes('/schedule/#' + zone), id);
    assert.ok(html.includes('/schedule/schedule_202612.php#' + zone), id);
    assert.equal(html.includes('/menu-monthly/'), !!menu, id);
    if (menu) assert.ok(html.includes('/menu-monthly/#' + menu), id);
    assert.equal(html.includes('/set_menu-weekly/'), weekly, id);
  }
});

test('逐日核对 10 家 × 31 天，含特别营业的周日和年末休业', () => {
  for (let day=1; day<=31; day++) {
    const api = jst(day,'12:10');
    const workday = day <= 25 && ![5,6,12,13,19,20].includes(day);
    for (const [id] of coop) {
      const f = facility(id);
      const open = workday || (f === main && [5,12,13,19,20].includes(day));
      const state = api.brief(f,'zh');
      if (open) assert.match(state, /^营业中/, id + ' ' + day);
      else {
        assert.equal(state, '今日休业', id + ' ' + day);
        assert.doesNotMatch(api.detail(f,'zh'), /\d\d:\d\d–/);
      }
    }
  }
});

test('日本时间与 UTC 跨日，工作日开门、午休、晚餐、最后点餐和关门边界', () => {
  const cases = [
    ['07:59','08:00 开始营业'], ['08:00','营业中 · 至 15:00'],
    ['14:59','营业中 · 至 15:00'], ['15:00','16:00 恢复营业'],
    ['16:00','营业中 · 最后点餐 20:30'], ['20:29','营业中 · 最后点餐 20:30'],
    ['20:30','已停止点餐'], ['20:44','已停止点餐'], ['20:45','今日营业结束']
  ];
  for (const [time, state] of cases) assert.equal(jst(25,time).brief(main,'zh'), state);
  assert.equal(at('2026-12-24T23:00:00Z').brief(main,'zh'),'营业中 · 至 15:00');
  assert.equal(at('2026-12-25T15:00:00Z').brief(main,'zh'),'今日休业');
  assert.match(at('2026-12-24T23:00:00Z').detail(main,'en'), /2026-12-25 08:00 JST/);
});

test('Big Sand 1F、地下食堂、外带柜台不互借时段，周六与周日分开', () => {
  const api = jst(24,'13:30');
  assert.equal(api.brief(basement,'en'),'Closed for the day');
  assert.equal(api.brief(takeout,'en'),'Open · until 14:00');
  assert.equal(api.brief(main,'en'),'Open · until 15:00');
  assert.equal(jst(19,'14:00').brief(main,'ja'),'16:30 再開');
  assert.equal(jst(19,'18:30').brief(main,'ja'),'注文受付終了');
  assert.equal(jst(19,'18:45').brief(main,'ja'),'本日の営業終了');
  assert.equal(jst(20,'14:00').brief(main,'ja'),'本日の営業終了');
  assert.doesNotMatch(jst(20,'11:30').detail(main,'ja'), /16:30|20:45/);
});

test('其他店铺独立使用停止点餐时间及分段营业', () => {
  const ecafe = facility('n6849320892');
  for (const [f, last, close] of [[qasis,'13:30','13:45'],[dora,'19:15','19:30'],[ecafe,'20:00','20:15']]) {
    assert.equal(jst(24,last).brief(f,'zh'),'已停止点餐');
    assert.equal(jst(24,close).brief(f,'zh'),'今日营业结束');
    assert.ok(jst(24,'12:30').detail(f,'zh').includes('最后点餐 ' + last));
  }
  assert.equal(jst(24,'14:00').brief(dora,'zh'),'17:00 恢复营业');
  assert.equal(jst(24,'17:00').brief(facility('w770575331'),'zh'),'今日营业结束');
});

test('过期、未收录月份、节假日、春夏假均不外推，JST 元旦零点切换', () => {
  assert.equal(at('2026-12-31T14:59:59Z').brief(main,'zh'),'今日休业');
  for (const date of ['2026-12-31T15:00Z','2026-11-30T03:00Z','2027-01-11T03:00Z',
    '2027-03-17T03:00Z','2027-08-13T03:00Z','2027-12-24T03:00Z']) {
    const api = at(date);
    for (const [id] of coop) {
      assert.equal(api.brief(facility(id),'zh'),'今日时间请查官网');
      assert.match(api.detail(facility(id),'zh'), /2026-12 ↗<\/a> · 工作日 · 仅供参考/);
    }
  }
});

test('非生协只给参考，不把品牌菜单、图书馆咖啡及生协商店混用', () => {
  for (const instant of ['2026-12-24T03:30Z','2026-12-20T03:30Z','2027-01-01T03:30Z']) {
    const api = at(instant);
    for (const [id, hours] of [['w494148473','10:00–19:00'],['w494148475','10:00–17:30'],['n6849319936','09:00–16:00']]) {
      assert.equal(api.brief(facility(id),'zh'),'今日时间请查官网');
      const html = api.detail(facility(id),'zh');
      assert.ok(html.includes(hours));
      assert.match(html, /仅供参考/);
      assert.doesNotMatch(html, /coop\.kyushu/);
      assert.equal(html.includes('www.mos.jp/menu/'), id === 'w494148475');
    }
    assert.match(api.detail(facility('w494148473'),'zh'), /工作日.*最后点餐 18:30/);
  }
});

test('十语言的状态和安全链接，未收录的语言回退到英文', () => {
  for (const api of [jst(24,'06:00'),jst(24,'12:00'),jst(24,'15:10'),jst(24,'20:35'),
    jst(24,'21:00'),jst(28,'12:00'),at('2027-01-01T00:00Z')]) {
    const states = new Set();
    for (const lang of langs) {
      const state = api.brief(main,lang);
      states.add(state);
      assert.ok(state && !/[<>&%]/.test(state));
      for (const f of [main, qasis, facility('w494148475')]) {
        const html = api.detail(f,lang);
        assert.ok(html.includes(api.brief(f,lang)));
        assert.doesNotMatch(html, /\b(?:undefined|null|NaN)\b|%|javascript:|\son\w+=/i);
        const urls = [...html.matchAll(/<a href="([^"]+)" target="_blank" rel="noopener noreferrer">/g)];
        assert.ok(urls.length >= 2);
        for (const [,url] of urls) assert.match(url,/^https:\/\/www\.(?:coop\.kyushu-u\.ac\.jp|kyushu-u\.ac\.jp|mos\.jp)\//);
      }
    }
    assert.equal(states.size, langs.length);
    assert.equal(api.detail(main,'__proto__'), api.detail(main,'en'));
  }
});

test('无数据返回空串，不按相似名称或共享楼号误配，不插入外部字段', () => {
  const api = jst(24,'12:00');
  const bad = '"><img src=x onerror=alert(1)>';
  for (const f of [null,undefined,{}, {id:bad}, {id:'constructor'}, {name:main.name,building:main.building},
    byId.get('indoor-sand-seven'),byId.get('indoor-dora-shop'),byId.get('n1772366059')]) {
    assert.equal(api.brief(f,'ja'),'');
    assert.equal(api.detail(f,'ja'),'');
  }
  assert.equal(api.detail({...main,name:bad,url:bad,menu:bad},bad),api.detail(main,'en'));
});
