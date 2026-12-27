/* A ride finishes level with the goal. Only the final leg may be shortened.
   All distances below are in metres. The route geometry itself is never cut
   across a median, a city block, or the space between two roads. */
const courseDistance=d=>d<1000?Math.round(d)+' m':(d/1000).toFixed(1)+' km';
function rideRoute(json,pins){
  const r=json.routes?.[0],coords=r?.geometry?.coordinates;
  if(json.code!=='Ok'||!Number.isFinite(r?.distance)||r.distance<0||!Array.isArray(coords)||coords.length<2)throw Error('route');
  if(coords.some(p=>!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||
      p[1]<20||p[1]>46||p[0]<122||p[0]>154))throw Error('outside');
  const ll=coords.map(([lon,lat])=>[lat,lon]);
  const goal=pins.at(-1),mY=111195,mX=mY*Math.cos(goal[0]*Math.PI/180);
  const xy=([a,b])=>[(b-goal[1])*mX,(a-goal[0])*mY];
  const path=ll.map(xy),s=new Float64Array(ll.length),end=path.at(-1);
  for(let i=1;i<path.length;i++)s[i]=s[i-1]+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
  const length=s.at(-1);
  if(length<1)throw Error('route');
  let lastLeg=0;
  if(pins.length>2){
    const legs=r.legs;
    if(!Array.isArray(legs)||legs.length!==pins.length-1||legs.some(l=>!Number.isFinite(l.distance)||l.distance<0))lastLeg=length;
    else lastLeg=length*(1-legs.at(-1).distance/(legs.reduce((v,l)=>v+l.distance,0)||1));
  }
  function point(d){
    let a=0,b=path.length-1;
    if(d<=0)return path[0];
    if(d>=length)return end;
    while(a+1<b){const m=(a+b)>>1;if(s[m]<d)a=m;else b=m}
    const t=(d-s[a])/(s[b]-s[a]||1);
    return [path[a][0]+t*(path[b][0]-path[a][0]),path[a][1]+t*(path[b][1]-path[a][1])];
  }
  function dir(a,b){
    const A=point(a),B=point(b),x=B[0]-A[0],y=B[1]-A[1],d=Math.hypot(x,y)||1;
    return [x/d,y/d];
  }
  const arrival=dir(Math.max(lastLeg,length-18),length);
  const name=json.waypoints?.at(-1)?.name||'';
  return {ll,d:r.distance,path,s,length,lastLeg,end,point,dir,arrival,name};
}
const routeDot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const routeGap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Look for a parallel pass and a return along the same corridor. Interpolate
// inside each segment so the answer also works with sparse, very long edges.
function finishOnPass(r){
  const {ll,d,path,s,length,lastLeg,end,arrival}=r;
  if(length-lastLeg<47||Math.hypot(...end)>38)return null;
  let best=null;
  for(let i=1;i<path.length;i++){
    if(s[i]<lastLeg+8||s[i-1]>length-24)continue;
    const a=path[i-1],b=path[i],len=s[i]-s[i-1];
    if(len<.05)continue;
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const u=((end[0]-a[0])*dx+(end[1]-a[1])*dy)/(len*len);
    if(u<0||u>1)continue;
    const station=s[i-1]+len*u,tail=length-station;
    if(station<lastLeg+8||tail<24||tail>4500)continue;
    const p=r.point(station),gap=routeGap(p,end);
    if(gap>31||Math.hypot(...p)>38||tail<gap*1.65)continue;
    const reach=Math.min(24,tail*.27);
    const tangent=r.dir(Math.max(lastLeg,station-9),station+reach);
    const oppose=-routeDot(tangent,arrival);
    if(oppose<.82||Math.abs(routeDot([p[0]-end[0],p[1]-end[1]],tangent))>5)continue;
    // At least one more pair of points needs to run alongside the first.
    // This rejects a transverse crossing or a tight corner at the destination.
    const gap2=routeGap(r.point(station+reach),r.point(length-reach));
    if(Math.abs(gap2-gap)>Math.min(8,3+.22*reach)||gap2>34)continue;
    const price=gap+14*(1-oppose)+Math.abs(gap2-gap)+tail*.001;
    if(best&&best.price<=price)continue;
    const q=[ll[i-1][0]+u*(ll[i][0]-ll[i-1][0]),ll[i-1][1]+u*(ll[i][1]-ll[i-1][1])];
    best={i,q,price,station,gap};
  }
  if(!best)return null;
  const out=ll.slice(0,best.i);
  if(best.station-s[best.i-1]<.12)out[out.length-1]=best.q;
  else out.push(best.q);
  return {ll:out,d:d*best.station/length,adjusted:true};
}
// Some median restrictions take the rider off the street before the first
// pass. Try the other heading once, only for a substantial backwards approach.
function alternateBearing(r){
  const start=r.point(r.lastLeg),v=[r.end[0]-start[0],r.end[1]-start[1]];
  const direct=Math.hypot(...v),leg=r.length-r.lastLeg;
  if(direct<80||leg-direct<Math.max(55,.035*direct)||Math.hypot(...r.end)>25||
     routeDot(r.arrival,v)>-.35*direct)return null;
  return (360+Math.round(Math.atan2(-r.arrival[0],-r.arrival[1])*180/Math.PI))%360;
}
function acceptAlternate(a,b){
  if(!b||a.d-b.d<45||b.d<150||b.d>120000||Math.hypot(...b.end)>32)return false;
  if(a.name&&b.name&&a.name!==b.name)return false;
  const gap=routeGap(a.end,b.end),same=!!a.name&&a.name===b.name;
  const delta=[b.end[0]-a.end[0],b.end[1]-a.end[1]];
  if(gap>(same?30:17)||Math.abs(routeDot(delta,a.arrival))>5||
     routeDot(a.arrival,b.arrival)>(same?-.88:-.965))return false;
  return routeGap(a.path[0],b.path[0])<8;
}
// Protect sharp turns and short bends when saving a long ride. Removing
// every other point by index can delete the apex of a tight hairpin.
function compactRoute(ll,limit=4001){
  if(ll.length<=limit)return ll;
  const lonScale=111195*Math.cos(ll[ll.length>>1][0]*Math.PI/180);
  const points=ll.map(([a,b])=>[b*lonScale,a*111195]);
  let err=.35;
  for(;;){
    const keep=new Uint8Array(ll.length),stack=[[0,ll.length-1]];
    keep[0]=keep[ll.length-1]=1;
    let count=2;
    while(stack.length&&count<=limit){
      const [l,h]=stack.pop(),[x,z]=points[l],dx=points[h][0]-x,dz=points[h][1]-z;
      const d=dx*dx+dz*dz||1;
      let far=err*err,index=-1;
      for(let j=l+1;j<h;j++){
        const a=points[j][0]-x,b=points[j][1]-z,t=Math.max(0,Math.min(1,(a*dx+b*dz)/d));
        const sq=(a-t*dx)**2+(b-t*dz)**2;
        if(sq>far){far=sq;index=j}
      }
      if(index<0)continue;
      keep[index]=1;count++;stack.push([l,index],[index,h]);
    }
    if(count<=limit)return ll.filter((_,i)=>keep[i]);
    err*=1.5;
  }
}

// Nearby parallel roads can be different streets on opposite riverbanks.
// Check the mapped water in the gap. Both lanes of a bridge can be over water.
function barrierBetween(polygons,from,to,allowBridge=true){
  const insideAt=t=>{
    const x=from[0]+(to[0]-from[0])*t,y=from[1]+(to[1]-from[1])*t;
    return polygons.some(f=>{
      if(f.ty!==3)return false;
      let inside=false;
      for(const ring of f.r)if(inPoly(ring,x,y))inside=!inside;
      return inside;
    });
  };
  if(allowBridge&&insideAt(0)&&insideAt(1))return false;
  for(let i=1;i<10;i++)if(insideAt(i/10))return true;
  return false;
}
let finishTile;
async function checkFinish(original,adjusted){
  const A=merc(...original.ll.at(-1)).map(v=>v*65536),B=merc(...adjusted.ll.at(-1)).map(v=>v*65536);
  if(routeGap(A,B)<.006)return true;
  const x=Math.floor((A[0]+B[0])/2),y=Math.floor((A[1]+B[1])/2),key='16/'+x+'/'+y;
  if(finishTile?.key!==key){
    const promise=vectorTile(key).catch(()=>null);
    finishTile={key,promise};
  }
  const T=await Promise.race([finishTile.promise,new Promise(ok=>setTimeout(ok,1500))]);
  if(!T){if(finishTile?.key===key)finishTile=null;return true}
  const from=[A[0]-x,A[1]-y],to=[B[0]-x,B[1]-y];
  // A building between parallel streets is another strong reason to
  // retain the original destination instead of treating it as a median.
  return !barrierBetween(T.WA||[],from,to)&&!barrierBetween(T.BldA||[],from,to,false);
}
