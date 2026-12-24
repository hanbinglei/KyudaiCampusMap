// 使用页面实际执行的寻路函数和随项目分发的数据，覆盖短路段和路网边界。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

// 独立测路网时隔离浏览器地址栏和相机副作用。
const Student={endpointLabel:()=>'',begin(){},sync(){},mode:()=>'shorter',placeKey:()=>''};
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

test('公交加载可保留成功的数据，重复重试只启动一套地图图层和定位轮询',async()=>{
  const names=['bus-schedule','bus-routes','jp-holidays','bus-platforms','showa-trips'];
  const payloads=Object.fromEntries(names.map(n=>[n,require('../data/'+n+'.json')]));
  const unavailable=new Set(['bus-schedule','showa-trips']);
  const requests={},states=[];
  let initializations=0,polls=0;
  const ctx=vm.createContext({
    loadData:async name=>{
      requests[name]=(requests[name]||0)+1;
      if(unavailable.has(name))throw Error('503');
      return payloads[name];
    },
    AbortController,setTimeout,clearTimeout,
    $:()=>({classList:{toggle(){}},setAttribute(){}}),TB:key=>key,busText:()=>['Bus'],BUS_ANIM:true,
    map:{fire:()=>states.push(vm.runInContext('busDataState',ctx))},facilities:[],indexBusPlatforms:()=>new Map(),
    busRoutes:null,officialShowa:null,showaFleet:()=>({}),busRender(){},
    busInit:(sch,rts)=>{initializations++;ctx.busRoutes=rts;},
    document:{querySelector:()=>({content:'./api/showa-positions'})},refreshShowaPositions:()=>polls++,
    console:{warn(){}}
  });
  vm.runInContext(html.slice(html.indexOf('const busDataReads='),html.indexOf('function busInit(')),ctx);
  await Promise.all([ctx.loadBusData(),ctx.loadBusData()]);
  assert.deepEqual(states,['loading','failed']);
  assert.equal(initializations,0);
  unavailable.delete('bus-schedule');
  await ctx.loadBusData();
  assert.equal(states.at(-1),'partial');
  assert.equal(initializations,1);
  assert.equal(polls,0);
  unavailable.clear();
  await Promise.all([ctx.loadBusData(),ctx.loadBusData()]);
  await ctx.loadBusData();
  assert.equal(states.at(-1),'ready');
  assert.equal(initializations,1);
  assert.equal(polls,1);
  assert.deepEqual(names.map(n=>requests[n]),[2,1,1,1,3]);
});

test('发车与到站按整秒刷新，晚回调不累计相位，停用后台时钟',()=>{
  let now=2384,id=0,calls=0;
  const timers=new Map(),document={hidden:false};
  const ctx=vm.createContext({document,Date:{now:()=>now},busRender:()=>calls++,BUS_TICK_MS:1000,busTimer:null,
    setTimeout:(fn,ms)=>(timers.set(++id,ms),id),clearTimeout:key=>timers.delete(key)});
  vm.runInContext(html.slice(html.indexOf('function syncBusClock('),html.indexOf('/* 沿折线按【距离比例】取点')),ctx);
  ctx.syncBusClock();assert.deepEqual([...timers.values()],[616]);
  now=3023;ctx.syncBusClock();assert.deepEqual([...timers.values()],[977]);
  document.hidden=true;ctx.syncBusClock();assert.equal(timers.size,0);assert.equal(calls,2);
  document.hidden=false;now=6000;ctx.syncBusClock();assert.deepEqual([...timers.values()],[1000]);
});

test('切回前台只补到期的 GPS 请求，慢响应期间不重复请求，接口失败后继续刷新',async()=>{
  let now=0,id=0,change,release,count=0,renders=0;
  const timers=new Map();
  const document={hidden:false,addEventListener:(name,fn)=>{assert.equal(name,'visibilitychange');change=fn;}};
  const ctx=vm.createContext({document,Date:{now:()=>now},SHOWA_POLL_SECONDS:30,AbortController,busRender:()=>renders++,
    setTimeout:(fn,ms)=>(timers.set(++id,{fn,ms}),id),clearTimeout:key=>timers.delete(key),
    fetch:()=>{count++;return new Promise(resolve=>{release=resolve;});}});
  vm.runInContext(html.slice(html.indexOf('let showaFixes='),html.indexOf('function positionLabel(')),ctx);
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  const feedState=()=>vm.runInContext('showaFeedState',ctx);
  assert.equal(feedState(),'schedule');
  ctx.refreshShowaPositions('/api/showa-positions');assert.equal(count,1);assert.equal(feedState(),'loading');
  release({ok:true,json:async()=>[{stamp:1}]});await settle();assert.equal(feedState(),'ready');
  document.hidden=true;now=1000;await change();assert.equal(timers.size,0);
  document.hidden=false;now=5000;await change();
  assert.deepEqual([...timers.values()].map(t=>t.ms),[25000]);assert.equal(count,1);
  document.hidden=true;await change();now=95000;document.hidden=false;
  const loading=change();await change();assert.equal(count,2);
  document.hidden=true;await change();release({ok:false});await loading;
  assert.equal(renders,1);assert.equal(timers.size,0);assert.equal(feedState(),'failed');
  assert.equal(vm.runInContext('showaFixes[0].stamp',ctx),1);
  now=130000;document.hidden=false;const retry=change();
  release({ok:true,json:async()=>[{stamp:3}]});await retry;assert.equal(feedState(),'ready');
  assert.equal(count,3);assert.equal(renders,2);
  assert.equal(vm.runInContext('showaFixes[0].stamp',ctx),3);
  assert.deepEqual([...timers.values()].map(t=>t.ms),[30000]);
});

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

test('慢网重试只发一次请求，按最新端点恢复，取消后不会恢复旧路线',async()=>{
  const section=html.slice(html.indexOf('let adjIndex = null;'),html.indexOf('let stairEdges='));
  async function scenario(clear){
    const requests=[],draws=[],walks={};
    const ctx=vm.createContext({AbortController,setTimeout,clearTimeout,graph:null,indoorNetwork:null,buildings:[],facilities:[],CampusAtlas:{bridgeProfiles:{}},
      centroidOf(){},buildWalkways:()=>walks,routePreference:'shorter',routeFrom:[1,2],routeTo:[3,4],
      drawRoute(){draws.push([ctx.routeFrom,ctx.routeTo]);},console:{warn(){}},
      loadData:()=>new Promise((resolve,reject)=>requests.push({resolve,reject}))});
    vm.runInContext(section+';function buildGraphIndex(){adjIndex=[];} startWalkingNetwork(null);',ctx);
    vm.runInContext('retryWalkingNetwork()',ctx);
    assert.equal(requests.length,1);
    assert.equal(ctx.indoorNetwork,walks);
    requests[0].reject(Error('network'));await new Promise(setImmediate);
    assert.equal(vm.runInContext('walkingLoading',ctx),false);
    assert.equal(ctx.indoorNetwork,walks);
    const retry=vm.runInContext('retryWalkingNetwork()',ctx);
    vm.runInContext('retryWalkingNetwork()',ctx);
    assert.equal(requests.length,2);
    ctx.routeTo=clear?null:[5,6];
    const before=draws.length;
    requests[1].resolve({nodes:[],edges:[]});await retry;
    assert.equal(draws.length,before+(clear?0:1));
    if(!clear)assert.deepEqual(draws.at(-1)[1],[5,6]);
    assert.equal(vm.runInContext('retryWalkingNetwork',ctx),null);
  }
  await scenario(false);await scenario(true);
});

test('定位可作为普通建筑的导航起点，手选起点优先', () => {
  const context=vm.createContext({Student,myPos:[130.22,33.60],routeFrom:null,routeTo:null,originPlace:null,destinationPlace:null,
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

// 以实际楼宇中心和桥头核对双层路网，避免用手写拓扑代替线上数据。
function campusRoutes(){
  const ctx=init(require('../data/route-graph.json'));
  const read=file=>fs.readFileSync(path.join(mapDir,file),'utf8');
  ctx.features=JSON.parse(read('data/osm-buildings.geojson')).features;
  ctx.places=JSON.parse(read('data/facilities.json'));
  const atlas=read('campus-atlas.js');
  vm.runInContext(read('campus-levels.js')+'\n'+
    atlas.slice(atlas.indexOf('const bridgeDeck='),atlas.indexOf('function isBridgePath('))+
    html.slice(html.indexOf('function centroidOf('),html.indexOf('let classroomPlans ='))+
    ';indoorNetwork=buildWalkways(features,bridgeProfiles,centroidOf,places);',ctx);
  const point=id=>ctx.centroidOf(ctx.features.find(f=>Number(f.properties.id)===id));
  return {ctx,point};
}

test('室外路网不可用时按双向桥跨和 West 楼层导航，室外或混合路线等待重试',()=>{
  const {ctx,point}=campusRoutes();
  vm.runInContext('graph=null;adjIndex=null',ctx);
  const a=point(165694547),b=point(165694554);
  for(const [from,to] of [[a,b],[b,a]]){
    const route=ctx.routeBetween(from,to);
    assert.deepEqual(Array.from(route.bridges),['1388121576']);
    assert.equal(route.alternative,undefined);
    assert.equal(ctx.routeBetween(from,to,'outside').error,'networkMissing');
  }
  assert.ok(ctx.routeBetween(point(10019151271),point(167423390)).floorGuide);
  assert.equal(ctx.routeBetween([130.2229253,33.5977021],point(10019151271)).error,'networkMissing');
});

test('桥下只能沿地面走，Center 1 和 2 双向可选三层连廊或室外',()=>{
  const {ctx,point}=campusRoutes();
  assert.deepEqual(Array.from(vm.runInContext('adjIndex[3298].map(e=>e[0])',ctx)).sort(),[3314,3315]);
  const a=point(165694547),b=point(165694554);
  for(const [start,end] of [[a,b],[b,a]]){
    const r=ctx.routeBetween(start,end);
    assert.deepEqual(Array.from(r.bridges),['1388121576']);
    assert.equal(Math.round(r.dist),102);
    assert.equal(Math.round(r.alternative),275);
    const outside=ctx.routeBetween(start,end,'outside');
    assert.equal(outside.bridges,undefined);
    assert.equal(outside.dist,r.alternative);
    assert.equal(outside.alternative,r.dist);
  }
  assert.equal(ctx.routeBetween(ctx.graph.nodes[3298],b).bridges,undefined);
});

test('连续过桥保留顺序，室外更短时默认不走桥',()=>{
  const {ctx,point}=campusRoutes();
  const a=point(165694547),b=point(494148473);
  const r=ctx.routeBetween(a,b);
  assert.equal(r.bridges,undefined);
  assert.ok(r.dist<r.alternative);
  const bridge=ctx.routeBetween(a,b,'bridge');
  assert.equal(bridge.dist,r.alternative);
  assert.deepEqual(Array.from(bridge.bridges),['1388121576','1388121668','1388121573','1388121449']);
  assert.deepEqual(Array.from(ctx.routeBetween(point(329404792),a).bridges),['1388121673','1388121576']);
});

test('West 1 与 West 2 连桥双向经过同一折角，整座桥只提示一次',()=>{
  const {ctx,point}=campusRoutes();
  const a=point(10012235450),b=point(10019151271);
  const r=ctx.routeBetween(a,b,'bridge'),back=ctx.routeBetween(b,a,'bridge');
  assert.deepEqual(Array.from(r.bridges),['west12']);
  assert.equal(r.spans[0].length,3);
  assert.deepEqual(back.spans[0],r.spans[0].slice().reverse());
  assert.ok(Math.abs(r.dist-back.dist)<.001);
  assert.ok(r.dist>ctx.routeDistance(a,b));
});

const exitPlanData=html.slice(html.indexOf('const centerExitPlans='),html.indexOf('function floorExitList('));
test('西区馆内走法双向保留已知通行层，不把楼内接点画成桥或计入距离',()=>{
  const {ctx,point}=campusRoutes(),ids=[0,10012235450,10019151271,167423390,10019151272];
  for(const [a,b] of [[1,3],[1,4],[2,3],[2,4],[3,4]]){
    const from=point(ids[a]),to=point(ids[b]),outside=ctx.routeBetween(from,to,'outside');
    assert.ok(outside.dist>0 && outside.hasFloorGuide);
    const go=ctx.routeBetween(from,to,'indoor'),back=ctx.routeBetween(to,from,'indoor');
    assert.deepEqual(back.floorGuide,go.floorGuide.slice().reverse());
    assert.equal(go.alternative,outside.dist);
    assert.equal(go.dist,undefined);
    assert.deepEqual(Array.from(go.bridges),a===1?['west12']:[]);
    assert.equal(go.spans.length,a===1?1:0);
    assert.equal(go.inside.length,0);
    if(a===1){
      assert.deepEqual(JSON.parse(JSON.stringify(go.floorGuide)),[[1,9],[2,7],[2,8],[b,7]]);
      assert.deepEqual(go.spans[0],back.spans[0].slice().reverse());
    }
  }
  assert.equal(ctx.westInteriorRoute(point(ids[2]),point(ids[1])),null);
  assert.equal(ctx.westInteriorRoute(point(ids[2]),point(165694547)),null);
});

test('设施和教室保留端点身份，同楼双向只给楼层，共用楼号的目录保留不确定性',()=>{
  const {ctx}=campusRoutes();
  Object.assign(ctx,{Student,facilities:ctx.places,classrooms:require('../data/classrooms.json'),buildings:ctx.features,
    map:{closePopup(){}},myPos:null,lang:'zh',busEsc:String,facName:p=>p.name_zh,nameOf:b=>String(b.properties.id),
    T:key=>({floorPattern:'{n}楼',sameBuilding:'同楼',floorUnknown:'楼层待核实'}[key]||key),
    clearRoute(){},showPendingRoute(){},setBarPart(_,html){ctx.card=html;}});
  vm.runInContext("let routeFrom=null,routeTo=null,originPlace=null,destinationPlace=null;"+
    html.slice(html.indexOf('function doSetRoute('),html.indexOf('function showRouteDisclaimer('))+
    html.slice(html.indexOf('function routePlaceLabel('),html.indexOf('function routeOptions('))+
    html.slice(html.indexOf("function drawRoute(preference="),html.indexOf('  if(!adjIndex){',html.indexOf("function drawRoute(preference=")))+
    "throw Error('unexpected outdoor route');}",ctx);
  const idx=ctx.classrooms.findIndex(r=>r.code==='2304'),cafe=ctx.places.find(p=>p.id==='n3362698194');
  const room=[130.2239,33.5971,idx],place=[cafe.lon,cafe.lat,cafe.id];
  function check(from,to){
    vm.runInContext('routeFrom=routeTo=null;originPlace=destinationPlace=null;',ctx);
    ctx.doSetRoute('from',...from);ctx.doSetRoute('to',...to);return ctx.card;
  }
  assert.match(check(place,room),/QASIS 咖啡 · 1楼 → 2304 · 3楼/);
  assert.match(check(room,place),/2304 · 3楼 → QASIS 咖啡 · 1楼/);
  assert.match(check(place,[130.2239,33.5971,{building:cafe.building}]),/同楼/);
  const shared=ctx.classrooms.findIndex(r=>r.source?.endsWith('/west34.html'));
  assert.match(check([130.217,33.595,shared],[130.216,33.596,{building:167423390}]),/请先确认具体楼栋/);
});

test('事务窗口按目录身份解析，房号不用于推断楼层',()=>{
  const ctx=vm.createContext({offices:require('../data/offices.json').offices,
    T:key=>({floorPattern:'{n}F'}[key]||key),lang:'en',facName:p=>p.name_en,busEsc:String});
  vm.runInContext(html.slice(html.indexOf('function resolveRoutePlace('),html.indexOf('function showRouteDisclaimer('))+
    html.slice(html.indexOf('function routePlaceLabel('),html.indexOf('function roomRouteHeader(')),ctx);
  const office=ctx.resolveRoutePlace({office:'off-eng-kyomu'});
  assert.equal(office.building,10019151272);
  assert.match(ctx.routePlaceLabel(office),/2F · roomLabel 203/);
  assert.equal(ctx.resolveRoutePlace({office:'unknown'}),undefined);
});

test('东侧阶梯入口可接入连桥，两端楼层随步行方向反转',()=>{
  const {ctx,point}=campusRoutes();
  const door=ctx.places.find(f=>f.id==='west1-east-entrance');
  const east=[door.lon,door.lat],west=point(10019151271);
  ctx.annotations=require('../data/annotations-claude.json');
  vm.runInContext("const lang='en',busEsc=String,facName=f=>f.name_en,CampusAtlas={bridgeProfiles};"+
    html.slice(html.indexOf('function routeOptions('),html.indexOf('function markWalkways(')),ctx);
  vm.runInContext(exitPlanData,ctx);
  const card=(from,to)=>ctx.routeOptions(ctx.routeBetween(from,to,'bridge'));
  assert.match(card(east,west),/West Zone 1 9F → West Zone 2 \(Stores\) 7F/);
  assert.match(card(west,east),/West Zone 2 \(Stores\) 7F → West Zone 1 9F/);
  assert.match(card(west,east),/automatic door/);
  assert.doesNotMatch(card(east,west),/class="floor-change"/);
});

test('连续桥跨、教室和正门按行进顺序换层，未知桥端保留空缺',()=>{
  const {ctx,point}=campusRoutes();
  ctx.annotations=require('../data/annotations-claude.json');
  vm.runInContext("const lang='en',busEsc=String,facName=f=>f.name_en,CampusAtlas={bridgeProfiles};"+
    html.slice(html.indexOf('function routeOptions('),html.indexOf('function markWalkways(')),ctx);
  vm.runInContext(exitPlanData,ctx);
  const a=point(165694547),b=point(166556363),c=point(165694554);
  const card=(from,to,roomA,roomB)=>ctx.routeOptions(ctx.routeBetween(from,to,'bridge'),roomA,roomB);
  const changes=s=>Array.from(s.matchAll(/class="floor-change">([^<]*)</g),m=>m[1]);
  assert.match(card(a,b),/Rooms by the walkway entrance · 1302[\s\S]*Rooms by the walkway entrance · 2214/);
  assert.match(card(b,a),/Rooms by the walkway entrance · 2306 \/ 2307/);
  assert.doesNotMatch(card(a,b),/2310/);
  assert.match(changes(card(a,b)).join(),/3F → 2F$/);
  assert.match(changes(card(b,a)).join(),/2F → 3F$/);
  const salc=ctx.places.find(p=>p.id==='indoor-salc'),at=[salc.lon,salc.lat];
  assert.match(changes(card(at,c,salc)).join(),/1F → 3F$/);
  assert.match(changes(card(c,at,null,salc)).join(),/3F → 1F$/);
  assert.deepEqual(changes(card(at,c,{...salc,floor:'1F / 2F'})),[]);
  const room={building:165694554,floor:'4'};
  assert.match(changes(card(c,a,room)).join(),/4F → 3F$/);
  assert.match(changes(card(a,c,null,room)).join(),/3F → 4F$/);
  const door=ctx.places.find(p=>p.id==='center1-main-entrance');
  assert.match(changes(card([door.lon,door.lat],c)).join(),/1F → 3F$/);
  const near=ctx.nearestEdgePoint(door.lon,door.lat),street=[near.lon,near.lat];
  const outdoorPlace={type:'bus_stop'};
  assert.equal(ctx.routeBetween(street,c,'bridge').entry.id,door.id);
  assert.match(changes(card(street,c,outdoorPlace)).join(),/1F → 3F$/);
  assert.match(changes(card(c,street,null,outdoorPlace)).join(),/3F → 1F$/);
  assert.deepEqual(changes(card(b,c,{building:166556363,floor:'1'})),[]);
});

test('16 段实地图台阶均能匹配，只标出两个投影点之间实际走过的一段',()=>{
  const g=require('../data/route-graph.json'),base=require('../data/basemap.json');
  const ctx=init(g);
  ctx.buildGraphIndex(base);
  assert.equal(vm.runInContext('stairEdges.size',ctx),16);
  let count=0;
  for(const f of base.features.filter(f=>f.properties.highway==='steps')){
    for(let i=1;i<f.geometry.length;i++){
      const a=f.geometry[i-1],b=f.geometry[i];
      const at=t=>[a.lon+t*(b.lon-a.lon),a.lat+t*(b.lat-a.lat)];
      const path=ctx.outdoorRoute(at(.25),at(.75));
      assert.equal(path.stairs.length,1);
      assert.deepEqual(path.stairs[0],path.lls);
      assert.ok(Math.abs(path.dist-ctx.routeDistance(at(.25),at(.75)))<.01);
      count++;
    }
  }
  assert.equal(count,16);
});

test('路线从台阶中途进入或离开，两种方向的标注长度相同',()=>{
  const graph={nodes:[[130,33],[130.001,33],[130.002,33]],edges:[[0,1,93],[1,2,93]]};
  const ctx=init(graph);
  ctx.buildGraphIndex({features:[{properties:{highway:'steps'},geometry:[{lon:130,lat:33},{lon:130.001,lat:33}]}]});
  const a=[130.0004,33],b=[130.0014,33];
  const first=ctx.outdoorRoute(a,b),reverse=ctx.outdoorRoute(b,a);
  assert.equal(first.stairs.length,1);
  assert.deepEqual(first.stairs[0],reverse.stairs[0].slice().reverse());
  assert.ok(Math.abs(first.stairs[0][1][1]-130.001)<1e-8);
  assert.equal(ctx.outdoorRoute(b,[130.0018,33]).stairs.length,0);
});


test('雨天偏好允许有限绕行缩短室外路段，保留手动切换及反向路线',()=>{
  const {ctx,point}=campusRoutes();
  const f=ctx.places.find(p=>p.id==='n1772366059');
  const p=[f.lon,f.lat],sand=point(166556363);
  for(const [a,b] of [[p,sand],[sand,p]]){
    const usual=ctx.routeBetween(a,b);
    const rain=ctx.routeBetween(a,b,'rain');
    const outdoor=ctx.routeBetween(a,b,'outside');
    assert.equal(usual.bridges,undefined);
    assert.ok(rain.bridges.length>0 && rain.groundDist<usual.dist);
    assert.ok(rain.dist>usual.dist && rain.dist<=Math.min(usual.dist*1.35,usual.dist+150));
    assert.equal(Math.round(outdoor.dist),Math.round(usual.dist));
    assert.equal(Math.round(rain.alternative),Math.round(usual.dist));
  }
  const west=ctx.routeBetween(point(10019151271),point(167423390),'rain');
  assert.ok(west.floorGuide);
  assert.equal(ctx.routeBetween([130,33],p,'rain').error,'uncovered');
});

test('Big Orange 到 West 2 双向比较经入口的连廊和全室外路线',()=>{
  const {ctx,point}=campusRoutes();
  const from=[130.2229253,33.5977021],to=point(10019151271);
  const before=ctx.graph.nodes.length;
  const r=ctx.routeBetween(from,to),back=ctx.routeBetween(to,from);
  assert.equal(r.entry.id,'west1-east-entrance');
  assert.equal(back.exit.id,r.entry.id);
  assert.deepEqual(Array.from(r.bridges),['west12']);
  assert.equal(r.ground.length,1);
  assert.equal(r.groundLinks.length,2);
  assert.ok(Math.abs(r.dist-back.dist)<.01);
  assert.deepEqual(back.spans[0],r.spans[0].slice().reverse());
  assert.equal(Math.round(r.dist),661);
  const outside=ctx.routeBetween(from,to,'outside');
  assert.equal(outside.bridges,undefined);
  assert.equal(Math.round(outside.dist),866);
  assert.equal(outside.alternative,r.dist);
  assert.equal(ctx.graph.nodes.length,before);
});
test('两个街道端点可从一个已标入口穿行到另一个，覆盖区外不接入',()=>{
  const {ctx}=campusRoutes();
  const streets=['west1-east-entrance','center1-main-entrance'].map(id=>{
    const door=ctx.places.find(p=>p.id===id);
    const projection=ctx.nearestEdgePoint(door.lon,door.lat);
    return [projection.lon,projection.lat];
  });
  const r=ctx.routeBetween(...streets);
  assert.equal(r.entry.id,'west1-east-entrance');
  assert.equal(r.exit.id,'center1-main-entrance');
  assert.equal(r.ground.length,2);
  assert.equal(r.groundLinks.length,4);
  assert.ok(r.dist<r.alternative);
  assert.equal(ctx.routeBetween(streets[0],streets[0]).dist,0);
  assert.equal(ctx.routeBetween([130,33],streets[1]).error,'uncovered');
});

test('室内目录按所属楼栋接入，楼外近点和同楼设施不产生过桥提示',()=>{
  const {ctx,point}=campusRoutes();
  const location=id=>{const f=ctx.places.find(f=>f.id===id);return [f.lon,f.lat];};
  const a=location('indoor-salc'),b=location('w166556363');
  assert.deepEqual(Array.from(ctx.routeBetween(a,b,'bridge').bridges),['1388121576','1388121668']);
  assert.equal(ctx.walkwayRoute(a,point(165694547)),null);
  assert.equal(ctx.walkwayRoute([a[0]+.000001,a[1]],b),null);
});

const fleetContext=vm.createContext({roadHeading:(a,b)=>Math.atan2((b[0]-a[0])*.833,b[1]-a[1])*180/Math.PI});
vm.runInContext(fs.readFileSync(path.join(mapDir,'showa-fleet.js'),'utf8'),fleetContext);
const officialFeed=require('../data/showa-trips.json');
const fleet=fleetContext.showaFleet(officialFeed);
const workday=[{iso:'2026-12-03',shift:0}];

test('同刻多站按里程连续行驶，保留停站、首发和末到时间',()=>{
  const original=[0,0,0,0,60,65,90,90,90,90,120,120];
  const timeline=fleetContext.showaMotionTimes(original,[0,1,3,4,6,8]);
  assert.deepEqual(Array.from(timeline),[0,0,20,20,60,65,76,76,98,98,120,120]);
  assert.equal(original[2],0);
});

test('昭和班次过站速度连续，停车前后渐变，短区间按时到达',()=>{
  const {showaMotionLegs,showaLegDistance:at}=fleetContext;
  const legs=showaMotionLegs([0,0,20,20,30,35,36,36],[0,200,220,224]);
  const speed=(leg,t,dt)=>(at(leg,t+dt)-at(leg,t))/dt,dt=.001;
  assert.ok(Math.abs(speed(legs[0],20-dt,dt)-speed(legs[1],20,dt))<.01);
  assert.ok(speed(legs[0],0,dt)<.01);
  assert.ok(speed(legs[1],30-dt,dt)<.01);
  assert.equal(at(legs[1],34),20);
  assert.ok(speed(legs[2],35,dt)<.02);
  for(const leg of legs){
    let last=0;
    for(let i=0;i<=200;i++){
      const d=at(leg,leg.start+leg.duration*i/200);
      assert.ok(d>=last && d<=leg.length);
      last=d;
    }
    assert.equal(last,leg.length);
  }
});

test('全量昭和班次相邻异地站有正行驶时间，原表不变',()=>{
  let ties=0;
  for(const [id,,pattern,,,times] of officialFeed.trips){
    const [shape,places]=officialFeed.patterns[pattern],points=officialFeed.shapes[shape];
    const cum=[0];
    for(let i=1;i<points.length;i++)cum.push(cum[i-1]+Math.hypot(
      (points[i][0]-points[i-1][0])*92732,(points[i][1]-points[i-1][1])*111320));
    const distances=places.map(p=>{
      const i=Math.floor(p);
      return cum[i]+(p-i)*((cum[i+1]??cum[i])-cum[i]);
    });
    const original=times.slice(),motion=fleetContext.showaMotionTimes(times,distances);
    assert.deepEqual(times,original);
    assert.equal(motion[1],times[1]);
    assert.equal(motion.at(-2),times.at(-2));
    for(let i=2;i<times.length;i+=2){
      if(distances[i/2]>distances[i/2-1]){
        if(times[i]===times[i-1])ties++;
        assert.ok(motion[i]>motion[i-1],id);
      }
      if(times[i]<times[i+1])assert.deepEqual(motion.slice(i,i+2),times.slice(i,i+2));
    }
  }
  assert.ok(ties>0);
});

test('07:03 班次跨过 07:17 同刻站时不瞬移，逐帧位置与重查一致',()=>{
  const at=m=>fleet.vehicles(workday,m).find(v=>v.tripId==='3_平日_07時03分_系統32430');
  const bus=at(436+59/60),a=bus.sample(.98),b=bus.sample(1.02);
  assert.ok(Math.hypot((a.lon-b.lon)*92732,(a.lat-b.lat)*111320)<1);
  const again=at(437+.02/60);
  assert.ok(Math.hypot(again.lon-b.lon,again.lat-b.lat)<1e-10);
  assert.equal(bus.sample(3600),null);
});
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
test('固定视角预采样转弯和停站，刷新时接上相同位置，手势中释放动画',()=>{
  let gesture=false,frames,cancelled=0;
  const animation={cancel(){cancelled++;}};
  const map={getContainer:()=>({classList:{contains:()=>gesture}}),getPixelOrigin:()=>({}),
    project:([lat,lon])=>({subtract:()=>({x:lon,y:lat})})};
  const marker=vm.runInNewContext(html.slice(html.indexOf('function vehiclePosition('),
    html.indexOf('let busFrameId='))+'\nVehicleMarker', {L:{Marker:{extend:spec=>spec}},map,BUS_TICK_MS:1000,MLON:92732,MLAT:111320});
  marker.getElement=()=>({animate(keys){frames=keys;return animation;}});
  const at=t=>({lon:Math.min(5,t*10),lat:Math.min(5,Math.max(0,(t-.5)*10))});
  marker.playTrack({sample:at},20);
  assert.equal(animation.startTime,20);
  assert.equal(frames[5].transform,'translate3d(5px,0px,0)');
  assert.equal(frames[10].transform,frames[15].transform);
  const end=frames[10].transform;
  const cardAnimation={cancelled:0,cancel(){this.cancelled++;}};
  let cardFrames,cardTiming;
  marker._busPopup={_getAnchor:()=>({x:3,y:-2}),getElement:()=>({
    animate(keys,timing){cardFrames=keys;cardTiming=timing;return cardAnimation;}
  })};
  marker.playCardTrack();
  assert.equal(cardFrames[5].transform,'translate3d(8px,-2px,0)');
  assert.equal(cardAnimation.startTime,animation.startTime);
  assert.equal(cardTiming.duration,5000);
  marker.playTrack({sample:t=>at(t+0.25),...at(0.25)},270);
  assert.equal(marker._playback,animation);
  assert.equal(cancelled,0);
  let positionWrites=0;
  Object.assign(marker,{_map:map,_icon:{},_latlng:[2,5],options:{zIndexOffset:500},
    _setPos(){positionWrites++;},_resetZIndex(){}});
  animation.playState='running';
  marker.update();
  assert.equal(marker._icon._leaflet_pos.x,5);
  assert.equal(marker._zIndex,502);
  assert.equal(positionWrites,0);
  marker.playTrack({sample:t=>at(1+t),...at(1),stamp:100},1020);
  assert.equal(marker._playback,null);
  assert.equal(end,'translate3d(5px,5px,0)');
  assert.equal(positionWrites,1);
  assert.equal(cardAnimation.cancelled,1);
  assert.equal(marker._cardPlayback,null);
  gesture=true;marker.playTrack({sample:at},1050);
  assert.equal(marker._playback,null);
  assert.equal(cancelled,1);
});

test('小幅定位修正与随车卡片同步补间，整秒刷新期间保留，手势接管时取消',()=>{
  const marker=vm.runInNewContext(html.slice(html.indexOf('const VehicleMarker='),html.indexOf('let busFrameId='))+
    '\nVehicleMarker',{L:{Marker:{extend:spec=>spec}}});
  const animations=[];
  function animate(keys,timing){
    const anim={keys,timing,cancelled:false,cancel(){this.cancelled=true;}};
    animations.push(anim);return anim;
  }
  marker.getElement=()=>({getBoundingClientRect:()=>({x:18,y:10}),animate});
  marker._busPopup={getElement:()=>({animate})};
  marker.showRelocation({x:10,y:10});
  assert.equal(animations.length,2);
  for(const anim of animations){
    assert.equal(anim.keys[0].translate,'-8px 0px');
    assert.equal(anim.keys[1].translate,'0px 0px');
    assert.equal(anim.timing.duration,300);
  }
  marker.stopPlayback(false);
  assert.ok(animations.every(anim=>!anim.cancelled));
  marker.stopPlayback();
  assert.ok(animations.every(anim=>anim.cancelled));
  marker.showRelocation({x:18.1,y:10});
  assert.equal(animations.length,2);
  marker.showRelocation({x:38,y:10});
  assert.equal(animations.length,6);
  assert.equal(animations[3].keys[1].opacity,0);
});

test('随车卡片首次自动平移时同步车位，不再次发起平移',()=>{
  let follow,positions=0;
  const ll={lat:33.6,lng:130.22};
  class Popup {
    constructor(){this.options={autoPan:true};}
    setLatLng(p){assert.equal(this._latlng,undefined);this._latlng=p;return this;}
    setContent(){return this;}
    once(){}
    openOn(){follow({latlng:ll});}
    _updatePosition(){positions++;}
  }
  const marker={syncPlaybackPosition(){},getLatLng:()=>({lat:33.59,lng:130.21}),
    on(event,fn){if(event==='move')follow=fn;return this;},playCardTrack(){}};
  const open=vm.runInNewContext(html.slice(html.indexOf('function openVehiclePopup('),
    html.indexOf('/* 把箭头转到行进方向'))+'\nopenVehiclePopup',{VehiclePopup:Popup,map:{},busPopupContent:()=>''});
  open(marker);
  assert.equal(marker._busPopup._latlng,ll);
  assert.equal(marker._busPopup.options.autoPan,false);
  assert.equal(positions,1);
});

test('固定相机复用合成补间，未启用补间的车辆和弹窗仍逐帧跟随',()=>{
  const make=(playback,popup,card)=>({
    _bus:{},_sampleClock:0,_playback:playback,_busPopup:popup,_cardPlayback:card,updates:0,
    getLatLng:()=>({lat:0,lng:0}),setLatLng(){this.updates++;}
  });
  const markers=[make({},null,null),make({}, {}, {}),make(null,null,null),make({}, {}, null)];
  const tick=vm.runInNewContext(html.slice(html.indexOf('let busFrameId='),html.indexOf('function busRender()'))+
    '\nanimateBuses',{document:{hidden:false},busMarkers:markers,vehiclePosition:()=>({lat:1,lon:2}),
    cameraControls:{alignVehicle(){}},requestAnimationFrame:()=>1,clearTimeout(){}});
  for(let t=0;t<=200;t+=10)tick(t);
  assert.deepEqual(markers.map(m=>m.updates),[3,3,21,21]);
});

test('合成公交只在采样时唤醒，切回逐帧时取消等待，后台不申请帧',()=>{
  const pending=new Map(),frames=new Map(),document={hidden:false};
  const marker={_bus:{},_sampleClock:0,_playback:{},getLatLng:()=>({lat:1,lng:2})};
  let id=0;
  const state=vm.runInNewContext(html.slice(html.indexOf('let busFrameId='),html.indexOf('function busRender()'))+
    '\n({requestBusFrame,animateBuses})',{document,busMarkers:[marker],vehiclePosition:()=>({lat:1,lon:2}),
    requestAnimationFrame:fn=>(frames.set(++id,fn),id),
    clearTimeout:key=>pending.delete(key),setTimeout:(fn,ms)=>(pending.set(++id,{fn,ms}),id)});
  state.animateBuses(0);
  assert.equal(frames.size,0);
  assert.deepEqual([...pending.values()].map(t=>t.ms),[100]);
  marker._playback=null;
  state.requestBusFrame();state.requestBusFrame();
  assert.equal(pending.size,0);
  assert.equal(frames.size,1);
  const [key,frame]=[...frames][0];frames.delete(key);frame(16);
  assert.equal(frames.size,1);
  document.hidden=true;
  frames.clear();state.animateBuses(32);state.requestBusFrame();
  assert.equal(frames.size,0);
  assert.equal(pending.size,0);
});

test('视角预览将边缘车辆提前载入，同一帧内多次移动只检查一次',()=>{
  let offset=0,next=null,queued=0,renders=0;
  const ctx=vm.createContext({
    document:{hidden:false},map:{getSize:()=>({x:200,y:100})},busRender:()=>renders++,
    cameraControls:{displayedLayerPoint:p=>({x:p.x+offset,y:p.y})},
    requestAnimationFrame:fn=>{next=fn;return ++queued;},
    L:{bounds:(_,size)=>({pad:k=>({contains:([x,y])=>x>=-k*size.x && x<=(1+k)*size.x &&
      y>=-k*size.y && y<=(1+k)*size.y})})}
  });
  vm.runInContext(html.slice(html.indexOf('let offscreenBusPoints='),html.indexOf('function busRender()')),ctx);
  ctx.revealApproachingBuses();assert.equal(queued,0);
  vm.runInContext('offscreenBusPoints=[{x:270,y:50}]',ctx);
  ctx.revealApproachingBuses();ctx.revealApproachingBuses();assert.equal(queued,1);
  next();assert.equal(renders,0);
  offset=-61;ctx.revealApproachingBuses();next();assert.equal(renders,1);
  ctx.document.hidden=true;ctx.revealApproachingBuses();assert.equal(queued,2);
});

test('随车弹窗与车标共用连续投影，并保留弹窗尖角偏移',()=>{
  const placed=[];
  const popup=vm.runInNewContext(html.slice(html.indexOf('const VehiclePopup='),html.indexOf('function openVehiclePopup('))+'\nVehiclePopup',{
    L:{Popup:{extend:spec=>spec},point:p=>p,DomUtil:{setPosition:(_,p)=>placed.push(p)}}
  });
  Object.assign(popup,{_map:{project:ll=>({subtract:origin=>({add:anchor=>({
    x:ll.lng-origin.x+anchor.x,y:ll.lat-origin.y+anchor.y})})}),getPixelOrigin:()=>({x:10,y:20})},
    _container:{style:{}},_containerWidth:101,options:{offset:{x:0,y:7}},_getAnchor:()=>({x:2,y:3})});
  for(const lng of [15.1,15.2]){
    popup._latlng={lat:26.5,lng};popup._updatePosition();
  }
  assert.ok(Math.abs(placed[1].x-placed[0].x-.1)<1e-9);
  assert.equal(placed[0].y,9.5);
  assert.deepEqual(popup._container.style,{left:'-51px',bottom:'-7px'});
});

test('GPS 两次定位间沿弯道播放，重复刷新不倒退，到达后保持位置',()=>{
  const feed={patterns:[[0,[0,2]]],shapes:[[[130,33],[130.001,33],[130.001,33.001]]],
    trips:[['X','svc',0,'test','terminal',[0,0,300,300]]]};
  const model=fleetContext.showaFleet(feed);
  const report=(lon,lat,stamp)=>({tripId:'X',date:'20261203',lon,lat,stamp});
  const at=(fix,time)=>model.combine([], [fix],workday,time)[0];
  const a=report(130,33,1000),b=report(130.001,33.001,1030);
  assert.equal(at(a,1000).sample,undefined);
  const bus=at(b,1030),mid=bus.sample(12);
  assert.equal(bus.lat,33);
  assert.ok(mid.lon>130 && mid.lon<130.001);
  assert.equal(mid.lat,33);
  const missing=model.combine([],[],workday,1042)[0];
  assert.equal(missing.lon,mid.lon);
  assert.equal(missing.sample(8).lon,bus.sample(20).lon);
  assert.equal(missing.sample(8).lat,bus.sample(20).lat);
  assert.equal(at(b,1042).lon,mid.lon);
  assert.equal(at(a,1042).stamp,1030);
  assert.equal(bus.sample(30).lat,b.lat);
  assert.equal(at(b,1061).sample,undefined);
  assert.equal(at(report(130.02,33.02,1064),1064).sample,undefined);
});

test('校区列表保留校内推算班次，校外仅列 GPS，区分地图边界',()=>{
  const contains=([lat,lon])=>({contains:([y,x])=>y>=lat && x>=lon && y<=34 && x<=131});
  const region=vm.runInNewContext(html.slice(html.indexOf('const fleetCampusBounds='),html.indexOf('function openBusFleet()'))+
    '\nfleetRegion',{L:{latLngBounds:contains},CAMPUS_BOUNDS:contains([33.5795,130.192])});
  assert.equal(region({lat:33.6,lon:130.22}),'campus');
  assert.equal(region({lat:33.581,lon:130.22}),undefined);
  assert.equal(region({lat:33.581,lon:130.22,stamp:123}),'nearby');
  assert.equal(region({lat:33.57,lon:130.22,stamp:123}),'outside');
});

test('无运行日的定位在午夜后仍覆盖前一日末班车，缺报和过期不产生第二辆车',()=>{
  const model=fleetContext.showaFleet(officialFeed),tripId='3_平日_23時52分_系統33710';
  const fri=[{iso:'2026-12-04',shift:0},{iso:'2026-12-03',shift:-1440}];
  const thu=[{iso:'2026-12-03',shift:0},{iso:'2026-12-02',shift:-1440}];
  const read=(frames,minute,reportAt,age=0,withFix=true)=>{
    const runs=model.vehicles(frames,minute),bus=runs.find(b=>b.tripId===tripId);
    const stamp=Date.parse(reportAt)/1000;
    const fixes=withFix?[{tripId,lon:bus.lon,lat:bus.lat,date:'',stamp}]:[];
    return model.combine(runs,fixes,frames,stamp+age).filter(b=>b.tripId===tripId);
  };
  const id=thu[0].iso+'/'+tripId;
  const before=read(thu,1439.75,'2026-12-03T23:59:45+09:00');
  assert.deepEqual(Array.from(before,b=>b.id),[id]);
  const midnight=read(fri,0.25,'2026-12-03T23:59:45+09:00',30);
  assert.deepEqual(Array.from(midnight,b=>b.id),[id]);
  const after=read(fri,4,'2026-12-04T00:04:00+09:00');
  assert.deepEqual(Array.from(after,b=>b.id),[id]);
  assert.ok(after[0].stamp);
  assert.equal(read(fri,5,'2026-12-04T00:04:00+09:00',60,false)[0].stamp,after[0].stamp);
  const expired=read(fri,6.1,'2026-12-04T00:04:00+09:00',126,false);
  assert.deepEqual(Array.from(expired,b=>[b.id,b.stamp]),[[id,undefined]]);
  const evening=read(fri,1435,'2026-12-04T23:55:00+09:00');
  assert.deepEqual(Array.from(evening,b=>b.id),[fri[0].iso+'/'+tripId]);
  assert.ok(evening[0].stamp);
});

test('无方位的 GPS 停在原位时不跟着时刻表转向，到站保留驶入方向，实测方位优先',()=>{
  const feed={patterns:[[0,[0,2]]],shapes:[[[130,33],[130.001,33],[130.001,33.001]]],
    trips:[['X','svc',0,'test','terminal',[0,0,300,300]]]};
  const model=fleetContext.showaFleet(feed),id=workday[0].iso+'/X';
  const report=(lon,lat,stamp,heading)=>({tripId:'X',date:'20261203',lon,lat,stamp,heading});
  const read=(fix,time,heading)=>model.combine([{id,heading,line:{}}],fix?[fix]:[],workday,time)[0];
  assert.equal(read(report(130,33,1000),1000,50).heading,50);
  assert.equal(read(null,1010,130).heading,50);
  const moving=read(report(130.001,33.001,1030),1030,180);
  assert.ok(moving.sample(1).heading>85);
  assert.equal(moving.sample(30).heading,0);
  assert.equal(read(null,1070,-110).heading,0);
  assert.equal(read(report(130.001,33.001,1071,27),1071,-110).heading,27);
});

test('短间隔 GPS 报告覆盖整轮取数，停站漂移不倒退，连续慢行可离站',()=>{
  const feed={patterns:[[0,[0,1]]],shapes:[[[130,33],[130.01,33]]],
    trips:[['X','svc',0,'test','terminal',[0,0,300,300]]]};
  const model=fleetContext.showaFleet(feed);
  function read(stamp,metres,now){
    const fix={tripId:'X',date:'20261203',lat:33,lon:130+metres/92732,stamp};
    return model.combine([],stamp?[fix]:[],workday,now)[0];
  }
  const metres=pos=>(pos.lon-130)*92732;
  read(1000,0,1000);
  const bus=read(1010,60,1030);
  for(const t of [0,10,20,29,30,40])assert.ok(Math.abs(metres(bus.sample(t))-Math.min(60,t*2))<1e-6);
  for(const [stamp,m] of [[1040,58],[1070,61],[1100,62]]){
    const at=read(stamp,m,stamp+20);
    assert.equal(at.stamp,stamp);
    assert.ok(Math.abs(metres(at)-60)<1e-6);
  }
  const departure=read(1130,65,1150);
  assert.ok(metres(departure.sample(15))>62);
  assert.ok(Math.abs(metres(departure.sample(30))-65)<1e-6);
});

test('提前收到后续定位时从显示车位续播，临近过期的迟报不加速追点',()=>{
  const feed={patterns:[[0,[0,1]]],shapes:[[[130,33],[130.01,33]]],
    trips:[['X','svc',0,'test','terminal',[0,0,300,300]]]};
  const model=fleetContext.showaFleet(feed);
  const bus=(stamp,m,t)=>model.combine([],stamp?[{tripId:'X',date:'20261203',lat:33,lon:130+m/92732,stamp}]:[],workday,t)[0];
  const metres=p=>(p.lon-130)*92732;
  bus(1000,0,1000);
  const first=bus(1060,120,1060);
  const next=bus(1090,180,1090);
  assert.ok(Math.abs(metres(next)-metres(first.sample(30)))<1e-6);
  assert.ok(metres(next.sample(1))>metres(next));
  const delayed=bus(1120,240,1239);
  assert.ok(metres(delayed.sample(1))-metres(delayed)<3);
  assert.equal(bus(null,0,1241),undefined);
});

test('GPS 报告间隔 60 秒时，后半程继续沿道路播放，抵达后原地等待',()=>{
  const feed={patterns:[[0,[0,1]]],shapes:[[[130,33],[130.002,33]]],
    trips:[['X','svc',0,'test','terminal',[0,0,300,300]]]};
  const model=fleetContext.showaFleet(feed);
  const fix=(lon,stamp)=>({tripId:'X',date:'20261203',lon,lat:33,stamp});
  model.combine([],[fix(130,1000)],workday,1000);
  const latest=fix(130.002,1060);
  const vehicle=model.combine([],[latest],workday,1060)[0];
  assert.ok(vehicle.sample(45).lon>vehicle.sample(30).lon);
  assert.ok(vehicle.sample(45).lon<latest.lon);
  assert.equal(model.combine([],[],workday,1105)[0].lon,vehicle.sample(45).lon);
  assert.equal(vehicle.sample(60).lon,latest.lon);
  assert.equal(model.combine([],[],workday,1121)[0].sample,undefined);
});

test('昭和 GPS 匹配真实班次，坐标只覆盖一次，过期或无关定位退回计划位置',()=>{
  const scheduled=fleet.vehicles(workday,423),bus=scheduled[0],epoch=1800000000;
  const fix={tripId:bus.tripId,date:'20261203',lon:130.22,lat:33.60,stamp:epoch-20};
  const combine=(list)=>fleet.combine(scheduled,list,workday,epoch);
  const live=combine([fix]);
  assert.equal(live.length,scheduled.length);
  assert.equal(live.find(b=>b.id===bus.id).lon,fix.lon);
  for(const bad of [{...fix,stamp:epoch-121},{...fix,tripId:'unknown'},{...fix,date:'20261208'}])
    assert.equal(fleetContext.showaFleet(officialFeed).combine(scheduled,[bad],workday,epoch).find(b=>b.id===bus.id).stamp,undefined);
  const read=(rows,seconds)=>fleet.combine(scheduled,rows,workday,epoch+seconds).find(b=>b.id===bus.id);
  for(const rows of [[],[{...fix,stamp:epoch-121}],[{...fix,tripId:'unknown'}]]){
    assert.equal(read(rows,30).stamp,fix.stamp);
    assert.equal(read(rows,30).lon,fix.lon);
  }
  assert.equal(read([],100).stamp,fix.stamp);
  assert.equal(read([],101),bus);
  assert.equal(read([{...fix,stamp:epoch+102}],102).stamp,epoch+102);
  assert.equal(fleet.combine([],[],[{iso:'2026-12-04',shift:0}],epoch+103).length,0);
});

test('West 3、4 合列时跨区也须确认楼栋，选择只在本次生效',()=>{
  const {ctx,point}=campusRoutes();
  Object.assign(ctx,{Student,classrooms:require('../data/classrooms.json'),buildings:ctx.features,
    map:{closePopup(){}},lang:'zh',busEsc:String,T:key=>key,showPendingRoute(){},clearRoute(){},
    setBarPart(_,html){ctx.card=html;}});
  const start=html.indexOf("function drawRoute(preference=");
  vm.runInContext('let routeFrom=null,routeTo=null,originPlace=null,destinationPlace=null;'+
    html.slice(html.indexOf('function doSetRoute('),html.indexOf('function showRouteDisclaimer('))+
    html.slice(html.indexOf('function routePlaceLabel('),html.indexOf('function routeOptions('))+
    html.slice(start,html.indexOf('  const r=routeBetween(routeFrom',start))+
    "throw Error('未选楼栋时不能生成路线');}",ctx);
  const westRoom=ctx.classrooms.findIndex(r=>r.code==='200' && r.source?.endsWith('/west34.html'));
  const idx=ctx.classrooms.findIndex(r=>r.code==='2304');
  const before=JSON.stringify(ctx.classrooms[westRoom]);
  ctx.doSetRoute('from',...point(165694554),idx);
  ctx.doSetRoute('to',...point(10019151272),westRoom);
  assert.match(ctx.card,/请先确认具体楼栋/);
  for(const building of [167423390,10019151272]){
    const chosen=ctx.resolveRoutePlace({westRoom,building});
    assert.equal(chosen.building,building);
    assert.equal(chosen.code,'200');
    assert.equal(chosen.westRoom,westRoom);
  }
  assert.equal(ctx.resolveRoutePlace({westRoom,building:165694554}),null);
  assert.equal(ctx.resolveRoutePlace({westRoom:idx,building:167423390}),null);
  assert.equal(JSON.stringify(ctx.classrooms[westRoom]),before);
});

test('教室室外终点使用估算入口或楼外步道，保留连廊索引与方向',()=>{
  const {ctx,point}=campusRoutes();
  ctx.buildings=ctx.features;
  vm.runInContext(html.slice(html.indexOf('function pointInPolygon('),html.indexOf('/* 名称解析')),ctx);
  const rooms=require('../data/classrooms.json');
  const ids=new Set([167423390,...rooms.map(r=>r.building)]);
  for(const building of ids){
    const a=ctx.streetApproach(point(building),{building,code:'110'});
    assert.ok(a?.point,building);
    assert.ok(!ctx.features.some(f=>ctx.pointInPolygon(a.point,f.geometry)),building);
    if(!a.door)assert.ok(ctx.nearestEdgePoint(...a.point).gap<.01);
  }
  const w1=rooms.find(r=>r.code==='C-512'),w2=rooms.find(r=>r.code==='305' && r.building===10019151271);
  const a=point(w1.building),b=point(w2.building);
  const go=ctx.routeBetween(a,b,'outside',w1,w2),back=ctx.routeBetween(b,a,'outside',w2,w1);
  assert.equal(go.approaches[0].door.id,'west1-east-entrance');
  assert.deepEqual(go.approaches[0].point,back.approaches[1].point);
  assert.ok(Math.abs(go.dist-back.dist)<.01);
  assert.deepEqual(Array.from(ctx.routeBetween(a,b,'bridge',w1,w2).bridges),['west12']);
  assert.equal(ctx.streetApproach(point(165694547),{building:165694547}).door.id,'center1-main-entrance');
  assert.equal(ctx.streetApproach(a,null),null);
  // 两栋楼附近只有同一个路网点时，不把不同教室报成“0 米”。
  const east=[770575334,770575332];
  const same=ctx.routeBetween(...east.map(point),'outside',...east.map(building=>({building,code:'101'})));
  assert.ok(same?.error || same?.dist>0);
});
