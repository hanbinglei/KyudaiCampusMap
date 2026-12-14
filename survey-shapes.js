// 伊都校区逐栋校核。保留 OSM 原文件和 ID，福冈市 PLATEAU 2024 的修正轮廓由平面图、拾取和三维图共用。
// 顶点为经纬度。屋檐、窗格、光庭和局部高差按校方资料及国土地理院正射影像估绘，非测量值。
const SurveyShapes=(()=>{
  const rings={
    // 50303117 / bldg_2d628de2-eab8-49e1-af17-efda57849c73 立体駐車場
    100012599:[[130.221489776,33.598865271],[130.220835532,33.598638716],[130.220856602,33.598596200],
      [130.220791510,33.598573700],[130.220965889,33.598221082],[130.221737745,33.598488409],
      [130.221563371,33.598840848],[130.221555529,33.598838184],[130.221545214,33.598858947],
      [130.221500531,33.598843428],[130.221489776,33.598865271]],
    // 50303116 / bldg_618b92e1-2d9d-45c1-b97a-051d274dce25 AG11
    772333505:[[130.211499088,33.593261054],[130.211355477,33.593409650],[130.211052046,33.593204250],
      [130.211137578,33.593115749],[130.211113764,33.593099629],[130.211171843,33.593039534],
      [130.211499088,33.593261054]]
  };
  function apply(feature){
    const ring=rings[feature.properties.id];
    if(!ring)return feature;
    return {...feature,geometry:{type:'Polygon',coordinates:[ring]}};
  }
  const models={};
  function get(id,vertices,floor,roof){
    if(!['165699327','900410844','772304631','100012599'].includes(id))return;
    if(models[id])return models[id];
    const crs=L.CRS.EPSG3857,m=ItoTerrain.metres,pts=vertices.map(p=>crs.latLngToPoint(p,14));
    const o=L.bounds(pts).getCenter(),anchor=crs.pointToLatLng(o,14);
    // 找接近东西走向的长边作局部 x 轴，南向为正 y。坐标与鼠标拖动方向无关。
    let dx=0,dy=0;
    pts.forEach((p,i)=>{
      const q=pts[(i+1)%pts.length],x=q.x-p.x,y=q.y-p.y;
      if(Math.abs(x)>Math.abs(dx)){dx=Math.abs(x);dy=Math.sign(x)*y;}
    });
    const len=Math.hypot(dx,dy),c=dx/len,s=dy/len;
    const toMap=(x,y)=>[x*c-y*s,x*s+y*c];
    const ring=pts.map(p=>[(c*(p.x-o.x)+s*(p.y-o.y))*m,(c*(p.y-o.y)-s*(p.x-o.x))*m]);
    const bounds=L.bounds(ring),w=bounds.getSize().x/2,d=bounds.getSize().y/2;
    const h=roof-floor,faces=[];
    const face=(points,colour)=>faces.push({points,colour});
    const rect=(x,y,X,Y)=>[[x,y],[X,y],[X,Y],[x,Y]];
    function side(a,b,z,Z,col){
      face([[...a,z],[...b,z],[...b,Z],[...a,Z]],col);
    }
    function edges(r,fn){r.forEach((a,i)=>fn(a,r[(i+1)%r.length],i));}
    function box(x,y,X,Y,z,Z,col,top=col){
      const r=rect(x,y,X,Y);
      edges(r,(a,b,i)=>side(a,b,z,Z,i%2?col:top));
      face(r.map(p=>[...p,Z]),top);
    }
    function grade([x,y]){
      const [u,v]=toMap(x,y);
      return ItoTerrain.elevation(o.x+u/m,o.y+v/m)-floor;
    }
    function base(r,z){
      edges(r,(a,b,i)=>face([[...a,Math.min(z,grade(a))],[...b,Math.min(z,grade(b))],
        [...b,z],[...a,z]],i%2?0x908879:0xaca392));
    }
    function band(r,z,Z,col){edges(r,(a,b)=>side(a,b,z,Z,col));}
    function slopes(outer,inner,z,Z,colors){
      edges(outer,(a,b,i)=>face([[...a,z],[...b,z],[...inner[(i+1)%4],Z],[...inner[i],Z]],colors[i]));
      band(outer,z-.23,z,0x393a39);
    }
    // 在墙面前方铺窗，外廊与光庭朝向相反。
    function windows(r,z,Z,bay,offset,wall,glass){
      edges(r,(a,b,i)=>{
        side(a,b,z,Z,wall);
        const vx=b[0]-a[0],vy=b[1]-a[1],length=Math.hypot(vx,vy),n=Math.max(1,Math.round(length/bay));
        const point=t=>[a[0]+t*vx+offset*vy/length,a[1]+t*vy-offset*vx/length];
        for(let j=0;j<n;j++)side(point((j+.09)/n),point((j+.91)/n),z+.27,Z-.26,i%2?glass:0x536465);
      });
    }
    if(id==='165699327'){
      // 伊都ゲストハウス：东立面及南北剖面显示北偏的露天光庭、三层木格栅、四周深檐。
      const outside=rect(-w,-d,w,d),core=rect(-w+1.1,-d+1.1,w-1.1,d-1.1);
      const court=rect(-2.8,-d*.58,2.8,d*.08),opening=rect(-2.15,-d*.54,2.15,d*.04);
      const eave=h-1.38,storey=(eave-.1)/3;
      base(core,.1);
      face(court.map(p=>[...p,.1]),0xbfb79f);
      for(let k=0;k<3;k++){
        const z=.1+k*storey,Z=z+storey;
        windows(core,z,Z,2.2,.06,0xb99275,0x534f49);
        windows(court,z,Z,1.9,-.05,0xc4b29e,0x526569);
        band(rect(-w+.82,-d+.82,w-.82,d-.82),Z-.27,Z,0x52382b);
        for(const sign of [-1,1]){
          const x=sign*(w-.78);
          for(let j=0;j<10;j++){
            const y=-d+1.25+j*(2*d-2.5)/10;
            for(let i=0;i<4;i++)side([x,y+i*.36],[x,y+i*.36+.21],z,Z-.25,k===2?0x844b33:0x985f41);
          }
        }
      }
      // 南立面中层的水平遮阳格栅和地面层木屏。
      for(let k=0;k<4;k++)side([-w+1,d-.72],[w-1,d-.72],5.01+.18*k,5.10+.18*k,0x432f23);
      for(let x=-w+1;x<w-1;x+=.38)if(x<2||x>5)
        side([x,d-.64],[x+.25,d-.64],.15,1.94,0xa26c46);
      for(let x=-w+1;x<w-1;x+=.48)side([x,d-.75],[x+.29,d-.75],eave-storey,eave-.2,0x724532);
      slopes(outside,opening,eave,h,[0x63696b,0x565f63,0x747978,0x484f54]);
      band(opening,h-.3,h,0x343d3d);
      edges(court,(a,b,i)=>face([[...a,eave],[...b,eave],[...opening[(i+1)%4],h],[...opening[i],h]],0x665144));
    }else if(id==='900410844'){
      // チョイ文化館：校方公布钢结构平屋、最高 6.95m。下层屋檐是雨棚，并非第二层。
      const core=rect(-w+.95,-d+.85,w-.95,d-.85);
      base(core,.14);
      windows(core,.14,3.12,1.62,.06,0x80513b,0x526063);
      // 入口门廊和浅色实墙。两侧木屏让出中央入口。
      for(const x of [-5.85,2.25])box(x,d-1,x+3.6,d-.46,.14,3.15,0xac9374,0xd0bb9f);
      box(-2.1,d-.88,2.1,d-.39,.14,2.95,0x4c372b,0x46362e);
      for(const x of [-1.84,.06])side([x,d-.37],[x+1.78,d-.37],.16,2.75,0x53605a);
      const upper=rect(-w+2.55,-d+1.2,w-2.55,d-1.35);
      slopes(rect(-w,-d,w,d),upper,3.24,3.75,[0x646562,0x5a5d5c,0x747573,0x4e5353]);
      band(upper,3.75,h-1.15,0xd6c2a4);
      for(let x=-w+3.1;x<w-3;x+=4.5){
        side([x,d-1.31],[x+2.45,d-1.31],3.75,h-1.15,0x784532);
        side([x,d-1.3],[x+.18,d-1.3],3.75,h-1.15,0x512f26);
      }
      const edge=rect(-w+1.45,-d+.25,w-1.45,d-.38);
      slopes(edge,[[-3,0],[3,0],[3,0],[-3,0]],h-1.15,h,[0x717373,0x5f6567,0x878886,0x4d5253]);
      for(let x=-w+.9;x<w-.9;x+=.52)if(Math.abs(x)>2.3)
        side([x,d-.23],[x+.32,d-.23],.14,2.04,0x955735);
    }else if(id==='772304631'){
      // HE20：校方见学照片所示的玻璃转角和深色高顶。外包高度仍为示意。
      const core=rect(-w+.75,-d,w,d-.7);
      base(core,.08);
      box(-w+.75,-d,w,d-.7,.08,h-2.2,0xb9b5a9,0xdad8cd);
      box(-w+1,-d+.55,w-.55,d-1.1,h-2.18,h-2.04,0xa6a497,0xc6c6bb);
      box(-w+.75,d-7.4,-w+8,d-.7,0,3.2,0xafa999,0xcac5b7);
      box(-w,d-7.6,-w+8.3,d,3.24,h-.12,0x41433f,0x575650);
      windows(rect(-w-.10,d-7.7,-w+8.4,d+.10),3.38,6.98,1.04,.11,0xb8beb2,0x587273);
      band(rect(-w-.24,d-7.84,-w+8.54,d+.24),6.12,6.21,0xb9beb6);
      box(-w-.12,d-7.72,-w+8.42,d+.12,3.18,3.40,0x5b5c54,0x777970);
      box(-w-.12,d-7.72,-w+8.42,d+.12,6.98,7.18,0x999b93,0xdad7c8);
      for(let i=0;i<4;i++)side([w-5+i*.88,d-.51],[w-4.22+i*.88,d-.51],.1,3.55,0x585f56);
      for(let i=0;i<6;i++)side([w-5,d-.36],[w-1.6,d-.36],.55+i*.49,.61+i*.49,0x8f9385);
      box(-w+10.65,d-.7,-w+10.95,d-.5,.1,h-2.2,0x8b877f,0xaca89d);
      side([-w+9.1,d-.63],[-w+10.4,d-.63],.1,2.6,0x666a61);
    }else{
      // 立体駐車場：三层开放停车架和露天顶层，车位线仅作停车用途示意。
      base(ring,.1);
      const deck=h-.85;
      edges(ring,(a,b,i)=>{
        const vx=b[0]-a[0],vy=b[1]-a[1],n=Math.ceil(Math.hypot(vx,vy)/8);
        const at=t=>[a[0]+vx*t,a[1]+vy*t];
        side(a,b,.1,h,i%2?0xbcbab0:0xd0cec4);
        for(let j=0;j<n;j++)for(let k=0;k<3;k++){
          const z=k*deck/3;
          const offset=([x,y])=>[x*1.002,y*1.002];
          side(offset(at((j+.05)/n)),offset(at((j+.95)/n)),z+.22,z+deck/3-.58,0x535754);
        }
        side(a,b,deck,h,0xcac9be);
      });
      capFootprint(face,ring,deck,0x99998e);
      for(const y of [-d+7,-5.2,.3,d-6.1]){
        const back=(y<-6 || y===.3)?y:y+4.9;
        face(rect(-w+8,back,w-6,back+.28).map(p=>[...p,deck+.04]),0xd1cdbb);
        for(let x=-w+8;x<w-6;x+=2.65)
          face(rect(x,y,x+.28,y+4.95).map(p=>[...p,deck+.04]),0xd1cdbb);
      }
      for(const x of [-w+.08,w-5.5])box(x,d-4.3,x+5.4,d,.05,h+.44,0x787768,0x939180);
    }
    const model=pixelBuilding({id,faces,toMap,pivot:[0,0],anchorLatLng:[anchor.lat,anchor.lng],density:id==='100012599'?4:7});
    return models[id]={...model,base:floor};
  }
  return {apply,get,models};
})();
