// 使用产品的遮挡计算和伊都校区实际轮廓。模拟的 Path2D 仅用于记录裁切矩形。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'campus-atlas.js'), 'utf8');
const buildings = JSON.parse(fs.readFileSync(path.join(root, 'data/osm-buildings.geojson'), 'utf8')).features;
const context = vm.createContext({camera:{study:false},Path2D:class {rect(){}}});
for(const [start,end] of [['function wallPaintOrder','function wallFace'],['function facadeSection','function orderBuildings']]){
  const first=source.indexOf(start),last=source.indexOf(end,first);
  assert.ok(first>=0 && last>first);
  vm.runInContext(source.slice(first,last),context);
}

test('墙面临时轮廓在平地和坡地之间复用，不污染命中轮廓',()=>{
  const face=vm.runInNewContext(source.slice(source.indexOf('function wallFace'),source.indexOf('function hitsFacade'))+';wallFace');
  const args=[[0,9],[10,11],[0,2],[10,12],5],slope=[[2,3,.2],[8,9,.8]];
  const hit=face(...args,slope);
  const expected=[[0,4],[2,4.4],[8,9],[10,12],[10,6],[0,4]];
  const scratch=[];
  for(const points of [slope,null,slope]){
    assert.equal(face(...args,points,scratch),scratch);
    assert.deepEqual(JSON.parse(JSON.stringify(scratch)),points?expected:[expected[0],...expected.slice(-3)]);
  }
  face([8,8],...args.slice(1),null,scratch);
  assert.deepEqual(JSON.parse(JSON.stringify(hit)),expected);
});

test('树木旋转预览复用与排序隔离，移出再进入时刷新坐标并保持正式场景不变',()=>{
  const script=fs.readFileSync(path.join(root,'woodland.js'),'utf8');
  const point=(x,y)=>({x,y});
  const forest=vm.runInNewContext(script+';CampusWoodland',{
    ItoWoodland:[[8,8,40,8,1],[24,8,40,8,2]],ItoDEM:{x:0,y:0,w:64,h:64},
    ItoTerrain:{metres:32,datum:0,elevation:()=>0},L:{point},
    pixelBuilding:()=>({sprite:(angle,pitch)=>({angle,pitch,density:1,minX:0,minY:0})})
  });
  const camera={active:true,angle:45,pitch:.75},origin=point(0,0);
  const trees=forest.create({getZoom:()=>19,getPixelOrigin:()=>origin},{camera,project14:p=>p});
  const box={min:point(0,0),max:point(260,200)},pool=[];
  const render=()=>trees.visible(box,box,true,pool);
  const saved=trees.visible(box,box),reference=JSON.stringify(saved);
  const first=render();assert.equal(first.length,2);
  first.reverse();
  origin.x=100;camera.pitch=.4;
  const moved=render();
  assert.equal(moved.length,1);assert.equal(moved[0],first[1]);
  assert.equal(moved[0].layer.atlasItem.tree.x,96);
  assert.equal(moved[0].layer.atlasItem.tree.img.pitch,.4);
  origin.x=0;const back=render();
  assert.equal(back.length,2);assert.equal(back[1],first[0]);
  assert.equal(back[1].layer.atlasItem.tree.x,196);
  assert.equal(JSON.stringify(saved),reference);
});

test('相邻面只转换一次共用顶点，切换俯仰、缩放和透视后像素及命中不串帧',()=>{
  const script=fs.readFileSync(path.join(root,'pixel-building.js'),'utf8');
  const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
  const make=vm.runInNewContext(script+';pixelBuilding',{document:{createElement:()=>({getContext:()=>ctx})}});
  const a=[0,0,0],b=[8,0,0],c=[8,6,0],d=[0,6,0],e=[8,6,4],f=[0,6,4];
  const faces=[{points:[a,b,c,d],colour:0xa85533},{points:[d,c,e,f],colour:0x348059}];
  let converted=0;
  const model=make({faces,toMap:(x,y)=>{converted++;return [x,y];},pivot:[4,3]});
  assert.equal(converted,7); // 六个顶点和一个旋转中心
  const base=model.sprite(23,.65,false),snapshot=base.pixels.slice();
  const pos=snapshot.findIndex((value,i)=>i%4===3 && value===255)>>2;
  assert.ok(pos>=0);
  const point={x:pos%base.canvas.width,y:Math.floor(pos/base.canvas.width)};
  for(const args of [[185,.5,true],[135,.8,false,1.15,2],[340,.25,true]]){
    const image=model.sprite(...args);
    assert.ok(image.pixels.some((value,i)=>i%4===3 && value===255));
    assert.ok(model.hit({img:base,x:0,y:0,scale:1},point));
    assert.deepEqual(base.pixels,snapshot);
  }
  assert.deepEqual(model.sprite(23,.65,false).pixels,snapshot);
  assert.equal(converted,7);
});

test('斜向细长面、共边和深度遮挡逐像素符合未裁切的三角形参考计算',()=>{
  const script=fs.readFileSync(path.join(root,'pixel-building.js'),'utf8');
  const ctx={createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
  const make=vm.runInNewContext(script+';pixelBuilding',{document:{createElement:()=>({getContext:()=>ctx})}});
  const a=[-13.5,-4.5,1],b=[65.5,20.5,1],c=[-13.5,20.5,1],d=[65.5,-4.5,1];
  const faces=[
    {points:[a,b,c],colour:0xee1731},{points:[a,b,d],colour:0x20aaca},
    {points:[[-13.5,20.5,-2],[65.5,-4.5,5],[-12,21,3]],colour:0xaacc44},
    {points:[[7.0001,25,5],[7,-18,5],[43.8,.5,0]],colour:0x421293},
    {points:[[11,3,1],[12,3,1],[13,3,1]],colour:0xffffff}
  ];
  const model=make({faces,toMap:(x,y)=>[x,y],pivot:[0,0]});
  for(const scale of [1,3.5,1]){
    const img=model.sprite(0,1,false,1,scale);
    const {width,height}=img.canvas;
    const reference=new Uint8ClampedArray(width*height*4);
    const depth=new Float32Array(width*height).fill(-Infinity);
    for(const {points,colour} of faces){
      const [a,b,c]=points.map(([x,y,z])=>[x*scale,y*scale,z]);
      const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
      if(Math.abs(det)<.001)continue;
      for(let i=0;i<depth.length;i++){
        const x=img.minX+i%width+.5-a[0],y=img.minY+Math.floor(i/width)+.5-a[1];
        const u=(x*ey-y*ex)/det,v=(dx*y-dy*x)/det;
        if(u<0 || v<0 || u+v>1.00001)continue;
        const z=a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
        if(z<depth[i]-.00001)continue;
        depth[i]=z;
        reference.set([colour>>16,(colour>>8)&255,colour&255,255],i*4);
      }
    }
    assert.deepEqual(img.pixels,reference);
  }
});

test('底图投影与逐点取整一致，多环、平面模式及移出图层后保留原投影',()=>{
  const camera={active:true},crs={};
  class LatLng {constructor(x,y){this.x=x;this.y=y;}}
  let fallback=0;
  const original=function(points,rings,bounds){
    fallback++;
    if(points[0] instanceof LatLng)rings.push(points);
    else for(const ring of points)this._projectLatlngs(ring,rings,bounds);
  };
  const L={LatLng,Polyline:{prototype:{_projectLatlngs:original}},
    SVG:{extend:spec=>spec,prototype:{_initPath(){},_removePath(){}}}};
  const renderer=vm.runInNewContext(source.slice(source.indexOf('function projectGroundPath'),source.indexOf('const MapView='))+';GroundSVG',
    {L,camera,crs,projectGround:p=>({x:p.x,y:p.y})});
  const layer=Object.create(L.Polyline.prototype);
  layer._map={options:{crs},getZoom:()=>16,getPixelOrigin:()=>({x:5,y:6})};
  renderer._initPath(layer);
  const points=[[new LatLng(2.125,1.125),new LatLng(1.875,-1.125)],[new LatLng(0,.125)]];
  const rings=[],seen=[];
  layer._projectLatlngs(points,rings,{extend:p=>seen.push([p.x,p.y])});
  assert.deepEqual(seen,[[4,-1],[3,-10],[-5,-5]]);
  assert.equal(rings.length,2);
  assert.equal(fallback,1);
  camera.active=false;
  layer._projectLatlngs(points[0],rings);
  assert.equal(fallback,2);
  renderer._removePath(layer);
  assert.equal(layer._projectLatlngs,original);
});

test('底图在视角重置期间只投影一次，普通平移和独立缩放仍更新',()=>{
  let resets=0,zooms=0,updates=0;
  const svg={extend:spec=>spec,prototype:{
    getEvents(){return {zoomend:this._onZoomEnd,viewreset:this._reset};},
    _onZoomEnd(){zooms++;},_reset(){this._updatePaths();resets++;}
  }};
  const renderer=vm.runInNewContext(source.slice(source.indexOf('const GroundSVG='),source.indexOf('const MapView='))+';GroundSVG',{L:{SVG:svg}});
  renderer._layers={road:{options:{},_update(){updates++;}}};
  const events=renderer.getEvents();
  events.viewprereset.call(renderer);
  events.zoomend.call(renderer);
  renderer._updatePaths();
  events.viewreset.call(renderer);
  assert.deepEqual([resets,zooms,updates],[1,0,0]);
  renderer._updatePaths();
  events.zoomend.call(renderer);
  assert.deepEqual([resets,zooms,updates],[1,1,1]);
});

test('底图仅复用裁切结果仍有效的路径，线宽边缘和重新投影必须更新',()=>{
  let writes=0,updates=0;
  const svg={extend:spec=>spec,prototype:{
    _updatePoly(layer){this._setPath(layer,layer.d);},
    _setPath(layer,d){layer._path.d=d;writes++;}
  }};
  const renderer=vm.runInNewContext(source.slice(source.indexOf('const GroundSVG='),source.indexOf('const MapView='))+';GroundSVG',{L:{SVG:svg}});
  const box=(left,right)=>({min:{x:left,y:0},max:{x:right,y:10},
    contains(b){return left<=b.min.x && b.max.x<=right && b.min.y>=0 && b.max.y<=10;}});
  const layer={_pxBounds:box(10,20),_rings:[],_parts:[[]],options:{weight:3,smoothFactor:1},
    d:'M10 1L20 1',_path:{getAttribute(){return this.d;}},
    _update(){updates++;this._parts=this.d==='M0 0'?[]:[[]];renderer._updatePoly(this,false);}};
  renderer._layers={road:layer};
  const paint=(left,right)=>{renderer._bounds=box(left,right);renderer._updatePaths();};
  paint(0,30);paint(1,31);
  assert.equal(updates,1);assert.equal(writes,1);
  layer._rings=[];
  paint(1,31);
  layer.options.smoothFactor=2;
  paint(1,31);
  assert.equal(updates,3);assert.equal(writes,1);
  layer.d='M0 0';
  paint(40,70);paint(45,75);
  assert.equal(updates,4);assert.equal(writes,2);
  paint(23,53);
  assert.equal(updates,5);
  layer.options.noClip=true;
  layer.d='M12 2L18 2';
  paint(1,31);
  assert.equal(updates,6);assert.equal(writes,3);
});

test('地图拖动后的 click 跳过建筑拾取，新按下、正常单击和双击仍交给 Leaflet',()=>{
  const calls=[];
  const L={Canvas:{prototype:{_onClick(event){calls.push(event.type);}}}};
  const first=source.indexOf('  _onClick(event){'),end=source.indexOf('  _update(){',first);
  const renderer=vm.runInNewContext('({'+source.slice(first,end)+'})',{L});
  let dragged=true;
  renderer._map={_draggableMoved:()=>dragged};
  renderer._onClick({type:'click'});
  assert.deepEqual(calls,[]);
  renderer._onClick({type:'mousedown'});
  dragged=false;
  for(const type of ['mouseup','click','dblclick','contextmenu'])renderer._onClick({type});
  assert.deepEqual(calls,['mousedown','mouseup','click','dblclick','contextmenu']);
});

test('屋顶标签复用同一投影的遮挡检测，并随裁切、前楼和相邻文字更新',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const point=(x,y)=>({x,y,equals(p){return x===p.x && y===p.y;}});
  const bounds=([x,y],[u,v])=>({min:point(x,y),max:point(u,v),intersects(b){
    return x<=b.max.x && u>=b.min.x && y<=b.max.y && v>=b.min.y;
  }});
  const ctx=vm.createContext({L:{point,bounds},CampusAtlas:{contains:()=>true}});
  vm.runInContext(html.slice(html.indexOf('const roofLayouts='),html.indexOf('function placeBuildingLabels()')),ctx);
  const layer={atlasItem:{box:{x0:0,x1:80,y0:10,y1:40},h:10,holes:[]}};
  const extent=bounds([-20,-20],[100,60]),p=point(40,15);
  let samples=0;
  const front={_pxBounds:extent,atlasItem:{jointMask:null},_containsPoint(){
    samples++;return !this.atlasItem.jointMask;
  }};
  const anchor=(layers,occupied=[])=>ctx.visibleRoofAnchor(layer,layers,20,occupied,p);
  assert.equal(anchor([front]),null);
  const first=samples;
  assert.ok(first>0);
  assert.equal(anchor([front]),null);
  assert.equal(samples,first);
  assert.equal(anchor([]).p,p);
  front.atlasItem.jointMask={};
  assert.equal(anchor([front]).p,p);
  assert.ok(samples>first);
  assert.equal(anchor([front],[extent]),null);
  front.atlasItem={jointMask:null};
  assert.equal(anchor([front]),null);
});

test('新场景完成绘制的首帧排楼名，待绘制和未更新的场景延后一帧',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const source=html.slice(html.indexOf('function updateLabels()'),html.indexOf('const roofLayouts='));
  const previous={};
  for(const [renderer,expected] of [
    [{_sceneKey:'ready',_scene:{}},1],
    [{_sceneKey:'ready',_scene:previous},2],
    [{_sceneKey:'pending',_scene:{},_redrawRequest:7},2],
    [{_sceneKey:'pending',_scene:{},_postponeUpdatePaths:true},2],
    [{_sceneKey:null},2]
  ]){
    let callback,frames=0,calls=0;
    const ctx={buildingRenderer:renderer,labelScene:previous,labelFrame:0,cancelAnimationFrame(){},
      requestAnimationFrame(fn){callback=fn;return 1;},placeBuildingLabels(){calls++;}};
    vm.runInNewContext(source+';updateLabels()',ctx);
    while(callback && frames<3){const run=callback;callback=null;frames++;run();}
    assert.equal(calls,1);assert.equal(frames,expected);
  }
});

test('屋顶标签在窄墙和亚像素边界上保留相同的遮挡采样点',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const point=(x,y)=>({x,y});
  const sample=vm.runInNewContext(html.slice(html.indexOf('function labelBlockedBy('),html.indexOf('function visibleRoofAnchor('))+'\nlabelBlockedBy',{L:{point}});
  const rect={min:point(-10.25,0),max:point(10.25,14)},center=point(0,7);
  for(const [left,right,bottom,top] of [[-6.25,-6.25,2,2],[-6.24,-2.26,0,14],[-20,.1,7,12],[-20,20,3,6],[9.75,11,12,16]]){
    const seen=[];
    const layer={_pxBounds:{min:point(left,bottom),max:point(right,top)},_containsPoint(p){seen.push([p.x,p.y]);return false;}};
    sample(layer,rect,center);
    const expected=[];
    for(let x=rect.min.x;x<=rect.max.x;x+=4)for(const y of [7,2,12]){
      if(x>=left && x<=right && y>=bottom && y<=top)expected.push([x,y]);
    }
    assert.deepEqual(seen.sort(),expected.sort());
  }
});

test('西2至4号馆的凹形外墙每旋转五度都从后向前绘制',()=>{
  let overlaps=0;
  for(const id of [10019151271,167423390,10019151272]){
    const feature=buildings.find(f=>Number(f.properties.id)===id);
    const footprint=feature.geometry.coordinates[0];
    for(let degrees=0;degrees<360;degrees+=5){
      const t=degrees*Math.PI/180;
      const ring=footprint.map(([lon,lat])=>{
        const x=(lon-footprint[0][0])*92732,y=(footprint[0][1]-lat)*111320;
        return [x*Math.cos(t)-y*Math.sin(t),.66*(x*Math.sin(t)+y*Math.cos(t))];
      });
      let area=0;
      for(let i=0,j=ring.length-1;i<ring.length;j=i++)area+=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1];
      const sign=-Math.sign(area);
      const edge=i=>[ring[(i+ring.length-1)%ring.length],ring[i]];
      const visible=ring.map((_,i)=>i).filter(i=>{const [p,q]=edge(i);return (q[0]-p[0])*sign>0});
      const order=context.wallPaintOrder(ring,sign);
      assert.deepEqual(new Set(Array.from(order)),new Set(visible));
      const at=([p,q],x)=>p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0]);
      for(let i=0;i<order.length;i++)for(let j=i+1;j<order.length;j++){
        const a=edge(order[i]),b=edge(order[j]);
        const left=Math.max(Math.min(a[0][0],a[1][0]),Math.min(b[0][0],b[1][0]));
        const right=Math.min(Math.max(a[0][0],a[1][0]),Math.max(b[0][0],b[1][0]));
        if(right-left<.01)continue;
        const x=(left+right)/2;
        assert.ok(at(a,x)<=at(b,x)+1e-6,id+' @ '+degrees);
        overlaps++;
      }
    }
  }
  assert.ok(overlaps>1000);
});

test('水平、垂直与斜向平移只补画新露出的区域',()=>{
  const code=source.slice(source.indexOf('function exposedRegions('),source.indexOf('function building('));
  const regions=vm.runInNewContext(code+';exposedRegions');
  const box=(x,y)=>({min:{x,y},max:{x:x+12,y:y+10}});
  const old=box(0,0);
  for(const [x,y] of [[0,0],[3,0],[0,-3],[-4,3],[10,-8],[12,10],[20,0]]){
    const strips=regions(box(x,y),old);
    for(let px=x+.5;px<x+12;px++)for(let py=y+.5;py<y+10;py++){
      const painted=strips.filter(r=>px>r.left&&px<r.right&&py>r.top&&py<r.bottom).length;
      assert.equal(painted,Number(px<0||px>12||py<0||py>10));
    }
  }
});

test('相邻楼的接缝随横坐标改变遮挡，离开视野后清除旧裁切',()=>{
  function item(id,frontLeft,frontRight){
    const ring=[[0,0],[12,0],[12,frontRight],[0,frontLeft]];
    const box={x0:0,x1:12,y0:0,y1:Math.max(frontLeft,frontRight)};
    return {b:{i:id},ring,ground:ring,holes:[],box,sign:-1,h:8,depth:box.y1};
  }
  const a=item('167423390',18,4),b=item('10019151271',4,18);
  const layers=[a,b].map(atlasItem=>({layer:{atlasItem}}));
  context.westJointMask(layers,{min:{x:0,y:-8},max:{x:12,y:18}});
  const cut=(x,y)=>b.jointMask.columns.get(x)?.some(([top,bottom])=>y>=top && y<bottom)||false;
  assert.equal(cut(4,6),true);
  assert.equal(cut(8,6),false);
  context.westJointMask(layers.slice(1),{});
  assert.equal(b.jointMask,null);

  const full={min:{x:-2,y:-9},max:{x:16,y:20}};
  context.westJointMask(layers,{min:{x:2,y:0},max:{x:6,y:9}},true);
  assert.equal(b.westJoint,undefined);
  context.westJointMask(layers,full,true);
  const mask=b.jointMask;
  assert.ok(mask.columns.size>0);
  context.westJointMask(layers,{min:{x:4,y:2},max:{x:9,y:11}},true);
  assert.equal(b.jointMask.columns.get(4),mask.columns.get(4));
  assert.ok([...b.jointMask.columns.keys()].every(x=>x>=4 && x<9));
  context.westJointMask(layers.slice(1),{},true);
  assert.equal(b.jointMask,null);
  layers[0].layer.atlasItem=item('167423390',4,18);
  context.westJointMask(layers,full,true);
  assert.notEqual(b.jointMask,mask);
});

test('连续窗格按墙面合并，保留每层窗高和相邻立面的相位',()=>{
  const wall=vm.runInNewContext(source.slice(source.indexOf('function wall('),source.indexOf('function roofPath('))+';wall');
  for(const [motif,ratio,depth] of [['grid',.77,.68],['windows',.54,.47],['ribbon',.95,.51],['clinic',.30,.47]]){
    const cells=[];
    let fills=0;
    const ctx={transform(){},beginPath(){},rect(...args){cells.push(args);},fill(){fills++;}};
    wall(ctx,[0,0],[24,0],12,[],{motif,rows:3,accent:'#456'},3,24,true);
    assert.equal(fills,1);
    assert.equal(cells.length,18);
    for(const [i,[x,y,w,h]] of cells.entries()){
      assert.ok(Math.abs(x-(Math.floor(i/3)*5-3+2.5*(1-ratio)))<1e-6);
      assert.ok(Math.abs(y-((i%3)+.17)*4)<1e-6);
      assert.ok(Math.abs(w-5*ratio)<1e-6 && Math.abs(h-4*depth)<1e-6);
    }
  }
});

test('直墙绘制与坡脚轮廓路径一致，两个朝向都保留接地高度、阴影色和屋顶描边',()=>{
  const render=vm.runInNewContext(source.slice(source.indexOf('const styles ='),source.indexOf('const base=L.CRS'))+';building',
    {CampusFacades:{}});
  const ring=[[1,5],[16,11],[32,4],[15,0]],ground=[[1,3],[16,15],[32,-5],[15,1]];
  function paint(sign,regions){
    const operations=[];
    const ctx={beginPath(){},moveTo(x,y){operations.push([x,y]);},lineTo(x,y){operations.push([x,y]);},
      closePath(){},stroke(){operations.push(this.strokeStyle);},fill(){operations.push(this.fillStyle);}};
    render(ctx,{b:{x:true},ring,ground,h:7,sign,holes:[],axis:[1,0],width:31},false,null,null,.6,regions);
    return operations;
  }
  for(const sign of [1,-1]){
    const actual=paint(sign,null);
    assert.deepEqual(actual,paint(sign,[{left:-50,top:-50,right:50,bottom:50}]));
    assert.equal(actual.length,16);
  }
});

test('相同视角的旋转预览和正式画面共用树木密度和树冠',()=>{
  const script=fs.readFileSync(path.join(root,'woodland.js'),'utf8');
  const point=(x,y)=>({x,y});
  const forest=vm.runInNewContext(script+';CampusWoodland',{
    ItoWoodland:Array.from({length:16},(_,i)=>[i,8,40,8,i%6]),ItoDEM:{x:0,y:0,w:64,h:64},
    ItoTerrain:{metres:32,datum:0,elevation:()=>0},L:{point},
    pixelBuilding:()=>({sprite:(angle,pitch)=>({angle,pitch,density:1,minX:0,minY:0})})
  });
  const camera={active:true,angle:42,pitch:.66};
  for(const [z,count] of [[16,2],[17,8],[18,16],[19,16]]){
    const trees=forest.create({getZoom:()=>z,getPixelOrigin:()=>point(0,0)},{camera,project14:p=>p});
    for(const width of [390,1600]){
      const box={min:point(0,0),max:point(width,840)};
      const preview=trees.visible(box,box,true,[]),final=trees.visible(box,box);
      assert.equal(preview.length,count);
      assert.deepEqual(preview,final);
      assert.equal(preview[0].layer.atlasItem.tree.img,final[0].layer.atlasItem.tree.img);
    }
  }
});

test('平移只补绘即将露边的图层，跳过视角重置和预览',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const fn=html.slice(html.indexOf('function refreshPanBuffers('),html.indexOf("map.on('move',refreshPanBuffers)"));
  let x=0,active=false;
  const map={getContainer:()=>({classList:{contains:()=>active}}),getSize:()=>100,
    containerPointToLayerPoint:()=>({add:n=>x+n})};
  const L={bounds:(_,max)=>({pad:k=>max+100*k})};
  const layer=end=>({_map:map,_bounds:{contains:max=>max<=end},updates:0,_update(){this.updates++;}});
  const mask=layer(125),renderer=layer(120);
  map._paneRenderers={campusBoundary:mask};
  const refresh=vm.runInNewContext(fn+';refreshPanBuffers',{map,L,buildingRenderer:renderer,window:{}});
  x=30;refresh();active=true;x=10;refresh();
  assert.deepEqual([renderer.updates,mask.updates],[0,0]);
  x=20;refresh();assert.deepEqual([renderer.updates,mask.updates],[1,0]);
  renderer.previewing=true;mask._resetting=true;x=28;refresh();
  assert.deepEqual([renderer.updates,mask.updates],[1,0]);
  mask._resetting=false;refresh();assert.deepEqual([renderer.updates,mask.updates],[1,1]);
});

test('偏心旋转须核对所有四角和地形、遮罩两种覆盖范围',()=>{
  const camera=fs.readFileSync(path.join(root,'map-camera.js'),'utf8');
  const fn=camera.slice(camera.indexOf('  function groundCovers('),camera.indexOf('  function paint('));
  const points=[];
  const L={Bounds:class {extend(p){points.push(p);}}};
  let ground=true;
  const map={_paneRenderers:{campusBoundary:{_bounds:{contains:()=>points.every(([x])=>x>=-20)}}}};
  const covers=vm.runInNewContext(fn+';groundCovers',{map,L,ItoTerrain:{covers:()=>ground},
    DOMPoint:class {constructor(x,y){this.x=x;this.y=y;}}});
  const view={offset:{x:5,y:0},inverse:{transformPoint:({x,y})=>({x:x-y*.25,y})}};
  assert.equal(covers(view,{x:100,y:100}),false);
  assert.equal(points.length,4);
  points.length=0;view.offset.x=-10;
  assert.equal(covers(view,{x:100,y:100}),true);
  ground=false;assert.equal(covers(view,{x:100,y:100}),false);
});
