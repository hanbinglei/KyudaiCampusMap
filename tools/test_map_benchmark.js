const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=html.slice(html.indexOf('function benchmarkMotion('),html.indexOf('function fitCampusView('));

function record(kind){
  const labels={rotate:'旋转',pan:'平移',zoom:'缩放',still:'地图静止'};
  const mode={value:kind,selectedOptions:[{textContent:labels[kind]}]},button={},output={};
  const panel={style:{},querySelector:s=>({select:mode,button,output})[s]};
  let view={x:0,y:0,zoom:18,angle:359,pitch:.66,active:true,preview:false};
  let callback=null;
  const context=vm.createContext({map:{getCenter:()=>[0,0]},cameraControls:{displayedView:()=>view},
    performance:{now:()=>0},busMarkers:new Map(),requestAnimationFrame:fn=>{callback=fn;return 1;},
    cancelAnimationFrame:()=>{callback=null;},document:{createElement:()=>panel,body:{appendChild(){}},
      addEventListener(){},removeEventListener(){}}});
  vm.runInContext(code+';mountFrameBenchmark(400);',context);
  button.onclick();
  return {frame(time,change={}){view={...view,...change};callback(time);},output};
}

test('未旋转时不给旋转成绩，实际平移会使静置样本失效',()=>{
  const rotate=record('rotate');
  rotate.frame(15);rotate.frame(6000,{x:40});
  assert.match(rotate.output.textContent,/未检测到旋转/);
  const still=record('still');
  still.frame(20);still.frame(40,{x:1});
  assert.match(still.output.textContent,/重新记录静置/);
});

test('静置测试对照预计车位与屏幕车标，剔除停站和视口外的位移',()=>{
  let x=10,lon=0;
  const rect=()=>({x,y:10,left:x,right:x+8,top:10,bottom:18});
  const marker={_bus:{},_sampleClock:0,getElement:()=>({getBoundingClientRect:rect})};
  const meter=vm.runInNewContext(code+';benchmarkVehicleMotion()',{
    busMarkers:new Map([['trip',marker]]),vehiclePosition:(_,t)=>({lat:0,lon:lon+t}),
    map:{getContainer:()=>({getBoundingClientRect:()=>({left:0,top:0,right:100,bottom:100})}),
      project:([,x])=>({x,y:0,distanceTo:p=>Math.abs(x-p.x)})}
  });
  meter.sample(0);lon=1;meter.sample(16);x=12;lon=2;meter.sample(32);
  meter.sample(48);x=200;lon=3;meter.sample(64);
  assert.match(meter.result(),/行驶采样 2 次，车标位置重复 1 次，最大相邻位移 2.00 px，最大单帧位移偏差 1.02 px/);
});

test('缩小预览覆盖偏心锚点四边，移动出缓存后才重绘',()=>{
  const camera=fs.readFileSync(path.join(__dirname,'../map-camera.js'),'utf8');
  const frame=vm.runInNewContext(camera.slice(0,camera.indexOf('function installMapCamera('))+';zoomPreviewFrame');
  const point=(x,y)=>({x,y,divideBy:k=>point(x/k,y/k),ceil:()=>point(Math.ceil(x),Math.ceil(y)),
    add:p=>point(x+p.x,y+p.y),subtract:p=>point(x-p.x,y-p.y)});
  for(const size of [point(1200,800),point(393,852)]){
    const p=point(size.x*.83,size.y*.21);
    const normal=frame(null,p,size,1.2);
    assert.equal(normal.size,size);
    const padded=frame(normal,p,size,.99);
    assert.notEqual(normal,padded);
    for(const k of [.98,.92,.85,1,1.4]){
      assert.equal(frame(padded,p,size,k),padded);
      for(const axis of ['x','y']){
        const start=p[axis]-k*padded.screen[axis];
        assert.ok(start<=0 && start+k*padded.size[axis]>=size[axis]-1e-8);
      }
    }
    assert.equal(frame(padded,p.add(point(3,4)),size,.95),padded);
    assert.notEqual(frame(padded,p.add(point(20,20)),size,.85),padded);
    assert.notEqual(frame(padded,p,size.add(point(0,200)),.9),padded);
  }
});

test('3D 滚轮以指针位移累计，正反半级对称吸附并遵守缩放边界',()=>{
  const camera=fs.readFileSync(path.join(__dirname,'../map-camera.js'),'utf8');
  const wheel=camera.slice(camera.indexOf('  function wheelFrame('),camera.indexOf("  root.addEventListener('pointerdown'",camera.indexOf('  function wheelFrame(')));
  function zoom(start,deltas,deltaMode=0){
    let time=0,z=start,handle,frame;
    const ctx={root:{addEventListener:(_,fn)=>{handle=fn;}},gesture:null,
      map:{scrollWheelZoom:{enabled:()=>true},getZoom:()=>z,getMinZoom:()=>14,getMaxZoom:()=>19},
      enabled:()=>true,useEvent(){},point:()=>({}),paint(){},
      begin(){ctx.gesture={kind:'wheel',startZoom:z,z};},
      finish(){z=Math.round(ctx.gesture.z);ctx.gesture=null;},
      clamp:(n,min,max)=>Math.max(min,Math.min(max,n)),performance:{now:()=>time},
      requestAnimationFrame:fn=>{frame=fn;return 1;},
      L:{DomEvent:{getWheelDelta:e=>e.deltaMode===1?-20*e.deltaY:-60*e.deltaY}}
    };
    vm.runInNewContext(wheel,ctx);
    for(const deltaY of deltas){
      handle({target:{closest:()=>null},deltaMode,deltaY});
      time+=16;if(frame)frame(time);
    }
    for(let i=0;i<100&&ctx.gesture;i++){time+=16;frame(time);}
    assert.equal(ctx.gesture,null);
    return z;
  }
  for(const delta of [50,100]){
    assert.equal(zoom(18,[delta]),17);
    assert.equal(zoom(18,[-delta]),19);
  }
  assert.equal(zoom(18,[8]),18);
  assert.equal(zoom(18,[20,20,20,20]),17);
  assert.equal(zoom(18,[50,-50]),18);
  assert.equal(zoom(18,[3],1),17);
  assert.equal(zoom(18,[-1],2),19);
  assert.equal(zoom(19,[-100]),19);
  assert.equal(zoom(14,[100]),14);
});

test('角度跨过正北使用短弧，保留操作中长帧而剔除两端等待',()=>{
  const run=record('rotate');
  run.frame(100);run.frame(2000);run.frame(2016,{angle:1});
  run.frame(2116,{angle:3});run.frame(2132);run.frame(8016);
  assert.match(run.output.textContent,/采样 0\.13 秒/);
  assert.match(run.output.textContent,/累计 4\.0°/);
  assert.match(run.output.textContent,/P95 100\.0 ms/);
  assert.match(run.output.textContent,/超过 50 ms 1 帧/);
});

test('预览切换到正式投影时的像素偏移不作为平移',()=>{
  const run=record('pan');
  run.frame(20);run.frame(50,{preview:true,x:2});run.frame(80,{preview:false,x:0});
  run.frame(6000);
  assert.match(run.output.textContent,/未检测到平移/);
});

test('回放沿正式 GTFS 班次跨过秒更新，重播复位，结束只移除回放车',()=>{
  const feed=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/showa-trips.json'),'utf8'));
  let now=0,removed=0;
  const live={},markers=new Map([['live',live]]);
  const ctx=vm.createContext({feed,performance:{now:()=>now},studyView:null,busMarkers:markers,
    roadHeading:()=>0,map:{setView(){}},busLayer:{removeLayer:m=>{assert.notEqual(m,live);removed++;}},
    busRender(){const b=vm.runInContext('readReplayBus(performance.now())',ctx);markers.set(b.id,b);}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../showa-fleet.js'),'utf8')+
    ';const officialShowa=showaFleet(feed);'+code,ctx);
  const first=ctx.startBenchmarkReplay();assert.equal(first.tripId,'3_平日_07時03分_系統32430');
  now=1250;const next=vm.runInContext('readReplayBus(performance.now())',ctx);
  assert.equal(next.lon,first.sample(1.25).lon);assert.equal(next.sample(.5).lat,first.sample(1.75).lat);
  assert.notEqual(next.lon,first.lon);
  ctx.stopBenchmarkReplay();assert.deepEqual([...markers.values()],[live]);
  assert.equal(vm.runInContext('readReplayBus',ctx),null);
  now=8000;const repeat=ctx.startBenchmarkReplay();assert.equal(repeat.lon,first.lon);assert.equal(repeat.lat,first.lat);
  ctx.stopBenchmarkReplay();assert.equal(removed,2);
});
