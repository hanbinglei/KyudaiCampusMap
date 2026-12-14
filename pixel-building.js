// 深度仅在单次同步光栅化时使用，颜色与拾取数据仍由每张图独立持有。
let spriteDepth=new Float32Array(0);
function pixelBuilding({id,faces,toMap,pivot,anchorLatLng,density=6,distance=105}) {
  // 正交投影后用深度缓冲逐像素遮挡，同一套面用于地图和近景。固定采样密度避免缩放时纹理变糊。

  // 顶点的东、南坐标不随相机变化，模型建好后只转换一次。
  // 同一块构件的相邻面共用顶点。各视角只重投影一次，屏幕坐标留作下次计算。
  const vertices=[],index=new Map();
  function vertex(point){
    let v=index.get(point);
    if(!v){
      const [east,south]=toMap(point[0],point[1]);
      v={east,south,height:point[2],screen:[0,0,0]};
      vertices.push(v);index.set(point,v);
    }
    return v.screen;
  }
  // 将 RGB 预转换为本机字节序的 RGBA，深度检测通过后只需写一次。
  const bytes=new Uint8Array(4),word=new Uint32Array(bytes.buffer);
  function rgba(colour){
    bytes[0]=colour>>16;bytes[1]=colour>>8;bytes[2]=colour;bytes[3]=255;
    return word[0];
  }
  const geometry=faces.map(f=>({p:f.points.map(vertex),colour:rgba(f.colour)}));
  index.clear();
  const [pivotEast,pivotSouth]=toMap(...pivot);
  let cached;
  function sprite(angle,pitch,near,verticalScale=1,sampling=density) {
    if(cached && cached.density===sampling && cached.angle===angle && cached.pitch===pitch && cached.near===near && cached.verticalScale===verticalScale) return cached;
    const turn=angle*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn),up=Math.sqrt(1-pitch*pitch);
    const pivotX=pivotEast*c-pivotSouth*s,pivotY=pivotEast*s+pivotSouth*c;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<vertices.length;i++){
      const {east,south,height,screen}=vertices[i],z=height*verticalScale;
      const across=east*c-south*s,toward=east*s+south*c,dist=(toward-pivotY)*up+z*pitch;
      // 近景用透视投影；降低观察点即可看到檐底。地图总览仍与地理底图共用正交投影。
      const k=near?distance/(distance-dist):1;
      const x=(pivotX+(across-pivotX)*k)*sampling;
      const y=(pivotY*pitch+((toward-pivotY)*pitch-z*up)*k)*sampling;
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
      screen[0]=x;screen[1]=y;screen[2]=near?k:dist;
    }
    const minX=Math.floor(left)-1,minY=Math.floor(top)-1;
    const width=Math.ceil(right)-minX+2,height=Math.ceil(bottom)-minY+2;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(width,height);
    if(spriteDepth.length<width*height)spriteDepth=new Float32Array(Math.ceil(width*height*1.25));
    const zbuf=spriteDepth.fill(-Infinity,0,width*height);
    const data=new Uint32Array(pixels.data.buffer,pixels.data.byteOffset,width*height);
    function triangle(a,b,c,color) {
      const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;
      if(Math.abs(det)<.001)return;
      const x0=Math.floor(Math.min(a[0],b[0],c[0])),x1=Math.ceil(Math.max(a[0],b[0],c[0]));
      const y0=Math.floor(Math.min(a[1],b[1],c[1])),y1=Math.ceil(Math.max(a[1],b[1],c[1]));
      // 斜向檐口、窗框等细长三角形的外接矩形大多为空。逐行收紧扫描范围，
      // 仍由原有重心坐标和深度判断决定像素归属，保留共边容差。
      const clip=x1-x0>12 && (x1-x0)*(y1-y0)>160;
      let top=a,mid=b,last=c;
      if(clip){
        mid=[a[0]+dx*1.00001,a[1]+dy*1.00001];
        last=[a[0]+ex*1.00001,a[1]+ey*1.00001];
        if(top[1]>mid[1]){const p=top;top=mid;mid=p;}
        if(mid[1]>last[1]){const p=mid;mid=last;last=p;}
        if(top[1]>mid[1]){const p=top;top=mid;mid=p;}
      }
      const ax=a[0],ay=a[1],az=a[2],dz1=b[2]-az,dz2=c[2]-az;
      for(let y=y0;y<y1;y++){
        const row=y+.5,vy=row-ay,rowIndex=(y-minY)*width-minX;
        let left=x0,right=x1;
        if(clip && row>top[1] && row<last[1]){
          const p=row<mid[1]?top:mid,q=row<mid[1]?mid:last;
          const s=top[0]+(row-top[1])*(last[0]-top[0])/(last[1]-top[1]);
          const t=p[0]+(row-p[1])*(q[0]-p[0])/(q[1]-p[1]);
          left=Math.max(left,Math.floor(Math.min(s,t)));
          right=Math.min(right,Math.ceil(Math.max(s,t)));
        }
        for(let x=left;x<right;x++){
          const vx=x+.5-ax,u=(vx*ey-vy*ex)/det,v=(dx*vy-dy*vx)/det;
          if(u<0 || v<0 || u+v>1.00001)continue;
          const pos=rowIndex+x,z=az+u*dz1+v*dz2;
          if(z<zbuf[pos]-.00001)continue;
          zbuf[pos]=z;data[pos]=color;
        }
      }
    }
    for(const {p,colour} of geometry){triangle(p[0],p[1],p[2],colour);if(p.length===4)triangle(p[0],p[2],p[3],colour);}
    ctx.putImageData(pixels,0,0);
    cached={canvas,pixels:pixels.data,minX,minY,density:sampling,angle,pitch,near,verticalScale};return cached;
  }
  function placement(map,angle,pitch,near,verticalScale=1,previewScale=0) {
    const pixelsPerMetre=L.CRS.EPSG3857.scale(map.getZoom())/(40075016.686*Math.cos(33.6*Math.PI/180));
    // 手势画布按 CSS 像素绘制。按实际显示大小采样，松手后恢复原生像素模型。
    const sampling=previewScale ? Math.min(density,Math.max(1,Math.round(pixelsPerMetre*previewScale*2)/2)) : density;
    const img=sprite(angle,pitch,near,verticalScale,sampling),anchor=map.latLngToLayerPoint(anchorLatLng);
    const scale=pixelsPerMetre/img.density;
    return {img,scale,x:anchor.x+img.minX*scale,y:anchor.y+img.minY*scale};
  }
  function draw(ctx,place) {
    const {img,scale,x,y}=place;
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(img.canvas,x,y,img.canvas.width*scale,img.canvas.height*scale);ctx.restore();
  }
  function hit(place,p) {
    const {img,scale,x,y}=place,u=Math.floor((p.x-x)/scale),v=Math.floor((p.y-y)/scale);
    return u>=0 && v>=0 && u<img.canvas.width && v<img.canvas.height && img.pixels[(v*img.canvas.width+u)*4+3]>0;
  }
  return {id,placement,draw,hit,sprite,anchorLatLng};
}

// 沿各边取截带，覆盖凹多边形以及入口的折角。
function capFootprint(face,ring,z,color) {
  const cuts=[...new Set(ring.map(p=>p[0]))].sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++){
    const left=cuts[i-1],right=cuts[i],middle=(left+right)/2;
    const ys=[];
    ring.forEach((a,k)=>{
      const b=ring[(k+1)%ring.length];
      if(middle<=Math.min(a[0],b[0]) || middle>=Math.max(a[0],b[0]))return;
      const at=x=>a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
      ys.push([at(left),at(right)]);
    });
    ys.sort((a,b)=>a[0]+a[1]-b[0]-b[1]);
    for(let j=0;j<ys.length;j+=2)face([[left,ys[j][0],z],[right,ys[j][1],z],
      [right,ys[j+1][1],z],[left,ys[j+1][0],z]],color);
  }
}
