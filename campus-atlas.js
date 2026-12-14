const CampusAtlas = (() => {
// 鸟瞰绘图使用屏幕像素。建筑形体以原轮廓为准，高度与普通建筑立面为示意。
const styles = {
  teaching: ['#e3d9bd','#c1a889','#967c69'], research: ['#cdd4cf','#adaba3','#898e8a'],
  library: ['#b9c9aa','#b79d7f','#93806d'], dining: ['#d6b38a','#b78d6d','#996e56'],
  admin: ['#e7dbc6','#c6b093','#a48973'], dorm: ['#ddc7b4','#bd9d8a','#927b70'],
  sports: ['#b1c8bc','#95afa1','#778e86'], clinic: ['#d8e1db','#b3bfba','#8f9e9b'],
  other: ['#dbd4bd','#bdb49a','#9d937f'], outside: ['#e2dac9','#c9bea9','#b6ab99']
};
const library = ['#b8c58a','#c47e55','#aa684a'];
function path(ctx, ring, dy, reverse) {
  for (let i=0; i<ring.length; i++) {
    const p=ring[reverse ? ring.length-1-i : i];
    if (i) ctx.lineTo(p[0], p[1]-dy); else ctx.moveTo(p[0],p[1]-dy);
  }
  ctx.closePath();
}
function poly(ctx, pts, color) {
  ctx.fillStyle=color; ctx.beginPath(); path(ctx,pts,0,false); ctx.fill();
}
// 局部坐标以楼板为水平轴，纹样节距沿外环累计，弧墙上的相邻短边保持连续。
function wall(ctx,a,b,h,colors,profile,start,length,longFace,texture,eastEntrance) {
  const dx=b[0]-a[0],dy=b[1]-a[1];
  if(length<.05 || Math.abs(dx)<.05) return;
  if(!profile?.motif) {
    poly(ctx,[a,b,[b[0],b[1]-h],[a[0],a[1]-h]],dx*dy>0 ? colors[2] : colors[1]);
    return;
  }
  // 调用处已按真实墙面裁切并保存画布。斜撑描边可能越过楼板，单独限制其下沿。
  ctx.transform(dx/length,dy/length,0,1,a[0],a[1]-h);
  if(profile.motif==='braced'){ctx.beginPath();ctx.rect(0,0,length,h);ctx.clip();}
  const panel=(x,y,w,d,color)=>{
    ctx.fillStyle=color;
    ctx.fillRect(x,y*h,w,d*h);
  };
  if(profile?.motif && h>=3) {
    const {motif,wall:face,accent,rows}=profile;
    const spacing=Math.max(2.5,h/Math.max(1,rows)*1.25);
    const band=(y,d,c)=>panel(0,y,length,d,c);
    function bays(y,d,ratio,step=spacing,color=accent) {
      ctx.fillStyle=color;
      const inset=step*(1-ratio)/2,top=y*h,width=step*ratio,height=d*h;
      for(let x=-(start%step);x<length;x+=step)ctx.fillRect(x+inset,top,width,height);
    }
    function floors(width,depth) {
      // 同色窗格一次填充，窗距和跨墙相位沿用原始展开长度。
      const inset=spacing*(1-width)/2;
      ctx.beginPath();
      for(let x=inset-start%spacing;x<length;x+=spacing){
        for(let n=0;n<rows;n++)ctx.rect(x,(n+.17)*h/rows,spacing*width,depth*h/rows);
      }
      ctx.fillStyle=accent;ctx.fill();
    }
    switch(motif) {
      case 'library':
        if(texture && h>=8) {
          const period=h*texture.width/texture.height;
          for(let x=-(start%period);x<length;x+=period)ctx.drawImage(texture,x,0,period,h);
        } else floors(.72,.38);
        break;
      case 'glass':
      case 'columns':
      case 'fins':
        band(.09,.87,accent);
        for(let i=1;i<rows;i++) band(i/rows,motif==='glass'?.018:.025,face);
        if(motif==='fins') {
          const step=spacing*(longFace?1.3:1.7);
          for(let x=-(start%step);x<length;x+=step) {
            panel(x,.07,step*.32,.92,face);
            panel(x+step*.32,.07,step*.18,.92,'rgba(27,37,40,.35)');
          }
        } else bays(.09,.87,motif==='columns'?.19:.09,spacing*1.3,face);
        break;
      case 'grid': floors(longFace?.77:.59,.68); break;
      case 'panels':
      case 'braced':
        bays(.03,.95,.055,h*.20,'#909798');
        if(motif==='braced') {
          band(0,.045,accent);band(.59,.04,accent);
          const w=Math.min(length*.32,h*.54);
          panel(0,.63,w,.37,'#6e7776');
          ctx.strokeStyle='#bcc3bf';ctx.lineWidth=Math.max(1,h*.035);
          ctx.beginPath();ctx.moveTo(0,h*.63);ctx.lineTo(w*.85,h);
          ctx.moveTo(w,h*.63);ctx.lineTo(w*.15,h);ctx.stroke();
        }
        break;
      case 'windows': floors(longFace?.54:.39,.47); break;
      case 'clinic': floors(.30,.47);break;
      case 'greenhouse':
        band(0,.32,accent); bays(0,.32,.10,h*.27,'#8e9c96');
        bays(.40,.50,.64,h*.72,'#786759');band(.61,.07,face);break;
      case 'ribbon': floors(longFace?.95:.63,.51); break;
      case 'balcony':
      case 'parking':
        for(let i=0;i<rows;i++) {
          band((i+.12)/rows,.59/rows,accent);
          bays((i+.12)/rows,.59/rows,.10,spacing*1.8,face);
          if(motif==='balcony') band((i+.56)/rows,.055/rows,'#d8d2be');
        }
        break;
      case 'timber':
      case 'eaves':
        band(.05,.16,'#51493d');band(.32,.53,accent);
        bays(.27,.64,.15,spacing*.56,face);band(.78,.05,face);break;
      case 'drum':
        band(.03,.17,'#5c5549');band(.3,.23,accent);bays(.32,.19,.24,spacing*.48,face);
        band(.65,.09,'#d2b59a');break;
      case 'shed':
      case 'shutters':
        band(0,motif==='shed'?.43:.19,accent);
        if(longFace && length>h*.9) {
          const width=Math.min(h*.8,length*.32);
          panel(length*.22,.56,width,.44,'#414847');
          if(motif==='shutters')panel(length*.63,.52,width,.48,'#d4be9d');
        }
        break;
      case 'canopy':
      case 'highbay':
        if(motif==='highbay') bays(.09,.09,.86,h*.36);
        if(longFace) {
          band(.49,.48,accent);bays(.67,.33,.52,h*.84,'#444944');
          band(.44,.09,'#797970');band(.44,.026,'#e0d9c6');
        }
        break;
      case 'upper':
        if(longFace) bays(.17,.36,.91);
        band(.80,.10,'#9b9786');break;
      case 'corner':
        {
          const width=length*(longFace?.51:.84),x=longFace ? length-width : 0;
          panel(x,0,width,.29,'#62635c');panel(x,.30,width,.33,accent);
          for(let i=0;i<5;i++) panel(x+i*width/5,.30,width*.025,.33,'#bbc8bc');
          panel(x,.64,width,.04,'#565b55');
        }
        break;
      case 'gable':
        if(longFace) {
          bays(.16,.31,.37,spacing*1.4);
          band(.65,.35,'#8c7e6c');
        } else {
          const w=length*.72, x=(length-w)*.5;
          ctx.fillStyle=accent;ctx.beginPath();ctx.moveTo(x,h);ctx.lineTo(x,h*.54);
          ctx.lineTo(length*.5,h*.25);ctx.lineTo(x+w,h*.54);ctx.lineTo(x+w,h);ctx.fill();
          panel(length*.49,.47,length*.018,.53,'#c0c4b6');
        }
        break;
      case 'tower':
        band(.7,.3,accent);panel(length*.77,.10,length*.09,.09,'#535c59');break;
      case 'vault':
        band(0,.52,accent);bays(.63,.28,.54,h*.58,'#68787b');break;
    }
  }
  if(eastEntrance){
    // 校方东面照：中央蓝灰玻璃、两侧竖框和底部退进的入口。
    panel(length*.34,.035,length*.32,.62,'#537888');
    for(let n=1;n<=6;n++)panel(length*.34,n*.095,length*.32,.009,'#9fb1b3');
    for(const x of [.27,.32,.66,.71])panel(length*x,.02,length*.017,.98,'#dad0bc');
    panel(length*.25,.77,length*.5,.23,'#414443');
    panel(length*.32,.82,length*.36,.18,'#30393a');
    panel(length*.24,.75,length*.52,.035,'#847b70');
  }
  if(dx*dy>0) panel(0,0,length,1,'rgba(45,47,42,.16)');
}
function roofPath(ctx,item,h) {
  ctx.beginPath(); path(ctx,item.ring,h,false);
  for(const hole of item.holes) path(ctx,hole.ring,h,hole.reverse);
}
// 屋面细节使用楼体自身的长轴和短轴定位，转动观察方位时随楼体一起转动。
function roofDetails(ctx,item,pitch,motif) {
  let longest=0,ux=1,uy=0;
  for(let i=0,j=item.ring.length-1;i<item.ring.length;j=i++) {
    const a=item.ring[j],b=item.ring[i],dx=b[0]-a[0],dy=(b[1]-a[1])/pitch;
    const len=Math.hypot(dx,dy);
    if(len>longest){longest=len;ux=dx/len;uy=dy/len;}
  }
  const origin=item.ring[0], us=[],vs=[];
  for(const [x,y] of item.ring) {
    const dx=x-origin[0],dy=(y-origin[1])/pitch;
    us.push(dx*ux+dy*uy);vs.push(-dx*uy+dy*ux);
  }
  const u0=Math.min(...us),v0=Math.min(...vs),w=Math.max(...us)-u0,d=Math.max(...vs)-v0;
  function point(u,v,z=0){
    u=u0+w*u;v=v0+d*v;
    return [origin[0]+u*ux-v*uy,origin[1]+(u*uy+v*ux)*pitch-item.h-z];
  }
  function block(x,y,ww,dd,rise,top,side) {
    const a=point(x,y),b=point(x+ww,y),c=point(x+ww,y+dd),d=point(x,y+dd);
    const roof=[a,b,c,d].map(p=>[p[0],p[1]-rise]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,base=[a,b,c,d];
      poly(ctx,[base[i],base[j],roof[j],roof[i]],side);
    }
    poly(ctx,roof,top);
  }
  if(motif==='library') {
    poly(ctx,[point(.04,.27),point(.96,.27),point(.96,.36),point(.04,.36)],'#d9c9ae');
    poly(ctx,[point(.46,.03),point(.52,.03),point(.52,.92),point(.46,.92)],'#dacbb1');
    block(.19,.49,.25,.08,item.h*.12,'#bdc5ba','#526e71');
    block(.58,.46,.19,.09,item.h*.12,'#c4cac3','#587275');
  } else if(motif==='vault' || motif==='timber' || motif==='clinic') {
    const top=motif==='vault'?'#829095':'#857c6c',shade=motif==='vault'?'#64737a':'#655e53';
    poly(ctx,[point(-.1,0),point(1.1,0),point(1.1,.48),point(-.1,.48)],top);
    poly(ctx,[point(-.1,.48),point(1.1,.48),point(1.1,1),point(-.1,1)],shade);
  } else if(motif==='greenhouse') {
    block(.12,.13,.76,.68,item.h*.10,'#c9d6ca','#8a9c98');
    for(let i=1;i<8;i++) poly(ctx,[point(.12+i*.095,.13,item.h*.1),point(.13+i*.095,.13,item.h*.1),point(.13+i*.095,.81,item.h*.1),point(.12+i*.095,.81,item.h*.1)],'#9cafa9');
  } else if(motif==='tower') {
    block(.76,.28,.12,.35,item.h*.38,'#d7d4c5','#aaaa9f');
  } else if(motif==='stone' || motif==='chamber') {
    const positions=motif==='stone'?[[.14,.28],[.37,.7],[.56,.25],[.76,.56],[.89,.2]]:
      [[.12,.30],[.3,.26],[.5,.26],[.72,.26],[.12,.70],[.31,.73],[.51,.73],[.73,.73],[.84,.5]];
    for(const [u,v] of positions) poly(ctx,[point(u-.07,v),point(u-.04,v-.12),point(u+.06,v-.09),point(u+.09,v+.07),point(u,v+.12)],'#8b8677');
  }
}
// 凹形立面的各段可在同一屏幕横坐标重叠。在交叠区比较墙脚纵坐标，先画后墙。
function wallPaintOrder(ring,sign){
  const edges=[];
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i],dx=b[0]-a[0];
    if(dx*sign<=0)continue;
    edges.push({i,a,left:Math.min(a[0],b[0]),right:Math.max(a[0],b[0]),slope:(b[1]-a[1])/dx,behind:[]});
  }
  edges.sort((a,b)=>a.left-b.left);
  for(let i=0;i<edges.length;i++){
    const a=edges[i];
    for(let j=i+1;j<edges.length;j++){
      const b=edges[j],right=Math.min(a.right,b.right);
      if(b.left>=a.right)break;
      const x=(b.left+right)/2;
      const ay=a.a[1]+(x-a.a[0])*a.slope,by=b.a[1]+(x-b.a[0])*b.slope;
      if(Math.abs(ay-by)>1e-7)(ay>by?a:b).behind.push(ay>by?b:a);
    }
  }
  const order=[];
  function visit(e){
    if(e.seen)return;
    e.seen=true;e.behind.forEach(visit);order.push(e.i);
  }
  edges.forEach(visit);
  return order;
}
// 绘图时临时复用四角墙面，命中检测需要持有各自的独立多边形。
function wallFace(a,b,ga,gb,h,contacts,out=[]) {
  const n=contacts?.length || 0;
  const start=out[0]??=[0,0];
  start[0]=a[0];start[1]=Math.max(ga[1],a[1]-h);
  for(let i=0;i<n;i++){
    const [x,y,f]=contacts[i],point=out[i+1]??=[0,0];
    point[0]=x;point[1]=Math.max(y,a[1]+(b[1]-a[1])*f-h);
  }
  const end=out[n+1]??=[0,0],topB=out[n+2]??=[0,0],topA=out[n+3]??=[0,0];
  end[0]=b[0];end[1]=Math.max(b[1]-h,gb[1]);
  topB[0]=b[0];topB[1]=b[1]-h;
  topA[0]=a[0];topA[1]=a[1]-h;
  out.length=n+4;
  return out;
}
const drawSurface=[];
// 同一次投影下，鼠标与楼名遮挡检测共用立面多边形。凹口和地形接触点保留原形状。
function hitsFacade(p,part,height,sign){
  if(!part.hitFaces){
    const faces=[],ring=part.ring;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j],b=ring[i];
      if((b[0]-a[0])*sign<=0)continue;
      const points=wallFace(a,b,part.ground[j],part.ground[i],height,part.contacts?.[i]);
      faces.push({points,bounds:L.bounds(points)});
    }
    part.hitFaces=faces;
  }
  return part.hitFaces.some(face=>face.bounds.contains(p) && contains(p,face.points));
}
// 平移后，画布旧边界与新边界之间最多有四条待补画区域。
function exposedRegions(view,old){
  const x0=Math.max(view.min.x,old.min.x),x1=Math.min(view.max.x,old.max.x);
  const y0=Math.max(view.min.y,old.min.y),y1=Math.min(view.max.y,old.max.y);
  const regions=[];
  function add(left,top,right,bottom){
    if(left<right && top<bottom)regions.push({left,top,right,bottom});
  }
  if(x0>=x1 || y0>=y1)add(view.min.x,view.min.y,view.max.x,view.max.y);
  else{
    add(view.min.x,view.min.y,x0,view.max.y);
    add(x1,view.min.y,view.max.x,view.max.y);
    add(x0,view.min.y,x1,y0);
    add(x0,y1,x1,view.max.y);
  }
  return regions;
}
function touchesRegion(regions,x0,y0,x1,y1){
  // 留出描边和抗锯齿余量，精确裁切仍由 Canvas 完成。
  return regions.some(r=>x1+2>=r.left && x0-2<=r.right && y1+2>=r.top && y0-2<=r.bottom);
}
function building(ctx,item,fast,catColor,texture,pitch,regions) {
  const b=item.b, ring=item.ring, h=item.h;
  const isLibrary=b.i==='770575330';
  const profile=b.x ? null : CampusFacades[b.i];
  const colors=isLibrary ? library : styles[b.x?'outside':b.cat] || styles.other;
  const baseRoof=profile?.motif ? profile.wall : colors[0];
  // 校外远景小楼的墙面合批，仍按原始轮廓和每个角点的地面高度绘制。
  if(fast && b.x && item.width<36 && !item.holes.length && !item.contacts){
    ctx.beginPath();
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j],c=ring[i];
      if((c[0]-a[0])*item.sign<=0)continue;
      ctx.moveTo(a[0],a[1]-h);ctx.lineTo(c[0],c[1]-h);
      ctx.lineTo(c[0],Math.max(c[1]-h,item.ground[i][1]));
      ctx.lineTo(a[0],Math.max(a[1]-h,item.ground[j][1]));ctx.closePath();
    }
    ctx.fillStyle=colors[1];ctx.fill();
    roofPath(ctx,item,h);ctx.fillStyle=baseRoof;ctx.fill();
    return;
  }
  const side=(r,ground,sign,contacts,order)=>{
    // 外墙纹理从原轮廓起点累计，改变遮挡顺序时保留窗格相位。
    let travelled=0;
    let offsets;
    if(order && !fast && profile?.motif){
      offsets=[];let perimeter=0;
      for(let i=0,j=r.length-1;i<r.length;j=i++){
        offsets.push(perimeter);
        perimeter+=Math.hypot(r[i][0]-r[j][0],(r[i][1]-r[j][1])/pitch);
      }
    }
    for(let k=0;k<(order||r).length;k++){
      const i=order?order[k]:k,j=(i+r.length-1)%r.length;
      if(offsets)travelled=offsets[i];
      // 朝向观察者的边：外环和中庭的可见面相反。
      const dx=r[i][0]-r[j][0], dy=r[i][1]-r[j][1];
      const length=fast || !profile?.motif ? 0 : Math.hypot(dx,dy/pitch);
      if(dx*sign>0) {
        // 普通直墙直接提交四个端点，顺序与 wallFace 相同。坡脚折点和局部重绘仍用完整轮廓。
        if(!profile?.motif && !regions && !contacts?.[i]){
          const a=r[j],b=r[i];
          ctx.fillStyle=profile?.wall || (dx*dy>0 ? colors[2] : colors[1]);
          ctx.beginPath();
          ctx.moveTo(a[0],Math.max(ground[j][1],a[1]-h));
          ctx.lineTo(b[0],Math.max(ground[i][1],b[1]-h));
          ctx.lineTo(b[0],b[1]-h);ctx.lineTo(a[0],a[1]-h);
          ctx.closePath();ctx.fill();
          continue;
        }
        const axis=item.axis, along=Math.abs(dx*axis[0]+dy/pitch*axis[1])>length*.76;
        const surface=wallFace(r[j],r[i],ground[j],ground[i],h,contacts?.[i],drawSurface);
        if(regions){
          let top=Infinity,bottom=-Infinity;
          for(const p of surface){top=Math.min(top,p[1]);bottom=Math.max(bottom,p[1]);}
          if(!touchesRegion(regions,Math.min(r[i][0],r[j][0]),top,Math.max(r[i][0],r[j][0]),bottom)){
            travelled+=length;
            continue;
          }
        }
        if(fast || !profile?.motif){
          poly(ctx,surface,profile?.wall || (dx*dy>0 ? colors[2] : colors[1]));
          // 远景转动时把密集窗格合成窗带，仍按坡地截断，避免逐墙裁切纹理。
          if(profile?.motif && profile.rows && h>=4 && Math.abs(dx)>1.5){
            let visible=Math.min(h,h+ground[j][1]-r[j][1],h+ground[i][1]-r[i][1]);
            for(const [,y,f] of contacts?.[i] || [])visible=Math.min(visible,h+y-r[j][1]-dy*f);
            const step=h/Math.min(profile.rows,Math.floor(h/3));
            ctx.fillStyle=profile.accent;ctx.beginPath();
            for(let row=step*.16;row<visible;row+=step){
              const top=row-h,bottom=Math.min(visible,row+step*.49)-h;
              ctx.moveTo(r[j][0],r[j][1]+top);ctx.lineTo(r[i][0],r[i][1]+top);
              ctx.lineTo(r[i][0],r[i][1]+bottom);ctx.lineTo(r[j][0],r[j][1]+bottom);
              ctx.closePath();
            }
            ctx.fill();
          }
        }else{
          ctx.save();ctx.beginPath();path(ctx,surface,0,false);ctx.clip();
          ctx.fillStyle=profile?.wall || colors[1];ctx.fill();
          wall(ctx,r[j],r[i],h,colors,profile,travelled,length,along,texture,r===ring && i===item.eastEntryEdge);
          ctx.restore();
        }
      }
      travelled+=length;
    }
  };
  side(ring,item.ground,item.sign,item.contacts,item.faceOrder);
  for(const hole of item.holes){
    ctx.save();ctx.beginPath();path(ctx,hole.ring,h,false);ctx.clip();
    side(hole.ring,hole.ground,hole.wallSign,hole.contacts,hole.faceOrder);
    ctx.restore();
  }
  roofPath(ctx,item,h);
  ctx.fillStyle=isLibrary ? library[0] : baseRoof; ctx.fill();
  if(profile?.motif && !isLibrary && profile.rows>0) {
    ctx.fillStyle='rgba(224,223,209,.58)';ctx.fill();
  }
  ctx.strokeStyle=b.n ? '#8b8976' : '#b8ae96';
  ctx.lineWidth=.65; if(!fast || b.n) ctx.stroke();
  if(fast || !b.n || item.width<12 || (h<3 && !['stone','chamber'].includes(profile?.motif))) return;
  ctx.save(); ctx.clip();
  const box=item.box;
  if(isLibrary && item.terrace && terrace.complete && terrace.naturalWidth){
    const t=item.terrace;ctx.transform(t.xx,t.xy,t.yx,t.yy,t.corner.x,t.corner.y);
    ctx.drawImage(terrace,0,0);
  } else if(b.i==='617112195') {
    const center=[(box.x0+box.x1)/2,(box.y0+box.y1)/2];
    const inner=ring.map(p=>[center[0]+.70*(p[0]-center[0]),center[1]+.70*(p[1]-center[1])-h]);
    poly(ctx,inner,'#a6aca0');
  } else if(['library','vault','timber','clinic','greenhouse','tower','stone','chamber'].includes(profile?.motif)) roofDetails(ctx,item,pitch,profile.motif);
  ctx.restore();
  if(catColor) {
    ctx.strokeStyle=catColor; ctx.globalAlpha=.32; ctx.lineWidth=.9;
    roofPath(ctx,item,h); ctx.stroke();
    ctx.globalAlpha=1;
  }
}
// 所有图层仍使用 Leaflet 经纬度；只在投影的最后一步旋转和压缩地面。
const base=L.CRS.EPSG3857;
const camera={angle:-24,pitch:.66,active:true};
const origin=base.latLngToPoint(L.latLng(33.6,130.218),0);
let cos,sin;
function setAngle(angle) {
  camera.angle=((angle%360)+360)%360;
  cos=Math.cos(angle*Math.PI/180); sin=Math.sin(angle*Math.PI/180);
}
setAngle(camera.angle);
const origin14=origin.multiplyBy(2**14);
function terrainLift(){
  return camera.study ? 0 : Math.sqrt(1-camera.pitch**2)/ItoTerrain.metres;
}
// 固定屏幕横坐标，沿视线回到地表。陡坡不收敛时用区间求交。
function groundXY(px,py){
  const x=px-origin14.x,y=(py-origin14.y)/camera.pitch;
  const u=origin14.x+x*cos+y*sin,v=origin14.y-x*sin+y*cos;
  const factor=terrainLift()/camera.pitch;
  if(!factor)return L.point(u,v);
  let d=0;
  const offset=d=>(ItoTerrain.elevation(u+sin*d,v+cos*d)-ItoTerrain.datum)*factor;
  for(let i=0;i<12;i++){
    const next=offset(d);
    if(Math.abs(next-d)<.000002)return L.point(u+sin*next,v+cos*next);
    d=next;
  }
  let lo=-45*factor,hi=230*factor;
  for(let k=0;k<26;k++){
    d=(lo+hi)/2;if(d<offset(d))lo=d;else hi=d;
  }
  return L.point(u+sin*d,v+cos*d);
}
function project14(p,height,out=L.point(0,0)){
  const x=p.x-origin14.x,y=p.y-origin14.y;
  out.x=origin14.x+x*cos-y*sin;
  out.y=origin14.y+(x*sin+y*cos)*camera.pitch-(height-ItoTerrain.datum)*terrainLift();
  return out;
}
// 道路和建筑顶点在转动视角时复用墨卡托坐标与地面标高。
const groundPoints=new WeakMap();
function projectGround(ll){
  let ground=groundPoints.get(ll);
  if(!ground || ground.lat!==ll.lat || ground.lng!==ll.lng){
    const p=base.latLngToPoint(ll,14);
    ground={p,height:ItoTerrain.elevation(p.x,p.y),lat:ll.lat,lng:ll.lng};
    groundPoints.set(ll,ground);
  }
  return project14(ground.p,ground.height);
}
const crs=Object.assign(Object.create(base),{
  latLngToPoint(ll,z) {
    if(!camera.active)return base.latLngToPoint(ll,z);
    const point=projectGround(ll),scale=2**(z-14);
    point.x*=scale;point.y*=scale;
    return point;
  },
  pointToLatLng(p,z) {
    if(!camera.active)return base.pointToLatLng(p,z);
    const scale=2**(14-z);
    return base.pointToLatLng(groundXY(p.x*scale,p.y*scale),14);
  }
});
function corners(b) {return [b.getNorthWest(),b.getNorthEast(),b.getSouthEast(),b.getSouthWest()];}
function projectedBounds(map,b,z) {return L.bounds(corners(b).map(p=>map.project(p,z)));}
const groundPanes=new Set(['basemap','landuse','parkingAreas','campusBoundary']);
// 底图折线与面共用本次投影的比例和原点，保留 Leaflet 的像素取整与边界。
function projectGroundPath(points,rings,bounds){
  if(!camera.active || this._map.options.crs!==crs || !(points[0] instanceof L.LatLng))
    return L.Polyline.prototype._projectLatlngs.call(this,points,rings,bounds);
  const map=this._map,origin=map.getPixelOrigin(),scale=2**(map.getZoom()-14);
  const ring=[];
  for(const ll of points){
    const p=projectGround(ll);
    p.x=Math.round(p.x*scale)-origin.x;
    p.y=Math.round(p.y*scale)-origin.y;
    ring.push(p);
    bounds.extend(p);
  }
  rings.push(ring);
}
const GroundSVG=L.SVG.extend({
  _removePath(layer){
    if(layer._projectLatlngs===projectGroundPath)delete layer._projectLatlngs;
    L.SVG.prototype._removePath.call(this,layer);
  },
  _initPath(layer){
    L.SVG.prototype._initPath.call(this,layer);
    if(layer._projectLatlngs===L.Polyline.prototype._projectLatlngs)layer._projectLatlngs=projectGroundPath;
  },
  getEvents(){
    return {...L.SVG.prototype.getEvents.call(this),viewprereset:this._beforeReset};
  },
  _beforeReset(){this._resetting=true;},
  _onZoomEnd(){
    if(!this._resetting)L.SVG.prototype._onZoomEnd.call(this);
  },
  _reset(){
    // viewreset 会依次重投影并裁切所有路径。此前的 zoomend、moveend 无需重复处理。
    try{L.SVG.prototype._reset.call(this);}
    finally{this._resetting=false;}
  },
  _updatePoly(layer,closed){
    L.SVG.prototype._updatePoly.call(this,layer,closed);
    const {weight,noClip,smoothFactor}=layer.options;
    layer._groundClip={rings:layer._rings,view:this._bounds,weight,noClip,smoothFactor};
  },
  _setPath(layer,value){
    if(layer._path.getAttribute('d')!==value)L.SVG.prototype._setPath.call(this,layer,value);
  },
  _updatePaths(){
    if(this._resetting)return;
    const view=this._bounds;
    for(const id in this._layers){
      const layer=this._layers[id],bb=layer._pxBounds,old=layer._groundClip;
      const {weight,noClip,smoothFactor}=layer.options;
      if(old && bb && old.rings===layer._rings && old.weight===weight &&
          old.noClip===noClip && old.smoothFactor===smoothFactor){
        // 两次均完整可见时，简化后的路径相同。空路径仍在画面外时也可复用。
        if(view.contains(bb) && old.view.contains(bb))continue;
        // Leaflet 的多边形按线宽向外裁切；视口边缘和刚进入视口的部分仍交给它处理。
        if(!layer._parts.length && (bb.max.x<view.min.x-weight || bb.min.x>view.max.x+weight ||
            bb.max.y<view.min.y-weight || bb.min.y>view.max.y+weight))continue;
      }
      layer._update();
    }
  }
});
// 旋转后用四角包围盒处理视野、路线缩放与平移边界。
const MapView=L.Map.extend({
  _createRenderer(options){
    if(groundPanes.has(options?.pane) && L.Browser.svg && !this.options.preferCanvas)return new GroundSVG({padding:.25,...options});
    return L.Map.prototype._createRenderer.call(this,options);
  },
  getBounds() {
    const b=this.getPixelBounds();
    return L.latLngBounds([b.min,b.max,b.getTopRight(),b.getBottomLeft()].map(p=>this.unproject(p)));
  },
  getBoundsZoom(b,inside,padding) {
    if(!camera.active) return L.Map.prototype.getBoundsZoom.call(this,b,inside,padding);
    const z=this.getZoom()||0, box=projectedBounds(this,L.latLngBounds(b),z).getSize();
    const size=this.getSize().subtract(L.point(padding||[0,0]));
    const scale=(inside?Math.max:Math.min)(size.x/box.x,size.y/box.y);
    const zoom=this.getScaleZoom(scale,z),snap=this.options.zoomSnap;
    const snapped=snap?(inside?Math.ceil:Math.floor)(zoom/snap)*snap:zoom;
    return Math.min(this.getMaxZoom(),Math.max(this.getMinZoom(),snapped));
  },
  _getBoundsOffset(pixelBounds,b,z) {
    const q=projectedBounds(this,b,z),lo=q.min.subtract(pixelBounds.min),hi=q.max.subtract(pixelBounds.max);
    return L.point(this._rebound(lo.x,-hi.x),this._rebound(lo.y,-hi.y));
  }
});
const terrace=new Image();
terrace.src=document.currentScript.dataset.terrace || 'library-terrace.webp';
const texture=new Image();
texture.src=document.currentScript.dataset.texture || 'atlas-facades.jpg';
function area(r) {
  let a=0;
  for(let i=0,j=r.length-1;i<r.length;j=i++) a+=r[j][0]*r[i][1]-r[i][0]*r[j][1];
  return a/2;
}
function contains(p,ring) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>p.y)!==(b[1]>p.y) && p.x<(b[0]-a[0])*(p.y-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
  }
  return inside;
}
// 缓存每栋楼投影后的屋顶和墙面；拾取与绘图使用同一套几何与遮挡顺序。
const deckId='770575330', deckOccupants=new Set(['770575331','770575332','770575333']);
// 东区 DEM5A z15，在各轮廓点向外约 4 m 取样估计墙脚，避免平台与街道在同一像元内混合。
const libraryApproach=new Map([
  ['130.2262236,33.5981532',23.8],
  ['130.2262894,33.5980240',24.1],
  ['130.2263787,33.5979066',24.3],
  ['130.2265103,33.5977930',26.1],
  ['130.2266936,33.5976873',30.0],
  ['130.2268488,33.5976286',31.8],
  ['130.2270321,33.5975738',34.5],
  ['130.2271684,33.5975659',36.1],
  ['130.2273141,33.5975503',37.5],
  ['130.2273987,33.5975581',40.4],
  ['130.2267500,33.5992651',41.0],
  ['130.2265996,33.5991829',40.9],
  ['130.2264774,33.5990694',40.4],
  ['130.2263364,33.5989284',37.5],
  ['130.2262471,33.5987757',31.8],
  ['130.2262001,33.5986191',30.0],
  ['130.2261672,33.5984704',23.5],
  ['130.2261679,33.5984586',23.5],
  ['130.2261702,33.5984223',23.9],
  ['130.2261719,33.5983938',24.2],
  ['130.2261766,33.5983177',24.0],
]);
// 从西 1 号馆的底图轮廓按桥根两个角点分出连桥。二维底图仍用原始整栋多边形。
function westFootprints(feature) {
  const rings=feature.geometry.coordinates,outer=rings[0];
  const corner=(lng,lat)=>outer.findIndex(p=>Math.abs(p[0]-lng)<1e-7 && Math.abs(p[1]-lat)<1e-7);
  const a=corner(130.2197255,33.5964804),b=corner(130.2197283,33.5964294);
  if(a<0 || b<=a)return null;
  return {main:[[...outer.slice(0,a+1),...outer.slice(b)],...rings.slice(1)],
    bridge:[[...outer.slice(a,b+1),outer[a]]]};
}
// 桥面以西1馆9F、西2馆7F换算的两个楼面标高均值定位。栏杆和板厚为示意。
const bridgeDeck=(CampusLevels[10012235450][2]+8*(CampusLevels[10012235450][3]-CampusLevels[10012235450][2])/10
  +CampusLevels[10019151271][2]+6*(CampusLevels[10019151271][3]-CampusLevels[10019151271][2])/11)/2;
// 桥面标高为估算值（米）。端点来自步道与建筑共用的 OSM 节点。
const bridgeProfiles={
  // 西区连桥属于 West 1 的原始轮廓，导航和桥面高亮共用折线。
  west12:{walk:[10012235450,10019151271],level:'West 1 · 9F / West 2 · 7F',endFloors:['9F','7F'],floorSource:'https://pr-platform.kyushu-u.ac.jp/pr-student/publications/1304',deck:bridgeDeck,
    ends:[[130.2197269,33.5964549],[130.2191818,33.5962709]],bend:[130.219177,33.596437],
    name_zh:'西1－2号馆连桥',name_ja:'ウエスト1・2号館連絡橋',name_en:'West 1–2 walkway'},
  // 中央区三跨均有独立的 PLATEAU 屋面。1－2 号馆按校方 30 m 通行层，
  // Big Sand 东侧沿用同层估算，西侧参考 West 1 号馆底标高。桥面宽度为示意。
  1388121576:{walk:[165694547,165694554],level:'3F',endFloors:['3F','3F'],floorSource:'https://www.artsci.kyushu-u.ac.jp/campus_life/pdf/2026youkou.pdf#page=202',deck:30,cover:CampusLevels[1388121576][3]-30,deckWidth:4.5,
    ends:[[130.2233855,33.5973264],[130.2235026,33.597036]],
    name_zh:'Center 1－2号馆连廊',name_ja:'センター1・2号館渡り廊下',name_en:'Center 1–2 walkway'},
  1388121668:{walk:[165694554,166556363],level:'Center 2 · 2F',endFloors:['2F',null],floorSource:'https://www.artsci.kyushu-u.ac.jp/campus_life/pdf/2026youkou.pdf#page=203',
    ends:[[130.2230096,33.5968778],[130.22280115,33.59681615]],deck:30,cover:CampusLevels[1388121668][3]-30,
    name_zh:'Center 2号馆－Big Sand 连廊',name_ja:'センター2号館・ビッグさんど連絡通路',name_en:'Center 2 – Big Sand walkway'},
  1388121573:{walk:[166556363,10012235450],
    ends:[[130.22214545,33.5965935],[130.22157075,33.596424]],deck:CampusLevels[10012235450][2],cover:CampusLevels[1388121573][3]-CampusLevels[10012235450][2],
    name_zh:'Big Sand－West 1号馆连廊',name_ja:'ビッグさんど・ウエスト1号館連絡通路',name_en:'Big Sand – West 1 walkway'},
  1388121449:{walk:[10012235450,494148473],deck:44.4,ends:[[130.2207063,33.5962267],[130.2207127,33.5961164]],
    name_zh:'西1号馆－Big Leaf 连桥',name_ja:'ウエスト1号館・ビッグリーフ連絡通路',name_en:'West 1 – Big Leaf walkway'},
  1388121673:{walk:[165694554,329404792],level:'Center 2 · 3F',endFloors:['3F',null],floorSource:'https://www.artsci.kyushu-u.ac.jp/campus_life/pdf/2026youkou.pdf#page=203',deck:27,cover:3.3,ends:[[130.2244001,33.597278],[130.2250094,33.5974527]],
    name_zh:'九大 Gate Bridge',name_ja:'九大ゲートブリッジ',name_en:'Kyudai Gate Bridge',
    piers:[[.14,.27],[.86,.73]]},
  1388137366:{deck:33.5,cover:3.3,ends:[[130.2253076,33.5979567],[130.2261702,33.5984223]],
    name_zh:'东区连络桥',name_ja:'イーストゾーン連絡橋',name_en:'East Zone connecting bridge',
    bend:[130.2257302,33.5980923],piers:[[.37,.37],[.74,.74]]}
};
function isBridgePath(f){
  if(f.properties.highway!=='footway' || f.geometry.length<2)return false;
  const matches=(p,q)=>p.lon===q[0] && p.lat===q[1];
  const a=f.geometry[0],b=f.geometry.at(-1);
  return Object.values(bridgeProfiles).some(({ends})=>ends &&
    ((matches(a,ends[0])&&matches(b,ends[1]))||(matches(a,ends[1])&&matches(b,ends[0]))));
}
// 桥板、栏杆、顶棚和桥墩共用投影几何，桥跨下方的空隙也保留在悬浮拾取中。
function bridgeMesh(t,profile,scale,at){
  const faces=[],slab=.55,unit=t.h/(slab+(profile.cover||1));
  const up=(p,m)=>[p[0],p[1]-m*unit];
  const face=(pts,color)=>faces.push({pts,color});
  const line=(a,b,color,width)=>faces.push({pts:[a,b],color,width:Math.max(.6,width)});
  if(profile.piers){
    const asPoint=q=>base.latLngToPoint(L.latLng(q[1],q[0]),14);
    const [a,b]=profile.ends.map(asPoint),k=profile.bend && asPoint(profile.bend);
    const lerp=(v,w,r)=>v.add(w.subtract(v).multiplyBy(r));
    const cut=k && a.distanceTo(k)/(a.distanceTo(k)+k.distanceTo(b));
    const axis=r=>!k ? lerp(a,b,r) : r<cut ? lerp(a,k,r/cut) : lerp(k,b,(r-cut)/(1-cut));
    for(const [toe,head] of profile.piers){
      const p=axis(toe),foot=at(p,ItoTerrain.elevation(p.x,p.y)),top=at(axis(head),profile.deck-slab);
      line([foot.x,foot.y],[top.x,top.y],'#939287',1.05*scale/ItoTerrain.metres);
    }
  }
  let deckRing=t.ring;
  if(profile.deckWidth){
    const [a,b]=profile.ends.map(([lon,lat])=>base.latLngToPoint(L.latLng(lat,lon),14));
    const d=b.subtract(a),normal=L.point(-d.y,d.x).multiplyBy(profile.deckWidth/(2*ItoTerrain.metres*a.distanceTo(b)));
    deckRing=[a.add(normal),b.add(normal),b.subtract(normal),a.subtract(normal)].map(p=>{
      const q=at(p,profile.deck-slab);return [q.x,q.y];
    });
  }
  const deckSign=-Math.sign(area(deckRing));
  const sides=front=>{
    for(let i=0,j=deckRing.length-1;i<deckRing.length;j=i++){
      const a=deckRing[j],b=deckRing[i],dx=b[0]-a[0],dy=b[1]-a[1];
      if((dx*deckSign>0)!==front)continue;
      if(front)face([a,b,up(b,slab),up(a,slab)],'#8c8d82');
      line(up(a,slab+1),up(b,slab+1),'#818779',.14*unit);
      const length=Math.hypot(dx,dy/camera.pitch)*ItoTerrain.metres/scale;
      const n=Math.max(1,Math.ceil(length/(profile.cover?4:2)));
      for(let j=0;j<n;j++){
        const p=[a[0]+dx*j/n,a[1]+dy*j/n];
        line(up(p,slab),up(p,slab+(profile.cover||1)),'#909587',.16*unit);
      }
    }
  };
  sides(false);face(deckRing.map(p=>up(p,slab)),'#d2cbbc');sides(true);
  if(profile.cover){
    const top=slab+profile.cover;
    for(let i=0,j=t.ring.length-1;i<t.ring.length;j=i++){
      const a=t.ring[j],b=t.ring[i];
      if((b[0]-a[0])*t.sign>0)face([up(a,top-.17),up(b,top-.17),up(b,top),up(a,top)],'#898d83');
    }
    face(t.ring.map(p=>up(p,top)),'#cecfc3');
  }
  return faces;
}
function drawBridge(ctx,mesh){
  ctx.save();
  for(const {pts,color,width} of mesh){
    if(!width){poly(ctx,pts,color);continue;}
    ctx.beginPath();ctx.moveTo(...pts[0]);ctx.lineTo(...pts[1]);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
  }
  ctx.restore();
}
// 约每个 DEM 格宽采样一次。按外墙长度求地坪分位数，避免折点密集的一翼主导整栋楼。
function wallGrades(ring){
  const lengths=ring.map((p,i)=>p.distanceTo(ring[(i+1)%ring.length]));
  const perimeter=lengths.reduce((sum,len)=>sum+len,0);
  const count=Math.max(4,Math.ceil(perimeter*ItoTerrain.metres/4)),values=[];
  let edge=0,start=0;
  for(let i=0;i<count;i++){
    const dist=perimeter*(i+.5)/count;
    while(edge<ring.length-1 && start+lengths[edge]<dist)start+=lengths[edge++];
    const a=ring[edge],b=ring[(edge+1)%ring.length],t=lengths[edge]?(dist-start)/lengths[edge]:0;
    values.push(ItoTerrain.elevation(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t));
  }
  return values.sort((a,b)=>a-b);
}
// 独立棚顶只画屋面、边梁和落地柱，梁下通行空间也用于拾取。
function canopyMesh(t,scale){
  const mesh=[],top=t.ring.map(p=>[p[0],p[1]-t.h]),unit=scale/ItoTerrain.metres;
  const edge=Math.max(.45,.16*unit);
  for(let i=0;i<top.length;i++){
    const a=top[i],b=top[(i+1)%top.length],g=t.ground[i];
    if(a[1]+edge<g[1])mesh.push({pts:[[a[0],a[1]+edge],g],width:Math.max(.65,.13*unit),color:'#9b998b'});
    mesh.push({pts:[a,b,[b[0],b[1]+edge],[a[0],a[1]+edge]],color:'#999586'});
  }
  mesh.push({pts:top,color:'#d8d2bd'});
  return mesh;
}
function attach(layer,meta) {
  layer.atlasBuilding=meta;
  // 从原始地理轮廓求长轴，不受旋转后像素取整影响。
  const geographicRings=meta.mainRings || layer.getLatLngs();
  const vertices=geographicRings[0];
  let ux=1,uy=0,longest=0;
  if(CampusFacades[meta.i]?.motif) for(let i=0,j=vertices.length-1;i<vertices.length;j=i++) {
    const a=base.project(vertices[j]),b=base.project(vertices[i]);
    const dx=b.x-a.x,dy=a.y-b.y,len=Math.hypot(dx,dy);
    if(len>longest){ux=dx/len;uy=dy/len;longest=len;}
  }
  // 以地理轮廓定位东端整面，视角反转时入口不会换到另一端。
  let eastEntryEdge=-1;
  if(String(meta.i)==='10012235450'){
    let furthest=-Infinity;
    for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
      const a=vertices[j],b=vertices[i],mid=(a.lng+b.lng)/2;
      if(mid>furthest && Math.abs(b.lat-a.lat)*111320>25){
        furthest=mid;eastEntryEdge=i;
      }
    }
  }
  const footprint=geographicRings.map(r=>r.map(ll=>base.latLngToPoint(ll,14)));
  // 正交旋转和正俯仰比例不会翻转轮廓。以首点为原点计算，保留狭窄内院的方向。
  const signs=footprint.map(r=>Math.sign(area(r.map(p=>[p.x-r[0].x,p.y-r[0].y]))));
  const concave=footprint.map((r,k)=>r.some((a,i)=>{
    const b=r[(i+1)%r.length],c=r[(i+2)%r.length];
    return ((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x))*signs[k]<-1e-10;
  }));
  let wallAngle,wallOrders=[];
  layer.atlasFootBounds=L.bounds(footprint[0]);
  const approach=footprint[0].map((p,i)=>{
    const ll=vertices[i];
    return (meta.i===deckId ? libraryApproach.get(ll.lng.toFixed(7)+','+ll.lat.toFixed(7)) : undefined)
      ?? ItoTerrain.elevation(p.x,p.y);
  });
  const heights=[...approach].sort((a,b)=>a-b);
  const survey=CampusFacades[meta.i],parts=CampusParts[meta.i];
  // 图书馆西侧临低地，屋顶是可步行平台。邻接讲堂与屋顶广场的 DEM 高程约为 41 m。
  const spanId=meta.bridge ? 'west12' : meta.i;
  const span=bridgeProfiles[spanId];
  const city=CampusLevels[meta.i],type=layer.feature.properties.building;
  const platform=deckOccupants.has(meta.i),librarySite=meta.i===deckId;
  const ordinary=!span && !librarySite && !meta.x && !['stone','lawn','chamber'].includes(survey?.motif);
  const samples=ordinary ? wallGrades(footprint[0]) : heights;
  const quantile=q=>samples[Math.floor((samples.length-1)*q)];
  const sourceBase=survey?.heightSource?.base ?? city?.[2] ?? (parts && Math.min(...parts.parts.map(p=>p.base)));
  const baseLevel=span ? span.deck-.55 : sourceBase ?? (librarySite ? heights[0] : platform ? 41 : quantile(.5));
  // 无实测匹配的低层体块参考校内同类实测屋顶到地面的中位高差。
  const fallback=type==='public'?4.5:type==='roof'?2:type==='university'?4:2.8;
  const estimated=ordinary && !city && !survey?.height && !parts;
  const roof=span ? span.deck+(span.cover||1) : librarySite ? 41 : city?.[3] ??
    (parts ? Math.max(...parts.parts.map(p=>p.roof)) : baseLevel+(survey?.height ?? (meta.x?5:fallback)));
  // 通常用外墙较低一侧的地坪作为地上窗带起点；坡上继续遮挡，坡下露出素墙。
  // 体育馆的独立模型自带地下层与入口平台；多段体量保留各自的绝对标高。
  const ref=platform ? 41 : quantile(.2);
  const floor=platform ? 41 : ordinary && !parts && meta.i!==Gym.id && roof>ref ? Math.max(baseLevel,ref) : baseLevel;
  const pavilion=TimberPavilions.get(meta.i,vertices) || SurveyShapes.get(meta.i,vertices,floor,roof);
  layer.atlasLevels={floor,roof,low:Math.min(heights[0],samples[0]),high:Math.max(heights.at(-1),samples.at(-1)),estimated};
  // 旋转后视野的地面包围盒在斜向会很大。先用楼体包围圆和高程范围排除屏幕外对象。
  const center=layer.atlasFootBounds.getCenter();
  const radius=center.distanceTo(layer.atlasFootBounds.max);
  const cx=center.x-origin14.x,cy=center.y-origin14.y;
  const modelMargin=meta.i===Gym.id || meta.i===HE10.id || pavilion || parts ? 5 : 1;
  layer.inView=function(view,scale,origin){
    const x=(origin14.x+cx*cos-cy*sin)*scale-origin.x;
    const width=(radius+modelMargin)*scale;
    if(x+width<view.min.x || x-width>view.max.x)return false;
    const y=(origin14.y+(cx*sin+cy*cos)*camera.pitch)*scale-origin.y;
    const lift=terrainLift()*scale;
    const top=Math.max(roof,this.atlasLevels.high)-ItoTerrain.datum;
    const base=Math.min(floor,this.atlasLevels.low)-ItoTerrain.datum;
    return y+width-lift*base>=view.min.y && y-width-lift*top<=view.max.y;
  };
  const siteHeights=footprint.map((r,k)=>r.map((p,i)=>platform ? 41 : k===0 ? approach[i] : ItoTerrain.elevation(p.x,p.y)));
  // 长墙两端可能同高而中段遇到台地。只保留偏离直线超过 0.2 m 的边的采样。
  const slopeSamples=ordinary && !platform && type!=='roof' && !parts && meta.i!==Gym.id && meta.i!==HE10.id
    ? footprint.map((r,k)=>r.map((b,i)=>{
      const j=(i+r.length-1)%r.length,a=r[j],za=siteHeights[k][j],zb=siteHeights[k][i];
      const n=Math.ceil(a.distanceTo(b)*ItoTerrain.metres/8),points=[];
      let curved=false;
      for(let m=1;m<n;m++){
        const f=m/n,p=a.add(b.subtract(a).multiplyBy(f)),z=ItoTerrain.elevation(p.x,p.y);
        if(Math.abs(z-(za+(zb-za)*f))>.2)curved=true;
        points.push({p,z,f});
      }
      return curved ? points : null;
    })) : null;
  // 没有坡度折点的墙不生成空接地数组，校外小楼可直接走合批绘制。
  const breaks=slopeSamples?.some(r=>r.some(Boolean))?slopeSamples:null;
  const needsWallOrder=concave.some(Boolean);
  // 平面模式使用 Leaflet 的裁切。立体模式由画布按视野投影，避免在 zoomend 和 viewreset 各算一遍。
  const flatProject=layer._project,flatUpdate=layer._update,flatHit=layer._containsPoint;
  layer._project=function(){
    if(!camera.active){
      this.atlasItem=null;
      flatProject.call(this);
    }
  };
  layer._update=function(){
    if(camera.active)return;
    // 首次切回平面时，Leaflet 可能先更新裁切再发出 viewreset。
    if(!this._rings || !this._pxBounds)flatProject.call(this);
    flatUpdate.call(this);
  };
  layer.projectBuilding=function() {
    const map=this._map,scale=2**(map.getZoom()-14),origin=map.getPixelOrigin();
    const at=(p,height)=>project14(p,height).multiplyBy(scale).subtract(origin);
    const lift=terrainLift()*scale;
    // 每栋只换算一次投影原点。沿环投影时同步统计楼体和坡脚范围，避免每个顶点生成临时 Leaflet 对象。
    const ox=origin14.x*scale-origin.x,oy=origin14.y*scale-origin.y-(floor-ItoTerrain.datum)*lift;
    const snap=meta.x && !this.gesturePreview;
    const previous=this.gesturePreview ? this.atlasItem : null;
    const box=previous?.box || {};
    box.x0=box.y0=Infinity;box.x1=box.y1=-Infinity;
    // 每栋楼按固定顶点数量复用坐标。手势预览和正式图层各自持有缓冲区，遮挡关系仍按新投影重算。
    const {rings,grounds}=this.coords??={rings:[],grounds:[]};
    let low=Infinity,high=-Infinity;
    for(let k=0;k<footprint.length;k++){
      const r=footprint[k],ground=grounds[k]??=[],points=rings[k]??=[];
      for(let i=0;i<r.length;i++){
        const p=r[i];
        const u=p.x-origin14.x,v=p.y-origin14.y;
        const x=ox+(u*cos-v*sin)*scale,y=oy+(u*sin+v*cos)*camera.pitch*scale;
        const gy=y+(floor-siteHeights[k][i])*lift;
        const g=ground[i]??=[0,0],q=points[i]??=[0,0];
        g[0]=snap ? Math.round(x) : x;g[1]=snap ? Math.round(gy) : gy;
        q[0]=x;q[1]=y;
        low=Math.min(low,gy);high=Math.max(high,gy);
        if(k===0){
          box.x0=Math.min(box.x0,x);box.x1=Math.max(box.x1,x);
          box.y0=Math.min(box.y0,y);box.y1=Math.max(box.y1,y);
        }
      }
    }
    const h=(roof-floor)*scale*Math.sqrt(1-camera.pitch**2)/ItoTerrain.metres;
    // 连廊和模型会额外扩大范围，复用之前先还原四边。
    const bb=previous ? this._pxBounds : (this._pxBounds=L.bounds([0,0],[0,0]));
    bb.min.x=snap?Math.floor(box.x0):box.x0;
    bb.min.y=Math.min(box.y0-h-2,Math.floor(low));
    bb.max.x=snap?Math.ceil(box.x1):box.x1;
    bb.max.y=Math.max(box.y1+2,Math.ceil(high));
    const contacts=breaks?.map(r=>r.map(edge=>edge?.map(({p,z,f})=>{
      const q=at(p,z);this._pxBounds.extend(q);return [q.x,q.y,f];
    })));
    const ring=rings[0];

    const sign=-signs[0];
    if(needsWallOrder && wallAngle!==camera.angle){
      wallOrders=rings.map((r,k)=>concave[k]?wallPaintOrder(r,k?signs[k]:sign):null);
      wallAngle=camera.angle;
    }
    const item=previous || (this.atlasItem={b:meta,ring,eastEntryEdge,ground:grounds[0],holes:[],sign,box,axis:[0,0]});
    for(let k=1;k<rings.length;k++){
      // 天井朝内，正面判定与相同绕向的外墙相反。绘图和拾取共用此符号。
      const wallSign=signs[k];
      const hole=item.holes[k-1]??={ring:rings[k],ground:grounds[k],reverse:wallSign===-sign,wallSign};
      hole.faceOrder=wallOrders[k];hole.contacts=contacts?.[k];
    }
    item.faceOrder=wallOrders[0];item.contacts=contacts?.[0];
    item.h=h;item.width=box.x1-box.x0;
    item.axis[0]=ux*cos-uy*sin;item.axis[1]=ux*sin+uy*cos;
    item.depth=box.y1+(floor-ItoTerrain.datum)*terrainLift()*scale;
    if(span || (ordinary && type==='roof')){
      // 独立连廊的平面轮廓也用来画地表投影，桥下仍可透视和拾取。
      if(span && !meta.bridge)this.atlasItem.bridgeShade=grounds[0];
      const mesh=span ? (this.atlasItem.bridgeMesh=bridgeMesh(this.atlasItem,span,scale,at))
        : (this.atlasItem.canopy=canopyMesh(this.atlasItem,scale));
      if(span?.walk){
        this.atlasItem.spanId=spanId;
        const line=span.bend ? [span.ends[0],span.bend,span.ends[1]] : span.ends;
        this.atlasItem.walkLine=line.map(([lon,lat])=>{
          const q=at(base.latLngToPoint(L.latLng(lat,lon),14),span.deck+(span.cover||0));
          return [q.x,q.y];
        });
      }
      for(const face of mesh){
        const {pts,width=0}=face;
        let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
        for(let i=0;i<pts.length;i++){
          const x=pts[i][0],y=pts[i][1];
          left=Math.min(left,x-width);right=Math.max(right,x+width);
          top=Math.min(top,y-width);bottom=Math.max(bottom,y+width);
        }
        bb.min.x=Math.min(bb.min.x,left);bb.min.y=Math.min(bb.min.y,top);
        bb.max.x=Math.max(bb.max.x,right);bb.max.y=Math.max(bb.max.y,bottom);
        if(!this.gesturePreview){
          face.hitBounds={left,right,top,bottom};
          if(width)face.segment=pts.map(p=>L.point(p));
        }
      }
    }
    if(meta.i===deckId && !camera.study){
      const corner=at(L.point(57830349/16,26897772/16),roof);
      this.atlasItem.terrace={corner,xx:cos*scale/16,xy:sin*camera.pitch*scale/16,yx:-sin*scale/16,yy:cos*camera.pitch*scale/16};
    }
    const detail=meta.i===Gym.id ? (camera.cityReference ? Gym.lod1 : Gym) : meta.i===HE10.id ? HE10 : pavilion || CompoundBuildings[meta.i];
    if(detail && (!camera.study || camera.study===meta.i)) {
      const verticalScale=!camera.study && meta.i===HE10.id ? (roof-floor)/(roof-baseLevel) : 1;
      const model=detail.placement(this._map,
        this.gesturePreview ? Math.round(camera.angle/4)*4 : camera.angle,
        this.gesturePreview ? Math.round(camera.pitch*32)/32 : camera.pitch,Boolean(camera.study),verticalScale,this.gesturePreview);
      const anchor=base.latLngToPoint(L.latLng(detail.anchorLatLng),14);
      model.y+=(ItoTerrain.elevation(anchor.x,anchor.y)-(pavilion?.base ?? floor))*terrainLift()*scale;
      this.atlasItem.detail=detail;
      this.atlasItem.model=model;
      bb.extend([model.x,model.y]);
      bb.extend([model.x+model.img.canvas.width*model.scale,model.y+model.img.canvas.height*model.scale]);
    }
  };
  layer._containsPoint=function(p) {
    const t=this.atlasItem;
    if(!camera.active)return !!this._parts && !meta.bridge && flatHit.call(this,p);
    if(!t)return false;
    if(!this._pxBounds.contains(p)) return false;
    if(t.jointMask?.columns.get(Math.floor(p.x))?.some(([lo,hi])=>p.y>=lo && p.y<hi))return false;
    if(t.model) return t.detail.hit(t.model,p);
    const mesh=t.bridgeMesh || t.canopy;
    if(mesh)return mesh.some(({pts,width,hitBounds:b,segment})=>{
      if(p.x<b.left || p.x>b.right || p.y<b.top || p.y>b.bottom)return false;
      return width ? L.LineUtil.pointToSegmentDistance(p,segment[0],segment[1])<=width/2 : contains(p,pts);
    });
    const surface=t.h;
    const roof=L.point(p.x,p.y+surface);
    if(contains(roof,t.ring) && !t.holes.some(h=>contains(roof,h.ring))) return true;
    if(hitsFacade(p,t,surface,t.sign))return true;
    for(const hole of t.holes){
      if(!contains(roof,hole.ring))continue;
      if(hitsFacade(p,hole,surface,hole.wallSign))return true;
    }
    return false;
  };
}
// 在同一屏幕横坐标比较两栋楼的地面轮廓。把楼面投影还原到同一标高后，
// 较大的纵坐标在前。仅在横截面能明确分开两个体量时约束绘制顺序。
const spanA=[0,0],spanB=[0,0];
function footprintOrder(a,b) {
  const left=Math.max(a.box.x0,b.box.x0),right=Math.min(a.box.x1,b.box.x1);
  if(right<=left)return 0;
  function span(t,x,out){
    let low=Infinity,high=-Infinity;
    const offset=t.depth-t.box.y1,r=t.ring;
    for(let i=0,j=r.length-1;i<r.length;j=i++){
      const p=r[j],q=r[i];
      if((p[0]>x)===(q[0]>x))continue;
      const y=p[1]+offset+(x-p[0])*(q[1]-p[1])/(q[0]-p[0]);
      low=Math.min(low,y);high=Math.max(high,y);
    }
    out[0]=low;out[1]=high;
  }
  let order=0;
  for(const f of [.5,.125,.875]){
    const x=left+(right-left)*f;
    span(a,x,spanA);span(b,x,spanB);
    const al=spanA[0],ah=spanA[1],bl=spanB[0],bh=spanB[1];
    if(al>ah || bl>bh)continue;
    // 共边的桥端和外墙在相同标高应当重合，抵消屏幕坐标换算的浮点误差。
    const gapA=al-bh,gapB=bl-ah;
    const sign=Math.max(gapA,gapB)<-1e-6 ? 0 : Math.sign(gapA-gapB);
    if(!sign || (order && order!==sign))return 0;
    order=sign;
  }
  return order;
}
// 西2与西3的凹形接合处会同时出现两种前后关系。沿屏幕竖线求屋面与墙面的深度。
function facadeSection(t,x){
  const cuts=[],faces=[],offset=t.depth-t.box.y1;
  function trace(r,ground,contacts,sign,hole){
    const holeCuts=[],walls=[];
    for(let i=0,j=r.length-1;i<r.length;j=i++){
      const a=r[j],b=r[i],dx=b[0]-a[0];
      if((a[0]>x)===(b[0]>x))continue;
      const k=(x-a[0])/dx,base=a[1]+k*(b[1]-a[1]),top=base-t.h;
      cuts.push(top);holeCuts.push(top);
      if(dx*sign<=0)continue;
      let start=ground[j],end=ground[i];
      for(const p of contacts?.[i]||[]){
        if(k<=p[2]){end=p;break;}
        start=p;
      }
      const bottom=start[1]+(x-start[0])*(end[1]-start[1])/(end[0]-start[0]);
      walls.push({top,bottom,m:0,c:base+offset});
    }
    if(!hole){faces.push(...walls);return;}
    holeCuts.sort((a,b)=>a-b);
    for(const wall of walls)for(let i=1;i<holeCuts.length;i+=2){
      const top=Math.max(wall.top,holeCuts[i-1]),bottom=Math.min(wall.bottom,holeCuts[i]);
      if(top<bottom)faces.push({...wall,top,bottom});
    }
  }
  trace(t.ring,t.ground,t.contacts,t.sign,false);
  for(const h of t.holes)trace(h.ring,h.ground,h.contacts,h.wallSign,true);
  cuts.sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i+=2)faces.push({top:cuts[i-1],bottom:cuts[i],m:1,c:t.h+offset});
  return faces;
}
function westJointMask(layers,view,retain=false){
  const pair=layers.filter(({layer})=>['167423390','10019151271'].includes(layer.atlasItem?.b?.i));
  for(const entry of pair)entry.layer.atlasItem.jointMask=null;
  if(pair.length!==2 || !view || camera.study)return;
  const [earlier,later]=pair.map(p=>p.layer.atlasItem);
  const x0=Math.max(earlier.box.x0,later.box.x0),x1=Math.min(earlier.box.x1,later.box.x1);
  const left=Math.floor(Math.max(view.min.x,x0)),right=Math.ceil(Math.min(view.max.x,x1));
  // 复用完整接缝的深度交点，屏幕裁切与命中范围仍按本次视口生成。
  const cached=retain && later.westJoint?.earlier===earlier;
  const columns=cached?later.westJoint.columns:westJointColumns(earlier,later,left,right);
  if(retain && !cached && view.min.x<=x0 && x1<=view.max.x)later.westJoint={earlier,columns};
  if(!columns.size)return;
  const visible=new Map(),path=new Path2D();
  path.rect(view.min.x-2,view.min.y-2,view.max.x-view.min.x+4,view.max.y-view.min.y+4);
  for(const [col,spans] of columns){
    if(col<left || col>=right)continue;
    visible.set(col,spans);
    for(const [lo,hi] of spans)path.rect(col,lo,1,hi-lo);
  }
  if(visible.size)later.jointMask={path,columns:visible};
}
function westJointColumns(earlier,later,left,right){
  const columns=new Map();
  function depth(faces,y){
    let depth=-Infinity;
    for(const f of faces)if(f.top<y && y<f.bottom)depth=Math.max(depth,f.m*y+f.c);
    return depth;
  }
  for(let col=left;col<right;col++){
    const a=facadeSection(earlier,col+.5);
    if(!a.length)continue;
    const b=facadeSection(later,col+.5);
    if(!b.length)continue;
    // 只有屋面和立面之间的交点才能在连续区间内改变前后关系。
    const edges=[];
    for(const u of a)for(const v of b){
      const lo=Math.max(u.top,v.top),hi=Math.min(u.bottom,v.bottom);
      if(lo>=hi || Math.max((u.m-v.m)*lo+u.c-v.c,(u.m-v.m)*hi+u.c-v.c)<=1e-6)continue;
      edges.push(lo,hi);
    }
    if(!edges.length)continue;
    const all=a.concat(b);
    for(const f of all)edges.push(f.top,f.bottom);
    for(const u of a)for(const v of b)if(u.m!==v.m){
      const y=(v.c-u.c)/(u.m-v.m);
      if(y>Math.max(u.top,v.top)&&y<Math.min(u.bottom,v.bottom))edges.push(y);
    }
    edges.sort((u,v)=>u-v);
    const spans=[];
    for(let i=1;i<edges.length;i++){
      const lo=edges[i-1],hi=edges[i];
      if(hi-lo<1e-7)continue;
      const mid=(lo+hi)/2,db=depth(b,mid);
      if(Number.isFinite(db)&&depth(a,mid)>db+1e-6){
        if(spans.length && spans.at(-1)[1]===lo)spans.at(-1)[1]=hi;
        else spans.push([lo,hi]);
      }
    }
    if(spans.length)columns.set(col,spans);
  }
  return columns;
}
function orderBuildings(layers,view,retain=false) {
  const depth=p=>p.layer.atlasItem?.model ? Infinity : p.layer.atlasItem?.depth ?? Infinity;
  // 比较结果只需三种整数，避免对每次浮点差值分配临时对象。
  if(camera.study)layers.sort((a,b)=>depth(a)-depth(b));
  else layers.sort((a,b)=>{
    const da=a.layer.atlasItem.depth,db=b.layer.atlasItem.depth;
    return da<db ? -1 : da>db ? 1 : 0;
  });
  if(!camera.study){
    const candidates=layers.filter(({layer:l})=>l.atlasItem?.ring && !l.atlasItem.b.bridge &&
      l.atlasItem.b.i!==deckId && (!retain || !view || view.intersects(l._pxBounds)));
    candidates.sort((a,b)=>a.layer._pxBounds.min.x-b.layer._pxBounds.min.x);
    const behind=new Map();
    for(let i=0;i<candidates.length;i++){
      const a=candidates[i],bounds=a.layer._pxBounds;
      for(let j=i+1;j<candidates.length;j++){
        const b=candidates[j],bb=b.layer._pxBounds;
        if(bb.min.x>bounds.max.x)break;
        // 候选已按左边界升序排列，前一步已确认横向相交。
        if(bb.max.y<bounds.min.y || bb.min.y>bounds.max.y)continue;
        const first=a.layer.atlasItem,second=b.layer.atlasItem;
        // 正式平移会沿用整栋楼的投影。旋转预览的投影仅用一帧。
        const orders=retain && (first.footprintOrders??=new WeakMap());
        let sign=orders?orders.get(second):undefined;
        if(sign===undefined){
          sign=footprintOrder(first,second);
          if(orders)orders.set(second,sign);
        }
        if(!sign)continue;
        const front=sign>0?a:b,back=sign>0?b:a;
        if(!behind.has(front))behind.set(front,[]);
        behind.get(front).push(back);
      }
    }
    const seen=new Set(),ordered=[];
    function visit(node){
      // 树木只按深度排序，无需参与建筑轮廓的依赖遍历。
      if(node.layer.atlasItem?.tree){ordered.push(node);return;}
      if(seen.has(node))return;
      seen.add(node);
      const blockers=behind.get(node);
      if(blockers)for(const back of blockers)visit(back);
      ordered.push(node);
    }
    layers.forEach(visit);
    for(let i=0;i<layers.length;i++)layers[i]=ordered[i];
  }
  westJointMask(layers,view,retain);
  const parent=layers.findIndex(p=>p.layer.atlasItem?.b?.i===deckId);
  const child=layers.findIndex(p=>deckOccupants.has(p.layer.atlasItem?.b?.i));
  if(child>=0 && parent>child)layers.splice(child,0,layers.splice(parent,1)[0]);
}
function drawBridgeShades(ctx,layers,view){
  for(const {layer} of layers){
    const shade=layer.atlasItem?.bridgeShade;
    if(shade && view.intersects(layer._pxBounds))poly(ctx,shade,'rgba(76,70,58,.14)');
  }
}
function groundExtent(map,visible){
    const origin=map.getPixelOrigin(),scale=2**(14-map.getZoom());
    const extent=L.bounds([visible.min,visible.max,visible.getBottomLeft(),visible.getTopRight()].map(p=>{
      const q=p.add(origin).multiplyBy(scale);return groundXY(q.x,q.y);
    }));
    // 给高楼的屋顶与坡脚留余量。临时投影不改动正式画布的拾取边界。
    extent.min=extent.min.subtract([30,30]);extent.max=extent.max.add([30,30]);
    return extent;
}
function sceneProjection(map){
  const origin=map.getPixelOrigin();
  return [map.getZoom(),origin.x,origin.y,camera.angle,camera.pitch,camera.study,camera.cityReference].join('|');
}
const Renderer=L.Canvas.extend({
  _onClick(event){
    // 楼体路径随地图拖动。Leaflet 已判为拖动的 click 无需计算屏幕坐标或拾取楼体。
    if(event.type==='click' && this._map._draggableMoved(this._map))return;
    L.Canvas.prototype._onClick.call(this,event);
  },
  _update(){
    // Leaflet 平移结束后会清空整个画布。仅同投影平移可复用重叠区域。
    const canvas=this._container,view=this._bounds;
    const shifting=this._map && this._map.containerPointToLayerPoint([0,0]);
    const canReuse=camera.active && this._scene && view && !this._postponeUpdatePaths &&
      !this._redrawRequest && !this._hoverGroup && !this.previewing && canvas.width;
    const size=this._map?.getSize();
    const sameView=canReuse && this._sceneKey && this._projection===sceneProjection(this._map) &&
      this._paintSize?.equals(size);
    const viewport=sameView && L.bounds(shifting,shifting.add(size));
    if(viewport && view.contains(viewport.pad(.04))){
      // 保留下一次拖动的边缘余量。画布、命中检测和标签继续使用相同的图层坐标。
      return;
    }
    this._paintSize=size;
    if(viewport && view.overlaps(viewport.pad(this.options.padding)) &&
      !view.getCenter().round().equals(shifting.add(size.divideBy(2)).round())){
      const buffer=this._panBuffer??=document.createElement('canvas');
      if(buffer.width!==canvas.width)buffer.width=canvas.width;
      if(buffer.height!==canvas.height)buffer.height=canvas.height;
      const ctx=buffer.getContext('2d');
      ctx.globalCompositeOperation='copy';
      ctx.drawImage(canvas,0,0);
      this._previousView=view;
    }
    try{L.Canvas.prototype._update.call(this);}
    finally{this._previousView=null;}
  },
  _initPath(layer){
    this._sceneKey=null;
    L.Canvas.prototype._initPath.call(this,layer);
  },
  _removePath(layer){
    this._sceneKey=null;
    L.Canvas.prototype._removePath.call(this,layer);
  },
  drawGesture(ctx,anchor,screen,k,size,gesture) {
    const map=this._map,origin=map.getPixelOrigin();
    const projected=map.project(anchor,map.getZoom());
    const min=projected.subtract(origin).subtract(screen.divideBy(k)),max=min.add(size.divideBy(k));
    const visible=L.bounds(min,max),extent=groundExtent(map,visible);
    const draw=this.woodland.visible(visible,extent,true,gesture.trees??=[]),scale=2**(map.getZoom()-14);
    // 邻近视角共用稍大的地理范围；超出范围时按原顺序重新筛选全校轮廓。
    if(!gesture.nearBounds?.contains(extent)){
      gesture.nearBounds=extent.pad(.45);
      gesture.nearLayers=gesture.layers.filter(layer=>gesture.nearBounds.intersects(layer.atlasFootBounds));
    }
    const previews=gesture.previews??=new Map();
    for(const layer of gesture.nearLayers){
      if(!layer.inView(visible,scale,origin))continue;
      let entry=previews.get(layer);
      if(!entry){
        entry={layer:{_map:map,options:layer.options}};
        previews.set(layer,entry);
      }
      const preview=entry.layer;
      preview.gesturePreview=k;
      preview.roomHost=layer===this._roomLayer;
      layer.projectBuilding.call(preview);
      if(preview.atlasItem && visible.intersects(preview._pxBounds))draw.push(entry);
    }
    orderBuildings(draw,visible);
    ctx.save();ctx.scale(k,k);ctx.translate(-min.x,-min.y);
    ctx.imageSmoothingEnabled=false;
    if(!camera.study)drawBridgeShades(ctx,draw,visible);
    // 预览画布仅覆盖当前视口，沿用平移重绘的立面边界检测，保留边缘抗锯齿余量。
    const regions=[{left:min.x,top:min.y,right:max.x,bottom:max.y}];
    for(const {layer} of draw){
      const clipped=layer._pxBounds && !visible.contains(layer._pxBounds);
      if(layer.roomHost && !camera.study)this._drawTinted(ctx,layer,visible,true,true);
      else this._drawBuilding(ctx,layer.atlasItem,layer.options?.color,true,clipped?regions:null);
    }
    ctx.restore();
  },
  setRoomLayer(layer) {
    if(layer===this._roomLayer)return;
    for(const item of [this._roomLayer,layer]){
      if(item?._map && item._pxBounds)this._requestRedraw(item);
    }
    this._roomLayer=layer;
  },
  setHoverGroup(group) {
    if(this._hoverGroup===group)return;
    for(const layers of [this._hoverGroup,group]){
      if(layers)for(const layer of layers)this._requestRedraw(layer);
    }
    this._hoverGroup=group;
  },
  _fillStroke(ctx,layer) {
    L.Canvas.prototype._fillStroke.call(this,ctx,layer);
    const room=layer===this._roomLayer;
    if(!camera.active && (room || this._hoverGroup?.includes(layer))){
      ctx.save();ctx.fillStyle=room?'rgba(152,31,67,.39)':'rgba(255,178,58,.5)';ctx.fill('evenodd');
      ctx.strokeStyle=room?'#981f43':'#ad7628';ctx.lineWidth=2;ctx.stroke();ctx.restore();
    }
  },
  _draw() {
    if(!camera.active || !this.woodland){
      this._sceneKey=null;
      return L.Canvas.prototype._draw.call(this);
    }
    const map=this._map,view=this._bounds,origin=map.getPixelOrigin();
    const projection=sceneProjection(map);
    const key=[projection,view.min.x,view.min.y,view.max.x,view.max.y].join('|');
    if(this.previewing)return;
    const reuse=projection===this._projection;
    if(key!==this._sceneKey){
      // 平移只改变视口，仍在缓冲区内的建筑可以沿用原先的投影和像素模型。
      const labelView=view.pad(.02);
      const extent=groundExtent(map,labelView),scale=2**(map.getZoom()-14);
      const trees=this._treePool??=[];
      const layers=this.woodland.visible(view,extent,false,trees),outside=[];
      trees.length=layers.length;
      for(let p=this._drawFirst;p;p=p.next){
        const layer=p.layer;
        if(layer.atlasFootBounds && extent.intersects(layer.atlasFootBounds) && layer.inView(labelView,scale,origin)){
          if(!reuse || !layer.atlasItem)layer.projectBuilding();
          if(labelView.intersects(layer._pxBounds)){
            layers.push(p);
            continue;
          }
        }
        layer.atlasItem=null;
        layer.coords=null;
        layer._pxBounds=null;
        outside.push(p);
      }
      orderBuildings(layers,view,true);
      // 保留所有节点供 Leaflet 增删，只有可见建筑进入绘制与命中检测。
      const buildings=layers.filter(p=>!p.layer.atlasItem?.tree).concat(outside);
      buildings.forEach((p,i)=>{p.prev=buildings[i-1];p.next=buildings[i+1];});
      this._drawFirst=buildings[0];this._drawLast=buildings.at(-1);
      this._projection=projection;
      this._sceneKey=key;
      this._scene=layers;
    }
    const layers=this._scene;
    const ctx=this._ctx,dirty=this._redrawBounds;
    ctx.save();this._drawing=true;
    ctx.imageSmoothingEnabled=false;
    try{
      if(dirty){
        const size=dirty.getSize();ctx.beginPath();ctx.rect(dirty.min.x,dirty.min.y,size.x,size.y);ctx.clip();
      }
      const overlap=reuse && !dirty && this._previousView;
      const regions=overlap && exposedRegions(view,overlap);
      this._paintRegions=regions;
      if(overlap){
        const size=overlap.getSize();
        ctx.drawImage(this._panBuffer,overlap.min.x,overlap.min.y,size.x,size.y);
        ctx.beginPath();
        ctx.rect(view.min.x,view.min.y,view.getSize().x,view.getSize().y);
        ctx.rect(overlap.min.x,overlap.min.y,size.x,size.y);
        ctx.clip('evenodd');
      }
      if(!camera.study)drawBridgeShades(ctx,layers,dirty||view);
      for(const {layer} of layers){
        const tree=layer.atlasItem?.tree;
        if(tree){
          if(overlap && tree.x>=overlap.min.x && tree.y>=overlap.min.y &&
             tree.x+tree.img.canvas.width*tree.scale<=overlap.max.x &&
             tree.y+tree.img.canvas.height*tree.scale<=overlap.max.y)continue;
          if(!dirty || (tree.x<=dirty.max.x && tree.y<=dirty.max.y &&
            tree.x+tree.img.canvas.width*tree.scale>=dirty.min.x && tree.y+tree.img.canvas.height*tree.scale>=dirty.min.y))
            CampusWoodland.draw(ctx,tree);
        }else if(!dirty || layer._pxBounds?.intersects(dirty)){
          const bb=layer._pxBounds;
          if(overlap && (overlap.contains(bb) ||
            !touchesRegion(regions,bb.min.x,bb.min.y,bb.max.x,bb.max.y)))continue;
          ctx.imageSmoothingEnabled=true;
          layer._updatePath();
          ctx.imageSmoothingEnabled=false;
        }
      }
    }finally{this._drawing=false;this._paintRegions=null;ctx.restore();}
  },
  _updatePoly(layer,closed) {
    const t=layer.atlasItem;
    if(!camera.active && layer.atlasBuilding?.bridge)return;
    if(!camera.active||!t) return L.Canvas.prototype._updatePoly.call(this,layer,closed);
    if(!this._drawing || !this._bounds.intersects(layer._pxBounds)) return;
    const room=layer===this._roomLayer;
    if(!camera.study && (room || this._hoverGroup?.includes(layer))){
      return this._drawTinted(this._ctx,layer,this._bounds,room,false);
    }
    this._drawBuilding(this._ctx,t,layer.options.color);
  },
  _drawTinted(ctx,layer,view,room,preview) {
    // 只给本栋绘制出来的像素着色，透明中庭、挑檐空隙及后续前景的遮挡都保留。
    const bb=layer._pxBounds;
    const x=Math.max(view.min.x,Math.floor(bb.min.x)-2),y=Math.max(view.min.y,Math.floor(bb.min.y)-2);
    const w=Math.min(view.max.x,Math.ceil(bb.max.x)+2)-x,h=Math.min(view.max.y,Math.ceil(bb.max.y)+2)-y;
    if(w<=0 || h<=0)return;
    const scale=ctx.getTransform().a,canvas=this._tintCanvas??=document.createElement('canvas');
    const pw=Math.ceil(w*scale),ph=Math.ceil(h*scale);
    // 旋转时包围盒逐帧变化，按块扩容并只拷贝本次使用的范围。
    if(canvas.width<pw || canvas.width>pw*2+128)canvas.width=Math.ceil(pw/128)*128;
    if(canvas.height<ph || canvas.height>ph*2+128)canvas.height=Math.ceil(ph/128)*128;
    const buf=canvas.getContext('2d');
    buf.setTransform(scale,0,0,scale,-x*scale,-y*scale);buf.clearRect(x,y,pw/scale+1,ph/scale+1);
    this._drawBuilding(buf,layer.atlasItem,layer.options.color,preview,null);
    buf.save();buf.globalCompositeOperation='source-atop';
    buf.fillStyle=room?'rgba(152,31,67,.39)':'rgba(255,178,58,.46)';
    buf.fillRect(x,y,w,h);buf.restore();
    ctx.drawImage(canvas,0,0,pw,ph,x,y,pw/scale,ph/scale);
  },
  _drawBuilding(ctx,t,color,preview=false,regions=this._paintRegions) {
    if(t.tree)return CampusWoodland.draw(ctx,t.tree);
    if(t.model)return t.detail.draw(ctx,t.model);
    if(camera.study) {
      roofPath(ctx,t,0);ctx.fillStyle='#d8d3c3';ctx.fill();
      ctx.strokeStyle='#b9b7a7';ctx.lineWidth=.7;ctx.stroke();return;
    }
    if(t.bridgeMesh || t.canopy){
      drawBridge(ctx,t.bridgeMesh || t.canopy);
      if(t.walkLine && this.routeBridges?.has(t.spanId)){
        ctx.save();
        ctx.beginPath();ctx.moveTo(...t.walkLine[0]);
        for(let i=1;i<t.walkLine.length;i++)ctx.lineTo(...t.walkLine[i]);
        ctx.strokeStyle='#fff';ctx.lineWidth=8;ctx.stroke();
        ctx.strokeStyle='#8b1f41';ctx.lineWidth=5;ctx.stroke();
        ctx.restore();
      }
      return;
    }
    if(t.jointMask){
      ctx.save();ctx.clip(t.jointMask.path,'evenodd');
    }
    // 全校视角转动时用窗带替代逐面裁切的窗格，保留中央图书馆的屋顶平台。
    const bands=preview && (!t.b.n || t.h<48 || (t.b.i!==deckId && this._map.getZoom()<=17));
    building(ctx,t,bands,t.b.n && !t.b.x && color,
      texture.complete && texture.naturalWidth ? texture : null,camera.pitch,regions);
    if(t.jointMask)ctx.restore();
  }
});
return {camera,setAngle,crs,groundXY,MapView,Renderer,attach,project14,westFootprints,bridgeProfiles,isBridgePath,contains,projectedBounds,texture};
})();
