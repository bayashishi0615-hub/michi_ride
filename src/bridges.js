/* 橋と水域。路面は橋の縦断線を使い、その下の地面は標高タイルのままにする。 */
const SEA=2, FRESH=1;
// Keep only nearby centre lines from the overview. A long ride can cross
// dozens of z14 tiles, beyond the budget for full street-level geometry.
function nearbyOverview(points){
  if(!V.roadCells){
    V.roadCells=new Set();
    for(let i=0;i<C.n;i+=10){
      const a=Math.floor(C.x[i]/120),b=Math.floor(C.z[i]/120);
      for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++)V.roadCells.add(u+','+v);
    }
  }
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[X,Z]=points[i],n=Math.ceil(Math.hypot(X-x,Z-z)/65)||1;
    for(let j=0;j<=n;j++){
      const a=Math.floor(mix(x,X,j/n)/120),b=Math.floor(mix(z,Z,j/n)/120);
      if(V.roadCells.has(a+','+b))return true;
    }
  }
  return false;
}
function hydroTile(z,x,y,T){
  const scale=2**z,project=([u,v])=>[((x+u)/scale-O.u)*O.k,((y+v)/scale-O.v)*O.k];
  const water=[],ways=[];
  for(const f of T.WA||[]){
    const kind=+f.a.vt_code===5100?SEA:+f.a.vt_code===5200?FRESH:0;
    if(!kind||f.ty!==3)continue;
    const rings=f.r.filter(g=>g.length>=3);
    if(!rings.length)continue;
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const g of rings)for(const [u,v] of g){
      minX=Math.min(minX,u);maxX=Math.max(maxX,u);
      minY=Math.min(minY,v);maxY=Math.max(maxY,v);
    }
    water.push({kind,rings,minX,maxX,minY,maxY});
    if(kind===SEA)V.coast=true;
  }
  for(const f of T.RdCL||[]){
    const code=+f.a.vt_code,state=f.a.vt_state||'';
    const structure=/トンネル/.test(state)||[2704,2714,2724,2734].includes(code)?-1:
      /橋|高架/.test(state)||[2703,2713,2723,2733].includes(code)?1:0;
    if(structure||z===14)for(const g of f.r)if(g.length>=2){
      const p=g.map(project),w=WD(f.a.vt_rnkwidth);
      if(structure)ways.push({p,structure,w});
      if(z===14&&structure>=0&&nearbyOverview(p))(V.overviewRoads??=[]).push({p,w});
    }
  }
  (V.hydro??=new Map).set(z+'/'+x+'/'+y,{water,ways});
}
// Overview tiles keep the far end of long routes covered when the detailed
// prefetch budget has been used. One tile spans 4 x 4 detailed tiles.
async function routeHydro(){
  const course=C,city=V,keys=new Set();
  const add=i=>keys.add(Math.floor((O.u+C.x[i]/O.k)*16384)+'/'+Math.floor((O.v+C.z[i]/O.k)*16384));
  for(let i=0;i<C.n;i+=20)add(i);
  add(C.n-1);
  const tiles=[...keys];
  await Promise.all(tiles.slice(0,80).map(async k=>{
    try{
      const T=await vectorTile('14/'+k);
      if(T&&C===course&&V===city)hydroTile(14,...k.split('/').map(Number),T);
    }catch(_){} // Detailed tiles and OSM remain usable when optional tiles fail.
  }));
}
function waterAt(x,z){
  if(!V.hydro?.size)return 0;
  const u=O.u+x/O.k,v=O.v+z/O.k;
  for(const n of [65536,16384]){
    const X=Math.floor(u*n),Y=Math.floor(v*n),tile=V.hydro.get((n===65536?'16/':'14/')+X+'/'+Y);
    if(!tile)continue;
    const a=u*n-X,b=v*n-Y;
    for(const f of tile.water){
      if(a<f.minX||a>f.maxX||b<f.minY||b>f.maxY)continue;
      let inside=false;
      for(const ring of f.rings)if(inPoly(ring,a,b))inside=!inside;
      if(inside)return f.kind;
    }
    return 0;
  }
  return 0;
}
function matchStructure(index,i){
  const x=C.x[i],z=C.z[i],tx=C.tx[i],tz=C.tz[i];
  const tag=V.osm?.wh&&wayAt(x,z,tx,tz).tags?.structure;
  if(tag)return tag;
  let best=Infinity,hit=0;
  near9(index,x,z,({a,b,l})=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(len<.01)return;
    const along=Math.min(1,Math.abs(dx*tx+dz*tz)/len);
    if(along<.86)return; // A bridge crossing above the route is not our bridge.
    const t=((x-a[0])*dx+(z-a[1])*dz)/len;
    if(t< -2.6||t>len+2.6)return;
    const dist=Math.abs((x-a[0])*dz-(z-a[1])*dx)/len;
    if(dist>Math.min(10,Math.max(4,l.w*.5+1.8)))return;
    const score=dist+12*(1-along);
    if(score<best){best=score;hit=l.structure}
  });
  return hit;
}
function fitBridges(){
  const {n,s,x,z}=C,mask=C.bridgeMask=new Uint8Array(n),wet=new Uint8Array(n);
  C.bridges=[];
  const ways=[];
  for(const t of V.hydro?.values()||[])ways.push(...t.ways);
  const hash=segHash(ways);
  const state=new Int8Array(n);
  for(let i=0;i<n;i++){
    state[i]=matchStructure(hash,i);
    wet[i]=waterAt(x[i],z[i]);
    if(state[i]===1)mask[i]=1;
  }
  // Preserve solid land (including islands), tunnels, fords and ferry routes.
  // Bridge evidence is required. Water alone never creates a new road.
  for(let i=1;i<n-1;i++){
    if(!mask[i-1]||mask[i])continue;
    let j=i;
    while(j<n&&!mask[j]&&state[j]!==-1&&j-i<3)j++;
    if(mask[j])mask.fill(1,i,j);
  }
  const profile=C.y.slice(),ground=C.groundProfile||C.y;
  for(let i=0;i<n;){
    if(!mask[i]){i++;continue}
    const start=i;while(i<n&&mask[i])i++;
    const end=i-1;
    if(end<=start){mask[start]=0;continue}
    const s0=start?(s[start-1]+s[start])/2:0;
    const s1=i<n?(s[end]+s[i])/2:C.len;
    const span=s1-s0;
    if(span<7){mask.fill(0,start,i);continue}
    const levels=[];let sea=false;
    for(let j=start;j<=end;j++){
      if(wet[j])levels.push(ground[j]);
      if(wet[j]===SEA)sea=true;
    }
    const water=sea?SEA:levels.length?FRESH:0;
    C.bridges.push({s0,s1,water});
    if(C.trackHeights)continue;
    levels.sort((a,b)=>a-b);
    const level=sea?0:levels.length?levels[Math.floor(levels.length*.35)]:-Infinity;
    // Dry approaches, not the low bed or a missing ocean pixel, anchor the deck.
    function bank(j,d){
      const samples=[];
      for(let k=0;k<6&&j>=0&&j<n&&!mask[j];k++,j+=d)if(!wet[j])samples.push(ground[j]);
      return samples.length?samples.sort((a,b)=>a-b)[samples.length>>1]:null;
    }
    const left=bank(start-1,-1),right=bank(end+1,1);
    const floor=level+Math.min(4,1.2+span*.014);
    const a=Math.max(floor,left??right??ground[start]),b=Math.max(floor,right??left??ground[end]);
    // A gentle crown is an estimate, not a surveyed navigational clearance.
    const crown=Math.min(sea?13:2.2,span*(sea ? .012 : .007));
    const blend=Math.min(95,Math.max(30,span*.22));
    for(let j=start-1;j>=0&&!mask[j]&&s0-s[j]<blend;j--)
      profile[j]=mix(profile[j],a,1-smooth(0,blend,s0-s[j]));
    for(let j=start;j<=end;j++){
      const u=Math.min(1,Math.max(0,(s[j]-s0)/span));
      profile[j]=mix(a,b,u)+Math.sin(Math.PI*u)*crown;
    }
    for(let j=i;j<n&&!mask[j]&&s[j]-s1<blend;j++)
      profile[j]=mix(profile[j],b,1-smooth(0,blend,s[j]-s1));
  }
  if(!C.bridges.length||C.trackHeights)return;
  // Restrict any high bank correction to a rideable approach in both directions.
  for(let j=1;j<n;j++)if(mask[j-1]||profile[j-1]>C.y[j-1])profile[j]=Math.max(profile[j],profile[j-1]-.105*(s[j]-s[j-1]));
  for(let j=n-2;j>=0;j--)if(mask[j+1]||profile[j+1]>C.y[j+1])profile[j]=Math.max(profile[j],profile[j+1]-.105*(s[j+1]-s[j]));
  const ys=gauss(profile,1.15),original=C.y;
  C.y=original.slice();
  C.up=0;
  for(let i=0;i<n;i++){
    if(profile[i]!==original[i]||mask[i]||profile[i-1]!==original[i-1]||profile[i+1]!==original[i+1])C.y[i]=ys[i];
    if(i)C.up+=Math.max(0,C.y[i]-C.y[i-1]);
  }
  C.min=Math.min(...C.y);C.max=Math.max(...C.y);tangents();
}
