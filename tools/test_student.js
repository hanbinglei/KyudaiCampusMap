// node --test tools/test_student.js
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const app=read('index.html');
const data=name=>JSON.parse(read('data/'+name));
function setup(){
  const context=vm.createContext({
    lang:'zh',classrooms:data('classrooms.json'),offices:data('offices.json').offices,
    facilities:data('facilities.json'),buildings:data('osm-buildings.geojson').features,
    pois:data('poi-points.json'),annotations:data('annotations-claude.json'),
    map:{getCenter:()=>({lng:130.1,lat:33.5})}, L:{latLng:(lat,lng)=>({lat,lng})},
    localStorage:{getItem(){return null;}},location:{href:'https://example.org/map/?test=1'},
    history:{replaceState(_,a,url){context.url=url;}},URL,
    clearTimeout(){},setTimeout(){},$:()=>({}),busEsc:String,T:k=>k,
    roomFloor:r=>r.floor,roomBuilding:r=>String(r.building),
    nameOf:f=>String(f.properties.id),poiName:f=>f.name_ja,facName:f=>f.name,
    routeFrom:null,routeTo:null,routePreference:'shorter',originPlace:null,destinationPlace:null,myPos:null,
    CampusAtlas:{camera:{active:false}},drawRoute(mode){context.routePreference=mode;},
    clearCategory(){},gotoResult(h){context.selected=h;}
  });
  const section=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
  const student=vm.runInContext(section('function resolveRoutePlace(','function showRouteDisclaimer(')+
    section('function centroidOf(','let classroomPlans =')+
    read('js/student.js')+';Student',context);
  return {context,student};
}
test('同一定位平移地图后不随视野改变，未定位时参照当前地图中心',()=>{
  const {context:c,student:s}=setup();
  assert.equal(s.origin().lng,130.1);
  c.myPos=[130.21,33.61];c.map.getCenter=()=>({lng:130.3,lat:33.7});
  assert.deepEqual(s.origin(),{lng:130.21,lat:33.61});
});
test('分享与恢复教室、地点、选定的 West 3/4 楼栋及双向路线，不传坐标',()=>{
  const {context:c,student:s}=setup();
  const i=c.classrooms.findIndex(r=>r.code==='2304');
  const room=s.placeKey(i),food=s.placeKey('w166556363');
  const restore=values=>s.restore(new URLSearchParams(values));
  for(const key of [room,food,s.placeKey({building:165694554}),s.placeKey({office:c.offices[0].id})]){
    restore({place:key});assert.equal(s.placeKey(c.selected.ref,c.selected.point),key);
  }
  const westRoom=c.classrooms.findIndex(r=>r.source?.endsWith('/west34.html'));
  for(const building of [167423390,10019151272]){
    restore({place:s.placeKey({westRoom,building})});
    assert.equal(c.selected.obj.building,building);
  }
  restore({from:room,to:food,via:'rain'});
  assert.equal(c.originPlace.code,'2304');assert.equal(c.destinationPlace.id,'w166556363');
  assert.equal(new URL(c.url).searchParams.get('via'),'rain');
  s.swap();s.sync();assert.equal(new URL(c.url).searchParams.get('from'),food);
  c.routeFrom=[130.222222,33.555555];s.begin('from','');s.sync();
  assert.equal(new URL(c.url).searchParams.get('place'),room);
  assert.doesNotMatch(c.url,/130\.222222|33\.555555|from=|test=/);
});
test('外部链接只接受已收录标识，不读任意坐标或执行用户输入',()=>{
  const {context:c,student:s}=setup();
  for(const key of ['r:bad','b:<img>','130.2,33.6','f:missing','p:0','r:'+('0'.repeat(256))]){
    s.restore(new URLSearchParams({place:key}));
    s.restore(new URLSearchParams({from:key,to:'b:165694554'}));
    assert.equal(c.selected,undefined);assert.equal(c.routeTo,null);
  }
});
test('十语言功能入口与离线文件保持一致',()=>{
  const {context:c,student:s}=setup();
  for(const lang of ['zh','ja','en','ko','hi','es','fr','vi','id','th']){
    c.lang=lang;
    for (const key of ['hub','course','time','classes','queries','share','rain','manual','saved','recent','me','map','miss','tip','fallback'])assert.ok(s.t(key),lang+key);
    assert.doesNotMatch(s.buttons('r:123'),/undefined|null/);
  }
  const offline=read('dist/kyudaimap-offline.html').replace(/\r\n/g,'\n');
  for(const script of ['student','dining','destination-bus'])assert.ok(offline.includes(read('js/'+script+'.js').replace(/\r\n/g,'\n')));
});
