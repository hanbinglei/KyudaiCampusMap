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
