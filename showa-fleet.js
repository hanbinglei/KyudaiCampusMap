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
  function vehicles(frames,minute) {
    const result=[];
    for(const {iso,shift} of frames){
      const now=(minute-shift)*60;
      for(const [tripId,,pattern,name,head,times] of active(iso)){
        if(now<times[1] || now>=times.at(-1))continue;
        const [shape,places]=feed.patterns[pattern],points=feed.shapes[shape];
        if(!lengths.has(shape)){
          const cum=[0];
          for(let n=1;n<points.length;n++)cum.push(cum[n-1]+Math.hypot((points[n][0]-points[n-1][0])*92732,(points[n][1]-points[n-1][1])*111320));
          lengths.set(shape,cum);
        }
        const cum=lengths.get(shape);
        if(!motion.has(times)){
          const distances=places.map(p=>distanceAt(cum,p));
          motion.set(times,{distances,timeline:showaMotionTimes(times,distances)});
        }
        const {distances,timeline}=motion.get(times);
        // 每秒筛选班次，动画帧只对可见车辆按线路里程采样。跨站与停站共用同一时间轴。
        const sample=elapsed=>{
          const time=now+elapsed;
          if(time>=times.at(-1))return null;
          let i=1;
          while(i<places.length-1 && time>=timeline[i*2+1])i++;
          const start=distances[i-1],end=distances[i];
          const from=timeline[i*2-1],to=timeline[i*2];
          const d=start+(end-start)*Math.min(1,Math.max(0,time-from)/Math.max(.001,to-from));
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
  function combine(runs,fixes,frames,epoch){
    const indexed=new Map(runs.map(b=>[b.id,b]));
    for(const fix of fixes){
      if(!Number.isFinite(fix.stamp)||epoch-fix.stamp>120||fix.stamp>epoch+10 ||
        !Number.isFinite(fix.lat)||!Number.isFinite(fix.lon))continue;
      const trip=records.get(fix.tripId);
      if(!trip)continue;
      const frame=frames.find(f=>f.iso.replaceAll('-','')===fix.date) ||
        (!fix.date && frames.find(f=>active(f.iso).includes(trip)));
      if(!frame)continue;
      const id=frame.iso+'/'+fix.tripId, scheduled=indexed.get(id);
      indexed.set(id,{id,tripId:fix.tripId,line:scheduled?.line || {id:trip[2],operator:'昭和バス',name_ja:trip[3],direction:trip[4]},
        dep:trip[5][1]/60+frame.shift,lat:fix.lat,lon:fix.lon,heading:fix.heading??scheduled?.heading,
        stamp:fix.stamp,fade:1});
    }
    return Array.from(indexed.values());
  }
  return {vehicles,combine};
}
