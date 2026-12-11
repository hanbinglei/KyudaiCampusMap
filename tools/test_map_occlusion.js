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
});
