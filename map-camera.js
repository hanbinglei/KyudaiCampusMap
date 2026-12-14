// 转动时按新朝向绘制楼体，纯缩放时复用同一张预览，松手后校准全部图层。
const zoomRebaseScale=.85;
function zoomPreviewFrame(cached,screen,size,k){
  // 双指移动时锚点也会漂移，四边都还在缓存内才可复用。
  if(cached && screen.x<=k*cached.screen.x && size.x-screen.x<=k*(cached.size.x-cached.screen.x) &&
      screen.y<=k*cached.screen.y && size.y-screen.y<=k*(cached.size.y-cached.screen.y))return cached;
  if(k>=1)return {screen,size};
  // 按锚点两侧分别留出缩到下次底图切换时所需的余量。
  const left=screen.divideBy(zoomRebaseScale).ceil();
  const right=size.subtract(screen).divideBy(zoomRebaseScale).ceil();
  return {screen:left,size:left.add(right)};
}
function installMapCamera(map,atlas,renderer,getBuildings,clearHover){
  const root=map.getContainer(),pane=map.getPane('mapPane');
  const stage=document.createElement('div');stage.className='atlas-stage';
  pane.before(stage);stage.appendChild(pane);
  const compass=document.getElementById('atlas-turn'),hint=document.getElementById('camera-hint');
  const canvas=document.createElement('canvas');canvas.className='atlas-preview';
  const ctx=canvas.getContext('2d'),rad=Math.PI/180,homePitch=.66;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
  const delta=a=>((a+180)%360+360)%360-180;
  const enabled=()=>atlas.camera.active && !atlas.camera.study;
  let gesture=null,frame=0,blockClick=0,restoreDrag=false,hintTimer=0;
  // 保留 Leaflet 管理的锚点、图标边距和弹窗尖角，仅给屏幕图层补偿相机变换。
  const overlays=new Map(), screenPanes=['markerPane','shadowPane','tooltipPane','popupPane'].map(n=>map.getPane(n));
  function track(layer){
    if(!(layer instanceof L.Marker || layer instanceof L.DivOverlay))return;
    for(const el of [layer.getElement(),layer._shadow]){
      if(el && screenPanes.includes(el.parentNode) && !el.classList.contains('bldg-label'))overlays.set(el,layer);
    }
  }
  map.eachLayer(track);
  map.on('layeradd',e=>track(e.layer));
  map.on('layerremove',({layer})=>{
    if(layer instanceof L.Marker || layer instanceof L.DivOverlay){
      for(const [el,owner] of overlays)if(owner===layer){el.style.translate='';overlays.delete(el);}
    }
  });
  function clearOverlayTransforms(){
    for(const pane of screenPanes)pane.style.transform='';
    for(const el of overlays.keys())el.style.translate='';
  }
  function indicator(angle,pitch){
    // 屏幕上的北向也受俯仰投影影响。
    const direction=Math.atan2(Math.sin(angle*rad),Math.cos(angle*rad)*pitch)/rad;
    compass.firstElementChild.style.transform='rotate('+direction+'deg)';
  }
  function sync(){
    indicator(atlas.camera.angle,atlas.camera.pitch);
    if(atlas.camera.active)map.touchZoom.disable();else map.touchZoom.enable();
    compass.hidden=!atlas.camera.active;
    if(compass.hidden)hint.hidden=true;
  }
  map.on('popupopen',()=>{hint.hidden=true;});
  function point(e){
    const r=gesture?.rect || root.getBoundingClientRect();return L.point(e.clientX-r.left,e.clientY-r.top);
  }
  map.on('resize',()=>{if(gesture)gesture.rect=root.getBoundingClientRect();});
  function begin(kind,p){
    map.stop();clearHover();hint.hidden=true;
    const angle=atlas.camera.angle,pitch=atlas.camera.pitch,z=map.getZoom();
    gesture={kind,rect:root.getBoundingClientRect(),start:p,screen:p,geo:map.containerPointToLatLng(p),angle,pitch,z,
      startAngle:angle,startPitch:pitch,startZoom:z,baseAngle:angle,basePitch:pitch,
      baseScreen:p,layers:getBuildings(),moved:false};
  }
  function commit(g,final,level=Math.round(g.z)){
    g.zoomImage=null;g.view=null;
    const zoom=clamp(level,map.getMinZoom(),map.getMaxZoom());
    const wasPreview=renderer.previewing;
    const changed=Math.abs(delta(atlas.camera.angle-g.angle))>.0001 || atlas.camera.pitch!==g.pitch ||
      map.getZoom()!==zoom || map.latLngToContainerPoint(g.geo).distanceTo(g.screen)>1;
    atlas.setAngle(g.angle);atlas.camera.pitch=g.pitch;
    const centre=map.unproject(map.project(g.geo,zoom).add(map.getSize().divideBy(2)).subtract(g.screen),zoom);
    // 大角度转动中仅校准底图。同一帧继续画预览，松手再生成正式楼体和拾取顺序。
    renderer.previewing=!final;
    if(final){
      clearOverlayTransforms();
      stage.style.transform='';
      root.classList.remove('atlas-gesture','atlas-scale-preview');
      canvas.remove();
    }
    if(changed)map._resetView(centre,zoom,true);
    else if(final && wasPreview){
      // 缩小时底图可能已经到达目标级别，只补回上次预览跳过的建筑和标签。
      renderer._redrawBounds=null;
      renderer._redraw();
      updateLabels();
    }
    if(final && map.options.maxBounds)map.panInsideBounds(map.options.maxBounds,{animate:false});
    // 部分缩放已在预览中到达目标层级，松手时未必还有 moveend。
    if(final)map.fire('atlasgestureend');
    indicator(g.angle,g.pitch);
    g.baseAngle=g.angle;g.basePitch=g.pitch;g.baseScreen=map.latLngToContainerPoint(g.geo);
  }
  function previewTransform(g){
    const turn=delta(g.angle-g.baseAngle)*rad,k=2**(g.z-map.getZoom());
    const co=Math.cos(turn),si=Math.sin(turn),p=g.pitch,base=g.basePitch;
    const a=k*co,b=k*p*si,c=-k*si/base,d=k*p*co/base;
    const matrix=new DOMMatrix([a,b,c,d,g.screen.x-a*g.baseScreen.x-c*g.baseScreen.y,
      g.screen.y-b*g.baseScreen.x-d*g.baseScreen.y]);
    return {k,turn,matrix,inverse:matrix.inverse(),offset:map.layerPointToContainerPoint([0,0])};
  }
  function groundCovers({inverse,offset},size){
    // 偏心旋转或平移后，各侧余量不同。反投影四角，同时核对地形与校界遮罩。
    const view=new L.Bounds();
    for(const x of [0,size.x])for(const y of [0,size.y]){
      const q=inverse.transformPoint(new DOMPoint(x,y));
      view.extend([q.x-offset.x,q.y-offset.y]);
    }
    const mask=map._paneRenderers.campusBoundary?._bounds;
    return (!mask || mask.contains(view)) && ItoTerrain.covers(map,view);
  }
  function paint(){
    frame=0;
    const g=gesture;if(!g || !g.moved)return;
    const size=map.getSize();
    let transform=previewTransform(g);
    if(Math.abs(transform.turn)>.64 || transform.k>2.2 || transform.k<zoomRebaseScale ||
        g.baseScreen.distanceTo(g.screen)>Math.min(size.x,size.y)*.35 || !groundCovers(transform,size)){
      // 先补齐底图再提交当前帧，向下取整保证新画面只需放大。
      commit(g,false,Math.floor(g.z));
      transform=previewTransform(g);
    }
    const {k,turn,matrix,inverse,offset}=transform,p=g.pitch,base=g.basePitch;
    stage.style.transform=matrix.toString();
    root.classList.add('atlas-gesture');
    const counter=new DOMMatrix().translate(-offset.x,-offset.y).multiply(inverse).translate(offset.x,offset.y);
    for(const pane of screenPanes){pane.style.transformOrigin='0 0';pane.style.transform=counter.toString();}
    const anchors=[];
    for(const [el,layer] of overlays){
      layer.stopPlayback?.();
      const ll=layer.getLatLng();
      if(ll)anchors.push([el,layer,ll,layer._bus ? map.layerPointToContainerPoint(L.DomUtil.getPosition(el)) : map.latLngToContainerPoint(ll)]);
    }
    if(renderer._container){
      // 视角固定时整幅画面只做等比缩放和平移。缓冲区覆盖当前视野即可直接复用。
      const flat=turn===0 && p===base;
      const covers=!renderer.previewing && flat && renderer._bounds && [new DOMPoint(0,0),new DOMPoint(size.x,size.y)].every(pt=>{
        const q=inverse.transformPoint(pt);return renderer._bounds.contains(L.point(q.x-offset.x,q.y-offset.y));
      });
      root.classList.toggle('atlas-scale-preview',Boolean(covers));
      const zoomOnly=flat && (g.kind==='wheel'||g.kind==='touch'||g.kind==='settle');
      if(!zoomOnly)g.zoomImage=null;
      const bitmap=zoomOnly && !covers ? zoomPreviewFrame(g.zoomImage,g.screen,size,k) : null;
      const reuse=bitmap && bitmap===g.zoomImage;
      const drawSize=bitmap?.size || size,drawAnchor=bitmap?.screen || g.screen;
      if(!covers){
        if(!canvas.isConnected)renderer._container.before(canvas);
        if(canvas.width!==drawSize.x)canvas.width=drawSize.x;
        if(canvas.height!==drawSize.y)canvas.height=drawSize.y;
        const transform=new DOMMatrix().translate(-offset.x,-offset.y).multiply(inverse);
        if(bitmap)transform.translateSelf(g.screen.x,g.screen.y).scaleSelf(k).translateSelf(-drawAnchor.x,-drawAnchor.y);
        canvas.style.transform=transform.toString();
        if(!reuse)ctx.clearRect(0,0,drawSize.x,drawSize.y);
      }
      const old=atlas.camera.angle,oldPitch=atlas.camera.pitch;
      try{
        atlas.setAngle(g.angle);atlas.camera.pitch=g.pitch;
        const anchor=map.project(g.geo,map.getZoom());
        g.view={angle:g.angle,pitch:g.pitch,zoom:g.z,matrix};
        for(const [el,layer,ll,basePoint] of anchors){
          const target=layer.options.groundAnchor
            ? matrix.transformPoint(basePoint)
            : map.project(ll,map.getZoom()).subtract(anchor).multiplyBy(k).add(g.screen);
          el.style.translate=(target.x-basePoint.x)+'px '+(target.y-basePoint.y)+'px';
          if(Number.isFinite(layer._roadHeading))updateVehicleFacing(layer,layer._roadHeading);
        }
        if(!covers && !reuse){
          renderer.drawGesture(ctx,g.geo,drawAnchor,bitmap ? 1 : k,drawSize,g);
          g.zoomImage=bitmap;
        }
      }finally{atlas.setAngle(old);atlas.camera.pitch=oldPitch;}
    }
    map.fire('atlaspreview');
    indicator(g.angle,g.pitch);
  }
  function schedule(){
    gesture.moved=true;
    if(!frame)frame=requestAnimationFrame(paint);
  }
  function finish(){
    cancelAnimationFrame(frame);frame=0;
    const g=gesture;gesture=null;
    if(g?.moved){commit(g,true);if(g.kind!=='wheel')blockClick=performance.now()+250;}
    if(restoreDrag){map.dragging.enable();restoreDrag=false;}
  }
  function useEvent(e){e.preventDefault();e.stopImmediatePropagation();}
  // 滚轮和触控板共享一段连续手势，停下时才吸附到整数缩放级别。
  function wheelFrame(now){
    const g=gesture;
    if(g?.kind!=='wheel')return;
    const settling=now-g.lastWheel>=100;
    const offset=g.targetZoom-g.startZoom;
    const target=settling ? g.startZoom+Math.sign(offset)*Math.round(Math.abs(offset)) : g.targetZoom;
    const dt=clamp(now-g.lastFrame,1,50);
    g.lastFrame=now;
    g.z+=(target-g.z)*(1-Math.exp(-dt/40));
    if(settling && Math.abs(target-g.z)<.025){
      g.z=target;
      finish();
      return;
    }
    paint();
    frame=requestAnimationFrame(wheelFrame);
  }
  root.addEventListener('wheel',e=>{
    if(!enabled() || !map.scrollWheelZoom.enabled() || e.target.closest('.leaflet-popup,.leaflet-control'))return;
    useEvent(e);
    if(gesture?.kind==='settle')finish();
    if(gesture && gesture.kind!=='wheel')return;
    // 像素模式沿用事件位移，避免高分屏把单次滚动缩小到吸附阈值以内。
    const pixels=e.deltaMode===0 && Number.isFinite(e.deltaY) ? -e.deltaY : L.DomEvent.getWheelDelta(e);
    const change=clamp(pixels/100,-1,1);
    if(!change)return;
    const now=performance.now();
    if(!gesture){
      if(clamp(map.getZoom()+change,map.getMinZoom(),map.getMaxZoom())===map.getZoom())return;
      begin('wheel',point(e));
      Object.assign(gesture,{targetZoom:gesture.z,lastFrame:now-16,moved:true});
      frame=requestAnimationFrame(wheelFrame);
    }else if(gesture.view){
      // 在上一帧画面里反查新指针下的地面点。滚轮连续输入时也能换焦点。
      const cursor=point(e);
      if(cursor.distanceTo(gesture.screen)>2){
        const base=gesture.view.matrix.inverse().transformPoint(cursor);
        gesture.baseScreen=L.point(base.x,base.y);
        gesture.geo=map.containerPointToLatLng(gesture.baseScreen);
        gesture.screen=cursor;
        gesture.zoomImage=null;
      }
    }
    gesture.targetZoom=clamp(gesture.targetZoom+change,map.getMinZoom(),map.getMaxZoom());
    gesture.lastWheel=now;
  },{capture:true,passive:false});
  root.addEventListener('pointerdown',()=>{
    if(gesture?.kind==='wheel' || gesture?.kind==='settle')finish();
  },true);
  function mouseStart(e){
    if(!enabled() || gesture || !((e.button===2)||(e.button===0&&e.ctrlKey)))return;
    if(e.target.closest('.leaflet-popup,.leaflet-control'))return;
    useEvent(e);begin('mouse',point(e));
  }
  function orbit(dx,dy){
    const g=gesture;if(!g.moved && Math.hypot(dx,dy)<3)return;
    g.angle=g.startAngle+dx*.5;
    g.pitch=Math.sin(clamp(Math.asin(g.startPitch)/rad+dy*.22,25,76)*rad);
    schedule();
  }
  root.addEventListener('pointerdown',()=>{if(!gesture)blockClick=0;},true);
  root.addEventListener('mousedown',mouseStart,true);
  root.addEventListener('contextmenu',e=>{if(enabled() && !e.target.closest('.leaflet-popup,.leaflet-control'))useEvent(e);},true);
  window.addEventListener('mousemove',e=>{
    const g=gesture;if(g?.kind!=='mouse')return;
    const v=point(e).subtract(g.start);
    useEvent(e);orbit(v.x,v.y);
  },true);
  window.addEventListener('mouseup',e=>{
    if(gesture?.kind==='mouse'){useEvent(e);finish();}
  },true);
  root.addEventListener('click',e=>{if(performance.now()<blockClick)useEvent(e);},true);

  function pair(touches){
    const a=point(touches[0]),b=point(touches[1]),v=b.subtract(a);
    return {mid:a.add(b).divideBy(2),length:Math.max(1,a.distanceTo(b)),angle:Math.atan2(v.y,v.x)/rad};
  }
  function startPair(g,v){
    Object.assign(g,{last:v.angle,twist:0,length:v.length,mode:null,rotating:false,
      start:v.mid,startAngle:g.angle,startPitch:g.pitch,startZoom:g.z,panOrigin:null,single:null});
  }
  function resumePair(g,touches){
    // 以新双指中点下的地面为锚。先画完上一帧，避免漏掉单指最后一段位移。
    if(frame){cancelAnimationFrame(frame);paint();}
    const v=pair(touches);
    const base=g.view ? g.view.matrix.inverse().transformPoint(v.mid) : v.mid;
    g.baseScreen=L.point(base.x,base.y);
    g.geo=map.containerPointToLatLng(g.baseScreen);
    g.screen=v.mid;
    g.zoomImage=null;
    startPair(g,v);
  }
  const capture={capture:true,passive:false};
  root.addEventListener('touchstart',e=>{
    if(!enabled())return;
    if(gesture?.kind==='settle')finish();
    if(gesture?.kind==='touch'){
      useEvent(e);
      if(e.touches.length===2)resumePair(gesture,e.touches);
      return;
    }
    if(e.touches.length!==2 || gesture || e.target.closest('.leaflet-popup,.leaflet-control'))return;
    useEvent(e);restoreDrag=map.dragging.enabled();map.dragging.disable();
    const v=pair(e.touches);begin('touch',v.mid);
    startPair(gesture,v);
  },capture);
  root.addEventListener('touchmove',e=>{
    const g=gesture;if(g?.kind!=='touch')return;
    useEvent(e);
    if(g.single && e.touches.length===1){
      const move=point(e.touches[0]).subtract(g.single.finger);
      if(!g.single.moving && move.distanceTo([0,0])<3)return;
      g.single.moving=true;
      g.screen=g.single.screen.add(move);
      schedule();return;
    }
    if(e.touches.length!==2)return;
    const v=pair(e.touches),shift=v.mid.subtract(g.start),ratio=v.length/g.length;
    g.twist+=delta(v.angle-g.last);g.last=v.angle;
    const zoomDelta=Math.log2(ratio);
    // 先上下滑再拉开双指时保留刚才的俯仰，从当前位置接着缩放或旋转。
    if(g.mode==='tilt' && (Math.abs(zoomDelta)>.12 || Math.abs(g.twist)>8)){
      g.mode='orbit';
      g.panOrigin=v.mid;
    }
    if(!g.mode){
      if(Math.abs(g.twist)>4 || Math.abs(zoomDelta)>.065)g.mode='orbit';
      else if(Math.abs(shift.y)>10 && Math.abs(shift.y)>Math.abs(shift.x)*1.5)g.mode='tilt';
      else if(Math.abs(shift.x)>10)g.mode='orbit';else return;
    }
    if(g.mode==='tilt'){
      g.pitch=Math.sin(clamp(Math.asin(g.startPitch)/rad+shift.y*.24,25,76)*rad);
    }else{
      // 缩放时忽略手指的小幅角度抖动。一旦开始转动就持续跟随到手势结束。
      if(Math.abs(g.twist)>4)g.rotating=true;
      g.angle=g.startAngle+(g.rotating ? g.twist : 0);
      g.z=clamp(g.startZoom+zoomDelta,map.getMinZoom(),map.getMaxZoom());
      g.screen=g.panOrigin ? g.start.add(v.mid.subtract(g.panOrigin)) : v.mid;
    }
    schedule();
  },capture);
  function touchEnd(e){
    const g=gesture;
    if(g?.kind!=='touch')return;
    useEvent(e);
    if(e.type!=='touchcancel' && e.touches.length){
      // 仍有指尖贴着地图，沿用当前投影。全部松开后再吸附到整数缩放档。
      if(e.touches.length===1)g.single={finger:point(e.touches[0]),screen:g.screen};
      else if(e.touches.length===2)resumePair(g,e.touches);
      return;
    }
    const target=Math.round(g.z);
    if(e.type==='touchcancel' || !g.moved || Math.abs(target-g.z)<.01 ||
       matchMedia('(prefers-reduced-motion: reduce)').matches){
      finish();return;
    }
    // 沿手指松开时的锚点平滑落到清晰的整数档，下一次按下可直接接管。
    cancelAnimationFrame(frame);
    g.kind='settle';
    const from=g.z;
    let elapsed=0,last=performance.now();
    function settle(now){
      if(gesture!==g)return;
      elapsed+=clamp(now-last,0,32);
      last=now;
      const t=Math.min(1,elapsed/160);
      g.z=from+(target-from)*t*t*(3-2*t);
      if(t===1){finish();return;}
      paint();
      frame=requestAnimationFrame(settle);
    }
    frame=requestAnimationFrame(settle);
  }
  root.addEventListener('touchend',touchEnd,capture);
  root.addEventListener('touchcancel',touchEnd,capture);
  window.addEventListener('blur',finish);
  map.on('resize',finish);

  function step(angle,pitch){
    if(!enabled())return;
    finish();begin('key',map.getSize().divideBy(2));
    gesture.angle=angle;gesture.pitch=pitch;gesture.moved=true;finish();
  }
  let compassDragged=false;
  compass.onpointerdown=e=>{
    if(!enabled() || !e.isPrimary || e.button!==0 || gesture)return;
    compassDragged=false;begin('compass',map.getSize().divideBy(2));
    gesture.pointer=point(e);compass.setPointerCapture(e.pointerId);
  };
  compass.onpointermove=e=>{
    if(!e.isPrimary || gesture?.kind!=='compass')return;
    const v=point(e).subtract(gesture.pointer);orbit(v.x,v.y);
    compassDragged=gesture.moved;
  };
  compass.onlostpointercapture=()=>{if(gesture?.kind==='compass')finish();};
  compass.onclick=e=>{
    if(!compassDragged || e.detail===0)step(0,homePitch);
    compassDragged=false;
  };
  compass.onkeydown=e=>{
    const cam=atlas.camera;
    if(e.key==='Home'){e.preventDefault();step(0,homePitch);}
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault();const degrees=Math.asin(cam.pitch)/rad;
      step(cam.angle+(e.key==='ArrowRight'?15:e.key==='ArrowLeft'?-15:0),
        Math.sin(clamp(degrees+(e.key==='ArrowUp'?5:e.key==='ArrowDown'?-5:0),25,76)*rad));
    }
  };
  function setLanguage(lang){
    const {reset,mouse,touch}=MapUI[lang] || MapUI.en;
    hint.textContent=matchMedia('(pointer: coarse)').matches?touch:mouse;
    compass.title=reset+' · '+hint.textContent;compass.setAttribute('aria-label',reset);
    clearTimeout(hintTimer);
    let show=true;try{show=!sessionStorage.getItem('ito-camera-hint');sessionStorage.setItem('ito-camera-hint','1');}catch{}
    hint.hidden=!show || !enabled();hintTimer=setTimeout(()=>{hint.hidden=true;},6500);
  }
  // 两次相机事件之间车辆仍在移动，沿用上一帧已显示的视角补偿位置。
  function alignVehicle(marker,heading){
    const view=gesture?.view;
    if(!view){updateVehicleFacing(marker,heading);return;}
    const el=marker.getElement(),base=map.layerPointToContainerPoint(L.DomUtil.getPosition(el));
    const {angle,pitch}=atlas.camera;
    try{
      atlas.setAngle(view.angle);atlas.camera.pitch=view.pitch;
      const target=view.matrix.transformPoint(base);
      el.style.translate=(target.x-base.x)+'px '+(target.y-base.y)+'px';
      const card=marker._busPopup?.getElement();
      if(card)card.style.translate=el.style.translate;
      updateVehicleFacing(marker,heading);
    }finally{atlas.setAngle(angle);atlas.camera.pitch=pitch;}
  }
  function displayedLayerPoint(layerPoint){
    const p=map.layerPointToContainerPoint(layerPoint);
    return gesture?.view ? gesture.view.matrix.transformPoint(p) : p;
  }
  // 基准页读正在显示的预览视角；双指或滚轮松开前，Leaflet 仍保留起始视角。
  function displayedView(anchor){
    const view=gesture?.view,p=displayedLayerPoint(map.latLngToLayerPoint(anchor));
    return {x:p.x,y:p.y,zoom:view?.zoom??map.getZoom(),angle:view?.angle??atlas.camera.angle,
      pitch:view?.pitch??atlas.camera.pitch,active:atlas.camera.active,preview:Boolean(view)};
  }
  sync();return {sync,setLanguage,finish,alignVehicle,displayedView,displayedLayerPoint};
}
