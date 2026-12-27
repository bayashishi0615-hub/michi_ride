/* ===== 実データ合わせ：道の中心・縁（国土地理院）と、歩道・信号・店名（OpenStreetMap） ===== */
const med=(a,n)=>{const h=n>>1;return Float64Array.from(a,(_,i)=>{const w=[];for(let j=-h;j<=h;j++)w.push(a[Math.min(a.length-1,Math.max(0,i+j))]);w.sort((p,q)=>p-q);return w[h]})};
const fillNaN=(a,d)=>{const n=a.length;let l=-1;for(let i=0;i<n;i++)if(!isNaN(a[i])){if(l<0)for(let j=0;j<i;j++)a[j]=a[i];else for(let j=l+1;j<i;j++)a[j]=mix(a[l],a[i],(j-l)/(i-l));l=i}if(l<0)a.fill(d);else for(let j=l+1;j<n;j++)a[j]=a[l];return a};
function rehash(){const n=C.n;C.hash=new Map;for(let i=0;i<n;i++)put2(C.hash,(C.x[i]/40|0)+','+(C.z[i]/40|0),i);for(let i=1;i<n;i++)C.s[i]=C.s[i-1]+Math.hypot(C.x[i]-C.x[i-1],C.z[i]-C.z[i-1]);C.len=C.s[n-1];tangents()}
function tangents(){const n=C.n,a=new Float64Array(n),b=new Float64Array(n),g=new Float64Array(n);for(let i=0;i<n;i++){const p=Math.max(0,i-1),q=Math.min(n-1,i+1),l=Math.hypot(C.x[q]-C.x[p],C.z[q]-C.z[p])||1;a[i]=(C.x[q]-C.x[p])/l;b[i]=(C.z[q]-C.z[p])/l;g[i]=(C.y[q]-C.y[p])/l}C.tx=gauss(a,.8);C.tz=gauss(b,.8);C.tg=gauss(g,1)}
/* 線分を30mの升目に入れて引く */
const segHash=L=>{const m=new Map;for(const l of L)for(let i=1;i<l.p.length;i++){const a=l.p[i-1],b=l.p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/15)),s={a,b,l},K=new Set;for(let j=0;j<=n;j++)K.add(CK(mix(a[0],b[0],j/n),mix(a[1],b[1],j/n)));for(const k of K)put2(m,k,s)}return m};
const near9=(m,x,z,f)=>{const i=Math.floor(x/30),j=Math.floor(z/30);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const s of m.get((i+a)+','+(j+b))||[])f(s)};
/* OSM では lanes は両方向の合計。一方通行でも複数車線はあり得る。
   幅は車道の全幅 (m)。地理院の道路縁には歩道や路肩も含む場合がある。 */
function roadTags(t){
  const count=x=>/^[1-8]$/.test(x)?+x:0;
  const oneway=/^(yes|true|1)$/.test(t.oneway)?1:t.oneway==='-1'?-1:0;
  const forward=count(t['lanes:forward']),back=count(t['lanes:backward']);
  const lanes=count(t.lanes)||(oneway?(oneway>0?forward:back):forward&&back?count(forward+back):0);
  const meters=/^\s*(\d+(?:\.\d+)?)\s*m?\s*$/i.exec(t['width:carriageway']||t.width||'');
  const width=meters&&+meters[1]>=1&&+meters[1]<=30?+meters[1]:0;
  const narrow=/^(living_street|service|track|path|cycleway|pedestrian)$/.test(t.highway);
  const minor=narrow||/^(residential|road)$/.test(t.highway);
  const main=/^(trunk|primary|secondary|tertiary)$/.test(t.highway);
  const has=v=>!!v&&!/^(no|0|false)$/.test(v);
  const structure=has(t.tunnel)||has(t.ford)||t.bridge==='no'?-1:has(t.bridge)?1:0;
  return{lanes,forward,back,oneway,twoWay:/^(no|false|0)$/.test(t.oneway),width,narrow,minor,main,marks:t.lane_markings,noPass:t.overtaking==='no',structure};
}
// Shared by the ridden road, branches and junction mouths. Never infer four
// lanes from a wide intersection. An unmarked road has one continuous surface.
function roadLayout(meters,way){
  const t=way?.tags,flow=(t?.oneway||0)*(way?.dir||1);
  let width=t?.width||meters;
  const threshold=t?.main||t?.marks==='yes'?5.5:t?.minor?7.5:7;
  const unmarked=flow||t?.marks==='no'||(t?.narrow&&t.marks!=='yes');
  const n=t?.lanes||(unmarked||width<threshold?1:2);
  if(!t?.width){
    if(n===1&&t&&(t.lanes===1||flow||t.minor||t.marks==='no'))width=Math.min(width,4.8);
    if(t?.lanes>1)width=Math.min(Math.max(width,n*2.75),n*3.65+.8);
    else if(n===2)width=Math.min(width,9);
  }
  width=Math.min(22,Math.max(2.4,width));
  const divided=n>1&&t?.marks!=='no'&&width>=n*2.25;
  let split=0;
  if(divided&&!flow){
    const f=t?.forward||(t?.back?n-t.back:Math.ceil(n/2));
    split=Math.min(n-1,Math.max(1,way?.dir<0?n-f:f));
  }
  return{width,lanes:divided?n:1,split,flow,noPass:!!t?.noPass};
}
// Restrict corrections to lateral motion. In particular, the start and finish
// must stay at the stations selected by the map, even at tile boundaries.
function shiftCenter(offset){
  for(let i=0;i<C.n;i++){
    const x=C.trace.tx[i],z=C.trace.tz[i],length=Math.hypot(x,z);
    if(length<.75)continue;
    const shift=offset[i]*Math.min(1,i/3,(C.n-1-i)/3)/length;
    C.x[i]-=z*shift;C.z[i]+=x*shift;
  }
  rehash();
}
// A sudden extra 3 m of asphalt on one sample is usually a junction mouth.
// Bound the taper in metres per metre instead of by number of samples.
function taperWidths(half,s){
  const widths=gauss(half,1),last=half.length-1;
  for(let i=1;i<=last;i++)widths[i]=Math.min(widths[i],widths[i-1]+.17*(s[i]-s[i-1]));
  for(let i=last-1;i>=0;i--)widths[i]=Math.min(widths[i],widths[i+1]+.17*(s[i+1]-s[i]));
  return widths;
}
function applyRoads(selected){
  const n=C.n,widths=new Float32Array(n),uncertain=new Uint8Array(n);
  C.roads=new Array(n);
  for(let i=0;i<n;i++){
    let way=V.osm?.wh&&wayAt(C.x[i],C.z[i],C.tx[i],C.tz[i]);
    const tr=C.trace;
    if(way&&tr&&!C.trackHeights&&Math.hypot(C.x[i]-tr.x[i],C.z[i]-tr.z[i])>1.25){
      const original=wayAt(tr.x[i],tr.z[i],tr.tx[i],tr.tz[i]);
      if(original.distance<1.7)way=original;
    }
    if(way?.path)selected?.add(way.path);
    const tag=way?.tags;
    C.sw[-1][i]=way?.L||0;C.sw[1][i]=way?.R||0;
    let width=C.baseWidth[i];
    // Curb-to-curb GSI widths can include paths outside both driving lanes.
    // Don't render that same space again as asphalt if a sidewalk is mapped.
    if(C.paired[i]&&!tag?.width&&(way?.L||way?.R)){
      const paths=way.L+way.R;
      const min=tag.lanes?tag.lanes*2.75:(tag.main&&!tag.oneway?5.5:3);
      width=Math.min(width,Math.max(min,width-paths*SWW));
    }
    const road=roadLayout(width,way);
    if(!tag?.lanes&&!tag?.narrow&&tag?.marks!=='no'){
      // A sustained boulevard with confirmed wide edges can carry four
      // lanes. A single flared section, or two parallel roads, cannot.
      if(C.boulevard[i]&&!tag?.oneway&&!tag?.minor&&!tag?.width){
        road.lanes=4;road.split=2;road.width=Math.min(15.6,Math.max(12,width-2*SWW));
      }else if((C.median[i]||C.twin[i])&&!tag?.twoWay&&!tag?.width&&!tag?.minor){
        road.flow||=Math.sign(C.median[i]||C.twin[i]);road.split=0;
        road.lanes=width>=5.5?2:1;
        road.width=Math.min(width,road.lanes*3.65+.6);
      }else if(!tag?.oneway&&!tag?.width){
        uncertain[i]=1;
      }
    }
    C.roads[i]=road;widths[i]=road.width*.5;
  }
  // Don't generate a few metres of centreline on a wider passing place.
  // Explicit lane counts and short marked turn pockets are retained.
  for(let i=0;i<n;){
    const a=i,lanes=C.roads[i].lanes;
    while(i<n&&C.roads[i].lanes===lanes)i++;
    if(!a||i===n||C.s[i]-C.s[a]>22||!uncertain.subarray(a,i).every(Boolean))continue;
    const before=C.roads[a-1],after=C.roads[i];
    if(before.flow||after.flow||before.lanes!==after.lanes)continue;
    if(lanes===2&&before.lanes===1){
      for(let j=a;j<i;j++){C.roads[j].lanes=1;C.roads[j].split=0}
    }else if(lanes===1&&before.lanes===2&&C.baseWidth.subarray(a,i).every(w=>w>=6.4)){
      for(let j=a;j<i;j++){C.roads[j].lanes=2;C.roads[j].split=1}
    }
  }
  C.rw=taperWidths(widths,C.s);
  C.hw=[...C.rw].sort((a,b)=>a-b)[n>>1];
  clearW();
}
function closestCenter(hash,i,coarse=false){
  const x=C.x[i],z=C.z[i],tx=C.tx[i],tz=C.tz[i],norm=Math.hypot(tx,tz);
  if(norm<.74)return null;
  let best=Infinity,match=null;
  near9(hash,x,z,s=>{
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],L=Math.hypot(dx,dz);
    if(L<.01)return;
    const align=Math.min(1,Math.abs((dx*tx+dz*tz)/(L*norm)));
    if(align<(coarse?.92:.86))return;
    const t=((x-s.a[0])*dx+(z-s.a[1])*dz)/(L*L);
    const outside=Math.max(-t,t-1,0)*L;
    if(outside>(coarse?5:3))return;
    const offset=((s.a[1]+dz*t-z)*tx-(s.a[0]+dx*t-x)*tz)/norm;
    const distance=Math.abs(offset),w=s.l.w;
    const score=Math.hypot(distance,outside*1.5)+(1-align)*15;
    const reach=coarse?5.5:w>=13?w*.42:Math.min(4.5,w*.5+1.3);
    if(score>=best||score>reach)return;
    best=score;match={offset,w,align};
  });
  return match;
}
// Some divided roads have a separate GSI centreline per direction.
// A nearby alley, a ramp or a short split at a junction is insufficient.
function parallelCenter(hash,i,match){
  const x=C.x[i],z=C.z[i],tx=C.tx[i],tz=C.tz[i],norm=Math.hypot(tx,tz);
  let side=0;
  near9(hash,x,z,s=>{
    if(s.l.w<13)return;
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],L=Math.hypot(dx,dz);
    if(L<.01||Math.abs(dx*tx+dz*tz)<L*norm*.985)return;
    const t=((x-s.a[0])*dx+(z-s.a[1])*dz)/(L*L);
    if(t*L<-1||(t-1)*L>1)return;
    const d=((s.a[1]+dz*t-z)*tx-(s.a[0]+dx*t-x)*tz)/norm-match.offset;
    if(Math.abs(d)<6||Math.abs(d)>Math.min(18,(match.w+s.l.w)*.55))return;
    if(!side||Math.abs(d)<Math.abs(side))side=d;
  });
  return side;
}
// Both edges must belong to this road. Missing curbs, a wall across an
// intersection or the far side of a neighbouring carriageway must not
// pull the rider towards the median. Shared with branch-road fitting.
function curbPair(hash,x,z,tx,tz,w){
  const norm=Math.hypot(tx,tz);
  if(norm<.74)return null;
  tx/=norm;tz/=norm;
  const limit=!w?7:w<5.5?4.6:w<13?8.5:15;
  let left=limit,right=limit;
  near9(hash,x,z,s=>{
    const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],L=Math.hypot(dx,dz);
    const dot=dx*tx+dz*tz;
    if(L<.01||Math.abs(dot)<.8*L)return;
    const ax=s.a[0]-x,az=s.a[1]-z,u=-(ax*tx+az*tz)/dot;
    if(u*L<-.15||(u-1)*L>.15)return;
    const d=(az+u*dz)*tx-(ax+u*dx)*tz;
    if(d<-.5)left=Math.min(left,-d);else if(d>.5)right=Math.min(right,d);
  });
  if(left===limit||right===limit)return null;
  const width=left+right,offset=(right-left)*.5;
  if(width<Math.max(2,w*.42)||width>(!w?10:w<5.5?6.5:w<13?13.8:26))return null;
  if(Math.abs(offset)>Math.min(2.25,width*.24))return null;
  return {width,offset};
}
// Fill at most a few missing cross-sections, never an entire missing tile.
function fillSmallGaps(samples,fallback,max){
  for(let a=0;a<samples.length;){
    if(Number.isFinite(samples[a])){a++;continue}
    let b=a+1;while(b<samples.length&&!Number.isFinite(samples[b]))b++;
    const close=a>0&&b<samples.length&&b-a<=max;
    for(let j=a;j<b;j++)samples[j]=close?mix(samples[a-1],samples[b],(j-a+1)/(b-a+1)):fallback[j];
    a=b;
  }
  return samples;
}
function fitRoad(){
  const n=C.n,cl=segHash(V.cl),ed=segHash(V.ed);
  C.rw=new Float32Array(n).fill(Math.min(2.4,C.hw));
  C.ex=new Float32Array(n);
  C.sw={'-1':new Uint8Array(n),1:new Uint8Array(n)};
  C.trace={x:C.x.slice(),z:C.z.slice(),tx:C.tx,tz:C.tz};
  C.boulevard=new Uint8Array(n);C.paired=new Uint8Array(n);
  C.median=new Float32Array(n);C.twin=new Float32Array(n);
  const offset=new Float64Array(n),widthClass=new Float32Array(n),dual=new Float32Array(n);
  for(let i=0;i<n&&cl.size;i++){
    const match=closestCenter(cl,i);
    if(!match)continue;
    const {w,offset:d,align}=match;
    widthClass[i]=w;offset[i]=d;
    if(w>=13&&align>.955){
      if(Math.abs(d)>=3.1){dual[i]=d;offset[i]=0}
      else C.twin[i]=parallelCenter(cl,i,match);
    }
    C.rw[i]=Math.max(1.35,Math.min(10,w/2));
  }
  // Interpolate a short seam only when detailed tiles on both sides
  // agree. z14 supplies width alone in long gaps, never a centre offset.
  let overview;
  for(let i=0;i<n;){
    if(widthClass[i]){i++;continue}
    const a=i;while(i<n&&!widthClass[i])i++;
    if(i-a<5){
      if(!a||i===n||widthClass[a-1]!==widthClass[i])continue;
      for(let j=a;j<i;j++){
        widthClass[j]=widthClass[i];C.rw[j]=C.rw[i];
        for(const arr of [offset,dual,C.twin])if(arr[a-1]*arr[i]>0)
          arr[j]=mix(arr[a-1],arr[i],(j-a+1)/(i-a+1));
      }
    }else if(V.overviewRoads?.length){
      overview??=segHash(V.overviewRoads);
      for(let j=a;j<i;j++){
        const match=closestCenter(overview,j,true);
        if(match){widthClass[j]=match.w;C.rw[j]=Math.min(10,match.w/2)}
      }
    }
  }
  for(let i=0;i<n;){
    if(!C.twin[i]){i++;continue}
    const a=i,sign=Math.sign(C.twin[i]);
    while(i<n&&C.twin[i]*sign>0)i++;
    if(C.s[i-1]-C.s[a]<35)C.twin.fill(0,a,i);
  }
  // A single wide GSI centreline may cover two independently routed
  // carriageways. Require a consistent side and heading over 25+ metres.
  for(let i=0;i<n;){
    if(!dual[i]){i++;continue}
    const a=i,sign=Math.sign(dual[i]);
    while(i<n&&dual[i]*sign>0)i++;
    if(C.s[i-1]-C.s[a]<24)continue;
    for(let j=a;j<i;j++){
      C.median[j]=dual[j];offset[j]=0;
      C.rw[j]=Math.max(2.6,Math.min(4,Math.abs(dual[j])-.5));
    }
  }
  if(cl.size)shiftCenter(gauss(med(offset,5),1.3));
  if(ed.size){
    let hits=0;
    const centers=new Float64Array(n).fill(NaN),widths=new Float64Array(n).fill(NaN);
    for(let i=0;i<n;i++){
      if(C.median[i]){widths[i]=C.rw[i];centers[i]=0;continue}
      const pair=curbPair(ed,C.x[i],C.z[i],C.tx[i],C.tz[i],widthClass[i]);
      if(!pair)continue;
      C.paired[i]=1;hits++;centers[i]=pair.offset;widths[i]=pair.width/2;
    }
    if(hits){
      V.edge=hits/n;
      shiftCenter(gauss(med(fillSmallGaps(centers,new Float32Array(n),4),5),1.4));
      C.rw=fillSmallGaps(widths,C.rw,4);
    }
  }
  const widths=med(C.rw,5);
  C.baseWidth=widths.map((half,i)=>{
    const cap=widthClass[i]&&widthClass[i]<5.5?5.4:22;
    return Math.min(cap,Math.max(2.7,half*2));
  });
  const broad=i=>widthClass[i]>=19&&!C.median[i]&&!C.twin[i]&&(!C.paired[i]||C.baseWidth[i]>=16);
  for(let i=0;i<n;){
    if(!broad(i)){i++;continue}
    const start=i;let wide=0;
    while(i<n&&broad(i)){
      if(C.paired[i]&&C.baseWidth[i]>=17.5)wide++;
      i++;
    }
    if(C.s[i-1]-C.s[start]>=50&&wide>=7&&wide>=(i-start)*.45)C.boulevard.fill(1,start,i);
  }
  applyRoads();
}
/* 端からの距離の基準：車道の幅＋歩道 */
function clearW(){for(let i=0;i<C.n;i++)C.ex[i]=C.rw[i]-C.hw+(C.sw[-1][i]||C.sw[1][i]?SWW:0)}
const SWW=2.1;
/* --- OpenStreetMap --- */
const OVP=['https://overpass.private.coffee/api/interpreter','https://overpass-api.de/api/interpreter'];
async function osmFetch(){const c0=C,key='osm6.'+C.id;let j=store.get(key,null);if(!mapAllowed())return false;
  if(!j){const st=Math.max(4,Math.ceil(C.n/140)),q=[];for(let i=0;i<C.n;i+=st)q.push(toLL(C.x[i],C.z[i]).map(v=>v.toFixed(5)).join(','));if((C.n-1)%st)q.push(toLL(C.x[C.n-1],C.z[C.n-1]).map(v=>v.toFixed(5)).join(','));
    const L=q.join(','),Q=`[out:json][timeout:25];(way(around:60,${L})[highway~"^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|track|cycleway|path|pedestrian|road)(_link)?$"];way(around:18,${L})[footway=sidewalk];way(around:45,${L})[barrier=guard_rail];node(around:24,${L})[highway~"^(crossing|traffic_signals|bus_stop|stop)$"];node(around:20,${L})[amenity=vending_machine];nwr(around:75,${L})[name][~"^(shop|amenity|tourism|historic|leisure|office|craft|railway)$"~"."];);out geom tags 2200;way(around:55,${L})[building][~"^(building:levels|height)$"~"."];out tags bb 900;`;
    for(const u of OVP){if(C!==c0||!mapAllowed())return false;
      try{const r=await mapRequest(u,14000,{method:'POST',body:new URLSearchParams({data:Q})});
        if(r.status===429||r.status===403)return false;
        if(!r.ok)throw 0;const e=(await r.json()).elements,R=v=>+v.toFixed(5);
        j=e.map(o=>{const t=o.tags||{},k={};for(const a of['highway','footway','barrier','sidewalk','sidewalk:left','sidewalk:right','sidewalk:both','name','shop','amenity','tourism','historic','leisure','office','craft','railway','crossing','crossing:markings','ref','turn:lanes','turn:lanes:forward','turn:lanes:backward','bridge','tunnel','ford','oneway','lanes','lanes:forward','lanes:backward','width','width:carriageway','lane_markings','overtaking','building:levels','height'])if(t[a])k[a]=t[a];const b=o.bounds;return{t:k,p:o.type==='node'?[[R(o.lat),R(o.lon)]]:(t.highway||t.barrier)&&o.geometry?o.geometry.filter(g=>g).map(g=>[R(g.lat),R(g.lon)]):b?[[R((b.minlat+b.maxlat)/2),R((b.minlon+b.maxlon)/2)]]:[]}}).filter(o=>o.p.length);if(C!==c0||!mapAllowed())return false;store.set(key,j);break}catch(_){}}}
  return C===c0&&mapAllowed()?j:null;
}
// The route service and OSM usually describe the same individual way. Use
// the original trace to recover a parallel cycle path or oneway lost during
// GSI fitting. A delayed lookup must never move a deck or an existing mesh.
function alignWays(){
  const tr=C.trace;
  if(!tr||C.trackHeights||C.bridgeMask||!V.osm.wh.size)return;
  const shifts=new Float64Array(C.n);
  for(let i=0;i<C.n;i++){
    const way=wayAt(tr.x[i],tr.z[i],tr.tx[i],tr.tz[i]);
    if(!way.tags||way.distance>1.7||C.median[i])continue;
    const drift=(tr.z[i]-C.z[i])*tr.tx[i]-(tr.x[i]-C.x[i])*tr.tz[i];
    if(Math.abs(drift)>1.25||way.tags.oneway||way.tags.narrow||way.tags.lanes===1)
      shifts[i]=drift+way.offset;
  }
  if(shifts.some(Boolean))shiftCenter(gauss(med(shifts,3),1));
}
function osmApply(J){const n=C.n,O={cross:[],sig:[],bus:[],stop:[],poi:[],vend:[],rail:[],turn:[],ref:[],sx:[],wy:[]};V.osm=O;V.osmN=J.length;
  const local=J.map(o=>({t:o.t,P:o.p.map(q=>toXZ(...q))}));
  for(const {t,P} of local){
    if(!t.highway||P.length<2||t.footway==='sidewalk')continue;
    const has=k=>/^(yes|separate|both)$/.test(t[k]||'');
    const both=has('sidewalk')||has('sidewalk:both');
    const lf=both||t.sidewalk==='left'||has('sidewalk:left');
    const rt=both||t.sidewalk==='right'||has('sidewalk:right');
    O.wy.push({p:P,lf:+lf,rt:+rt,tags:roadTags(t)});
  }
  O.wh=segHash(O.wy);
  alignWays();
  const selected=new Set;
  applyRoads(selected);
  for(const {t,P} of local){if(t['building:levels']||t.height&&!t.highway&&!t.barrier){const h=parseFloat(t.height)||parseFloat(t['building:levels'])*3.1+.6;if(h>2&&h<320){put2(V.oh,CK(...P[0]),{x:P[0][0],z:P[0][1],h});V.on++}if(!t.name||!(t.shop||t.amenity||t.tourism||t.historic||t.leisure||t.office||t.craft||t.railway))continue}
    if(t.barrier==='guard_rail'){O.rail.push(P);continue}
    if(t.highway&&P.length>1){
      if(t.footway!=='sidewalk'){if(selected.has(P))wayInfo(O,t,P);continue}
      // Independently mapped sidewalks should line the closest curb, not
      // the adjacent street or the far side of a divided carriageway.
      for(let i=1;i<P.length;i++){
        const a=P[i-1],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],L=Math.hypot(dx,dz);
        for(let d=0;d<=L;d+=4){
          const x=mix(a[0],b[0],d/(L||1)),z=mix(a[1],b[1],d/(L||1));
          const I=nearest(x,z)[2];
          if(I<0||Math.abs(dx*C.tx[I]+dz*C.tz[I])<.85*L||CR[3]>C.rw[I]+5)continue;
          const lat=(z-C.z[I])*C.tx[I]-(x-C.x[I])*C.tz[I];
          if(Math.abs(lat)<C.rw[I]-.8||Math.abs(lat)>C.rw[I]+4.5)continue;
          C.sw[lat<0?-1:1][I]=1;
        }
      }
      continue;
    }
    const[x,z]=P[0],[d,I]=farIdx(x,z),q={x,z,d,s:C.s[I],n:t.name,t};nearest(x,z);const near=CR[2]>=0&&CR[3]<C.hw+9;if(CR[2]>=0)q.s=C.s[CR[2]];
    if(t.highway==='crossing'){const mk=!/unmarked|^no$/.test(t.crossing||'')&&t['crossing:markings']!=='no';if(mk){if(near&&CR[3]<C.rw[CR[2]]+2)O.cross.push(q);else O.sx.push(q)}if(t.crossing==='traffic_signals'&&near)O.sig.push(q)}else if(t.highway==='traffic_signals'){if(near)O.sig.push(q)}else if(t.highway==='bus_stop')O.bus.push(q);else if(t.highway==='stop')O.stop.push(q);else if(t.amenity==='vending_machine')O.vend.push(q);else if(t.name&&t.name.length<26)O.poi.push(q)}
  const uniq=(l,m)=>l.sort((a,b)=>a.s-b.s).filter((q,i)=>!i||q.s-l[i-1].s>m);O.cross=uniq(O.cross,9);O.sig.sort((a,b)=>(b.n?1:0)-(a.n?1:0));{const l=[];for(const q of O.sig)if(!l.some(p=>Math.abs(p.s-q.s)<38))l.push(q);O.sig=l}{const l=[];O.ref.sort((a,b)=>a.s-b.s);for(const q of O.ref)if(!l.length||l[l.length-1].n!==q.n||q.s-l[l.length-1].s>1500)l.push(q);O.ref=l}
  for(const k of[-1,1]){const a=C.sw[k];for(let i=0;i<n;){let e=i;while(e<n&&a[e]===a[i])e++;if(!a[i]&&i&&e<n&&e-i<5)a.fill(1,i,e);i=e}for(let i=0;i<n;){let e=i;while(e<n&&a[e]===a[i])e++;if(a[i]&&e-i<4)a.fill(0,i,e);i=e}}clearW()}
/* --- 脇道に合わせて地面をならす --- */
const SY=[0,0,0];
function sideAt(x,z){let b=1e9,B=null;const i=Math.floor(x/30),j=Math.floor(z/30);for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(const r of V.rh.get((i+a)+','+(j+c))||[]){const d=(r[0]-x)**2+(r[1]-z)**2-r[2]*r[2];if(d<b){b=d;B=r}}if(!B||B[3]==null)return 1e9;const t=Math.max(-2.2,Math.min(2.2,(x-B[0])*B[4]+(z-B[1])*B[5]));SY[0]=Math.hypot(x-B[0]-B[4]*t,z-B[1]-B[5]*t)-B[2];SY[1]=B[3]+B[6]*t;return SY[0]}
/* 脇道の路面より地面が高く出ないようにする */
const sideCap=(x,z,y,sp=0)=>{const d=sideAt(x,z);return d<9+sp?Math.min(y,SY[1]-.1-(sp>9?.8:sp*.02)+Math.max(0,d-1.4-sp*1.1)*.7):y};
const sidePad=(x,z,h,sp=0)=>{const d=sideAt(x,z);if(d>8+sp)return h;return mix(SY[1]-(sp>9?.9:.1),h,smooth(1.4+sp*1.1,8+sp*1.4,d))};
/* --- 店名の看板・信号・バス停・横断歩道 --- */
const signalG=()=>geo('sig',()=>vcGeo([[cyl(.09,.12,6.2,0,3.1,0),[.72,.73,.72]],[bx(.09,.09,3.4,0,5.75,1.7),[.72,.73,.72]],[bx(.24,.46,1.36,.02,5.55,2.7),[.13,.14,.14]],[bx(.3,.05,.42,.12,5.8,2.25),[.1,.1,.1]],[bx(.3,.05,.42,.12,5.8,2.7),[.1,.1,.1]],[bx(.3,.05,.42,.12,5.8,3.15),[.1,.1,.1]]]));
const SIGL=[];function osmSeg(M,I,k,s0,s1,g){const O=V.osm;if(!O)return;const hw=C.hw,inS=l=>l.filter(q=>q.s>=s0&&q.s<s1);
  for(const q of inS(O.sig)){const o=at(Math.min(C.len-1,q.s+6)),p=lat(o,-1,hw+o.e+.7,0),m=new THREE.Mesh(signalG(),W.vc);m.position.set(p[0],groundY(p[0],p[2]),p[2]);m.rotation.y=Math.atan2(-o.dz,o.dx);m.castShadow=true;const L=[0x1fd08a,0xffc21a,0xff3a2a].map((c,i)=>{const l=new THREE.Mesh(geo('sigl',()=>new THREE.CircleGeometry(.15,16).rotateY(-Math.PI/2)),new THREE.MeshBasicMaterial({color:c}));l.material.userData.localSignal=true;l.position.set(-.11,5.55,2.25+i*.45);m.add(l);return l});const L2=L.map(l=>{const c=l.clone();c.rotation.y=Math.PI;c.position.x=.15;m.add(c);return c});if(q.n&&q.n.length<14){const b=board([q.n],'#fff','#10202e',1024,200),w0=Math.min(2.6,.42*q.n.length+.5);for(const f of[-1,1]){const l=new THREE.Mesh(new THREE.PlaneGeometry(w0,.5),b);l.rotation.y=f*Math.PI/2;l.position.set(f*.06,5.05,1.15);m.add(l)}}m.userData.sig=[L,L2,q.s];g.add(m)}
  for(const q of inS(O.bus)){const o=at(q.s),p=lat(o,-(-(q.x-o.x)*o.dz+(q.z-o.z)*o.dx<0?1:-1),hw+o.e+.7,0),y=groundY(p[0],p[2]);bar(M,'steel',[p[0],y-.1,p[2]],[p[0],y+2.5,p[2]],.03,[.8,.81,.8]);const m=new THREE.Mesh(new THREE.PlaneGeometry(.9,.5),board([(q.n||'バス停').slice(0,10)],'#fff','#0b4da2',512,284));for(const f of[0,Math.PI]){const c=m.clone();c.position.set(p[0]+(f?o.dx:-o.dx)*.04,y+2.35,p[2]+(f?o.dz:-o.dz)*.04);c.rotation.y=Math.atan2(-o.dx,-o.dz)+f;g.add(c)}}
  for(const q of inS(O.vend)){const o=at(q.s),y=groundY(q.x,q.z);I.vend.push([q.x,y-.03,q.z,1,Math.atan2(o.x-q.x,o.z-q.z),1,1,[.93,.93,.93]])}
  const used=[];for(const q of inS(O.poi)){let B=null,b=26;for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(const h of V.bh.get((Math.floor(q.x/30)+a)+','+(Math.floor(q.z/30)+c))||[]){const d=inPoly(h.p,q.x,q.z)?0:Math.hypot(h.x-q.x,h.z-q.z);if(d<b){b=d;B=h}}
    const t=q.t,c=t.shop==='convenience'?['#fff','#0b7a4b']:/restaurant|cafe|fast_food|bar|pub/.test(t.amenity||'')?['#7a2a17','#fff']:/place_of_worship/.test(t.amenity||'')||t.historic?['#5a4632','#fff']:/school|kindergarten|college|library|townhall|police|fire_station|post_office/.test(t.amenity||'')?['#fff','#10202e']:/clinic|doctors|hospital|dentist|pharmacy/.test(t.amenity||'')?['#fff','#0b7a4b']:t.shop?['#fff','#b3121a']:['#2b3a48','#fff'];const W0=Math.min(7,Math.max(2.2,q.n.length*.52)),mt=board([q.n],c[0],c[1],1024,Math.round(1024/W0*.95));
    let P,ry,y;if(B){let e=1e9;for(let i=0;i<B.p.length;i++){const a=B.p[i],d=B.p[(i+1)%B.p.length],L=Math.hypot(d[0]-a[0],d[1]-a[1]);if(L<2)continue;const x=(a[0]+d[0])/2,z=(a[1]+d[1])/2;nearest(x,z);const D=(CR[2]>=0?CR[3]:farIdx(x,z)[0])-Math.min(3,L*.2);if(D<e){let nx=(d[1]-a[1])/L,nz=-(d[0]-a[0])/L;if(inPoly(B.p,x+nx*.3,z+nz*.3)){nx=-nx;nz=-nz}e=D;P=[x+nx*.16,z+nz*.16];ry=Math.atan2(nx,nz)}}y=P?groundY(...P)+(used.includes(B)?4.4:3.35):0;used.push(B)}
    if(!P){const o=at(q.s);P=[q.x,q.z];if(nearest(...P)[0]<hw+1)continue;ry=Math.atan2(o.x-q.x,o.z-q.z);y=groundY(...P)+2.3;bar(M,'steel',[P[0],y-2.5,P[1]],[P[0],y+.4,P[1]],.045,[.6,.6,.6])}
    const m=new THREE.Mesh(new THREE.PlaneGeometry(W0,.95),mt);m.position.set(P[0],y,P[1]);m.rotation.y=ry;m.castShadow=true;g.add(m)}
  for(const l of O.rail)for(let i=1;i<l.length;i++){const a=l[i-1],b=l[i];nearest((a[0]+b[0])/2,(a[1]+b[1])/2);if(CR[2]<0||C.bridgeMask?.[CR[2]]||C.s[CR[2]]<s0||C.s[CR[2]]>=s1)continue;for(const h of[.5,.66])bar(M,'steel',[a[0],groundY(...a)+h,a[1]],[b[0],groundY(...b)+h,b[1]],.08,[.86,.88,.87])}}
function sigStep(){const t=clock.now%42;for(const S of segs.values())if(S.o)for(const m of S.o.children)if(m.userData.sig){const c=t<24?0:t<27?1:2;m.userData.sig.slice(0,2).forEach(L=>L.forEach((l,i)=>l.material.color.setHex(i===c?[0x35f0a6,0xffc21a,0xff3a2a][i]:[0x0c2a20,0x2e2508,0x300c09][i])))}}

/* 車線の矢印と路線番号 */
function wayInfo(O,t,P){const a=projS(...P[0]),b=projS(...P[P.length-1]);if(!a||!b||Math.abs(a.s-b.s)<14)return;let ok=0;for(const p of P){nearest(...p);if(CR[2]>=0&&CR[3]<8)ok++}if(ok<P.length*.7)return;const f=b.s>a.s,s0=Math.min(a.s,b.s),s1=Math.max(a.s,b.s),L=k=>t[k]&&t[k].split('|').map(q=>q.replace(/slight_|sharp_/g,'')),F=L('turn:lanes:forward')||(/^(yes|1|true)$/.test(t.oneway)?L('turn:lanes'):null),K=L('turn:lanes:backward')||(t.oneway==='-1'?L('turn:lanes'):null);if(F)O.turn.push({s0,s1,dir:f?1:-1,L:F});if(K)O.turn.push({s0,s1,dir:f?-1:1,L:K});
  const n=String(t.ref||'').split(';')[0].replace(/\D/g,'');if(n&&n.length<4)O.ref.push({s:Math.min(s1-3,s0+18),n,nat:/^trunk/.test(t.highway)})}
