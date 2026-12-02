/* 昭和巴士 GTFS。轨迹坐标为 [经度,纬度]，时刻以运行日零点后的秒表示。 */
function showaFleet(feed) {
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
        let i=1;
        while(i<places.length-1 && now>=times[i*2+1])i++;
        const start=distanceAt(cum,places[i-1]),end=distanceAt(cum,places[i]);
        const from=times[i*2-1],to=times[i*2];
        const d=start+(end-start)*Math.min(1,(now-from)/Math.max(1,to-from));
        const [lon,lat]=pointAt(points,cum,d);
        const a=pointAt(points,cum,Math.max(0,d-6)),b=pointAt(points,cum,Math.min(cum.at(-1),d+6));
        result.push({id:iso+'/'+tripId,tripId,line:{id:shape,operator:'昭和バス',name_ja:name,direction:head},
          dep:times[1]/60+shift,lon,lat,heading:roadHeading(a,b),fade:1});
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
