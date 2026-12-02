// 使用页面实际执行的寻路函数和随项目分发的数据，覆盖短路段和路网边界。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const mapDir = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(mapDir, 'index.html'), 'utf8');
const start = html.indexOf('const MLON =');
const end = html.indexOf('let routeLine', start);
assert.ok(start >= 0 && end > start, '找不到地图寻路模块');
const routing = new vm.Script(html.slice(start, end));

/** 独立上下文模拟地图已加载或未能加载路网的两种状态。 */
function init(graph) {
  const context = vm.createContext({ graph });
  routing.runInContext(context);
  if (graph) context.buildGraphIndex();
  return context;
}

test('同一路段内可直接双向通行，并计入端点接驳距离', () => {
  const graph = { nodes: [[130, 33.6], [130, 33.601]], edges: [[0, 1, 111.32]] };
  const context = init(graph);
  const a = [130, 33.60049], b = [130, 33.60051];
  for (const [from, to] of [[a, b], [b, a], [a, a]]) {
    const route = context.routeBetween(from, to);
    const expected = Math.abs(from[1] - to[1]) * 111320;
    assert.ok(Math.abs(route.dist - expected) < 0.001);
  }
  const offset = context.routeBetween([130.0001, a[1]], b);
  assert.ok(offset.connector > 9 && offset.connector < 10);
  assert.ok(Math.abs(offset.dist - offset.connector - 2.2264) < 0.001);
  const besideRoad = [130.0001, a[1]];
  assert.equal(context.routeBetween(besideRoad, besideRoad).dist, 0);
});

test('真实站点遠离路网时拒绝给出步行距离', () => {
  const graph = require('../data/route-graph.json');
  const facilities = require('../data/facilities.json');
  const stops = ['産の宮北', '産の宮'].map(name => {
    const stop = facilities.find(f => f.type === 'bus_stop' && f.name === name);
    return [stop.lon, stop.lat];
  });
  assert.equal(init(graph).routeBetween(...stops).error, 'uncovered');
});

test('路网加载失败时可向用户解释原因', () => {
  assert.equal(init(null).routeBetween([130, 33], [130, 33]).error, 'networkMissing');
});

test('定位可作为普通建筑的导航起点，手选起点优先', () => {
  const context=vm.createContext({myPos:[130.22,33.60],routeFrom:null,routeTo:null,destinationRoom:null,
    classrooms:[],map:{closePopup(){}},drawRoute(){},showPendingRoute(){}});
  vm.runInContext(html.slice(html.indexOf('function doSetRoute('), html.indexOf('function showRouteDisclaimer(')),context);
  context.doSetRoute('to',130.23,33.59);
  assert.deepEqual(Array.from(context.routeFrom),context.myPos);
  context.doSetRoute('from',130.21,33.58);
  context.doSetRoute('to',130.22,33.59);
  assert.deepEqual(Array.from(context.routeFrom),[130.21,33.58]);
});

test('Big Orange 校内方向发车显示在对应站牌，方向未确认时省略图标', () => {
  const facilities=require('../data/facilities.json');
  const departures=html.slice(html.indexOf('function roadHeading('),html.indexOf('let showaFixes='));
  const context=vm.createContext({facilities,platforms:require('../data/bus-platforms.json'),busSchedule:require('../data/bus-schedule.json'),
    busRoutes:require('../data/bus-routes.json'),busHolidayLast:'2026-12-31',
    MLAT:111320,MLON:92732,busDayType:()=>'weekday',tokyoNow:()=>({iso:'2026-12-02',min:481})});
  vm.runInContext(departures,context);
  const reindex=()=>vm.runInContext("stationMinute='';busPlatforms=indexBusPlatforms(platforms,facilities,busRoutes.routes)",context);
  reindex();
  const atBigOrange=()=>context.showaDepartures().find(b=>b.line.id==='gakuen-campus' && b.station==='九大ビッグオレンジ');
  const pole=facilities.find(f=>f.bus_name==='九大ビッグオレンジ' && f.bus_dir==='campus');
  const bus=atBigOrange();
  assert.deepEqual([bus.lon,bus.lat],[pole.lon,pole.lat]);
  context.facilities=facilities.filter(f=>f!==pole);
  reindex();
  assert.equal(atBigOrange(),undefined);
  context.facilities=facilities;
  context.tokyoNow=()=>({iso:'2026-12-02',min:622});
  reindex();
  const sameMinute=context.showaDepartures().filter(b=>b.station==='九大ビッグオレンジ');
  assert.ok(sameMinute.some(b=>b.line.id==='gakuen-campus'));
  assert.ok(!sameMinute.some(b=>b.line.id==='itoshima-campus'));
});

test('默认公交圆点与同名同坐标的分类站牌共用详情，未知点不猜站牌', () => {
  const facilities=require('../data/facilities.json');
  const pole=facilities.find(f=>f.id==='n6355559489');
  const routeStop={name:pole.name,lat:pole.lat,lon:pole.lon};
  const unknown={...routeStop,lon:pole.lon+.001};
  const opened=[];
  const context=vm.createContext({facilities,map:{},openBusStopPopup:(_,stop)=>opened.push(stop),
    L:{circleMarker:()=>({on(_,fn){fn({});return this;},addTo(){}})}});
  vm.runInContext(html.slice(html.indexOf('function drawBusNetwork('),html.indexOf('const busMarkers =')),context);
  context.drawBusNetwork({line:{stops:[routeStop,unknown]}});
  assert.equal(opened[0],pole);
  assert.equal(opened[1],unknown);
});

test('Center 2 的 2304 与相邻教室位于同一层，并引用对应的官方图页', () => {
  const rooms = require('../data/classrooms.json');
  const plans = require('../data/classroom-plans.json');
  const room = rooms.find(r => r.code === '2304');
  const plan = plans[room.building];
  assert.equal(room.floor, '3');
  assert.equal(plan.page, 203);
  const prior = plan.points['2303'], selected = plan.points['2304'], next = plan.points['2305'];
  assert.ok(prior[0] < selected[0] && selected[0] < next[0]);
  assert.equal(prior[1], selected[1]);
  assert.equal(next[1], selected[1]);
  // Center 1 的 1209 可依清单定位到建筑，但官方图中未标这个房号。
  assert.equal(plans[rooms.find(r => r.code === '1209').building].points['1209'], undefined);
});

const fleetContext=vm.createContext({roadHeading:(a,b)=>Math.atan2((b[0]-a[0])*.833,b[1]-a[1])*180/Math.PI});
vm.runInContext(fs.readFileSync(path.join(mapDir,'showa-fleet.js'),'utf8'),fleetContext);
const officialFeed=require('../data/showa-trips.json');
const fleet=fleetContext.showaFleet(officialFeed);
const workday=[{iso:'2026-12-03',shift:0}];
test('昭和官方班次沿真实轨迹前进，停车时段、班次日期、停运时段正确',()=>{
  const id='3_平日_07時03分_系統32430';
  const at=(day,min)=>fleet.vehicles(day,min).find(v=>v.tripId===id);
  const first=at(workday,423), moving=at(workday,423.5);
  assert.ok(first && moving);
  assert.ok(Math.hypot(first.lat-moving.lat,first.lon-moving.lon)>.00001);
  const trip=officialFeed.trips.find(t=>t[0]===id);
  const [shape]=officialFeed.patterns[trip[2]];
  assert.ok(Math.hypot(first.lon-officialFeed.shapes[shape][0][0],first.lat-officialFeed.shapes[shape][0][1])<.0002);
  assert.equal(at([{iso:'2026-12-06',shift:0}],423),undefined);
  assert.equal(fleet.vehicles(workday,180).length,0);
  assert.equal(fleet.vehicles([{iso:'2030-12-03',shift:0}],480).length,0);
});
test('昭和 GPS 匹配真实班次，坐标只覆盖一次，过期或无关定位退回计划位置',()=>{
  const scheduled=fleet.vehicles(workday,423),bus=scheduled[0],epoch=1800000000;
  const fix={tripId:bus.tripId,date:'20261203',lon:130.22,lat:33.60,stamp:epoch-20};
  const combine=(list)=>fleet.combine(scheduled,list,workday,epoch);
  const live=combine([fix]);
  assert.equal(live.length,scheduled.length);
  assert.equal(live.find(b=>b.id===bus.id).lon,fix.lon);
  for(const bad of [{...fix,stamp:epoch-121},{...fix,tripId:'unknown'},{...fix,date:'20261208'}])
    assert.equal(combine([bad]).find(b=>b.id===bus.id).stamp,undefined);
});
