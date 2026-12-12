/* 昭和巴士 GTFS。轨迹坐标为 [经度,纬度]，时刻以运行日零点后的秒表示。 */
// 相邻站同一分钟时，沿轨迹里程重分配两侧锚点之间的行驶时间。
// 只供动画用；真实停站、首发和末到时间都是固定锚点。
function showaMotionTimes(times,distances){
  const result=times.slice(),last=distances.length-1;
  const flexible=i=>i>0 && i<last && times[2*i]===times[2*i+1] &&
    (times[2*i]===times[2*i-1] || times[2*i+1]===times[2*i+2]);
  let a=0;
  while(a<last){
    let b=a+1;
    while(flexible(b))b++;
    const from=times[2*a+1],duration=times[2*b]-from;
    const length=distances[b]-distances[a];
    if(length>0 && duration>0){
      for(let j=a+1;j<b;j++){
        const t=from+duration*(distances[j]-distances[a])/length;
        result[2*j]=result[2*j+1]=t;
      }
    }
    a=b;
  }
  return result;
}
// 仅平滑时刻表推算。无停站间隔时两侧速度连续，有停站间隔时到发速度为零。
function showaMotionLegs(times,distances){
  const legs=[];
  for(let i=1;i<distances.length;i++){
    const start=times[2*i-1],duration=times[2*i]-start,length=distances[i]-distances[i-1];
    legs.push({start,duration,length,mean:duration>0?length/duration:0});
  }
  for(let i=0;i<legs.length;i++){
    const leg=legs[i],before=legs[i-1],after=legs[i+1];
    leg.entry=before && times[2*i]===leg.start?Math.min(before.mean,leg.mean):0;
    leg.exit=after && times[2*i+2]===after.start?Math.min(after.mean,leg.mean):0;
    leg.ramp=Math.min(2,leg.duration/4);
    // 两端梯形和中段矩形的面积之和等于区间里程。
    leg.cruise=leg.duration>0?(leg.length-leg.ramp*(leg.entry+leg.exit)/2)/(leg.duration-leg.ramp):0;
  }
  return legs;
}
function showaLegDistance(leg,time){
  const t=time-leg.start;
  if(t<=0)return 0;
  if(t>=leg.duration)return leg.length;
  const {ramp,entry,exit,cruise}=leg;
  if(t<ramp)return t*(entry+(cruise-entry)*t/(2*ramp));
  const remaining=leg.duration-t;
  if(remaining<ramp)return leg.length-remaining*(exit+(cruise-exit)*remaining/(2*ramp));
  return ramp*(entry+cruise)/2+(t-ramp)*cruise;
}
const SHOWA_POLL_SECONDS=30;
function showaFleet(feed) {
  const motion=new WeakMap();
  const lengths=new Map(), days=new Map();
  function active(date) {
    if(days.has(date))return days.get(date);
    const key=date.replaceAll('-',''), weekday=new Date(date+'T00:00:00Z').getUTCDay();
    if(key<feed.start || key>feed.end)return [];
    const runs=feed.trips.filter(([,service])=>{
      const exception=feed.exceptions[service]?.[key], cal=feed.calendars[service];
      return exception ? exception===1 : cal && cal[0]<=key && key<=cal[1] && cal[2][weekday]==='1';
    });
    if(days.size>=3)days.clear();
    days.set(date,runs);
    return runs;
  }
  function distanceAt(cum,index) {
    const i=Math.floor(index), f=index-i;
    return cum[i]+f*((cum[i+1]??cum[i])-cum[i]);
  }
  function pointAt(points,cum,d) {
    let lo=0,hi=cum.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(cum[mid]<=d)lo=mid;else hi=mid;}
    const a=points[lo],b=points[hi],f=(d-cum[lo])/(cum[hi]-cum[lo]||1);
    return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
  }
  function shapeLengths(shape){
    if(!lengths.has(shape)){
      const points=feed.shapes[shape],cum=[0];
      for(let n=1;n<points.length;n++)cum.push(cum[n-1]+Math.hypot((points[n][0]-points[n-1][0])*92732,(points[n][1]-points[n-1][1])*111320));
      lengths.set(shape,cum);
    }
    return lengths.get(shape);
  }
  function vehicles(frames,minute) {
    const result=[];
    for(const {iso,shift} of frames){
      const now=(minute-shift)*60;
      for(const [tripId,,pattern,name,head,times] of active(iso)){
        if(now<times[1] || now>=times.at(-1))continue;
        const [shape,places]=feed.patterns[pattern],points=feed.shapes[shape];
        const cum=shapeLengths(shape);
        if(!motion.has(times)){
          const distances=places.map(p=>distanceAt(cum,p));
          const timeline=showaMotionTimes(times,distances);
          motion.set(times,{distances,timeline,legs:showaMotionLegs(timeline,distances)});
        }
        const {distances,timeline,legs}=motion.get(times);
        // 每秒筛选班次，动画帧只对可见车辆按线路里程采样。跨站与停站共用同一时间轴。
        const sample=elapsed=>{
          const time=now+elapsed;
          if(time>=times.at(-1))return null;
          let i=1;
          while(i<places.length-1 && time>=timeline[i*2+1])i++;
          const d=distances[i-1]+showaLegDistance(legs[i-1],time);
          const [lon,lat]=pointAt(points,cum,d);
          const a=pointAt(points,cum,Math.max(0,d-6)),b=pointAt(points,cum,Math.min(cum.at(-1),d+6));
          return {lon,lat,heading:roadHeading(a,b)};
        };
        result.push({id:iso+'/'+tripId,tripId,line:{id:shape,operator:'昭和バス',name_ja:name,direction:head},
          dep:times[1]/60+shift,...sample(0),sample,fade:1});
      }
    }
    return result;
  }
  const records=new Map(feed.trips.map(t=>[t[0],t]));
  const liveTracks=new Map();
  // 只在两次定位都贴合同一条行驶轨迹时补间，避免弯道抄近路或跨支线。
  function roadFix(points,cum,fix,min=0,max=Infinity){
    let best=null,error=30;
    for(let i=1;i<points.length;i++){
      if(cum[i]<min || cum[i-1]>max)continue;
      const a=points[i-1],b=points[i],dx=(b[0]-a[0])*92732,dy=(b[1]-a[1])*111320;
      const x=(fix.lon-a[0])*92732,y=(fix.lat-a[1])*111320;
      const f=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
      const d=cum[i-1]+f*(cum[i]-cum[i-1]),offset=Math.hypot(x-f*dx,y-f*dy);
      if(offset<error && d>=min && d<=max){
        error=offset;best={d,lon:(x-f*dx)/92732,lat:(y-f*dy)/111320};
      }
    }
    return best;
  }
  function trackPosition(track,time){
    return time<track.until?track.interpolate(time):track.target;
  }
  function nextTrack(previous,fix,epoch,shape,scheduledHeading){
    const from=previous && trackPosition(previous,epoch);
    // 缺少实测方位时沿用最后显示的车头方向。停车后不跟随时刻表里的另一处弯道转向。
    const heldPosition={...fix,heading:fix.heading??from?.heading??scheduledHeading};
    const held={fix,target:heldPosition};
    const span=fix.stamp-(previous?.fix.stamp??fix.stamp);
    if(span<=0 || span>90)return held;
    // 与上一个显示目标比较。连续小步前进一旦累计超过阈值，仍会启动新的沿路动画。
    const target=previous.target;
    if(Math.hypot((fix.lon-target.lon)*92732,(fix.lat-target.lat)*111320)<=3){
      return {...previous,fix,target:{...target,heading:fix.heading??target.heading}};
    }
    const points=feed.shapes[shape],cum=shapeLengths(shape);
    const a=roadFix(points,cum,from);
    const b=a && roadFix(points,cum,fix,a.d,a.d+span*30);
    if(!b || b.d<=a.d)return held;
    const arrived={...fix,heading:fix.heading??roadHeading(pointAt(points,cum,Math.max(a.d,b.d-1)),pointAt(points,cum,b.d))};
    // 报告时间差可能比轮询间隔短。迟到的报告仍按正常速度播放，过期交由 combine 移除。
    const duration=Math.max(span,SHOWA_POLL_SECONDS);
    return {fix,target:arrived,until:epoch+duration,interpolate(time){
      const k=Math.max(0,(time-epoch)/duration);
      const d=a.d+(b.d-a.d)*k;
      const [lon,lat]=pointAt(points,cum,d);
      const heading=roadHeading(pointAt(points,cum,Math.max(a.d,d-1)),pointAt(points,cum,Math.min(b.d,d+1)));
      return {lon:lon+a.lon+(b.lon-a.lon)*k,lat:lat+a.lat+(b.lat-a.lat)*k,heading};
    }};
  }
  function serviceFrame(fix,trip,frames){
    if(fix.date)return frames.find(frame=>frame.iso.replaceAll('-','')===fix.date);
    // 定位可能省略运行日。用上报时刻与各运行日的首末站比较，午夜后仍接回前一天的末班车。
    const times=trip[5];
    let best,gap=Infinity;
    for(const frame of frames){
      if(!active(frame.iso).includes(trip))continue;
      const seconds=fix.stamp-Date.parse(frame.iso+'T00:00:00+09:00')/1000;
      const distance=Math.max(times[1]-seconds,seconds-times.at(-1),0);
      if(distance<gap){best=frame;gap=distance;}
    }
    return best;
  }
  function combine(runs,fixes,frames,epoch){
    const serviceDays=new Map(frames.map(frame=>[frame.iso,frame]));
    const indexed=new Map(runs.map(b=>[b.id,b]));
    for(const fix of fixes){
      if(!Number.isFinite(fix.stamp)||epoch-fix.stamp>120||fix.stamp>epoch+10 ||
        !Number.isFinite(fix.lat)||!Number.isFinite(fix.lon))continue;
      const trip=records.get(fix.tripId);
      if(!trip)continue;
      const frame=serviceFrame(fix,trip,frames);
      if(!frame)continue;
      const id=frame.iso+'/'+fix.tripId;
      let track=liveTracks.get(id);
      if(!track || fix.stamp>track.fix.stamp){
        track=nextTrack(track,fix,epoch,feed.patterns[trip[2]][0],indexed.get(id)?.heading);
        track.day=frame.iso;
        liveTracks.set(id,track);
      }
    }
    // 本轮缺报保留最近的有效定位，仍按原报告时间过期。
    for(const [id,track] of liveTracks){
      const latest=track.fix,frame=serviceDays.get(track.day);
      if(!frame || epoch-latest.stamp>120){liveTracks.delete(id);continue;}
      const trip=records.get(latest.tripId),scheduled=indexed.get(id),pos=trackPosition(track,epoch);
      indexed.set(id,{id,tripId:latest.tripId,line:scheduled?.line || {id:trip[2],operator:'昭和バス',name_ja:trip[3],direction:trip[4]},
        dep:trip[5][1]/60+frame.shift,lat:pos.lat,lon:pos.lon,heading:pos.heading,
        sample:epoch<track.until ? elapsed=>trackPosition(track,epoch+elapsed) : undefined,stamp:latest.stamp,fade:1});
    }
    return Array.from(indexed.values());
  }
  return {vehicles,combine};
}
