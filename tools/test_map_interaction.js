const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const {test}=require('node:test');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function functions(start,end){
  const i=html.indexOf('function '+start+'('), j=html.indexOf('function '+end+'(',i);
  assert.ok(i>=0 && j>i);
  return html.slice(i,j);
}

test('小屏公交卡和教室卡为关闭按钮、导航和底部工具栏留位',()=>{
  const box=vm.runInNewContext(functions('popupBounds','roomPopupArea')+';popupBounds');
  for(const width of [320,360,390,480,481,540,1280]){
    for(const max of [290,300,356]){
      const b=box({x:width,y:640},110,125,max);
      assert.ok(b.maxWidth<=max);
      assert.ok(b.autoPanPaddingTopLeft[0]+b.maxWidth+35+b.autoPanPaddingBottomRight[0]<=width);
      assert.equal(b.maxHeight+62+110+125+32,640);
      if(width<=480)assert.ok(box({x:width,y:640},110,0,max).autoPanPaddingBottomRight[1]>=112);
    }
  }
  assert.equal(box({x:844,y:390},116,120).maxHeight,180);
});

test('楼层栏合并两种图纸，地下层优先，不补不存在的楼层',()=>{
  const {planLevels,floorViewRoom}=vm.runInNewContext(functions('planLevels','showFloorDialog')+';({planLevels,floorViewRoom})');
  const plans=JSON.parse(fs.readFileSync(path.join(__dirname,'..','data','classroom-plans.json'),'utf8'));
  assert.deepEqual([...planLevels(plans[166554943])],['B','1','2','3']);
  assert.deepEqual([...planLevels(plans[10012235450])],['2','3','4','5','6']);
  assert.deepEqual([...planLevels(plans[10012235222])],['1','2','3','4','6','8']);
  const target={building:165694554,floor:'3',code:'2304'};
  const two=floorViewRoom(target,'2');
  assert.deepEqual({...two},{building:target.building,floor:'2',code:''});
  assert.equal(floorViewRoom(target,'3'),target);
});

test('路线返程交换坐标与楼层身份，保留用户所选走法并取消旧请求',()=>{
  const a={code:'2304',floor:'3'},b={id:'canteen',floor:'1'};
  const ctx=vm.createContext({Student:{swap(){}},originPlace:a,destinationPlace:b,routeFrom:[3,2],routeTo:[7,5],
    routeRevision:10,pendingRouteView:{},routePreference:'outside',map:{closePopup(){}},
    $:()=>({querySelector:()=>null}),drawRoute(mode){ctx.mode=mode;}});
  vm.runInContext(functions('reverseRoute','routeFrame')+';reverseRoute()',ctx);
  assert.equal(ctx.mode,'outside');
  assert.deepEqual(ctx.routeFrom,[7,5]);assert.deepEqual(ctx.routeTo,[3,2]);
  assert.equal(ctx.originPlace,b);assert.equal(ctx.destinationPlace,a);
  assert.equal(ctx.routeRevision,11);assert.equal(ctx.pendingRouteView,null);
  ctx.reverseRoute();
  assert.equal(ctx.originPlace,a);assert.equal(ctx.destinationPlace,b);
  ctx.routeTo=null;ctx.reverseRoute();assert.equal(ctx.routeRevision,12);
});
test('全程取景预留图钉和工具栏空间，横屏避开侧栏',()=>{
  const frame=vm.runInNewContext(functions('routeFrame','fitWalkingRoute')+';routeFrame');
  const portrait=frame({x:390,y:844},102,280);
  assert.equal(portrait.x,195);
  assert.ok(portrait.y-portrait.height/2>=102+24);
  assert.ok(portrait.y+portrait.height/2<844-280);
  const landscape=frame({x:844,y:390},130,0,380);
  assert.ok(landscape.x+landscape.width/2<844-380);
  assert.ok(landscape.height>=150);
});
