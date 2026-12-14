const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const raw=JSON.parse(read('data/osm-buildings.geojson')).features;
const byId=id=>raw.find(f=>f.properties.id===id);
const {shapes,facades}=vm.runInNewContext(['campus-levels.js','facade-survey.js','survey-shapes.js']
  .map(read).join('\n')+'\n;({shapes:SurveyShapes,facades:CampusFacades})');

test('AG11 和停车楼保留原始要素和 ID，只在显示数据中校正轮廓',()=>{
  assert.equal(raw.filter(f=>f!==shapes.apply(f)).length,2);
  for(const [id,count,area] of [[772333505,6,793],[100012599,10,3630]]){
    const f=byId(id),original=JSON.stringify(f),copy=shapes.apply(f);
    assert.equal(copy.properties,f.properties);
    assert.equal(JSON.stringify(f),original);
    const ring=copy.geometry.coordinates[0];
    assert.equal(ring.length,count+1);
    assert.deepEqual(ring[0],ring[count]);
    const [x,y]=ring[0];
    const metres=Math.abs(ring.slice(1).reduce((s,[u,v],i)=>s+(u-x)*(ring[i][1]-y)-(v-y)*(ring[i][0]-x),0))*92800*111000/2;
    assert.ok(Math.abs(metres-area)<1);
  }
});

test('文化馆以校方平屋和公布高度为准，迎宾馆保留三层',()=>{
  assert.equal(facades[900410844].school.above,1);
  assert.equal(facades[900410844].rows,1);
  assert.equal(facades[900410844].height,6.95);
  assert.equal(facades[165699327].school.above,3);
});

test('逐栋模型的顶面、露天光庭和转角窗可独立投影',()=>{
  const point=(x,y)=>({x,y});
  const L={CRS:{EPSG3857:{latLngToPoint:({lng,lat})=>point(lng*92800,-lat*111000),
    pointToLatLng:({x,y})=>({lng:x/92800,lat:-y/111000})}},bounds(pts){
      const axis=k=>pts.map(p=>p[k]??p[k==='x'?0:1]);
      const span=k=>Math.max(...axis(k))-Math.min(...axis(k));
      const mid=k=>Math.min(...axis(k))+span(k)/2;
      return {getCenter:()=>point(mid('x'),mid('y')),getSize:()=>point(span('x'),span('y'))};
    }};
  const survey=vm.runInNewContext(read('pixel-building.js')+'\n'+read('survey-shapes.js')+';SurveyShapes',
    {L,ItoTerrain:{metres:1,elevation:()=>0},document:{createElement:()=>({getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}
    })})}});
  for(const id of [165699327,900410844,772304631,100012599]){
    const ring=survey.apply(byId(id)).geometry.coordinates[0].slice(0,-1);
    const model=survey.get(String(id),ring.map(([lng,lat])=>({lng,lat})),0,facades[id].height);
    for(const angle of [0,90,180,270]){
      const img=model.sprite(angle,.6,false);
      assert.ok(img.canvas.width>50 && img.canvas.height>35);
      assert.ok(img.pixels.some((v,i)=>i%4===3&&v));
      assert.equal(model.hit({img,x:0,y:0,scale:1},{x:-1,y:0}),false);
    }
    if(id===165699327){
      const img=model.sprite(0,1,false);
      const pixel=(x,y)=>(Math.round(y*img.density-img.minY)*img.canvas.width+Math.round(x*img.density-img.minX))*4;
      // 像素按地图东、南方向取样。楼体相对正北偏转约 19°。
      const index=pixel(-1,-3);
      assert.deepEqual(Array.from(img.pixels.slice(index,index+4)),[191,183,159,255]);
      assert.notEqual(img.pixels[pixel(7,-4)],191);
    }
  }
});
