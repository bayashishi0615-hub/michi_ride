/* ===== 地形・道・木・空 ===== */
const R2=Math.PI/180,CIRC=40075016.686;
const merc=(lat,lon)=>[(lon+180)/360,(1-Math.asinh(Math.tan(lat*R2))/Math.PI)/2];
const unmerc=(u,v)=>[Math.atan(Math.sinh(Math.PI*(1-2*v)))/R2,u*360-180];
const O={u:0,v:0,k:1};                                   // 原点（コース中心）
const setOrigin=(lat,lon)=>{[O.u,O.v]=merc(lat,lon);O.k=CIRC*Math.cos(lat*R2)};
const toXZ=(lat,lon)=>{const[u,v]=merc(lat,lon);return[(u-O.u)*O.k,(v-O.v)*O.k]};
const toLL=(x,z)=>unmerc(x/O.k+O.u,z/O.k+O.v);
const smooth=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* --- データ取得：国土地理院タイル。地形は選んだ経路だけ取得する --- */
const GSI='https://cyberjapandata.gsi.go.jp/xyz/';
let LIVE=false;
const B={};
const loadImg=src=>new Promise((ok,ng)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=ng;i.src=src});
const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function pixels(img){const c=cv(img.width,img.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);return x.getImageData(0,0,c.width,c.height)}
function decodeDem(id){const d=id.data,n=d.length/4,h=new Float32Array(n);for(let i=0;i<n;i++){const x=d[i*4]*65536+d[i*4+1]*256+d[i*4+2];if(d[i*4+3]===0||x===8388608){(h.ocean??=new Uint8Array(n))[i]=255;continue}h[i]=(x<8388608?x:x-16777216)*.01}return h}
function patch(a,w,h,px,py,fade){                         // 範囲外は端の高さをなだらかに下げる
  const cx=Math.min(w-1.001,Math.max(0,px)),cy=Math.min(h-1.001,Math.max(0,py));
  const x=cx|0,y=cy|0,fx=cx-x,fy=cy-y,i=y*w+x;
  const v=(a[i]*(1-fx)+a[i+1]*fx)*(1-fy)+(a[i+w]*(1-fx)+a[i+w+1]*fx)*fy;
  const o=Math.hypot(px-cx,py-cy);return[v,o,fade?1-smooth(0,fade,o):1]}
// All online map work belongs to the currently selected course.
const jobs=[];
let busy=0, mapEpoch=0, mapAbort=new AbortController();
const mapAllowed=()=>LIVE && betaOnline();
function resetMapTasks(){
  ++mapEpoch;
  mapAbort.abort();
  mapAbort=new AbortController();
  demC.clear(); phC.clear(); demC.last=phC.last=null;
}
function mapRequest(url,ms=9000,options={}){
  if(!mapAllowed())throw Error('オンライン地図はオフです');
  const timeout=AbortSignal.timeout(ms);
  const signal=typeof AbortSignal.any==='function'?AbortSignal.any([mapAbort.signal,timeout]):timeout;
  return fetch(url,{...options,signal,referrerPolicy:'origin',credentials:'omit'});
}
const pool=f=>new Promise((ok,ng)=>{jobs.push([f,ok,ng,mapEpoch]);pump()});
function pump(){
  while(busy<(smallGPU?4:6)&&jobs.length){
    const [f,ok,ng,epoch]=jobs.shift();
    if(epoch!==mapEpoch){ng(Error('コース変更'));continue}
    busy++;
    Promise.resolve().then(f).then(ok,ng).finally(()=>{busy--;pump()});
  }
}
async function bmp(url){
  const r=await mapRequest(url);
  if(!r.ok)throw r.status;
  const im=await createImageBitmap(await r.blob());
  if(im.width!==256||im.height!==256){im.close();throw Error('タイルのサイズが不正です')}
  return im;
}
const demC=new Map,phC=new Map;
const smallGPU=!!globalThis.matchMedia?.('(pointer:coarse)').matches||globalThis.navigator?.deviceMemory<=4;
function trim(m,n){
  if(m.size<=n)return;
  for(const [k,e] of m){
    if(e.h||e.c)m.delete(k); // never evict in-flight requests
    if(m.size<=n)break;
  }
}
function tileEntry(cache,k,e,limit){
  cache.set(k,e);
  e.p=e.p.finally(()=>trim(cache,limit));
}
function touchTile(cache,k){
  const e=cache.get(k);
  if(e!==cache.last){cache.delete(k);cache.set(k,e);cache.last=e}
  return e;
}
function demTile(z,x,y){const k=z+'/'+x+'/'+y;if(!demC.has(k)){
  const e={h:null};e.p=(async()=>{
    if(mapAllowed())try{
      const im=await pool(()=>bmp(GSI+'dem_png/'+k+'.png'));
      try{e.h=decodeDem(pixels(im));return e.h}finally{im.close()}
    }catch(_){}
    e.missing=true;return e.h=new Float32Array(65536)})();tileEntry(demC,k,e,smallGPU?80:160)}
  return touchTile(demC,k)}
const TONE=x=>{const d=x.getImageData(0,0,x.canvas.width,x.canvas.height),p=d.data;   // 広域衛星写真の青みを補正
  for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2],w=1-smooth(1.25,1.6,b/(g+8));
    p[i]=mix(r*.6,r*.6+40,w);p[i+1]=mix(g*.95,g*.63+30,w);p[i+2]=mix(b,Math.max(12,b*.79-24),w)}x.putImageData(d,0,0)};
function photoTile(z,x,y){const k=z+'/'+x+'/'+y;if(!phC.has(k)){
  const epoch=mapEpoch,e={c:null};e.p=(async()=>{
    if(mapAllowed())try{const im=await pool(()=>bmp(GSI+'seamlessphoto/'+k+'.jpg')),c=cv(256),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);im.close();if(z<14)TONE(g);return e.c=c}
      catch(err){if(epoch===mapEpoch&&err===404&&z>10){const p=await photoTile(z-1,x>>1,y>>1).p,c=cv(256);c.getContext('2d',{willReadFrequently:true}).drawImage(p,(x&1)*128,(y&1)*128,128,128,0,0,256,256);return e.c=c}}
    return e.c=neutralPhoto()})();tileEntry(phC,k,e,smallGPU?64:132)}
  return touchTile(phC,k)}
const DZ=14;
function rawH(x,z){if(C?.neutral)return neutralHeight(x,z);                                       // 読み込み済み標高（同期）
  const n=2**DZ,u=(x/O.k+O.u)*n,v=(z/O.k+O.v)*n,X=Math.floor(u),Y=Math.floor(v),e=demTile(DZ,X,Y);
  return e.h?patch(e.h,256,256,(u-X)*256-.5,(v-Y)*256-.5)[0]:0}
async function needH(x,z){if(C?.neutral)return;const n=2**DZ;await demTile(DZ,Math.floor((x/O.k+O.u)*n),Math.floor((z/O.k+O.v)*n)).p}
async function needP(x,z){if(C?.neutral)return;const n=2**16;await photoTile(16,Math.floor((x/O.k+O.u)*n),Math.floor((z/O.k+O.v)*n)).p}
const pxC=new WeakMap;
function photoRGB(x,z){if(C?.neutral)return [119,134,101];const n=2**16,u=(x/O.k+O.u)*n,v=(z/O.k+O.v)*n,e=photoTile(16,Math.floor(u),Math.floor(v));if(!e.c)return[70,85,50];
  let d=pxC.get(e.c);if(!d){d=e.c.getContext('2d').getImageData(0,0,256,256).data;pxC.set(e.c,d)}
  const i=(((v%1)*256|0)*256+((u%1)*256|0))*4;return[d[i],d[i+1],d[i+2]]}

/* --- コース --- */
const DS=5;let C=null;
const gauss=(a,s)=>{const r=Math.ceil(s*3),k=[];let t=0;for(let i=-r;i<=r;i++){const w=Math.exp(-i*i/2/s/s);k.push(w);t+=w}
  const n=a.length;return Float64Array.from(a,(_,i)=>{let v=0;for(let j=-r;j<=r;j++)v+=a[Math.min(n-1,Math.max(0,i+j))]*k[j+r];return v/t})};
async function makeCourse(id,name,ll,hw,eles,note){
  if(!Array.isArray(ll)||ll.length<2||ll.length>8000||
     ll.some(p=>!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>85||Math.abs(p[1])>180)||
     (eles&&(!Array.isArray(eles)||eles.length!==ll.length||eles.some(v=>!Number.isFinite(v)))))throw Error('コースの形式が不正です');
  resetMapTasks();
  const epoch=mapEpoch;
  const m=ll[ll.length>>1];setOrigin(m[0],m[1]);
  // Divide the *entire* line into almost 5 m intervals, including both pins.
  // Fixed forward stepping used to lose the last few metres of every course.
  const P=ll.map(p=>toXZ(...p)),dist=new Float64Array(P.length);
  for(let i=1;i<P.length;i++)
    dist[i]=dist[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);
  const total=dist.at(-1);
  if(!Number.isFinite(total)||total>120005)throw Error('コースは120km以内にしてください');
  if(total<95)throw Error('短すぎます');
  const n=Math.ceil(total/DS)+1;
  const xs=new Float64Array(n),zs=new Float64Array(n),es=new Float64Array(n);
  let j=1;
  for(let i=0;i<n;i++){
    const d=i===n-1?total:i*total/(n-1);
    while(j<P.length-1&&(dist[j]<d||dist[j]<=dist[j-1]))j++;
    const f=(d-dist[j-1])/(dist[j]-dist[j-1]||1);
    xs[i]=mix(P[j-1][0],P[j][0],f);zs[i]=mix(P[j-1][1],P[j][1],f);
    if(eles)es[i]=mix(eles[j-1],eles[j],f);
  }
  const x=gauss(xs,1.3),z=gauss(zs,1.3);
  for(let i=0;i<n;i++){
    // Round turns without clipping the inside of a hairpin. Pin the endpoints
    // and ease into the filter over the first and last few samples.
    const delta=Math.hypot(x[i]-xs[i],z[i]-zs[i]);
    const f=Math.min(1,2.35/(delta||1))*smooth(0,3,Math.min(i,n-1-i));
    x[i]=mix(xs[i],x[i],f);z[i]=mix(zs[i],z[i],f);
  }
  // Sample each tile as soon as it loads. A long route can span more tiles
  // than the render cache, which must never flatten the start of a climb.
  if(!eles){
    const keys=new Map(),N=2**DZ;
    for(let i=0;i<n;i++){
      const u=(x[i]/O.k+O.u)*N,v=(z[i]/O.k+O.v)*N,X=Math.floor(u),Y=Math.floor(v),key=X+'/'+Y;
      if(!keys.has(key))keys.set(key,{X,Y,points:[]});
      keys.get(key).points.push([i,(u-X)*256-.5,(v-Y)*256-.5]);
    }
    let deadline;
    try{
      await Promise.race([Promise.all([...keys.values()].map(async({X,Y,points})=>{
        const tile=demTile(DZ,X,Y), heights=await tile.p;
        if(epoch!==mapEpoch)throw Error('コース変更');
        if(tile.missing)
          throw Error('コースの標高を取得できません');
        for(const [i,u,v] of points)es[i]=patch(heights,256,256,u,v)[0];
      })),new Promise((_,reject)=>{deadline=setTimeout(()=>reject(Error('標高の取得がタイムアウトしました')),20000)})]);
    }finally{clearTimeout(deadline)}
  }
  let y=gauss(gauss(es,9),6);
  for(let k=0;k<3;k++){for(let i=1;i<n;i++)y[i]=Math.min(y[i-1]+.17*DS,Math.max(y[i-1]-.17*DS,y[i]));y=gauss(y,3)}
  const s=new Float64Array(n);for(let i=1;i<n;i++)s[i]=s[i-1]+Math.hypot(x[i]-x[i-1],z[i]-z[i-1]);
  if(!(s[n-1]>=50))throw Error('コースが短すぎます');
  const hash=new Map;for(let i=0;i<n;i++){const k=(x[i]/40|0)+','+(z[i]/40|0);(hash.get(k)||hash.set(k,[]).get(k)).push(i)}
  let up=0;for(let i=1;i<n;i++)up+=Math.max(0,y[i]-y[i-1]);
  const neutral=!!eles&&(!mapAllowed()||ll.some(([a,b])=>a<20||a>46||b<122||b>154));
  C={ex:null,bridges:[],groundProfile:Float32Array.from(es),trackHeights:!!eles,id,name,note:neutral?(note||'')+'　GPXの標高に合わせた簡易地形です。':note,ll,hw,x,y,z,s,n,len:s[n-1],up,hash,max:Math.max(...y),min:Math.min(...y),neutral};
  tangents();return C}
// Do not substitute sea level or Japanese elevation tiles for an imported
// track when those tiles are unavailable. Supply a simple roadside shoulder.
function neutralHeight(x,z){
  const [d,y,i]=nearest(x,z);
  const floor=C.min-6;
  return i<0?floor:mix(y-.3,floor,smooth(13,40,d));
}
function neutralPhoto(){
  if(!B.neutral){
    B.neutral=cv(256);
    const g=B.neutral.getContext('2d');
    g.fillStyle='#778665';g.fillRect(0,0,256,256);
  }
  return B.neutral;
}
const CR=[0,0,0,0];
function nearest(px,pz){let b=1e9,I=-1;const cx=px/40|0,cz=pz/40|0;
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const l=C.hash.get((cx+i)+','+(cz+j));if(l)for(const q of l){const d=(C.x[q]-px)**2+(C.z[q]-pz)**2;if(d<b){b=d;I=q}}}
  b=Math.sqrt(b);CR[3]=b;CR[0]=I>=0&&C.ex?Math.max(0,b-C.ex[I]):b;if(I<0)CR[1]=0;else{const a=Math.max(0,I-1),e=Math.min(C.n-1,I+1),dx=C.x[e]-C.x[a],dz=C.z[e]-C.z[a],L=dx*dx+dz*dz||1,l=Math.sqrt(L),t=((px-C.x[I])*dx+(pz-C.z[I])*dz)/l;CR[1]=C.y[I]+Math.max(-DS,Math.min(DS,t))*(C.y[e]-C.y[a])/l;if(Math.abs(t)<DS)b=Math.min(b,(Math.abs((px-C.x[I])*dz-(pz-C.z[I])*dx)/l)**2)}CR[2]=I;return CR}
function shape(px,pz,h,sp=0){const[d,ry,i]=nearest(px,pz);if(i<0||d>40)return h;
  // Under an elevated road, leave the channel or riverbed at its own level.
  if(C.bridgeMask?.[i])return d<C.hw+1.6?Math.min(h,ry-.7):h;
  let y=mix(ry-.16,h,smooth(C.hw+4.4+sp*1.2,C.hw+18+sp*1.6,d));if(sp>9&&d<sp*2.1+C.hw)y=Math.min(y,ry-1.8-sp*.07);else if(sp>3&&d<C.hw+sp*1.5)y=Math.min(y,ry-.55);
  /* つづら折りで隣り合う道：低い方の路面より地面を上げない */
  const R=C.hw+4.4+sp*1.2,cx=px/40|0,cz=pz/40|0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const l=C.hash.get((cx+a)+','+(cz+b));if(l)for(const q of l)if(Math.abs(q-i)>8&&C.y[q]<ry-.3){const D=Math.hypot(C.x[q]-px,C.z[q]-pz)-(C.ex?C.ex[q]:0);if(D<R+3)y=Math.min(y,mix(C.y[q]-.12,y,smooth(R-1,R+3,D)))}}
  return y}
const groundY=(x,z)=>sideCap(x,z,shape(x,z,sidePad(x,z,LMK.length?padLM(x,z,rawH(x,z)):rawH(x,z))));
function at(s,o={}){s=Math.min(C.len-.01,Math.max(0,s));let i=Math.min(C.n-2,s/C.len*C.n|0);while(i>0&&C.s[i]>s)i--;while(i<C.n-2&&C.s[i+1]<=s)i++;
  const t=(s-C.s[i])/(C.s[i+1]-C.s[i]||1),a=Math.max(0,i-1),d=Math.min(C.n-1,i+2),t2=t*t,t3=t2*t,k0=(-t3+2*t2-t)/2,k1=(3*t3-5*t2+2)/2,k2=(-3*t3+4*t2+t)/2,k3=(t3-t2)/2,X=C.x,Y=C.y,Z=C.z;
  o.x=X[a]*k0+X[i]*k1+X[i+1]*k2+X[d]*k3;o.z=Z[a]*k0+Z[i]*k1+Z[i+1]*k2+Z[d]*k3;o.y=Y[a]*k0+Y[i]*k1+Y[i+1]*k2+Y[d]*k3;const dx=mix(C.tx[i],C.tx[i+1],t),dz=mix(C.tz[i],C.tz[i+1],t),l=Math.hypot(dx,dz)||1;o.dx=dx/l;o.dz=dz/l;o.g=mix(C.tg[i],C.tg[i+1],t);
  o.e=C.ex?mix(C.ex[i],C.ex[i+1],t):0;o.r=C.rw?mix(C.rw[i],C.rw[i+1],t)-C.hw:0;const m=t<.5?i:i+1;o.L=C.sw?C.sw[-1][m]:0;o.R=C.sw?C.sw[1][m]:0;o.road=C.roads?.[m];o.bridge=!!C.bridgeMask?.[m];return o}

/* --- 描画の土台 --- */
const scene=new THREE.Scene,cam=new THREE.PerspectiveCamera(58,1,.5,160000);
const ren=new THREE.WebGLRenderer({antialias:!smallGPU,powerPreference:'high-performance'});
ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFShadowMap;$('view').append(ren.domElement);
const FOG={value:new THREE.Color},FD={value:1/60000},SUN={value:new THREE.Vector3},SEASON={value:0},TIME={value:0},SUNC={value:new THREE.Color},CLD={value:.5},NIGHT={value:0};
THREE.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogNear;uniform float fogFar;varying float vFogDepth;\n#endif';
THREE.ShaderChunk.fog_fragment='#ifdef USE_FOG\nfloat ff=1.-exp(-vFogDepth/fogFar);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,ff);\n#endif';
scene.fog=new THREE.Fog(0xffffff,1,52000);
const hemi=new THREE.HemisphereLight(0xffffff,0x6b7350,1.5),sun=new THREE.DirectionalLight(0xffffff,2.6);
sun.castShadow=true;sun.shadow.mapSize.setScalar(smallGPU?1024:2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:400});sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;
scene.add(hemi,sun,sun.target);
const NOISE=`float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+17.;a*=.5;}return s;}`;
const skyM=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color},hor:FOG,sun:SUN,sc:SUNC,t:TIME,cl:CLD,ng:NIGHT},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:NOISE+`varying vec3 d;uniform vec3 top,hor,sun,sc;uniform float t,cl,ng;void main(){vec3 n=normalize(d);float h=max(n.y,0.);
  vec3 c=mix(hor,top,1.-exp(-h*5.));float s=max(dot(n,sun),0.);c+=sc*(pow(s,900.)*3.+pow(s,60.)*.28+pow(s,6.)*.14);
  if(n.y>.015){vec2 q=n.xz/(n.y+.12);float m=fbm(q*.9+t*.004)*.62+fbm(q*3.1+t*.007)*.38;if(ng>.2){vec2 s=n.xz/(n.y+.35)*60.;vec2 id=floor(s);float k=hs(id);c+=vec3(.8,.87,1.)*step(.955,k)*smoothstep(.16,.02,length(fract(s)-.5))*ng*(1.-smoothstep(.55,.9,cl))*(.4+.6*hs(id+3.))*smoothstep(.02,.25,n.y);}float th=1.02-cl;float a=smoothstep(th-.02,th+.22,m)*smoothstep(.015,.22,n.y);
  float l=smoothstep(.45,.85,fbm(q*1.0+sun.xz*.12+t*.004));float br=mix(1.,.10,ng);vec3 cc=mix(vec3(1.)*mix(1.,.72,smoothstep(.55,1.,cl)),hor*.86,l*.55)*mix(vec3(1.),sc,.35*(1.-ng));c=mix(c,cc*br,a*.82);
  float ci=smoothstep(.45,.8,fbm(q*vec2(.5,2.2)+9.))*.22*smoothstep(.1,.4,n.y);c=mix(c,vec3(1.)*br,ci*(1.-smoothstep(.55,.8,cl)));}
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(10,32,20),skyM);sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);

/* --- 地形タイル（遠いほど粗い） --- */
const aniso=Math.min(8,ren.capabilities.getMaxAnisotropy());
function terrMat(tex,water){const m=new THREE.MeshLambertMaterial({map:tex});m.customProgramCacheKey=()=>water?'terr-water':'terr';
  if(water)m.addEventListener('dispose',()=>water.dispose());
  m.onBeforeCompile=s=>{s.uniforms.season=SEASON;s.uniforms.ng=NIGHT;s.uniforms.tG={value:gTex.grass};s.uniforms.tS={value:gTex.soil};
    s.vertexShader='varying vec3 wP;varying float wH;\n'+s.vertexShader.replace('#include <project_vertex>','vec4 wq=modelMatrix*vec4(transformed,1.);wP=wq.xyz;wH=wq.y;float dd=max(0.,distance(wq.xz,cameraPosition.xz)-1500.);wq.y-=dd*dd/14600000.;vec4 mvPosition=viewMatrix*wq;gl_Position=projectionMatrix*mvPosition;');
    s.fragmentShader='uniform sampler2D tG,tS;uniform float season,ng;varying vec3 wP;varying float wH;float gCity;'+NOISE+'\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      {float D=distance(wP,cameraPosition);vec3 c=diffuseColor.rgb;
      float green=smoothstep(.0,.035,c.g-max(c.r,c.b)*.98);
      float k=1.-smoothstep(60.,900.,D);if(k>0.){c*=1.+.28*k;float n=ns(wP.xz*.55)*.5+ns(wP.xz*2.3)*.3+ns(wP.xz*9.)*.2*(1.-smoothstep(10.,60.,D));c*=mix(1.,.62+n*.8,k);
        c=mix(c,vec3(.10,.145,.045)*(.6+n),green*k*.35*(1.-smoothstep(20.,120.,D)));}
      float kd=1.-smoothstep(18.,95.,D);if(kd>0.){vec2 q=wP.xz;float g1=texture2D(tG,q/1.7).r*.6+texture2D(tG,q.yx/5.3).r*.4,s1=texture2D(tS,q/1.5).r*.6+texture2D(tS,q.yx/4.7).r*.4;float mx=max(c.r,max(c.g,c.b)),gray=1.-smoothstep(.10,.26,(mx-min(c.r,min(c.g,c.b)))/(mx+.01)),gw=clamp(green*1.7,0.,1.);
        vec3 gc=mix(c,vec3(.115,.15,.045)*(.75+ns(q*.12)*.6),.42)*(g1*g1*3.6+.12),sc=mix(c*.72,vec3(.20,.165,.115),.35)*(s1*s1*2.6+.18);vec3 hc=c*(.72+s1*.5);c=mix(c,mix(mix(sc,gc,gw),hc,gray*(1.-gw)),kd*.92);}
      if(season>1.5)c=mix(c,vec3(.34,.13,.03)*(.5+ns(wP.xz*.03)*1.1),green*.62*smoothstep(.35,.7,ns(wP.xz*.012)*.6+ns(wP.xz*.05)*.4));
      float sn=smoothstep(2350.,2900.,wH+(fbm(wP.xz*.0016)-.5)*1300.);c=mix(c,vec3(.86,.9,.96),sn);
      if(wH<.6&&D>1500.){float w=smoothstep(1.15,1.5,c.b/(c.g+.01));c=mix(c,vec3(.03,.13,.22),w*.6);}
      gCity=0.;if(ng>.05&&D>140.&&wH<160.){float L=dot(c,vec3(.3,.5,.2));float gy=(1.-green)*smoothstep(.045,.16,L)*(1.-smoothstep(1.15,1.5,c.b/(c.g+.01)));float cs=D<2500.?26.:D<9000.?90.:300.;vec2 q=wP.xz/cs,i=floor(q);float r=hs(i);gCity=gy*step(.55,r)*smoothstep(.30,.02,length(fract(q)-.3-.4*vec2(hs(i+1.),hs(i+2.))))*ng*(.5+r);}
      diffuseColor.rgb=c;}`).replace('#include <opaque_fragment>','outgoingLight+=vec3(1.,.74,.42)*gCity*1.5;\n#include <opaque_fragment>');
    if(water)waterShader(s,water);
  };return m}
const terr=new THREE.Group;scene.add(terr);let nodes=new Map,MAXZ=18,LODK=1.25;
const nk=(z,x,y)=>z+'/'+x+'/'+y;
function node(z,x,y){const k=nk(z,x,y);let n=nodes.get(k);if(!n){n={z,x,y,k,size:O.k/2**z,mesh:null,t:0};n.cx=((x+.5)/2**z-O.u)*O.k;n.cz=((y+.5)/2**z-O.v)*O.k;nodes.set(k,n);build(n).catch(err=>{if(nodes.get(k)===n){n.failed=true;console.warn("地形の一部を省略しました",err)}})}n.t=clock.now;return n}
async function build(n){const{z,x,y}=n,c0=C;if(z>=16&&mapAllowed()&&farIdx(n.cx,n.cz)[0]<n.size+300){const k=z-16;await Promise.race([vtile(x>>k,y>>k),new Promise(r=>setTimeout(r,7000))]);if(C!==c0||nodes.get(n.k)!==n)return}const dz=Math.min(z,DZ),q=2**(z-dz);
  const[h,ph]=C.neutral?[null,neutralPhoto()]:await Promise.all([mapAllowed()?demTile(dz,x/q|0,y/q|0).p:null,photoTile(z,x,y).p]);if(C!==c0||nodes.get(n.k)!==n)return;
  const N=z<=12?64:z>17?30:z>=17?56:z>=15?40:32,S=N+3,pos=new Float32Array(S*S*3),uv=new Float32Array(S*S*2),nor=new Float32Array(S*S*3),idx=[];
  const span=256/q,ox=(x%q)*span,oy=(y%q)*span,sp=n.size/N,Hs=new Float32Array((N+3)*(N+3));
  for(let j=-1;j<=N+1;j++){if(z>=15&&j%8===7){await brk();if(C!==c0||nodes.get(n.k)!==n)return}for(let i=-1;i<=N+1;i++){const wx=n.cx+(i/N-.5)*n.size,wz=n.cz+(j/N-.5)*n.size;
    let v=C.neutral?(z>=14?neutralHeight(wx,wz):C.min-6):h?patch(h,256,256,ox+i/N*span-.5,oy+j/N*span-.5)[0]:C.min-6;if(z>=13&&LMK.length)v=padLM(wx,wz,v);if(z>=15)v=sidePad(wx,wz,v,z>16?0:sp);v=z>=15?shape(wx,wz,v,z>16?0:sp*.7):z>=13?shape(wx,wz,v,sp):v;if(z>=15)v=sideCap(wx,wz,v,z>16?0:sp);Hs[(j+1)*S+i+1]=v}}
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const a=Math.min(N,Math.max(0,i-1)),b=Math.min(N,Math.max(0,j-1)),edge=i<1||j<1||i>N+1||j>N+1,o=j*S+i,H=(p,r)=>Hs[(r+1)*S+p+1];
    pos[o*3]=(a/N-.5)*n.size;pos[o*3+1]=H(a,b)-(edge?n.size*.02+2:0);pos[o*3+2]=(b/N-.5)*n.size;uv[o*2]=a/N;uv[o*2+1]=b/N;
    const nx=H(a-1,b)-H(a+1,b),nz=H(a,b-1)-H(a,b+1),l=Math.hypot(nx,2*sp,nz);nor[o*3]=nx/l;nor[o*3+1]=2*sp/l;nor[o*3+2]=nz/l;
    if(i<S-1&&j<S-1)idx.push(o,o+S,o+1,o+1,o+S,o+S+1)}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setIndex(idx);
  // In lightweight mode the small distant tiles are viewed edge-on.
  let image=ph;
  if(z<15&&(smallGPU||set.q===0)){
    image=cv(128);image.getContext('2d').drawImage(ph,0,0,128,128);
  }
  const t=new THREE.CanvasTexture(image);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;
  const m=new THREE.Mesh(g,terrMat(t,C.neutral?null:waterTexture(n,h)));m.position.set(n.cx,0,n.cz);m.receiveShadow=z>=16;m.visible=false;terr.add(m);n.mesh=m}
function killNode(n){if(n.mesh){terr.remove(n.mesh);n.mesh.geometry.dispose();n.mesh.material.map.dispose();n.mesh.material.dispose()}nodes.delete(n.k)}
function lod(){const p=cam.position,Z=10,n=2**Z,X=Math.floor((p.x/O.k+O.u)*n),Y=Math.floor((p.z/O.k+O.v)*n);
  for(const q of nodes.values())if(q.mesh)q.mesh.visible=false;
  const go=q=>{q.t=clock.now;const dx=Math.max(0,Math.abs(p.x-q.cx)-q.size/2),dz=Math.max(0,Math.abs(p.z-q.cz)-q.size/2),d=Math.hypot(dx,dz,q.z>13&&!C.neutral?p.y-C.min>400?p.y-C.min-300:0:0);
    if(q.z<(set.q===0?16:set.q===1?17:MAXZ)&&d<q.size*LODK){const c=[0,1,2,3].map(i=>node(q.z+1,q.x*2+(i&1),q.y*2+(i>>1)));if(c.every(e=>e.mesh)){c.forEach(go);return}}
    if(q.mesh)q.mesh.visible=true};
  for(let r=0;r<(set.q===0?2:3);r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(Math.max(Math.abs(i),Math.abs(j))===r&&(C.neutral||mapAllowed()))go(node(Z,X+i,Y+j));
  for(const q of[...nodes.values()])if(clock.now-q.t>(smallGPU?6:14))killNode(q)}
const terrReady=()=>{
  let v=0;
  for(const q of nodes.values())if(q.mesh&&q.z>=(set.q===0?15:16))v++;
  return v>=(set.q===0?3:7);
};

/* --- テクスチャを描いて作る --- */
function tex(c,rep){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t}
function leafAtlas(){const S=512,c=cv(S*2,S),g=c.getContext('2d'),r=rng(7);
  const tuft=(cx,cy,rad,n,lo,hi)=>{for(let i=0;i<n;i++){const a=r()*6.28,q=Math.pow(r(),.62)*rad,x=cx+Math.cos(a)*q,y=cy+Math.sin(a)*q*.85,up=1-(y-cy+rad)/(2*rad),L=(lo+(hi-lo)*(up*.65+i/n*.35))*(.72+r()*.5),w=r();
    g.save();g.translate(x,y);g.rotate(r()*6.28);g.fillStyle=`rgb(${L*(.86+w*.16)|0},${L|0},${L*(.66+w*.14)|0})`;g.beginPath();g.ellipse(0,0,3.6+r()*4.6,1.7+r()*2,0,0,6.3);g.fill();g.restore()}};
  g.save();g.beginPath();g.rect(0,0,S,S);g.clip();
  for(let k=0;k<46;k++){const a=r()*6.28,q=Math.sqrt(r())*168;tuft(256+Math.cos(a)*q,262+Math.sin(a)*q*.9,34+r()*44,230,38+k*1.1,150+k*1.9)}
  for(let k=0;k<26;k++){const a=k/26*6.28+r()*.3,q=178+r()*36;tuft(256+Math.cos(a)*q,256+Math.sin(a)*q*.92,12+r()*22,70,70,215)}g.restore();
  for(let y=24;y<495;y+=6){const w=(9+(y/495)*195)*(.72+.28*Math.abs(Math.sin(y*.11)));for(let i=0;i<w/1.5;i++){const x=S+256+(r()*2-1)*w,L=38+r()*130*(1-y/1000)+Math.sin(y*.11)*18;g.strokeStyle=`rgb(${L*.86|0},${L|0},${L*.78|0})`;g.lineWidth=1.4+r()*1.8;g.beginPath();g.moveTo(x,y);g.lineTo(x+(x-S-256)*.07+(r()-.5)*9,y+7+r()*12);g.stroke()}}
  return tex(c)}
function grassTex(){const c=cv(256,128),g=c.getContext('2d'),r=rng(3);for(let i=0;i<150;i++){const x=r()*256,h=40+r()*80,L=90+r()*150;g.strokeStyle=`rgb(${L*.9|0},${L|0},${L*.62|0})`;g.lineWidth=1.6+r()*2.4;g.beginPath();g.moveTo(x,128);g.quadraticCurveTo(x+(r()-.5)*10,128-h*.6,x+(r()-.5)*40,128-h);g.stroke()}return tex(c)}
/* One seamless 4.2 m patch. Mipmaps filter the chips at grazing angles.
   Keep the texture in world metres; wheel tracks follow the actual lanes. */
function roadTex(){
  const size=512,c=cv(size),ctx=c.getContext('2d'),r=rng(5);
  const img=ctx.createImageData(size,size),rgba=img.data;
  const grain=new Float32Array(size*size);
  // Periodic aggregate at three scales; marks never repeat at a lane boundary.
  for(const [step,amplitude] of [[2,33],[8,15],[32,10]]){
    const count=size/step,field=Float32Array.from({length:count*count},()=>r()-.5);
    for(let y=0,l=0;y<size;y++){
      const row=(y/step|0)*count,next=(row+count)%field.length,t=smooth(0,step,y%step);
      for(let x=0;x<size;x++,l++){
        const i=x/step|0,j=(i+1)%count,f=smooth(0,step,x%step);
        grain[l]+=amplitude*mix(mix(field[row+i],field[row+j],f),mix(field[next+i],field[next+j],f),t);
      }
    }
  }
  for(let i=0,j=0;i<grain.length;i++,j+=4){
    const chip=r(),tone=88+grain[i]+(r()-.5)*35+(chip<.045?-28:chip>.955?37:0);
    rgba[j]=tone;rgba[j+1]=tone+1;rgba[j+2]=tone+2;rgba[j+3]=255;
  }
  ctx.putImageData(img,0,0);
  return tex(c,1);
}
// Share the asphalt and paint detail across every route, including side roads.
// Existing weather controls drive diffuse.r. Wet surfaces catch more sky.
function createPavement(){
  const surface=roadTex(),road=new THREE.MeshLambertMaterial({map:surface});
  W.road.map?.dispose();
  W.road.map=W.paint.map=surface;
  for(const m of [road,W.road,W.paint]){
    const main=m===road,paint=m===W.paint;
    m.customProgramCacheKey=()=>main?'pave-main':paint?'pave-line':'pave-side';
    m.onBeforeCompile=shader=>{
      shader.uniforms.paveSky=FOG;
      const vary='varying vec3 pavPos; varying vec2 pavCoord;'+(main?'varying vec2 pavEdge;':'');
      shader.vertexShader=vary+(main?'attribute vec2 edgeData;':'')+'\n'+
        shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          pavPos=position; pavCoord=uv;
          ${main?'pavEdge=edgeData;':''}
        `);
      const coat=paint?`
        // Slightly worn off-white thermoplastic. Reduce shimmer from subpixel
        // strips in low-resolution views, without a transparent draw pass.
        vec2 span=max(fwidth(pavCoord),vec2(.0001));
        vec2 inset=min(pavCoord,1.-pavCoord);
        vec2 edge=clamp(.52+inset/span,vec2(.52),vec2(1.));
        float worn=smoothstep(.024,.118,stone.r);
        diffuseColor.rgb*=mix(.64,.92,worn)*mix(.68,1.,edge.x*edge.y);
      `:`
        vec2 p=pavPos.xz;
        float macro=ns(p*.081)*.60+ns(p*.54)*.40;
        float rain=clamp((1.-${main?'diffuse.r':'diffuse.r/.1845'})*${main?'2.63':'1.68'},0.,1.);
        vec3 base=stone*(.80+.37*macro);
        ${main?`
          float d=(1.-abs(pavEdge.x))*pavEdge.y;
          float track=abs(fract(pavCoord.x)-.5);
          float ruts=1.-smoothstep(.027,.158,abs(track-.235));
          float drift=sin(pavCoord.y*.86+1.)*.5+.5;
          float clear=1.-smoothstep(.18,.70,fwidth(pavCoord.x));
          base*=1.-(.165+.095*drift)*ruts*clear;
          base*=1.-.08*(1.-smoothstep(0.,.009,abs(track-.5)))*clear;
          base+=vec3(.031,.026,.017)*(1.-smoothstep(.1,.72,d))*(.65+macro);
          base*=.66+.34*smoothstep(.01,.17,d);
        `:''}
        diffuseColor.rgb=base*mix(1.,.62,rain);
      `;
      shader.fragmentShader=vary+'uniform vec3 paveSky;\n'+(paint?'':NOISE)+'\n'+
        shader.fragmentShader.replace('#include <map_fragment>',`
          vec3 stone=texture2D(map,pavPos.xz/4.2).rgb;
          ${coat}`);
      if(!paint)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 dirToEye=normalize(cameraPosition-pavPos);
        float sky=1.-clamp(dirToEye.y,0.,1.);
        outgoingLight+=paveSky*(.017+rain*(.078+.086*macro))*sky*sky*sky;
        #include <opaque_fragment>`);
    };
  }
  return road;
}
function petalTex(t){const c=cv(1024,512),g=c.getContext('2d');g.drawImage(t.image,0,0);const d=g.getImageData(0,0,1024,512),p=d.data;for(let i=0;i<p.length;i+=4){const L=Math.min(255,120+p[i+1]*.72);p[i]=p[i+1]=p[i+2]=L}g.putImageData(d,0,0);return tex(c)}
const T={leaf:leafAtlas(),grass:grassTex(),road:null};
function flatN(m,wind){m.onBeforeCompile=s=>{s.uniforms.wt=TIME;
  if(wind)s.vertexShader='uniform float wt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;transformed.x+=sin(wt*1.7+ph+position.y)*.02*max(position.y,0.)*'+wind+';\n#endif');
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')};m.customProgramCacheKey=()=>'fl'+wind;return m}
const M={leaf:flatN(new THREE.MeshLambertMaterial({map:T.leaf,alphaTest:.36,side:THREE.DoubleSide}),'1.0'),
  grass:flatN(new THREE.MeshLambertMaterial({map:T.grass,alphaTest:.4,side:THREE.DoubleSide}),'6.0'),
  bark:new THREE.MeshLambertMaterial({color:0x5a4a3c}),rail:new THREE.MeshLambertMaterial({color:0xe9ecec,side:THREE.DoubleSide}),pole:new THREE.MeshLambertMaterial({color:0xa19f99}),
  wire:new THREE.LineBasicMaterial({color:0x22262a}),
  road:null,petal:null};
M.petal=flatN(new THREE.MeshLambertMaterial({map:petalTex(T.leaf),alphaTest:.36,side:THREE.DoubleSide}),'1.0');M.petal.shadowSide=THREE.DoubleSide;
M.leaf.shadowSide=THREE.DoubleSide;
function cards(list){const p=[],n=[],u=[],ix=[];for(const[cx,cy,cz,w,h,ry,rx,u0]of list){const b=p.length/3,e=new THREE.Euler(rx,ry,0,'YXZ');
  [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([i,j])=>{const v=new THREE.Vector3(i*w/2,j*h/2,0).applyEuler(e);p.push(cx+v.x,cy+v.y,cz+v.z);
    const q=new THREE.Vector3(cx+v.x*.8,(cy+v.y*.8-.52)*1.25+.28,cz+v.z*.8).normalize();n.push(q.x,q.y,q.z);u.push(u0+(i+1)/4*.998,(j+1)/2)});ix.push(b,b+1,b+2,b,b+2,b+3)}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);return g}
const tr=rng(21),G={
  broad:cards(Array.from({length:19},(_,i)=>{const a=i*2.4,y=.36+(i%7)*.088,r=(i<4?.06:.27)*(1.15-Math.abs(y-.55));return[Math.cos(a)*r,y,Math.sin(a)*r,.47+tr()*.12,.42+tr()*.1,a+tr(),(tr()-.5)*1.1,0]})),
  conif:cards([0,1,2,3,4].map(i=>[0,.54,0,.5,.96,i*Math.PI/5,0,.5])),
  far:cards([0,1,2].map(i=>[0,.54,0,.95,.92,i*Math.PI/3,0,0])),
  bush:cards([0,1,2,3].map(i=>[Math.cos(i*2)*.15,.42,Math.sin(i*2)*.15,.95,.8,i*.8,(tr()-.5)*.5,0])),
  grass:cards([0,1].map(i=>[0,.5,0,1.5,1,i*1.6,0,0])),
  trunk:new THREE.CylinderGeometry(.016,.028,.6,5).translate(0,.22,0)};
{const u=G.grass.attributes.uv;for(let i=0;i<u.count;i++)u.setX(i,u.getX(i)*2)}

/* --- 沿道（80mごとに作って捨てる） --- */
const SEG=80,segs=new Map,side=new THREE.Group;scene.add(side);let density=1;
const m4=new THREE.Matrix4,qt=new THREE.Quaternion,UP=new THREE.Vector3(0,1,0),v1=new THREE.Vector3,v2=new THREE.Vector3,col=new THREE.Color;
function inst(g,mat,list,shadow,c0){if(!list.length)return null;const m=new THREE.InstancedMesh(g,mat,list.length);
  list.forEach((t,i)=>{m.setMatrixAt(i,m4.compose(v1.set(t[0],t[1],t[2]),qt.setFromAxisAngle(UP,t[4]),v2.set(t[3],t[5]||t[3],t[6]||t[3])));if(t[7])m.setColorAt(i,col.setRGB(...t[7],c0||THREE.SRGBColorSpace))});
  m.castShadow=!!shadow;m.receiveShadow=true;m.computeBoundingSphere();return m}
function ribbon(s0,s1,off0,off1,dy0,dy1,vscale){
  const p=[],n=[],u=[],edgeData=[],ix=[];
  const edge=(s,lanes)=>{
    const o=at(s),rx=-o.dz,rz=o.dx,q0=off0-o.r,q1=off1+o.r,hw=(q1-q0)*.5;
    p.push(o.x+rx*q0,o.y+dy0,o.z+rz*q0,o.x+rx*q1,o.y+dy1,o.z+rz*q1);
    const inv=1/Math.hypot(1,o.g),nx=-o.dx*o.g*inv,nz=-o.dz*o.g*inv;
    n.push(nx,inv,nz,nx,inv,nz);
    u.push(0,s/vscale,lanes,s/vscale);
    edgeData.push(-1,hw,1,hw);
  };
  // Keep the 2.5 m sample grid identical to the painted lines and curbs.
  // Duplicate the boundary vertices when the number of lanes changes.
  let previous=0;
  for(let s=s0;s<s1;s+=2.5){
    const e=Math.min(s1,s+2.5),lanes=at((s+e)/2).road.lanes;
    if(previous!==lanes)edge(s,lanes);
    previous=lanes;
    const b=p.length/3-2;
    edge(e,lanes);
    ix.push(b,b+1,b+2,b+1,b+3,b+2);
  }
  const g=new THREE.BufferGeometry;
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
  g.setAttribute('edgeData',new THREE.Float32BufferAttribute(edgeData,2));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);
  return g;
}
const brk=()=>new Promise(r=>setTimeout(r));
async function seg(k){const S={k,o:null,done:0};segs.set(k,S);const c0=C,s0=k*SEG,s1=Math.min(C.len,s0+SEG),a=at((s0+s1)/2),alive=()=>C===c0&&segs.get(k)===S,g=S.o=new THREE.Group;side.add(g);
  {const rd=new THREE.Mesh(ribbon(s0,s1,-C.hw,C.hw,0,0,9),M.road);rd.receiveShadow=true;g.add(rd)}
  if(C.bridges?.some(b=>b.s1>s0&&b.s0<s1)){
    const frame=new Mesher;bridgeMesh(frame,s0,s1);frame.out(g);
  }
  const q=[];for(const dx of[-150,0,150])for(const dz of[-150,0,150])q.push(needH(a.x+dx,a.z+dz),needP(a.x+dx,a.z+dz));q.push(vNear(a.x,a.z,270));await Promise.all(q);if(!alive())return;
  const r=rng(k*7919+13),hw=C.hw;
  const L={petal:[],broad:[],conif:[],far:[],bush:[],grass:[],trunk:[]},spring=SEASON.value===1,autumn=SEASON.value===2;
  const tint=(p,f)=>{const m=(p[0]+p[1]*2+p[2])/4,q=f*(62+m*.35)/Math.max(30,m)/255,w=.9+r()*.2;return[Math.min(1,mix(p[0],m,.12)*q*w),Math.min(1,p[1]*q),Math.min(1,mix(p[2],m,.1)*q*.82)]};
  const tone=p=>{if(!autumn||r()<.3)return tint(p,1.8+r()*.6);const h=r();return h<.4?[1,.5,.2]:h<.75?[1,.78,.24]:[1,.32,.2]};
  let urban=0,cnt=0;const N=Math.round(820*density);
  for(let i=0;i<N;i++){if(i%200===199){await brk();if(!alive())return}const o=at(s0+r()*(s1-s0)),sd=r()<.5?-1:1,d=hw+2.2+(r()**1.7)*115,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d,[nd]=nearest(x,z);if(nd<hw+2)continue;
    const p=photoRGB(x,z),lum=(p[0]+p[1]*2+p[2])/4,gr=p[1]>p[0]*1.0&&p[1]>p[2]*1.12;cnt++;if(blocked(x,z,lum<98?2.4:1))continue;if(!gr){if(Math.max(...p)-Math.min(...p)<34)urban++;continue}
    const y=groundY(x,z);if(y<.8)continue;const a=r()*6.28,bn=builtNear(x,z,30);
    if(bn>1||nd<hw+3.2&&builtNear(x,z,60)>3){if(r()<.24){const H=1.4+r()*(nd<hw+4?1:2.6);L.bush.push([x,y-.2,z,H*1.1,a,H,0,tint(p,1.5+r()*.5)])}continue}
    if(lum<98){const con=Math.sin(x*.013)+Math.cos(z*.017)>.75,H=(con?9:6)+r()*6;
      if(nd<48){const near=nd<hw+3.4?.62:1;L[con?'conif':'broad'].push([x,y-.5,z,H*near*(con?.8:1),a,H*near*1.05,0,con&&!autumn?tint(p,2.1+r()*.5):tone(p)]);L.trunk.push([x,y-.4,z,H*near,a])}
      else L.far.push([x,y-.7,z,H*1.12,a,H,0,tone(p)])}
    else if(lum<135&&r()<.5){const H=1.2+r()*1.7;L.bush.push([x,y-.25,z,H*1.3,a,H,0,tint(p,1.5+r()*.4)])}}
  for(let i=0;i<260*density;i++){const o=at(s0+r()*(s1-s0)),sd=r()<.5?-1:1,d=112+r()*230,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;const p=photoRGB(x,z),lum=(p[0]+p[1]*2+p[2])/4;if(lum>98||p[1]<=p[0]||p[1]<=p[2]*1.12||nearest(x,z)[0]<60||waterAt(x,z)||inLM(x,z,3))continue;const y=rawH(x,z);if(y<.8)continue;const H=8+r()*6;L.far.push([x,y-.9,z,H*1.3,r()*6.28,H,0,tone(p)])}
  urban/=cnt||1;
  if(spring)for(let s=s0+5;s<s1;s+=11)for(const sd of[-1,1]){if(r()<.3||urban>.45)continue;const o=at(s),d=hw+2.6+o.e+r()*1.4,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]<hw+2||blocked(x,z,2))continue;const H=5.5+r()*2,y=groundY(x,z),a=r()*6.28;
      L[spring||autumn?'petal':'broad'].push([x,y-.7,z,H*1.15,a,H,0,spring?[1,.76+r()*.08,.84+r()*.05]:autumn?[.85,.42+r()*.2,.15]:[.36+r()*.1,.45+r()*.1,.22]]);L.trunk.push([x,y-.2,z,H,a])}
  for(let i=0;i<260*density;i++){const o=at(s0+r()*(s1-s0)),sd=r()<.5?-1:1,d=hw+.55+o.e+r()*r()*7,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]<hw+.25||blocked(x,z,.3))continue;{const p=photoRGB(x,z);if(p[1]<p[0]*1.0||p[1]<p[2]*1.1)continue}const h=.25+r()*.5,b=.8+r()*.5;L.grass.push([x,groundY(x,z)-.06,z,.7+r()*.5,r()*6.28,h,0,autumn?[.75*b,.62*b,.34*b]:[.5*b,.55*b,.3*b]])}
  await brk();if(!alive())return;S.bush=L.bush;await city(S,k,s0,s1,r,g,urban,alive);if(!alive())return;await brk();if(!alive())return;
  const add=(ge,mt,l,sh)=>{const m=inst(ge,mt,l,sh);if(m)g.add(m)};
  add(G.broad,M.leaf,L.broad,1);add(G.broad,M.petal,L.petal,1);add(G.conif,M.leaf,L.conif,1);add(G.far,M.leaf,L.far);add(G.bush,M.leaf,L.bush,1);add(G.trunk,M.bark,L.trunk,1);add(G.grass,M.grass,L.grass);
  S.done=1}
const GP={post:new THREE.CylinderGeometry(.055,.055,1,6),box:new THREE.BoxGeometry(1,1,1).translate(0,.5,0),pole:null,roof:null};
{const g=new THREE.BufferGeometry,A=[-.5,0,-.5],b=[.5,0,-.5],c=[.5,0,.5],d=[-.5,0,.5],e=[-.5,1,0],f=[.5,1,0];
 g.setAttribute('position',new THREE.Float32BufferAttribute([d,c,f,d,f,e,b,A,e,b,e,f,A,d,e,c,b,f].flat(),3));g.computeVertexNormals();GP.roof=g;
 const p=[new THREE.CylinderGeometry(.13,.18,10,8).translate(0,5,0).toNonIndexed(),new THREE.BoxGeometry(1.9,.09,.09).translate(0,9.2,0).toNonIndexed(),new THREE.BoxGeometry(1.5,.09,.09).translate(0,8.5,0).toNonIndexed(),new THREE.CylinderGeometry(.24,.24,.7,8).translate(.4,7.7,0).toNonIndexed()];
 const m=new THREE.BufferGeometry;for(const k of['position','normal'])m.setAttribute(k,new THREE.Float32BufferAttribute(p.flatMap(q=>[...q.attributes[k].array]),3));GP.pole=m}
function killSeg(S){
  if(!S || segs.get(S.k)!==S)return;
  segs.delete(S.k);
  if(!S.o)return;
  side.remove(S.o);
  const shared=new Set([...Object.values(GP),...GEO.values()]);
  const own=new Set();
  S.o.traverse(m=>{
    if(m.isInstancedMesh)m.dispose();
    else if(m.geometry&&!shared.has(m.geometry))own.add(m.geometry);
    if(m.material?.userData.localSignal)own.add(m.material);
  });
  own.forEach(r=>r.dispose());
  S.o.clear();
  sweepSigns();
}
function roadside(s,ahead=560){const a=Math.max(0,Math.floor((s-110)/SEG)),b=Math.min(Math.floor((C.len-.1)/SEG),Math.floor((s+ahead)/SEG));
  for(const S of[...segs.values()])if(S.k<a-1||S.k>b+1)killSeg(S);let w=0;for(const S of segs.values())if(!S.done)w++;
  for(let k=a;k<=b&&w<3;k++)if(!segs.has(k)){
    const task=seg(k),pending=segs.get(k);
    task.catch(err=>{if(pending===segs.get(k)){
      pending.done=1;console.warn('沿道描画を一部省略しました',err);
    }});
    w++;
  }
  farBridges(s);
}
function resetWorld(){[...segs.values()].forEach(killSeg);[...nodes.values()].forEach(killNode);
  sweepSigns(true);M.road??=createPavement()}
