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

/* --- データ取得：国土地理院タイル。通信できない時は内蔵の日本平データ --- */
const GSI='https://cyberjapandata.gsi.go.jp/xyz/';
let LIVE=false;
const B={};                                              // 内蔵画像
const loadImg=src=>new Promise((ok,ng)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=ng;i.src=src});
const cv=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function pixels(img){const c=cv(img.width,img.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);return x.getImageData(0,0,c.width,c.height)}
function decodeDem(id){const d=id.data,n=d.length/4,h=new Float32Array(n);for(let i=0;i<n;i++){const x=d[i*4]*65536+d[i*4+1]*256+d[i*4+2];h[i]=(d[i*4+3]===0||x===8388608)?0:(x<8388608?x:x-16777216)*.01}return h}
async function initBaked(){
  const[near,mid,far,d14,d10]=await Promise.all(['near','mid','far','d14','d10'].map(k=>loadImg(DATA[k])));
  B.photos=[{im:far,z:10,x:905,y:404,w:3,h:2,wide:1},{im:mid,z:13,x:7246,y:3244,w:2,h:2,wide:1},{im:near,z:16,x:57974,y:25960,w:6,h:6}];
  B.d14=decodeDem(pixels(d14));B.d10=decodeDem(pixels(d10));
}
function patch(a,w,h,px,py,fade){                         // 範囲外は端の高さをなだらかに下げる
  const cx=Math.min(w-1.001,Math.max(0,px)),cy=Math.min(h-1.001,Math.max(0,py));
  const x=cx|0,y=cy|0,fx=cx-x,fy=cy-y,i=y*w+x;
  const v=(a[i]*(1-fx)+a[i+1]*fx)*(1-fy)+(a[i+w]*(1-fx)+a[i+w+1]*fx)*fy;
  const o=Math.hypot(px-cx,py-cy);return[v,o,fade?1-smooth(0,fade,o):1]}
function bakedH(u,v){
  const n=2**14*256,[h,o,f]=patch(B.d14,512,768,u*n-14493*256,v*n-6489*256,170);
  if(o<1)return h;
  const m=2**10*256,[g,,q]=patch(B.d10,512,256,u*m-905*256,v*m-404*256,90);
  return Math.max(h*f,g*q)}
const jobs=[];let busy=0;
const pool=f=>new Promise((ok,ng)=>{jobs.push([f,ok,ng]);pump()});
function pump(){while(busy<8&&jobs.length){const[f,ok,ng]=jobs.pop();busy++;f().then(ok,ng).finally(()=>{busy--;pump()})}}
async function bmp(url){const r=await fetch(url);if(!r.ok)throw r.status;return createImageBitmap(await r.blob())}
const demC=new Map,phC=new Map;
function trim(m,n){while(m.size>n)m.delete(m.keys().next().value)}
function demTile(z,x,y){const k=z+'/'+x+'/'+y;if(!demC.has(k)){
  const e={h:null};e.p=(async()=>{
    if(LIVE)try{e.h=decodeDem(pixels(await pool(()=>bmp(GSI+'dem_png/'+k+'.png'))));return e.h}catch(_){}
    const h=new Float32Array(65536);
    if(B.d14)for(let j=0;j<256;j++)for(let i=0;i<256;i++)h[j*256+i]=bakedCover(z,x,y)?bakedH((x+(i+.5)/256)/2**z,(y+(j+.5)/256)/2**z):0;
    return e.h=h})();demC.set(k,e);trim(demC,400)}
  return demC.get(k)}
const bakedCover=(z,x,y)=>{const s=2**(10-z);return x*s>=904&&x*s<909&&y*s>=402&&y*s<408};
const TONE=x=>{const d=x.getImageData(0,0,x.canvas.width,x.canvas.height),p=d.data;   // 広域衛星写真の青みを補正
  for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2],w=1-smooth(1.25,1.6,b/(g+8));
    p[i]=mix(r*.6,r*.6+40,w);p[i+1]=mix(g*.95,g*.63+30,w);p[i+2]=mix(b,Math.max(12,b*.79-24),w)}x.putImageData(d,0,0)};
function bakedPhoto(z,x,y){const c=cv(256),g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#24506a';g.fillRect(0,0,256,256);
  B.photos.forEach((p,i)=>{const s=2**(z-p.z)*256,sc=256;g.imageSmoothingQuality='high';
    const X=p.x*s-x*sc,Y=p.y*s-y*sc,w=p.w*s,h=p.h*s;if(X<256&&Y<256&&X+w>0&&Y+h>0)g.drawImage(p.im,X,Y,w,h);if(i===1&&z<17)TONE(g)});return c}
function photoTile(z,x,y){const k=z+'/'+x+'/'+y;if(!phC.has(k)){
  const e={c:null};e.p=(async()=>{
    if(LIVE)try{const im=await pool(()=>bmp(GSI+'seamlessphoto/'+k+'.jpg')),c=cv(256),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);im.close();if(z<14)TONE(g);return e.c=c}
      catch(_){if(z>9){const p=await photoTile(z-1,x>>1,y>>1).p,c=cv(256);c.getContext('2d',{willReadFrequently:true}).drawImage(p,(x&1)*128,(y&1)*128,128,128,0,0,256,256);return e.c=c}}
    return e.c=B.photos&&bakedCover(z,x,y)?bakedPhoto(z,x,y):Object.assign(cv(256),{})})();phC.set(k,e);trim(phC,260)}
  return phC.get(k)}
const DZ=14;
function rawH(x,z){                                       // 読み込み済み標高（同期）
  const n=2**DZ,u=(x/O.k+O.u)*n,v=(z/O.k+O.v)*n,X=Math.floor(u),Y=Math.floor(v),e=demTile(DZ,X,Y);
  return e.h?patch(e.h,256,256,(u-X)*256-.5,(v-Y)*256-.5)[0]:0}
async function needH(x,z){const n=2**DZ;await demTile(DZ,Math.floor((x/O.k+O.u)*n),Math.floor((z/O.k+O.v)*n)).p}
async function needP(x,z){const n=2**16;await photoTile(16,Math.floor((x/O.k+O.u)*n),Math.floor((z/O.k+O.v)*n)).p}
const pxC=new WeakMap;
function photoRGB(x,z){const n=2**16,u=(x/O.k+O.u)*n,v=(z/O.k+O.v)*n,e=photoTile(16,Math.floor(u),Math.floor(v));if(!e.c)return[70,85,50];
  let d=pxC.get(e.c);if(!d){d=e.c.getContext('2d').getImageData(0,0,256,256).data;pxC.set(e.c,d)}
  const i=(((v%1)*256|0)*256+((u%1)*256|0))*4;return[d[i],d[i+1],d[i+2]]}

/* --- コース --- */
const DS=5;let C=null;
const gauss=(a,s)=>{const r=Math.ceil(s*3),k=[];let t=0;for(let i=-r;i<=r;i++){const w=Math.exp(-i*i/2/s/s);k.push(w);t+=w}
  const n=a.length;return Float64Array.from(a,(_,i)=>{let v=0;for(let j=-r;j<=r;j++)v+=a[Math.min(n-1,Math.max(0,i+j))]*k[j+r];return v/t})};
async function makeCourse(id,name,ll,hw,eles,note){
  const m=ll[ll.length>>1];setOrigin(m[0],m[1]);
  const P=ll.map(p=>toXZ(...p)),xs=[],zs=[],es=[];let left=0;
  for(let i=1;i<P.length;i++){const[a,b]=P[i-1],[c,d]=P[i],L=Math.hypot(c-a,d-b);if(L<.01)continue;let t=left;
    for(;t<L;t+=DS){xs.push(mix(a,c,t/L));zs.push(mix(b,d,t/L));if(eles)es.push(mix(eles[i-1],eles[i],t/L))}left=t-L}
  if(xs.length<20)throw Error('短すぎます');
  const x=gauss(xs,1.6),z=gauss(zs,1.6),n=x.length;
  await Promise.all([...new Set(Array.from(x,(_,i)=>{const N=2**DZ;return Math.floor((x[i]/O.k+O.u)*N)+'/'+Math.floor((z[i]/O.k+O.v)*N)}))].map(k=>demTile(DZ,...k.split('/').map(Number)).p));
  let y=gauss(gauss(eles?es:Array.from(x,(_,i)=>rawH(x[i],z[i])),9),6);
  for(let k=0;k<3;k++){for(let i=1;i<n;i++)y[i]=Math.min(y[i-1]+.17*DS,Math.max(y[i-1]-.17*DS,y[i]));y=gauss(y,3)}
  const s=new Float64Array(n);for(let i=1;i<n;i++)s[i]=s[i-1]+Math.hypot(x[i]-x[i-1],z[i]-z[i-1]);
  const hash=new Map;for(let i=0;i<n;i++){const k=(x[i]/40|0)+','+(z[i]/40|0);(hash.get(k)||hash.set(k,[]).get(k)).push(i)}
  let up=0;for(let i=1;i<n;i++)up+=Math.max(0,y[i]-y[i-1]);
  return C={id,name,note,ll,hw,x,y,z,s,n,len:s[n-1],up,hash,max:Math.max(...y),min:Math.min(...y)}}
const CR=[0,0,0];
function nearest(px,pz){let b=1e9,I=-1;const cx=px/40|0,cz=pz/40|0;
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const l=C.hash.get((cx+i)+','+(cz+j));if(l)for(const q of l){const d=(C.x[q]-px)**2+(C.z[q]-pz)**2;if(d<b){b=d;I=q}}}
  CR[0]=Math.sqrt(b);CR[1]=I<0?0:C.y[I];CR[2]=I;return CR}
function shape(px,pz,h,sp=0){const[d,ry,i]=nearest(px,pz);if(i<0||d>40)return h;
  let y=mix(ry-.12,h,smooth(C.hw+1.6+sp*.4,C.hw+15+sp,d));if(sp>9&&d<sp*1.6+C.hw)y=Math.min(y,ry-1.2);return y}
const groundY=(x,z)=>shape(x,z,rawH(x,z));
function at(s,o={}){s=Math.min(C.len-.01,Math.max(0,s));let i=Math.min(C.n-2,s/C.len*C.n|0);while(i>0&&C.s[i]>s)i--;while(i<C.n-2&&C.s[i+1]<=s)i++;
  const t=(s-C.s[i])/(C.s[i+1]-C.s[i]||1);o.x=mix(C.x[i],C.x[i+1],t);o.y=mix(C.y[i],C.y[i+1],t);o.z=mix(C.z[i],C.z[i+1],t);
  const a=Math.max(0,i-1),b=Math.min(C.n-1,i+2);let dx=C.x[b]-C.x[a],dz=C.z[b]-C.z[a],l=Math.hypot(dx,dz)||1;o.dx=dx/l;o.dz=dz/l;o.g=(C.y[b]-C.y[a])/l;return o}

/* --- 描画の土台 --- */
const scene=new THREE.Scene,cam=new THREE.PerspectiveCamera(58,1,.5,160000);
const ren=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
ren.shadowMap.enabled=true;ren.shadowMap.type=THREE.PCFShadowMap;$('view').append(ren.domElement);
const FOG={value:new THREE.Color},FD={value:1/60000},SUN={value:new THREE.Vector3},SEASON={value:0},TIME={value:0},SUNC={value:new THREE.Color};
THREE.ShaderChunk.fog_pars_fragment='#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogNear;uniform float fogFar;varying float vFogDepth;\n#endif';
THREE.ShaderChunk.fog_fragment='#ifdef USE_FOG\nfloat ff=1.-exp(-vFogDepth/fogFar);gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,ff);\n#endif';
scene.fog=new THREE.Fog(0xffffff,1,52000);
const hemi=new THREE.HemisphereLight(0xffffff,0x6b7350,1.5),sun=new THREE.DirectionalLight(0xffffff,2.6);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-48,right:48,top:48,bottom:-48,near:1,far:400});sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;
scene.add(hemi,sun,sun.target);
const NOISE=`float hs(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+17.;a*=.5;}return s;}`;
const skyM=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color},hor:FOG,sun:SUN,sc:SUNC,t:TIME},
  vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader:NOISE+`varying vec3 d;uniform vec3 top,hor,sun,sc;uniform float t;void main(){vec3 n=normalize(d);float h=max(n.y,0.);
  vec3 c=mix(hor,top,1.-exp(-h*5.));float s=max(dot(n,sun),0.);c+=sc*(pow(s,900.)*3.+pow(s,60.)*.28+pow(s,6.)*.14);
  if(n.y>.015){vec2 q=n.xz/(n.y+.12);float m=fbm(q*.9+t*.004)*.62+fbm(q*3.1+t*.007)*.38;float a=smoothstep(.5,.74,m)*smoothstep(.015,.22,n.y);
  float l=smoothstep(.45,.85,fbm(q*1.0+sun.xz*.12+t*.004));c=mix(c,mix(vec3(1.),hor*.86,l*.55)*mix(vec3(1.),sc,.35),a*.82);
  float ci=smoothstep(.45,.8,fbm(q*vec2(.5,2.2)+9.))*.22*smoothstep(.1,.4,n.y);c=mix(c,vec3(1.),ci);}
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
  }`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(10,32,20),skyM);sky.frustumCulled=false;sky.renderOrder=-1;scene.add(sky);
const TIMES={morning:{el:15,az:112,top:'#2f74c4',hor:'#e7d9c4',sun:'#ffd9a0',i:2.5,h:1.35},day:{el:50,az:200,top:'#1f6fce',hor:'#c3dcee',sun:'#fff4dc',i:2.7,h:1.55},evening:{el:8,az:262,top:'#34508f',hor:'#f2b184',sun:'#ff9c55',i:2.4,h:1.15}};
function setTime(k){const t=TIMES[k]||TIMES.day,e=t.el*R2,a=t.az*R2;SUN.value.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  skyM.uniforms.top.value.set(t.top);FOG.value.set(t.hor);SUNC.value.set(t.sun);scene.fog.color.set(t.hor);sun.color.set(t.sun);sun.intensity=t.i;hemi.intensity=t.h;hemi.color.set(t.hor).lerp(new THREE.Color('#fff'),.4)}

/* --- 地形タイル（遠いほど粗い） --- */
const aniso=Math.min(8,ren.capabilities.getMaxAnisotropy());
function terrMat(tex){const m=new THREE.MeshLambertMaterial({map:tex});m.customProgramCacheKey=()=>'terr';
  m.onBeforeCompile=s=>{s.uniforms.season=SEASON;
    s.vertexShader='varying vec3 wP;varying float wH;\n'+s.vertexShader.replace('#include <project_vertex>','vec4 wq=modelMatrix*vec4(transformed,1.);wP=wq.xyz;wH=wq.y;float dd=max(0.,distance(wq.xz,cameraPosition.xz)-1500.);wq.y-=dd*dd/14600000.;vec4 mvPosition=viewMatrix*wq;gl_Position=projectionMatrix*mvPosition;');
    s.fragmentShader='uniform float season;varying vec3 wP;varying float wH;'+NOISE+'\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      {float D=distance(wP,cameraPosition);vec3 c=diffuseColor.rgb;
      float green=smoothstep(.0,.035,c.g-max(c.r,c.b)*.98);
      float k=1.-smoothstep(60.,900.,D);if(k>0.){c*=1.+.28*k;float n=ns(wP.xz*.55)*.5+ns(wP.xz*2.3)*.3+ns(wP.xz*9.)*.2*(1.-smoothstep(10.,60.,D));c*=mix(1.,.62+n*.8,k);
        c=mix(c,vec3(.10,.145,.045)*(.6+n),green*k*.35*(1.-smoothstep(20.,120.,D)));}
      if(season>1.5)c=mix(c,vec3(.34,.13,.03)*(.5+ns(wP.xz*.03)*1.1),green*.62*smoothstep(.35,.7,ns(wP.xz*.012)*.6+ns(wP.xz*.05)*.4));
      float sn=smoothstep(2350.,2900.,wH+(fbm(wP.xz*.0016)-.5)*1300.);c=mix(c,vec3(.86,.9,.96),sn);
      if(wH<.6&&D>1500.){float w=smoothstep(1.15,1.5,c.b/(c.g+.01));c=mix(c,vec3(.03,.13,.22),w*.6);}
      diffuseColor.rgb=c;}`)};return m}
const terr=new THREE.Group;scene.add(terr);let nodes=new Map,MAXZ=17,LODK=1.25;
const nk=(z,x,y)=>z+'/'+x+'/'+y;
function node(z,x,y){const k=nk(z,x,y);let n=nodes.get(k);if(!n){n={z,x,y,k,size:O.k/2**z,mesh:null,t:0};n.cx=((x+.5)/2**z-O.u)*O.k;n.cz=((y+.5)/2**z-O.v)*O.k;nodes.set(k,n);build(n)}n.t=clock.now;return n}
async function build(n){const{z,x,y}=n,c0=C,dz=Math.min(z,DZ),q=2**(z-dz);
  const[h,ph]=await Promise.all([demTile(dz,x/q|0,y/q|0).p,photoTile(z,x,y).p]);if(C!==c0||nodes.get(n.k)!==n)return;
  const N=z<=12?64:z>=17?56:z>=15?40:32,S=N+3,pos=new Float32Array(S*S*3),uv=new Float32Array(S*S*2),nor=new Float32Array(S*S*3),idx=[];
  const span=256/q,ox=(x%q)*span,oy=(y%q)*span,sp=n.size/N,Hs=new Float32Array((N+3)*(N+3));
  for(let j=-1;j<=N+1;j++)for(let i=-1;i<=N+1;i++){const wx=n.cx+(i/N-.5)*n.size,wz=n.cz+(j/N-.5)*n.size;
    let v=patch(h,256,256,ox+i/N*span-.5,oy+j/N*span-.5)[0];v=z>=15?shape(wx,wz,v,z>16?0:sp*.7):z>=13?shape(wx,wz,v,sp):v;Hs[(j+1)*S+i+1]=v}
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const a=Math.min(N,Math.max(0,i-1)),b=Math.min(N,Math.max(0,j-1)),edge=i<1||j<1||i>N+1||j>N+1,o=j*S+i,H=(p,r)=>Hs[(r+1)*S+p+1];
    pos[o*3]=(a/N-.5)*n.size;pos[o*3+1]=H(a,b)-(edge?n.size*.02+2:0);pos[o*3+2]=(b/N-.5)*n.size;uv[o*2]=a/N;uv[o*2+1]=b/N;
    const nx=H(a-1,b)-H(a+1,b),nz=H(a,b-1)-H(a,b+1),l=Math.hypot(nx,2*sp,nz);nor[o*3]=nx/l;nor[o*3+1]=2*sp/l;nor[o*3+2]=nz/l;
    if(i<S-1&&j<S-1)idx.push(o,o+S,o+1,o+1,o+S,o+S+1)}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));g.setIndex(idx);
  const t=new THREE.CanvasTexture(ph);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;
  const m=new THREE.Mesh(g,terrMat(t));m.position.set(n.cx,0,n.cz);m.receiveShadow=z>=16;m.visible=false;terr.add(m);n.mesh=m}
function killNode(n){if(n.mesh){terr.remove(n.mesh);n.mesh.geometry.dispose();n.mesh.material.map.dispose();n.mesh.material.dispose()}nodes.delete(n.k)}
function lod(){const p=cam.position,Z=10,n=2**Z,X=Math.floor((p.x/O.k+O.u)*n),Y=Math.floor((p.z/O.k+O.v)*n);
  for(const q of nodes.values())if(q.mesh)q.mesh.visible=false;
  const go=q=>{q.t=clock.now;const dx=Math.max(0,Math.abs(p.x-q.cx)-q.size/2),dz=Math.max(0,Math.abs(p.z-q.cz)-q.size/2),d=Math.hypot(dx,dz,q.z>13?p.y-C.min>400?p.y-C.min-300:0:0);
    if(q.z<MAXZ&&d<q.size*LODK){const c=[0,1,2,3].map(i=>node(q.z+1,q.x*2+(i&1),q.y*2+(i>>1)));if(c.every(e=>e.mesh)){c.forEach(go);return}}
    if(q.mesh)q.mesh.visible=true};
  for(let r=0;r<3;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++)if(Math.max(Math.abs(i),Math.abs(j))===r&&(LIVE||bakedCover(Z,X+i,Y+j)))go(node(Z,X+i,Y+j));
  for(const q of[...nodes.values()])if(clock.now-q.t>25)killNode(q)}
const terrReady=()=>{let v=0;for(const q of nodes.values())if(q.mesh&&q.z>=MAXZ-1)v++;return v>6};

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
function roadTex(narrow){const c=cv(256,512),g=c.getContext('2d'),r=rng(5);g.fillStyle='#5b5c5d';g.fillRect(0,0,256,512);
  for(let i=0;i<26000;i++){const L=62+r()*70;g.fillStyle=`rgba(${L},${L},${L+2},.5)`;g.fillRect(r()*256,r()*512,1.6,1.6)}
  for(const x of[70,186]){const q=g.createLinearGradient(x-34,0,x+34,0);q.addColorStop(0,'#0000');q.addColorStop(.5,'rgba(25,25,28,.2)');q.addColorStop(1,'#0000');g.fillStyle=q;g.fillRect(x-34,0,68,512)}
  g.strokeStyle='rgba(30,30,32,.55)';for(let k=0;k<5;k++){g.lineWidth=1.3;g.beginPath();let x=r()*256,y=r()*400;g.moveTo(x,y);for(let i=0;i<9;i++)g.lineTo(x+=r()*24-12,y+=r()*22);g.stroke()}
  g.fillStyle='rgba(238,238,232,.88)';g.fillRect(9,0,6,512);g.fillRect(241,0,6,512);if(!narrow)g.fillRect(125,0,6,300);
  g.globalCompositeOperation='destination-out';for(let i=0;i<900;i++){g.fillStyle='rgba(0,0,0,.0)';g.fillRect(r()*256,r()*512,2,2)}return tex(c,1)}
function wallTex(){const c=cv(256),g=c.getContext('2d'),r=rng(9);g.fillStyle='#f4f2ee';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=8){g.fillStyle=`rgba(0,0,0,${.03+r()*.03})`;g.fillRect(0,y,256,1)}
  for(const y of[28,156])for(const x of[24,146]){g.fillStyle='#d9dbdd';g.fillRect(x-5,y-5,92,76);const q=g.createLinearGradient(x,y,x+60,y+66);q.addColorStop(0,'#8ca5b8');q.addColorStop(.5,'#33424f');q.addColorStop(1,'#566b7c');g.fillStyle=q;g.fillRect(x,y,40,66);g.fillRect(x+43,y,40,66)}return tex(c,1)}
function petalTex(t){const c=cv(1024,512),g=c.getContext('2d');g.drawImage(t.image,0,0);const d=g.getImageData(0,0,1024,512),p=d.data;for(let i=0;i<p.length;i+=4){const L=Math.min(255,120+p[i+1]*.72);p[i]=p[i+1]=p[i+2]=L}g.putImageData(d,0,0);return tex(c)}
const T={leaf:leafAtlas(),grass:grassTex(),road:null,wall:wallTex()};
function flatN(m,wind){m.onBeforeCompile=s=>{s.uniforms.wt=TIME;
  if(wind)s.vertexShader='uniform float wt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.2;transformed.x+=sin(wt*1.7+ph+position.y)*.02*max(position.y,0.)*'+wind+';\n#endif');
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;')};m.customProgramCacheKey=()=>'fl'+wind;return m}
const M={leaf:flatN(new THREE.MeshLambertMaterial({map:T.leaf,alphaTest:.36,side:THREE.DoubleSide}),'1.0'),
  grass:flatN(new THREE.MeshLambertMaterial({map:T.grass,alphaTest:.4,side:THREE.DoubleSide}),'6.0'),
  bark:new THREE.MeshLambertMaterial({color:0x5a4a3c}),rail:new THREE.MeshLambertMaterial({color:0xe9ecec,side:THREE.DoubleSide}),pole:new THREE.MeshLambertMaterial({color:0xa19f99}),
  wall:new THREE.MeshLambertMaterial({map:T.wall}),roof:new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide}),wire:new THREE.LineBasicMaterial({color:0x22262a}),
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
const SEG=80,segs=new Map,side=new THREE.Group;scene.add(side);let density=1,bldgs=null;
const m4=new THREE.Matrix4,qt=new THREE.Quaternion,UP=new THREE.Vector3(0,1,0),v1=new THREE.Vector3,v2=new THREE.Vector3,col=new THREE.Color;
function inst(g,mat,list,shadow,c0){if(!list.length)return null;const m=new THREE.InstancedMesh(g,mat,list.length);
  list.forEach((t,i)=>{m.setMatrixAt(i,m4.compose(v1.set(t[0],t[1],t[2]),qt.setFromAxisAngle(UP,t[4]),v2.set(t[3],t[5]||t[3],t[6]||t[3])));if(t[7])m.setColorAt(i,col.setRGB(...t[7],c0||THREE.SRGBColorSpace))});
  m.castShadow=!!shadow;m.receiveShadow=true;m.computeBoundingSphere();return m}
function ribbon(s0,s1,off0,off1,dy0,dy1,vscale){const p=[],n=[],u=[],ix=[];const K=Math.max(1,Math.round((s1-s0)/2.5)),o={};
  for(let i=0;i<=K;i++){const s=s0+(s1-s0)*i/K;at(s,o);const rx=-o.dz,rz=o.dx;p.push(o.x+rx*off0,o.y+dy0,o.z+rz*off0,o.x+rx*off1,o.y+dy1,o.z+rz*off1);n.push(0,1,0,0,1,0);u.push(0,s/vscale,1,s/vscale);if(i<K){const b=i*2;ix.push(b,b+1,b+2,b+1,b+3,b+2)}}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);return g}
async function seg(k){const S={k,o:null};segs.set(k,S);const c0=C,s0=k*SEG,s1=Math.min(C.len,s0+SEG),a=at((s0+s1)/2);
  const q=[];for(const dx of[-150,0,150])for(const dz of[-150,0,150])q.push(needH(a.x+dx,a.z+dz),needP(a.x+dx,a.z+dz));await Promise.all(q);if(C!==c0||segs.get(k)!==S)return;
  const r=rng(k*7919+13),g=new THREE.Group,hw=C.hw,rd=new THREE.Mesh(ribbon(s0,s1+.05,-hw,hw,0,0,9),M.road);rd.receiveShadow=true;g.add(rd);
  const L={petal:[],broad:[],conif:[],far:[],bush:[],grass:[],trunk:[],wall:[],roof:[],pole:[]},spring=SEASON.value===1,autumn=SEASON.value===2;
  const tint=(p,f)=>{const m=(p[0]+p[1]*2+p[2])/4,q=f*(62+m*.35)/Math.max(30,m)/255,w=.9+r()*.2;return[Math.min(1,mix(p[0],m,.12)*q*w),Math.min(1,p[1]*q),Math.min(1,mix(p[2],m,.1)*q*.82)]};
  const tone=p=>{if(!autumn||r()<.3)return tint(p,1.8+r()*.6);const h=r();return h<.4?[1,.5,.2]:h<.75?[1,.78,.24]:[1,.32,.2]};
  let urban=0,cnt=0;const N=Math.round(820*density);
  for(let i=0;i<N;i++){const o=at(s0+r()*(s1-s0)),sd=r()<.5?-1:1,d=hw+2.2+(r()**1.7)*115,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d,[nd]=nearest(x,z);if(nd<hw+2)continue;
    const p=photoRGB(x,z),lum=(p[0]+p[1]*2+p[2])/4,gr=p[1]>p[0]*1.0&&p[1]>p[2]*1.12;cnt++;if(!gr){if(Math.max(...p)-Math.min(...p)<34)urban++;continue}
    const y=groundY(x,z);if(y<.8)continue;const a=r()*6.28;
    if(lum<98){const con=Math.sin(x*.013)+Math.cos(z*.017)>.75,H=(con?9:6)+r()*6;
      if(nd<48){const near=nd<hw+3.4?.62:1;L[con?'conif':'broad'].push([x,y-.5,z,H*near*(con?.8:1),a,H*near*1.05,0,con&&!autumn?tint(p,2.1+r()*.5):tone(p)]);L.trunk.push([x,y-.4,z,H*near,a])}
      else L.far.push([x,y-.7,z,H*1.12,a,H,0,tone(p)])}
    else if(lum<135&&r()<.5){const H=1.2+r()*1.7;L.bush.push([x,y-.25,z,H*1.3,a,H,0,tint(p,1.5+r()*.4)])}}
  urban/=cnt||1;
  if(spring||C.id==='nihondaira'&&s0>C.len-1500)for(let s=s0+5;s<s1;s+=11)for(const sd of[-1,1]){if(r()<.3||urban>.45)continue;const o=at(s),d=hw+2.6+r()*1.4,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]<hw+2)continue;const H=5.5+r()*2,y=groundY(x,z),a=r()*6.28;
      L[spring||autumn?'petal':'broad'].push([x,y-.7,z,H*1.15,a,H,0,spring?[1,.76+r()*.08,.84+r()*.05]:autumn?[.85,.42+r()*.2,.15]:[.36+r()*.1,.45+r()*.1,.22]]);L.trunk.push([x,y-.2,z,H,a])}
  for(let i=0;i<260*density;i++){const o=at(s0+r()*(s1-s0)),sd=r()<.5?-1:1,d=hw+.35+r()*r()*7,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]<hw+.25||r()<urban*1.5)continue;const h=.25+r()*.5,b=.8+r()*.5;L.grass.push([x,groundY(x,z)-.06,z,.7+r()*.5,r()*6.28,h,0,autumn?[.75*b,.62*b,.34*b]:[.5*b,.55*b,.3*b]])}
  /* 家：実データがあれば建物の輪郭、無ければ写真の屋根色から推定 */
  if(bldgs){const bm=buildingMesh(s0,s1,r);if(bm.length)g.add(...bm)}
  else if(urban>.3)for(let s=s0+6;s<s1;s+=13)for(const sd of[-1,1])for(const row of[0,1,2,3]){const o=at(s+r()*3),d=hw+8.5+row*14+r()*2,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]<hw+6.5)continue;
      const p=photoRGB(x,z),sp=Math.max(...p)-Math.min(...p);if(sp>38||(p[1]>p[2]*1.12&&p[1]>p[0]))continue;const y=groundY(x,z),w=7+r()*3,dp=7+r()*2.5,h=r()<.75?5.6:3.2,an=Math.atan2(-o.dz,o.dx)+(r()<.5?0:Math.PI/2),c=[[.96,.94,.9],[.86,.82,.74],[.8,.82,.84],[.72,.62,.52],[.93,.9,.82]][r()*5|0];
      L.wall.push([x,y-.6,z,w,an,h+.6,dp,c]);L.roof.push([x,y+h,z,w+1.1,an,1.5+r(),dp+1.1,r()<.6?[.27,.28,.31]:tint(p,.75)])}
  if(urban>.2)for(let s=s0+20;s<s1;s+=40){const o=at(s),d=hw+.9,x=o.x-o.dz*d,z=o.z+o.dx*d;if(nearest(x,z)[0]>hw+.6)L.pole.push([x,groundY(x,z),z,1,Math.atan2(o.dx,o.dz)])}
  /* 谷側のガードレール */
  for(const sd of[-1,1]){let st=null;for(let s=s0;s<=s1+.1;s+=5){const o=at(s),X=d=>groundY(o.x-o.dz*sd*d,o.z+o.dx*sd*d),drop=o.y-X(hw+13)>2.2&&s<s1-.1;if(drop&&st===null)st=s;if(!drop&&st!==null){if(s-st>9){const e=Math.min(s,s1),of=sd*(hw+.55);const mk=(y0,y1)=>{const m=new THREE.Mesh(railG(st,e,of,y0,y1,sd),M.rail);m.castShadow=true;g.add(m)};mk(.42,.6);mk(.6,.76);
      const ps=[];for(let q=st;q<=e;q+=4){const o=at(q);ps.push([o.x-o.dz*of*1.02,o.y+.28,o.z+o.dx*of*1.02,1,0])}g.add(inst(GP.post,M.rail,ps,true))}st=null}}}
  const add=(ge,mt,l,sh)=>{const m=inst(ge,mt,l,sh);if(m)g.add(m)};
  add(G.broad,M.leaf,L.broad,1);add(G.broad,M.petal,L.petal,1);add(G.conif,M.leaf,L.conif,1);add(G.far,M.leaf,L.far);add(G.bush,M.leaf,L.bush,1);add(G.trunk,M.bark,L.trunk,1);add(G.grass,M.grass,L.grass);add(GP.box,M.wall,L.wall,1);add(GP.roof,M.roof,L.roof,1);add(GP.pole,M.pole,L.pole,1);
  S.o=g;side.add(g)}
const GP={post:new THREE.CylinderGeometry(.055,.055,1,6),box:new THREE.BoxGeometry(1,1,1).translate(0,.5,0),pole:null,roof:null};
{const g=new THREE.BufferGeometry,A=[-.5,0,-.5],b=[.5,0,-.5],c=[.5,0,.5],d=[-.5,0,.5],e=[-.5,1,0],f=[.5,1,0];
 g.setAttribute('position',new THREE.Float32BufferAttribute([d,c,f,d,f,e,b,A,e,b,e,f,A,d,e,c,b,f].flat(),3));g.computeVertexNormals();GP.roof=g;
 const p=[new THREE.CylinderGeometry(.13,.18,10,8).translate(0,5,0).toNonIndexed(),new THREE.BoxGeometry(1.9,.09,.09).translate(0,9.2,0).toNonIndexed(),new THREE.BoxGeometry(1.5,.09,.09).translate(0,8.5,0).toNonIndexed(),new THREE.CylinderGeometry(.24,.24,.7,8).translate(.4,7.7,0).toNonIndexed()];
 const m=new THREE.BufferGeometry;for(const k of['position','normal'])m.setAttribute(k,new THREE.Float32BufferAttribute(p.flatMap(q=>[...q.attributes[k].array]),3));GP.pole=m}
function railG(s0,s1,of,y0,y1,sd){const p=[],n=[],ix=[],o={},K=Math.ceil((s1-s0)/2.5);for(let i=0;i<=K;i++){at(s0+(s1-s0)*i/K,o);const rx=-o.dz,rz=o.dx,b=y0<.5?.05*sd:0,t=y0<.5?0:.05*sd;p.push(o.x+rx*(of-b),o.y+y0,o.z+rz*(of-b),o.x+rx*(of-t),o.y+y1,o.z+rz*(of-t));n.push(-rx*sd,.3,-rz*sd,-rx*sd,.5,-rz*sd);if(i<K){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2)}}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setIndex(ix);return g}
function buildingMesh(s0,s1,r){const wp=[],wn=[],wu=[],wc=[],rp=[],rn=[],rc=[];
  for(const b of bldgs){if(b.s<s0||b.s>=s1)continue;const P=b.p,y0=Math.min(...P.map(q=>groundY(...q)))-.5,h=b.h+.5,c=[[.9,.88,.84],[.8,.77,.7],[.74,.76,.78],[.86,.83,.75]][b.id%4],cr=photoRGB(P[0][0]*.5+P[P.length>>1][0]*.5,P[0][1]*.5+P[P.length>>1][1]*.5).map(q=>(q/255)**2.2*.95);
    let ar=0;for(let i=0;i<P.length;i++){const q=P[(i+1)%P.length];ar+=P[i][0]*q[1]-q[0]*P[i][1]}const Q=ar<0?P:[...P].reverse();
    for(let i=0;i<Q.length;i++){const a=Q[i],e=Q[(i+1)%Q.length],l=Math.hypot(e[0]-a[0],e[1]-a[1]);if(l<.1)continue;const nx=-(e[1]-a[1])/l,nz=(e[0]-a[0])/l,U=Math.max(1,Math.round(l/4))/2,V=Math.max(1,Math.round(h/2.9))/2;
      const A=[a[0],y0,a[1]],Bq=[e[0],y0,e[1]],Cq=[e[0],y0+h,e[1]],D=[a[0],y0+h,a[1]];wp.push(...A,...Bq,...Cq,...A,...Cq,...D);wu.push(0,0,U,0,U,V,0,0,U,V,0,V);for(let k=0;k<6;k++){wn.push(nx,0,nz);wc.push(...c)}}
    for(const t of THREE.ShapeUtils.triangulateShape(Q.map(q=>new THREE.Vector2(q[0],q[1])),[]))for(const i of t){rp.push(Q[i][0],y0+h,Q[i][1]);rn.push(0,1,0);rc.push(...cr)}}
  if(!wp.length)return[];const mk=(p,n,c,u,mt)=>{const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));if(u)g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));const m=new THREE.Mesh(g,mt);m.castShadow=m.receiveShadow=true;return m};
  return[mk(wp,wn,wc,wu,M.bw||(M.bw=new THREE.MeshLambertMaterial({map:T.wall,vertexColors:true,side:THREE.DoubleSide}))),mk(rp,rn,rc,null,M.br||(M.br=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})))]}
function killSeg(S){if(S.o){side.remove(S.o);S.o.traverse(m=>{if(m.isInstancedMesh)m.dispose();else if(m.geometry)m.geometry.dispose()})}segs.delete(S.k)}
function roadside(s,ahead=560){const a=Math.max(0,Math.floor((s-110)/SEG)),b=Math.min(Math.floor((C.len-.1)/SEG),Math.floor((s+ahead)/SEG));
  for(const S of[...segs.values()])if(S.k<a-1||S.k>b+1)killSeg(S);let w=0;for(const S of segs.values())if(!S.o)w++;
  for(let k=a;k<=b&&w<2;k++)if(!segs.has(k)){seg(k);w++}}
function resetWorld(){[...segs.values()].forEach(killSeg);[...nodes.values()].forEach(killNode);M.road?.map.dispose();M.road=new THREE.MeshLambertMaterial({map:roadTex(C.hw<2.6)})}
async function loadBuildings(){bldgs=null;if(!LIVE)return;const c0=C,st=Math.max(4,Math.ceil(C.n/160)),q=[];for(let i=0;i<C.n;i+=st)q.push(toLL(C.x[i],C.z[i]).map(v=>v.toFixed(5)).join(','));
  try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:new URLSearchParams({data:`[out:json][timeout:25];way[building](around:85,${q.join(',')});out geom 6000;`})});if(!r.ok)throw 0;
    const l=(await r.json()).elements.filter(e=>e.geometry?.length>3).map(e=>{const p=e.geometry.slice(0,-1).map(g=>toXZ(g.lat,g.lon)),t=e.tags||{},c=p.reduce((a,b)=>[a[0]+b[0]/p.length,a[1]+b[1]/p.length],[0,0]);let I=0,b=1e18;for(let i=0;i<c0.n;i+=4){const d=(c0.x[i]-c[0])**2+(c0.z[i]-c[1])**2;if(d<b){b=d;I=i}}
      return{id:e.id,p,s:c0.s[I],h:parseFloat(t.height)||(parseFloat(t['building:levels'])||(2+(e.id%3===0)))*3}}).filter(b=>b.p.every(q=>{const[d,,i]=nearest(...q);return i<0||d>c0.hw+.4}));
    if(C===c0&&l.length){bldgs=l;[...segs.values()].forEach(killSeg)}}catch(_){}}
