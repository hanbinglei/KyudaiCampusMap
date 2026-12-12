// 林缘取自航片。中心点表示一团可辨树冠，树形与高度为导览示意。
const CampusWoodland=(()=>{
  function crownModel(variant){
    const faces=[],tau=Math.PI*2;
    const quad=(points,colour)=>faces.push({points,colour});
    const trunk=[[-.24,-.20],[.22,-.20],[.27,.18],[-.19,.23]];
    trunk.forEach((a,i)=>{
      const b=trunk[(i+1)%4];
      quad([[...a,0],[...b,0],[...b,3.4],[...a,3.4]],i%2?0x746f55:0x867e61);
    });
    const bands=[[1.9,.32],[3.1,.83],[5.1,1],[6.7,.77],[7.6,.37]];
    const phase=variant*.79;
    const rings=bands.map(([height,r],j)=>Array.from({length:8},(_,i)=>{
      const a=i*tau/8+phase,irregular=1+.115*Math.sin(3*a+phase)+.07*Math.sin(5*a+j);
      const x=(3.2+.13*variant)*r*Math.cos(a)*irregular+.58*j/4*Math.cos(phase);
      const y=(3.75-.12*variant)*r*Math.sin(a)*irregular+.6*j/4*Math.sin(phase);
      const fit=Math.min(1,4/Math.hypot(x,y));
      return [x*fit,y*fit,height+.52*Math.sin(2*a+j+phase)*r];
    }));
    const palette=[0x678060,0x718b69,0x809973,0x8ba47c,0x99b189,0xa6ba92];
    for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
      const next=(i+1)%8,a=(i+.5)*tau/8+phase;
      const light=Math.max(0,Math.min(5,Math.round(j*.82+.92*Math.cos(a+2.1)+(variant%3-1)*.32)));
      quad([rings[j-1][i],rings[j-1][next],rings[j][next],rings[j][i]],palette[light]);
    }
    for(let i=0;i<8;i++){
      quad([rings[0][i],rings[0][(i+1)%8],[0,0,1.8]],palette[0]);
      quad([rings[4][i],rings[4][(i+1)%8],[.4*Math.cos(phase),.5*Math.sin(phase),8]],palette[4+Number(i%4===0)]);
    }
    return pixelBuilding({faces,id:'woodland',toMap:(x,y)=>[x,y],pivot:[0,0],density:3});
  }

  function create(map,atlas){
    const models=Array.from({length:6},(_,i)=>crownModel(i));
    // 正式画面和手势分别保留最近一组树冠，避免每次起拖都重新生成。
    const caches=[new Map(),new Map()];
    const keys=['',''];
    function spriteLookup(preview){
      // 树根每帧重投影，近似圆冠共用相邻视角的像素纹理。
      // 旋转时复用同一组圆形树冠，树根位置与遮挡深度仍由当前相机计算。
      const angle=preview ? 0 : Math.round(atlas.camera.angle/5)*5%360;
      const pitch=preview ? Math.round(atlas.camera.pitch*5)/5 : Math.round(atlas.camera.pitch*24)/24;
      const key=angle+'|'+pitch;
      const slot=preview?1:0,images=caches[slot];
      if(key!==keys[slot]){images.clear();keys[slot]=key;}
      return (v,ratio)=>{
        const bin=Math.round(4*ratio),id=v*100+bin;
        if(!images.has(id))images.set(id,models[v].sprite(angle,pitch,false,bin/4));
        return images.get(id);
      };
    }
    // 以 64×64 航片像元分块。树木不参与点选，不需要逐棵注册 Leaflet 图层。
    const tiles=new Map(),stride=Math.ceil(ItoDEM.w*4/64);
    for(const [x,y,r,h,v] of ItoWoodland){
      const key=(y>>6)*stride+(x>>6),root=L.point(ItoDEM.x+(x+.5)/4,ItoDEM.y+(y+.5)/4);
      if(!tiles.has(key))tiles.set(key,[]);
      tiles.get(key).push({root,ground:ItoTerrain.elevation(root.x,root.y),size:r/40,
        ratio:h/(r/5),variant:v,lod:((x*73856093)^(y*19349663))&15});
    }
    function visible(view,extent,preview=false,pool){
      const z=map.getZoom(),result=[];
      if(!atlas.camera.active || atlas.camera.study || z<16)return result;
      const k=2**(z-14),unit=k/ItoTerrain.metres,origin=map.getPixelOrigin();
      const lift=Math.sqrt(1-atlas.camera.pitch**2)*unit;
      const sprite=spriteLookup(preview),point=L.point(0,0);
      const wide=preview && (view.max.x-view.min.x)*(view.max.y-view.min.y)>900000;
      const limit=preview ? (z>=19?16:z>=18?(wide?6:8):z>=17?(wide?2:3):1) : (z>=18?16:z>=17?8:2);
      const firstX=Math.max(0,Math.floor((extent.min.x-ItoDEM.x)/16));
      const lastX=Math.min(stride-1,Math.floor((extent.max.x-ItoDEM.x)/16));
      const firstY=Math.max(0,Math.floor((extent.min.y-ItoDEM.y)/16));
      const lastY=Math.min(Math.ceil(ItoDEM.h/16)-1,Math.floor((extent.max.y-ItoDEM.y)/16));
      for(let y=firstY;y<=lastY;y++)for(let x=firstX;x<=lastX;x++){
        const tile=tiles.get(y*stride+x);
        if(!tile)continue;
        for(const t of tile){
          if(t.lod>=limit)continue;
          const root=atlas.project14(t.root,t.ground,point);
          const px=root.x*k-origin.x,py=root.y*k-origin.y;
          const r=t.size*unit,w=4.4*r+1,h=(8*t.ratio+4.4)*r+1;
          if(px+w<view.min.x || px-w>view.max.x || py+w<view.min.y || py-h>view.max.y)continue;
          const img=sprite(t.variant,t.ratio),scale=r/img.density;
          // 排序会重排 result，复用池按扫描顺序独立保存，只在同一次手势内共用。
          const entry=pool?.[result.length] ?? {layer:{atlasItem:{tree:{}}}};
          if(pool)pool[result.length]=entry;
          const item=entry.layer.atlasItem,tree=item.tree;
          tree.img=img;tree.scale=scale;
          tree.x=px+img.minX*scale;tree.y=py+img.minY*scale;
          item.depth=py+(t.ground-ItoTerrain.datum)*lift;
          result.push(entry);
        }
      }
      return result;
    }
    return {visible};
  }
  function draw(ctx,{img,x,y,scale}){
    const smooth=ctx.imageSmoothingEnabled;
    if(smooth)ctx.imageSmoothingEnabled=false;
    ctx.drawImage(img.canvas,x,y,img.canvas.width*scale,img.canvas.height*scale);
    if(smooth)ctx.imageSmoothingEnabled=true;
  }
  return {create,draw};
})();
