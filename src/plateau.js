/* ===== PLATEAU（国土交通省の3D都市モデル）の建物 ===== */
const PLA='https://api.plateauview.mlit.go.jp/datacatalog/3dtiles/',J3='https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/';
let GL3=null;async function gltfL(){if(!GL3)GL3=(async()=>{const[a,b,c]=await Promise.all([import(J3+'loaders/GLTFLoader.js'),import(J3+'loaders/DRACOLoader.js'),import(J3+'libs/meshopt_decoder.module.js')]);const l=new a.GLTFLoader,d=new b.DRACOLoader;d.setDecoderPath(J3+'libs/draco/gltf/');l.setDRACOLoader(d);l.setMeshoptDecoder(c.MeshoptDecoder);return l})();return GL3}
/* 地心座標 → 緯度・経度・高さ */
const ecef=(x,y,z)=>{const a=6378137,f=1/298.257222101,b=a*(1-f),e=f*(2-f),p=Math.hypot(x,y),t=Math.atan2(z*a,p*b),la=Math.atan2(z+(a*a-b*b)/b*Math.sin(t)**3,p-e*a*Math.cos(t)**3),N=a/Math.sqrt(1-e*Math.sin(la)**2);return[la/R2,Math.atan2(y,x)/R2,p/Math.cos(la)-N]};
function b3dm(buf){const d=new DataView(buf),td=new TextDecoder;if(td.decode(new Uint8Array(buf,0,4))==='glTF')return{glb:buf,rtc:[0,0,0],bt:{}};const n=[12,16,20,24].map(o=>d.getUint32(o,true)),S=(o,l)=>{try{return l?JSON.parse(td.decode(new Uint8Array(buf,o,l))):{}}catch(_){return{}}},ft=S(28,n[0]),bt=S(28+n[0]+n[1],n[2]),g=28+n[0]+n[1]+n[2]+n[3];return{glb:buf.slice(g),rtc:ft.RTC_CENTER||[0,0,0],bt}}
let RS=0;const rectNear=(r,D)=>{const a=toXZ(r[3]/R2,r[0]/R2),b=toXZ(r[1]/R2,r[2]/R2);let m=1e9;for(let i=0;i<C.n;i+=8){const dx=Math.max(a[0]-C.x[i],0,C.x[i]-b[0]),dz=Math.max(a[1]-C.z[i],0,C.z[i]-b[1]),h=Math.hypot(dx,dz);if(h<m){m=h;RS=C.s[i];if(h<D*.6)break}}return m<D?m:-1};
const jget=async(u,ms=12000)=>{
  const r=await mapRequest(u,ms);
  if(!r.ok)throw r.status;
  return r.json();
};
// Discard old model tiles and their image/GL allocations. LOD1 height
// samples are tiny and are kept until the next course switch.
function dropPlateau(v,all=true){
  if(!v.loadedPl?.size)return;
  const release=new Set();
  for(const t of v.loadedPl){
    if(!all && t.maxS>=app.s-900 && t.minS<=app.s+3500)continue;
    for(const e of t.bodies){
      for(const [m,k] of [[v.pb,CK(e.x,e.z)],[v.pbs,e.k]]){
        const l=m.get(k),i=l?.indexOf(e);
        if(i>=0)l.splice(i,1);
        if(!l?.length)m.delete(k);
      }
      for(const key of e.g.keys())if(key)release.add(key);
      --v.p2;
    }
    v.loadedPl.delete(t);
    t.bodies=[];t.ks=undefined;
    if(!all)v.pq.push(t);
  }
  const images=new Set(),maps=new Set();
  for(const mt of release){
    if(mt.map){maps.add(mt.map);images.add(mt.map.image)}
    mt.userData?.lm?.dispose();mt.dispose();
  }
  maps.forEach(m=>m.dispose());
  images.forEach(im=>im?.close?.());
}
/* 政令指定都市の区 → 市の番号 */
const CITY=[1100,4100,11100,12100,14100,14130,14150,15100,22100,22130,23100,26100,27100,27140,28100,33100,34100,40100,40130,43100],parentC=c=>{const n=+c,p=CITY.filter(q=>q<n&&n-q<30).pop();return p?String(p).padStart(5,'0'):null};
async function plTiles(code,lod){const epoch=mapEpoch,out=[],D=lod===2?230:270;let j;try{j=await jget(PLA+`${code}-bldg-lod${lod}-latest/tileset.json`)}catch(e){return e>=400&&e<500?null:out}
  for(const c of j.root?.children||[]){if(epoch!==mapEpoch)return [];const cc=c.content||c.contents?.[0],u=cc?.uri||cc?.url;if(!u||(c.boundingVolume?.region&&rectNear(c.boundingVolume.region,D)<0))continue;let t;try{t=await jget(u,12000)}catch(_){continue}
    const go=(n,M4)=>{const r=n.boundingVolume?.region;if(r&&rectNear(r,D)<0)return;const m=n.transform?new THREE.Matrix4().multiplyMatrices(M4,new THREE.Matrix4().fromArray(n.transform)):M4,k=n.children||[],nc=n.content||n.contents?.[0],cu=nc&&(nc.uri||nc.url);if(cu&&(!k.length||n.refine==='ADD')){RS=0;const d=r?rectNear(r,D):0;out.push({u:new URL(cu,u).href,m,d,s:RS,lod})};k.forEach(q=>go(q,m))};go(t.root,new THREE.Matrix4)}
  return out}
async function plParse(t,v){const r=await mapRequest(t.u,16000);if(!r.ok)throw r.status;const data=await r.arrayBuffer();
  if(v!==V||!mapAllowed()||v.epoch!==mapEpoch)return;
  if(data.byteLength>(smallGPU?12:32)*1024*1024)return;
  const{glb,rtc,bt}=b3dm(data),G=await(await gltfL()).parseAsync(glb,t.u.replace(/[^/]*$/,''));if(V!==v||v.epoch!==mapEpoch)return;G.scene.updateMatrixWorld(true);const bl=new Map,p=new THREE.Vector3,H=bt['bldg:measuredHeight']||bt.measuredHeight||[],rt=G.parser?.json?.extensions?.CESIUM_RTC?.center||[0,0,0],ms=[];G.scene.traverse(o=>o.isMesh&&ms.push(o));let cnt=0;
  for(const o of ms){const g=o.geometry,P=g.attributes.position,u=g.attributes.uv,b=g.attributes._batchid||g.attributes.batchid||g.attributes._feature_id_0,ix=g.index,n=ix?ix.count:P.count,XY=new Float64Array(P.count*3);for(let i=0;i<P.count;i++){p.fromBufferAttribute(P,i).applyMatrix4(o.matrixWorld);const a=[p.x+rt[0]+rtc[0],-p.z+rt[1]+rtc[1],p.y+rt[2]+rtc[2]],e=t.m.elements,q=[0,1,2].map(k=>e[k]*a[0]+e[4+k]*a[1]+e[8+k]*a[2]+e[12+k]),[la,lo,h]=ecef(...q),[x,z]=toXZ(la,lo);XY[i*3]=x;XY[i*3+1]=h;XY[i*3+2]=z;if(i%4000===3999){await brk();if(V!==v)return}}
    const mt=Array.isArray(o.material)?o.material[0]:o.material,mk=mt?.map?mt:null;for(let i=0;i<n;i+=3){const I=[0,1,2].map(k=>ix?ix.getX(i+k):i+k),id=b?b.getX(I[0]):0;let B=bl.get(id);if(!B)bl.set(id,B={id,x0:1e9,x1:-1e9,z0:1e9,z1:-1e9,y0:1e9,y1:-1e9,g:new Map});let q=B.g.get(mk);if(!q)B.g.set(mk,q={p:[],u:[]});for(const k of I){const x=XY[k*3],y=XY[k*3+1],z=XY[k*3+2];B.x0=Math.min(B.x0,x);B.x1=Math.max(B.x1,x);B.z0=Math.min(B.z0,z);B.z1=Math.max(B.z1,z);B.y0=Math.min(B.y0,y);B.y1=Math.max(B.y1,y);if(t.lod===2){q.p.push(x,y,z);q.u.push(u?u.getX(k):0,u?u.getY(k):0)}}if(++cnt%9000===0){await brk();if(V!==v)return}}}
  if(V!==v||v.epoch!==mapEpoch)return;
  t.bodies=[];t.maxS=-Infinity;t.minS=Infinity;
  for(const B of bl.values()){const x=(B.x0+B.x1)/2,z=(B.z0+B.z1)/2,[d,Ix]=farIdx(x,z);if(d>(t.lod===2?240:280)||inLM(x,z))continue;const h=Math.min(120,Math.max(2.2,+(H[B.id])>0?+H[B.id]:B.y1-B.y0)),k=Math.floor(C.s[Ix]/SEG);(t.ks||=new Set).add(k);if(t.lod===1){put2(v.ph,CK(x,z),{x,z,h});v.pn++}else{const W0=Math.max(B.x1-B.x0,B.z1-B.z0);if(W0>400)continue;for(const q of B.g.values()){q.p=Float32Array.from(q.p);q.u=Float32Array.from(q.u)}
      const e={...B,x,z,h,k};
      t.bodies.push(e);t.maxS=Math.max(t.maxS,(k+1)*SEG);t.minS=Math.min(t.minS,k*SEG);
      put2(v.pb,CK(x,z),e);put2(v.pbs,k,e);v.p2++}}
  if(t.bodies.length)v.loadedPl.add(t);
}
async function plLoad(){
  const c0=C,v=V;
  if(!mapAllowed()||set.q===0)return;
  v.loadedPl=new Set();v.epoch=mapEpoch;
  try{
  const codes=new Set,N=Math.min(24,Math.max(4,Math.ceil(C.len/1500))),F=Array.from({length:N+1},(_,i)=>i/N);v.pq=[];v.pt=0;
  await Promise.all(F.map(f=>pool(async()=>{if(mapEpoch!==v.epoch)return;const o=at(C.len*Math.min(.999,f)),[a,b]=toLL(o.x,o.z);try{const j=await jget(`https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${a.toFixed(5)}&lon=${b.toFixed(5)}`,6000);if(j.results?.muniCd)codes.add(String(j.results.muniCd).padStart(5,'0'))}catch(_){}})));if(C!==c0)return;
  /* 区で無ければ市の番号で探し直す。市区町村ごとに届いた分から使う */
  const seen=new Set,one=async(c,l)=>{let t=await plTiles(c,l);if(!t){const p=parentC(c);t=p&&await plTiles(p,l)}if(!t||C!==c0)return;for(const q of t)if(!seen.has(q.u)){seen.add(q.u);v.pq.push(q)}v.pc=v.pc||new Set;if(t.length)v.pc.add(c);v.pq.sort((a,b)=>a.s-b.s||b.lod-a.lod)};
  if(v.epoch!==mapEpoch)return;
  await Promise.allSettled([...codes].flatMap(c=>[1,2].map(l=>pool(()=>one(c,l)))));
  if(C!==c0||v.epoch!==mapEpoch)return;
  await plPump()
  }catch(_){v.pe=(v.pe||0)+1}
}
async function plPump(){
  const v=V,c0=C;
  if(!mapAllowed()||!v.pq||v.pb1||v.epoch!==mapEpoch||set.q===0)return;
  v.pb1=1;
  try{
    dropPlateau(v,false);
    const w=async()=>{
      for(;;){
        if(C!==c0||V!==v||v.epoch!==mapEpoch||!mapAllowed()||set.q===0)return;
        const i=v.pq.findIndex(t=>(t.maxS??t.s)>app.s-700&&(t.minS??t.s)<app.s+(smallGPU?1300:2500));
        if(i<0)return;
        const t=v.pq.splice(i,1)[0];v.pt++;
        try{await plParse(t,v)}
        catch(err){
          v.pe=(v.pe||0)+1;
          if(!t.re&&!(err>=400&&err<500)){
            t.re=1;
            setTimeout(()=>{if(v===V&&v.epoch===mapEpoch)v.pq.push(t)},9000);
          }
        }
        if(V!==v||v.epoch!==mapEpoch)return;
        if(app.st!=='load'&&t.ks)for(const S of[...segs.values()])
          if(t.ks.has(S.k)&&(S.k*SEG>app.s+240||app.st==='home'))killSeg(S);
      }
    };
    await Promise.all(smallGPU?[w()]:[w(),w()]);
    if(V===v&&app.st==='home')noteReal();
  }catch(_){v.pe=(v.pe||0)+1}
  finally{v.pb1=0}
}
setInterval(()=>{if(C&&V.pq&&app.st!=='load'&&!document.hidden)plPump()},4000);
/* 建物の輪郭に、本物の高さ・立体モデルを結びつける */
function plFor(B){const m=(M,r)=>{let b=null,d=r;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of M.get((Math.floor(B.x/30)+i)+','+(Math.floor(B.z/30)+j))||[]){const D=inPoly(B.p,q.x,q.z)?0:Math.hypot(q.x-B.x,q.z-B.z);if(D<d){d=D;b=q}}return b};return{solid:m(V.pb,4),h:(m(V.ph,5)||m(V.oh,5))?.h}}
function plBuild(M,k,r,g){const L=V.pbs.get(k);if(!L)return;const G0=new Map;for(const B of L){let gy=1e9,ga=0;const c=[[B.x0,B.z0],[B.x1,B.z0],[B.x1,B.z1],[B.x0,B.z1],[B.x,B.z]].map(q=>groundY(mix(B.x,q[0],.75),mix(B.z,q[1],.75)));c.forEach(v=>{gy=Math.min(gy,v);ga+=v/5});const dy=mix(gy,ga,.6)-B.y0,pr=photoRGB(B.x,B.z).map(v=>Math.max(.1,(v/255)**2.2*1.25)),wc=WALLC[Math.floor(hash1(B.x)*WALLC.length)],big=B.h>9.5||(B.x1-B.x0)*(B.z1-B.z0)>420,wk=big?(hash1(B.z)<.55?'apt':'office'):'house',fh=wk==='house'?5.9:2.95;
    for(const[m,q]of B.g){if(m){let e=G0.get(m);if(!e)G0.set(m,e={p:[],u:[]});for(let i=0;i<q.p.length;i+=3)e.p.push(q.p[i],q.p[i+1]+dy,q.p[i+2]);for(const u of q.u)e.u.push(u);continue}
      for(let i=0;i<q.p.length;i+=9){const a=[q.p[i],q.p[i+1]+dy,q.p[i+2]],b=[q.p[i+3],q.p[i+4]+dy,q.p[i+5]],c=[q.p[i+6],q.p[i+7]+dy,q.p[i+8]],ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(l<1e-6)continue;ny/=l;nx/=l;nz/=l;if(Math.abs(ny)>.25){const pitched=Math.abs(ny)<.985,tl=Math.hypot(nx,nz)||1,sx=pitched?-nz/tl:1,sz=pitched?nx/tl:0,uv=p=>pitched?[(p[0]*sx+p[2]*sz)/4,-p[1]/2.2]:[p[0]/5,p[2]/5];M.tri(pitched?'roof':'flat',a,b,c,uv(a),uv(b),uv(c),pitched?ROOFC[Math.floor(hash1(B.x+B.z)*ROOFC.length)].map((v,i)=>mix(v,pr[i],.5)):pr)}
        else{const tl=Math.hypot(nx,nz)||1,tx=-nz/tl,tz=nx/tl,o=(B.x0*tx+B.z0*tz),y0=B.y0+dy,uv=p=>[(p[0]*tx+p[2]*tz-o)/(wk==='house'?9:7),(p[1]-y0)/fh];M.tri(wk,a,b,c,uv(a),uv(b),uv(c),wc)}}}}
  for(const[m,e]of G0){const q=new THREE.BufferGeometry;q.setAttribute('position',new THREE.Float32BufferAttribute(e.p,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(e.u,2));q.computeVertexNormals();if(!m.userData.lm){m.map.colorSpace=THREE.SRGBColorSpace;m.map.anisotropy=aniso;m.userData.lm=new THREE.MeshLambertMaterial({map:m.map,side:THREE.DoubleSide})}const h=new THREE.Mesh(q,m.userData.lm);h.castShadow=h.receiveShadow=true;g.add(h)}}
