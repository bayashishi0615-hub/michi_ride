/* ===== 街並み：建物・脇道・電線・沿道の小物 ===== */
/* 国土地理院 最適化ベクトルタイル（建物の輪郭 BldA・道路中心線 RdCL・注記 Anno） */
function mvt(buf){const b=new Uint8Array(buf),td=new TextDecoder,dv=new DataView(b.buffer,b.byteOffset);let p=0;
  const vi=()=>{let r=0,m=1,c;do{c=b[p++];r+=(c&127)*m;m*=128}while(c>127);return r};
  const each=(end,f)=>{while(p<end){const t=vi(),w=t&7,q=t>>>3;if(w===2){const l=vi(),e=p+l;f(q,e,w);p=e}else if(w===0)f(q,0,w,vi());else if(w===1){f(q,p+8,w);p+=8}else{f(q,p+4,w);p+=4}}};
  const out={};each(b.length,(t,e)=>{if(t!==3)return;const L={name:'',ext:4096,k:[],v:[],f:[]};
    each(e,(t,e,w,v)=>{if(t===1)L.name=td.decode(b.subarray(p,e));else if(t===5)L.ext=v;else if(t===3)L.k.push(td.decode(b.subarray(p,e)));
      else if(t===4){let x=null;each(e,(t,e,w,v)=>{x=t===1?td.decode(b.subarray(p,e)):t===2?dv.getFloat32(p,true):t===3?dv.getFloat64(p,true):t===6?(v%2?-(v+1)/2:v/2):v});L.v.push(x)}
      else if(t===2){const F={g:[],tg:[],ty:0};each(e,(t,e,w,v)=>{if(t===3)F.ty=v;else if(t===2||t===4){const o=t===2?F.tg:F.g;if(w===0)o.push(v);else while(p<e)o.push(vi())}});L.f.push(F)}});
    out[L.name]=L.f.map(F=>{const a={};for(let i=0;i<F.tg.length;i+=2)a[L.k[F.tg[i]]]=L.v[F.tg[i+1]];const R=[];let x=0,y=0,c=null,g=F.g;const z=v=>v%2?-(v+1)/2:v/2;
      for(let i=0;i<g.length;){const h=g[i++],id=h&7,n=h>>>3;if(id===7)continue;for(let j=0;j<n;j++){x+=z(g[i++]);y+=z(g[i++]);if(id===1){c=[];R.push(c)}c.push([x/L.ext,y/L.ext])}}return{a,ty:F.ty,r:R}})});return out}
let V={t:new Map,bh:new Map,rh:new Map,bs:new Map,rs:new Map,an:[],mo:new Map,q:[],cl:[],ed:[],ready:0,osm:null,mj:null,mjn:-1,ph:new Map,pb:new Map,pbs:new Map,pn:0,p2:0,oh:new Map,on:0,moN(){let n=0;for(const l of this.mo.values())n+=l.length;return n},n:0,ok:0,bad:0};
const UPK=new Set(['roof','flat','road']),CK=(x,z)=>Math.floor(x/30)+','+Math.floor(z/30),put2=(m,k,v)=>{const l=m.get(k);l?l.push(v):m.set(k,[v])};
function farIdx(x,z){let b=1e18,I=0;for(let i=0;i<C.n;i+=6){const d=(C.x[i]-x)**2+(C.z[i]-z)**2;if(d<b){b=d;I=i}}return[Math.sqrt(b),I]}
function addB(p,code,k){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,ar=0;p.forEach((a,i)=>{const q=p[(i+1)%p.length];ar+=a[0]*q[1]-q[0]*a[1];x0=Math.min(x0,a[0]);x1=Math.max(x1,a[0]);z0=Math.min(z0,a[1]);z1=Math.max(z1,a[1])});
  ar=Math.abs(ar/2);if(ar<6||inLM((x0+x1)/2,(z0+z1)/2))return false;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length],L=Math.hypot(q[0]-p[i][0],q[1]-p[i][1]),n=Math.max(1,Math.ceil(L/3));for(let j=0;j<n;j++){const[d,,I]=nearest(mix(p[i][0],q[0],j/n),mix(p[i][1],q[1],j/n));if(I>=0&&CR[3]<C.rw[I]-.6)return false}}
  const B={p,ar,code,x:(x0+x1)/2,z:(z0+z1)/2,x0,x1,z0,z1};for(let i=Math.floor(x0/30);i<=Math.floor(x1/30);i++)for(let j=Math.floor(z0/30);j<=Math.floor(z1/30);j++)put2(V.bh,i+','+j,B);put2(V.bs,k,B);V.n++;return true}
// 図式の線幅 vt_width を道路の実幅（m）として扱わない。
const WD=s=>{s=String(s??'');return/19\.5m以上/.test(s)?20:/13m/.test(s)&&/19/.test(s)?14:/5\.5m.*13m/.test(s)?6.6:/3m.*5\.5m/.test(s)?4:/3m未満/.test(s)?2.6:3.6};
async function vectorTile(key){
  const r=await pool(()=>mapRequest(GSI+'optimal_bvmap-v1/'+key+'.pbf'));
  if(r.status===404)return null;
  if(!r.ok)throw Error('vector tile');
  let a=await r.arrayBuffer();
  if(a.byteLength<2)return null;
  const h=new Uint8Array(a,0,2);
  if(h[0]===31&&h[1]===139)a=await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return mvt(a);
}
function vtile(x,y){if(!mapAllowed())return Promise.resolve();const k=x+'/'+y;if(!V.t.has(k)){const v=V;v.t.set(k,(async()=>{if(!mapAllowed())return v.bad++;
    try{const T=await vectorTile('16/'+k);if(!T)return v.ok++;let bn=0;if(V!==v)return;hydroTile(16,x,y,T);const n=65536,W=q=>[((x+q[0])/n-O.u)*O.k,((y+q[1])/n-O.v)*O.k];
      const Q={b:[],r:[]};for(const f of T.BldA||[])for(const g of f.r){if(++bn%150===0){await brk();if(V!==v)return}const m=g.reduce((s,q)=>[s[0]+q[0]/g.length,s[1]+q[1]/g.length],[0,0]);if(g.length<3||m[0]<0||m[1]<0||m[0]>=1||m[1]>=1)continue;let A=0;g.forEach((q,i)=>{const w=g[(i+1)%g.length];A+=q[0]*w[1]-w[0]*q[1]});if(A<0)continue;
        const p=g.map(W).filter((q,i,l)=>{const w=l[(i+1)%l.length];return Math.hypot(q[0]-w[0],q[1]-w[1])>.15});if(p.length>2)Q.b.push({p,c:W(m),k:+f.a.vt_code||3101})}
      for(const f of T.RdCL||[]){if(/トンネル/.test(f.a.vt_state||'')||[2704,2714,2724,2734].includes(+f.a.vt_code))continue;const w=WD(f.a.vt_rnkwidth);for(const g of f.r)if(g.length>1)Q.r.push({p:g.map(W),w})}
      for(const f of T.RdEdg||[]){if([2204,2224].includes(+f.a.vt_code))continue;for(const g of f.r)if(g.length>1)v.ed.push({p:g.map(W)})}
      await Promise.all([[.02,.02],[.98,.02],[.02,.98],[.98,.98],[-.04,.5],[1.04,.5],[.5,-.04],[.5,1.04]].map(q=>needH(...W(q))));if(V!==v)return;if(v.ready){await useTile(Q);if(V!==v)return}else{v.q.push(Q);v.cl.push(...Q.r)}
      for(const f of T.Anno||[]){const t=String(f.a.vt_text||'').replace(/\s/g,'');if(t.length>1&&!/^[-\d.]+$/.test(t)&&f.r[0]){const c=W(f.r[0][0]),[d,I]=farIdx(...c);if(d<160)v.an.push({t,s:C.s[I]})}}
      v.ok++}catch(_){v.bad++}})())}
  return V.t.get(k)}
function useTile(t){for(const b of t.b)if(farIdx(...b.c)[0]<(b.k>3101?340:270))addB(b.p,b.k,Math.floor(C.s[farIdx(...b.c)[1]]/SEG));return netAdd(t.r)}
const vNear=(x,z,rad)=>{const n=65536,f=(a,b)=>[Math.floor((a/O.k+O.u)*n),Math.floor((b/O.k+O.v)*n)],[a,b]=f(x-rad,z-rad),[c,d]=f(x+rad,z+rad),l=[];for(let i=a;i<=c;i++)for(let j=b;j<=d;j++)l.push(vtile(i,j));return Promise.all(l)};
const inPoly=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>z!==p[j][1]>z&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
const segD=(a,b,x,z)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)};
function blocked(x,z,m){if(inLM(x,z,m)||waterAt(x,z))return true;for(const B of V.bh.get(CK(x,z))||[]){if(x<B.x0-m||x>B.x1+m||z<B.z0-m||z>B.z1+m)continue;if(inPoly(B.p,x,z))return true;for(let i=0;i<B.p.length;i++)if(segD(B.p[i],B.p[(i+1)%B.p.length],x,z)<m)return true}
  const i=Math.floor(x/30),j=Math.floor(z/30);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const r of V.rh.get((i+a)+','+(j+b))||[])if((r[0]-x)**2+(r[1]-z)**2<(r[2]+m+.4)**2)return true;return false}
const builtNear=(x,z,R)=>{const i=Math.floor(x/30),j=Math.floor(z/30),n=Math.ceil(R/30);let c=0;for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)for(const B of V.bh.get((i+a)+','+(j+b))||[])if(Math.hypot(B.x-x,B.z-z)<R)c++;return c};

/* --- 外壁・屋根の絵。昼用と、夜に灯る窓の2枚組 --- */
function facade(w,h,draw){const c=cv(w,h),l=cv(w,h),g=c.getContext('2d'),e=l.getContext('2d'),r=rng(w*7+h);e.fillStyle='#000';e.fillRect(0,0,w,h);
  const win=(x,y,a,b,o={})=>{g.fillStyle=o.f||'#e6e7e5';g.fillRect(x-4,y-4,a+8,b+8);const q=g.createLinearGradient(x,y,x+a*.7,y+b);q.addColorStop(0,'#a9bfcd');q.addColorStop(.45,'#4b5d6a');q.addColorStop(1,'#73889a');g.fillStyle=q;g.fillRect(x,y,a,b);
    if(o.cur!==0){g.fillStyle='rgba(236,230,214,.75)';const k=r()*.4+.15;g.fillRect(x,y,a*k,b)}g.fillStyle=o.f||'#e6e7e5';for(let i=1;i<(o.n||2);i++)g.fillRect(x+a*i/(o.n||2)-2,y,4,b);
    if(r()<(o.lit??.55)){const L=['#ffd694','#ffe9c4','#ffc67a','#e8f0ff'][r()*4|0];e.fillStyle=L;e.fillRect(x,y,a,b);e.fillStyle='rgba(0,0,0,.55)';for(let i=1;i<(o.n||2);i++)e.fillRect(x+a*i/(o.n||2)-2,y,4,b)}};
  draw(g,win,r,e);const T1=tex(c,1),T2=tex(l,1);return new THREE.MeshLambertMaterial({map:T1,vertexColors:true,emissive:0xffffff,emissiveMap:T2,emissiveIntensity:0,side:THREE.DoubleSide})}
const siding=(g,w,h,st)=>{g.fillStyle='#f3f1ec';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=st){g.fillStyle='rgba(40,36,30,.13)';g.fillRect(0,y,w,1.5);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(0,y+1.5,w,1)}const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(40,36,30,.20)');q.addColorStop(.09,'rgba(40,36,30,0)');q.addColorStop(.9,'rgba(60,52,40,0)');q.addColorStop(1,'rgba(60,52,40,.22)');g.fillStyle=q;g.fillRect(0,0,w,h)};
const W={
 house:facade(768,512,(g,win,r)=>{siding(g,768,512,11);win(60,64,112,92);win(300,52,150,118);win(590,70,92,80);
   g.fillStyle='#c9cbc8';g.fillRect(286,150,182,9);for(let x=290;x<466;x+=13)g.fillRect(x,150,4,50);g.fillRect(286,197,182,7);
   g.fillStyle='#8f9291';g.fillRect(0,248,768,12);g.fillStyle='rgba(0,0,0,.16)';g.fillRect(0,260,768,10);
   win(48,318,176,150);g.fillStyle='#5a4332';g.fillRect(318,312,84,190);g.fillStyle='#7d6048';g.fillRect(326,320,68,174);g.fillStyle='#d8c48e';g.fillRect(384,402,6,22);g.fillStyle='#77787a';g.fillRect(300,296,122,12);
   win(500,340,96,84);g.fillStyle='#d9dad7';g.fillRect(646,404,72,64);g.fillStyle='#9a9c9b';g.beginPath();g.arc(676,436,24,0,7);g.fill();g.fillStyle='#b8bab7';g.fillRect(744,0,8,512)}),
 apt:facade(512,256,(g,win,r)=>{siding(g,512,256,256);for(const x of[20,276]){win(x+22,58,120,150,{lit:.5});win(x+166,74,44,80,{n:1,lit:.4});g.fillStyle='#d3d5d3';g.fillRect(x-14,150,240,74);g.fillStyle='rgba(0,0,0,.12)';for(let i=0;i<16;i++)g.fillRect(x-14+i*15,150,3,74);g.fillStyle='#a9acab';g.fillRect(x-14,144,240,8)}g.fillStyle='#a5a7a5';g.fillRect(0,232,512,14);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,0,512,26)}),
 office:facade(512,256,(g,win,r)=>{siding(g,512,256,64);for(let i=0;i<4;i++)win(16+i*126,70,104,112,{cur:r()<.4?1:0,lit:.35})}),
 shed:facade(512,256,(g,win,r)=>{g.fillStyle='#e4e4e0';g.fillRect(0,0,512,256);for(let x=0;x<512;x+=9){g.fillStyle=`rgba(30,34,36,${.08+r()*.09})`;g.fillRect(x,0,4,256)}for(let i=0;i<9;i++){g.fillStyle=`rgba(120,74,40,${r()*.16})`;g.fillRect(r()*512,r()*120,4+r()*14,136)}}),
 shop:facade(512,205,(g,win,r,e)=>{siding(g,512,205,40);g.fillStyle='#fff';g.fillRect(8,6,496,40);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(8,42,496,5);win(20,62,230,132,{n:3,cur:0,lit:1});win(268,62,110,132,{n:2,cur:0,lit:1});win(396,62,96,132,{n:1,cur:0,lit:1});for(let i=0;i<26;i++){g.fillStyle=`hsla(${r()*360},45%,55%,.55)`;g.fillRect(26+r()*210,96+(r()*4|0)*24,8+r()*16,16)}e.fillStyle='#fff2d8';e.fillRect(8,8,496,30)})};
function roofTex(){const c=cv(256),g=c.getContext('2d'),r=rng(12);g.fillStyle='#d6d6d6';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=16){for(let x=0;x<256;x+=16){const L=172+r()*70;g.fillStyle=`rgb(${L},${L},${L})`;g.fillRect(x+(y/16%2)*8,y,15,15)}g.fillStyle='rgba(0,0,0,.42)';g.fillRect(0,y+13,256,3);for(let x=0;x<256;x+=16){g.fillStyle='rgba(0,0,0,.2)';g.fillRect(x+(y/16%2)*8,y,2.5,16)}}return tex(c,1)}
function flatTex(){const c=cv(256),g=c.getContext('2d'),r=rng(14);g.fillStyle='#cfcfcb';g.fillRect(0,0,256,256);for(let i=0;i<5000;i++){const L=150+r()*90;g.fillStyle=`rgba(${L},${L},${L},.35)`;g.fillRect(r()*256,r()*256,3,3)}for(let i=0;i<14;i++){g.fillStyle='rgba(70,70,64,.10)';g.beginPath();g.ellipse(r()*256,r()*256,10+r()*40,6+r()*24,r()*3,0,7);g.fill()}return tex(c,1)}
function blockTex(){const c=cv(256,128),g=c.getContext('2d'),r=rng(15);g.fillStyle='#b5b3ac';g.fillRect(0,0,256,128);for(let y=0;y<4;y++)for(let x=-1;x<5;x++){const L=168+r()*34;g.fillStyle=`rgb(${L},${L-2},${L-9})`;g.fillRect(x*64+(y%2)*32+2,y*32+2,60,28)}const q=g.createLinearGradient(0,0,0,128);q.addColorStop(0,'rgba(0,0,0,.12)');q.addColorStop(.3,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(40,46,30,.32)');g.fillStyle=q;g.fillRect(0,0,256,128);return tex(c,1)}
function teaTex(){const c=cv(256),g=c.getContext('2d'),r=rng(16);g.fillStyle='#2b4a1c';g.fillRect(0,0,256,256);for(let i=0;i<5200;i++){const L=r();g.fillStyle=`rgb(${40+L*70|0},${74+L*92|0},${22+L*36|0})`;g.save();g.translate(r()*256,r()*256);g.rotate(r()*6);g.fillRect(-3,-1.3,6,2.6);g.restore()}return tex(c,1)}
W.roof=new THREE.MeshLambertMaterial({map:roofTex(),vertexColors:true,side:THREE.DoubleSide});W.flat=new THREE.MeshLambertMaterial({map:flatTex(),vertexColors:true,side:THREE.DoubleSide});
W.block=new THREE.MeshLambertMaterial({map:blockTex(),vertexColors:true,side:THREE.DoubleSide});W.tea=new THREE.MeshLambertMaterial({map:teaTex()});W.hedge=W.tea;
W.road=new THREE.MeshLambertMaterial({color:0x77797a,map:flatTex(),polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
W.vc=new THREE.MeshLambertMaterial({vertexColors:true});W.glow=new THREE.MeshBasicMaterial({color:0xffe2b0});
const WALLC=[[.95,.93,.88],[.88,.83,.74],[.82,.84,.85],[.76,.69,.6],[.93,.9,.8],[.7,.72,.72],[.9,.86,.82],[.62,.5,.4]],ROOFC=[[.2,.21,.24],[.27,.27,.29],[.16,.18,.22],[.33,.2,.15],[.24,.29,.34],[.36,.36,.36],[.2,.27,.24]];
class Mesher{constructor(){this.m={}}
  g(k){return this.m[k]||(this.m[k]={p:[],n:[],u:[],c:[]})}
  tri(k,a,b,c,ua,ub,uc,col){const g=this.g(k),x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],X=c[0]-a[0],Y=c[1]-a[1],Z=c[2]-a[2];let n=[y*Z-z*Y,z*X-x*Z,x*Y-y*X];const l=Math.hypot(...n)||1;if(UPK.has(k)&&n[1]<-.02){n=n.map(v=>-v);[b,c]=[c,b];[ub,uc]=[uc,ub]}for(const[q,t]of[[a,ua],[b,ub],[c,uc]]){g.p.push(...q);g.n.push(n[0]/l,n[1]/l,n[2]/l);g.u.push(...t);g.c.push(...col)}}
  quad(k,a,b,c,d,u0,v0,u1,v1,col){this.tri(k,a,b,c,[u0,v0],[u1,v0],[u1,v1],col);this.tri(k,a,c,d,[u0,v0],[u1,v1],[u0,v1],col)}
  out(G0){for(const k in this.m){const g=this.m[k],e=new THREE.BufferGeometry;e.setAttribute('position',new THREE.Float32BufferAttribute(g.p,3));e.setAttribute('normal',new THREE.Float32BufferAttribute(g.n,3));e.setAttribute('uv',new THREE.Float32BufferAttribute(g.u,2));e.setAttribute('color',new THREE.Float32BufferAttribute(g.c,3));const m=new THREE.Mesh(e,W[k]);m.castShadow=!NOSH.has(k);m.receiveShadow=true;G0.add(m)}}}
function obb(p){let B=null;for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length],L=Math.hypot(q[0]-p[i][0],q[1]-p[i][1]);if(L<1)continue;const x=(q[0]-p[i][0])/L,z=(q[1]-p[i][1])/L;let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const w of p){const s=w[0]*x+w[1]*z,t=-w[0]*z+w[1]*x;a=Math.min(a,s);b=Math.max(b,s);c=Math.min(c,t);d=Math.max(d,t)}const A=(b-a)*(d-c);if(!B||A<B.A)B={A,x,z,a:(b-a)/2,b:(d-c)/2,cs:(a+b)/2,ct:(c+d)/2}}
  if(!B)return null;B.cx=B.cs*B.x-B.ct*B.z;B.cz=B.cs*B.z+B.ct*B.x;if(B.a<B.b){[B.a,B.b]=[B.b,B.a];[B.x,B.z]=[-B.z,B.x]}return B}
function house(M,B,r){const hs=B.p.map(q=>groundY(...q)),lo=Math.min(...hs)-.6,gy=hs.reduce((a,b)=>a+b)/hs.length+.15;let P=B.p,ar=0;P.forEach((a,i)=>{const q=P[(i+1)%P.length];ar+=a[0]*q[1]-q[0]*a[1]});if(ar<0)P=[...P].reverse();
  const A=B.ar,hard=B.code===3102||B.code===3112,o=obb(P);let k='house',h=5.9,flat=false;
  if(B.code===3103){k='office';h=3.1*(9+r()*6|0);flat=true}else if(A<24){k='shed';h=2.3+r()*.4}else if(hard){k=r()<.6?'apt':'office';h=2.95*(A>500?4+r()*2:3+r()*2|0);h=2.95*Math.round(h/2.95);flat=true}else if(A>420){k='shed';h=6+r()*2.5;flat=A>1400||r()<.4}else if(A>230&&r()<.5){k='apt';h=5.9}else if(r()<.22)h=3.3;
  if(B.ph){if(B.ph>9.4&&(k==='house'||k==='shed'&&A<900)){k=r()<.65?'apt':'office';flat=true}h=flat?B.ph:Math.max(2.4,B.ph-(o?o.b*.5:0));if(k==='house'&&B.ph<5)h=Math.min(h,3.3)}
  if(!o||A/o.A<.66)flat=flat||A>260||true;const wc=WALLC[r()*WALLC.length|0],pr=photoRGB(B.x,B.z),rc=k==='shed'||flat?pr.map(v=>Math.max(.12,(v/255)**2.2*1.25)):(()=>{const m=Math.max(...pr)-Math.min(...pr)>46&&pr[0]>pr[2]?[.3,.15,.1]:ROOFC[r()*ROOFC.length|0];return m.map(v=>v*(.8+r()*.4))})();
  const fh=k==='house'?5.9:2.95,uw=k==='house'?9:k==='shed'?8:7,shopd=k!=='shed'&&A>70&&A<900&&r()<.16;
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.2)continue;const top=gy+h,U=Math.max(k==='house'?.34:.5,Math.round(L/uw*2)/2),u0=k==='house'&&U<1?(r()*3|0)/3:0,u=k==='house'&&L<3.4?.02:U;
    M.quad('flat',[a[0],lo,a[1]],[b[0],lo,b[1]],[b[0],gy,b[1]],[a[0],gy,a[1]],0,0,L/3,.4,[.42,.41,.39]);
    const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L,front=shopd&&nearest(mx+nx*3,mz+nz*3)[0]<C.hw+11&&nearest(mx+nx*3,mz+nz*3)[0]<nearest(mx,mz)[0]&&L>4;let b0=gy;
    if(front){b0=gy+3.1;const aw=[[.8,.2,.16],[.16,.36,.6],[.2,.5,.3],[.9,.66,.18]][r()*4|0];M.quad('shop',[a[0],gy,a[1]],[b[0],gy,b[1]],[b[0],b0,b[1]],[a[0],b0,a[1]],0,0,Math.max(1,Math.round(L/8)),1,[.95,.94,.92]);M.quad('flat',[a[0],b0,a[1]],[b[0],b0,b[1]],[b[0]+nx*1.2,b0-.5,b[1]+nz*1.2],[a[0]+nx*1.2,b0-.5,a[1]+nz*1.2],0,0,L/2,.5,aw)}
    if(b0<top-.3)M.quad(k,[a[0],b0,a[1]],[b[0],b0,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],u0,k==='house'&&h<4?.5-.001:(b0-gy)/fh,u0+u,k==='house'&&h<4?0:h/fh,wc);
    if(flat&&k!=='shed')M.quad('flat',[a[0]+nx*.12,top-.1,a[1]+nz*.12],[b[0]+nx*.12,top-.1,b[1]+nz*.12],[b[0]+nx*.12,top+.6,b[1]+nz*.12],[a[0]+nx*.12,top+.6,a[1]+nz*.12],0,0,L/3,.3,wc.map(v=>v*.85))}
  const y=gy+h;if(flat||!o||A/o.A<.66){for(const t of THREE.ShapeUtils.triangulateShape(P.map(q=>new THREE.Vector2(...q)),[])){const v=t.map(i=>[P[i][0],y+.02,P[i][1]]);M.tri('flat',v[0],v[1],v[2],...v.map(q=>[q[0]/5,q[2]/5]),rc)}
    if(k==='apt'||k==='office'){const s=1.1,x=B.x,z=B.z;if(inPoly(P,x,z))for(const[a,b,c,d]of[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]])M.quad('shed',[x+a*s,y,z+b*s],[x+c*s,y,z+d*s],[x+c*s,y+2,z+d*s],[x+a*s,y+2,z+b*s],0,0,.3,.6,[.8,.82,.84])}return}
  const ov=k==='shed'?.25:.6,a=o.a+ov,b=o.b+ov,rh=(k==='shed'?.22:.5+r()*.12)*b,hip=k==='house'&&r()<.45,ra=hip?Math.max(.1,a-b):a,Q=(s,t,yy)=>[o.cx+s*o.x-t*o.z,yy,o.cz+s*o.z+t*o.x],e=y-.12-(ov*rh/b)*.5,sl=Math.hypot(b,rh)/4,T='roof';
  for(const s of[-1,1]){const p1=Q(-a,s*b,e),p2=Q(a,s*b,e),p3=Q(ra,0,e+rh),p4=Q(-ra,0,e+rh);M.tri(T,p1,p2,p3,[-a/4,sl],[a/4,sl],[ra/4,0],rc);M.tri(T,p1,p3,p4,[-a/4,sl],[ra/4,0],[-ra/4,0],rc);
    if(hip)M.tri(T,Q(s*a,-b,e),Q(s*a,b,e),Q(s*ra,0,e+rh),[-b/4,sl],[b/4,sl],[0,0],rc);else{const i=s*o.a,bb=o.b,rr=rh*(bb/b);M.tri('shed',Q(i,-bb,y-.05),Q(i,bb,y-.05),Q(i,0,y+rr),[0,0],[bb/4,0],[bb/8,.4],wc)}
    const th=.16;M.quad('flat',[p1[0],p1[1]-th,p1[2]],[p2[0],p2[1]-th,p2[2]],p2,p1,0,0,a/2,.1,[.75,.75,.74])}}
/* --- 小物の形 --- */
function vcGeo(parts){const p=[],n=[],c=[];for(const[g,col]of parts){const q=g.index?g.toNonIndexed():g;p.push(...q.attributes.position.array);n.push(...q.attributes.normal.array);for(let i=0;i<q.attributes.position.count;i++)c.push(...col)}const m=new THREE.BufferGeometry;m.setAttribute('position',new THREE.Float32BufferAttribute(p,3));m.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));m.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return m}
const bx=(w,h,d,x,y,z)=>new THREE.BoxGeometry(w,h,d).translate(x,y,z),cyl=(r0,r1,h,x,y,z,s=8)=>new THREE.CylinderGeometry(r0,r1,h,s).translate(x,y,z);
const taper=(g,f)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)f(p,i);g.computeVertexNormals();return g};
const N={car:vcGeo([[bx(1.5,.62,3.4,0,.62,0),[1,1,1]],[taper(bx(1.42,.72,2.5,0,1.28,-.2),(p,i)=>{if(p.getY(i)>1.3){p.setX(i,p.getX(i)*.84);p.setZ(i,-.2+(p.getZ(i)+.2)*.78)}}),[.1,.13,.16]],[bx(1.2,.05,1.86,0,1.665,-.2),[1,1,1]],...[[-.7,1.05],[.7,1.05],[-.7,-1.05],[.7,-1.05]].map(([x,z])=>[new THREE.CylinderGeometry(.29,.29,.2,12).rotateZ(Math.PI/2).translate(x,.29,z),[.05,.05,.06]]),[bx(1.3,.14,.04,0,.72,1.71),[.85,.88,.9]],[bx(1.3,.14,.04,0,.76,-1.71),[.5,.04,.04]]]),
 vend:vcGeo([[bx(1,1.83,.7,0,.92,0),[1,1,1]],[bx(.8,.85,.03,0,1.28,.36),[.82,.9,.95]],[bx(.8,.22,.03,0,.3,.36),[.06,.06,.07]],...Array.from({length:10},(_,i)=>[bx(.09,.2,.04,-.3+(i%5)*.15,1.12+(i>4)*.32,.375),[[.8,.15,.1],[.15,.4,.7],[.2,.55,.25],[.85,.7,.2],[.4,.25,.15]][i%5]])]),
 mirror:vcGeo([[cyl(.045,.045,2.9,0,1.45,0),[.92,.36,.05]],[new THREE.CylinderGeometry(.42,.42,.07,20).rotateX(Math.PI/2).translate(0,2.6,.05),[.92,.36,.05]],[new THREE.CylinderGeometry(.35,.35,.02,20).rotateX(Math.PI/2).translate(0,2.6,.1),[.62,.74,.82]]]),
 lamp:vcGeo([[bx(.05,.05,1.5,0,6.6,.75),[.7,.7,.7]],[bx(.22,.1,.5,0,6.58,1.5),[.85,.86,.86]]]),
 bulb:bx(.17,.04,.42,0,6.52,1.5)};
N.tea=(()=>{const g=new THREE.CylinderGeometry(.62,.62,6,9,1,true,-Math.PI/2,Math.PI);g.rotateX(-Math.PI/2);g.rotateY(Math.PI/2);const p=g.attributes.position;let my=1e9;for(let i=0;i<p.count;i++)my=Math.min(my,p.getY(i));if(my<-.3){g.rotateX(Math.PI)}const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getY(i)*3,u.getX(i));g.scale(1,1.15,1.05);g.computeVertexNormals();return g})();
N.fruit=(()=>{const r=rng(5),l=[];for(let i=0;i<16;i++){const a=r()*6.3,y=.25+r()*.5,q=.36+r()*.08;l.push([new THREE.IcosahedronGeometry(.035,0).translate(Math.cos(a)*q,y,Math.sin(a)*q),[.95,.45,.05]])}return vcGeo(l)})();
const pool2=(()=>{const c=cv(128),g=c.getContext('2d'),q=g.createRadialGradient(64,64,4,64,64,62);q.addColorStop(0,'rgba(255,214,150,.75)');q.addColorStop(.5,'rgba(255,200,130,.25)');q.addColorStop(1,'rgba(255,190,120,0)');g.fillStyle=q;g.fillRect(0,0,128,128);return new THREE.MeshBasicMaterial({map:tex(c),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3})})(),poolG=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
// Keep only a small number of signs beyond the visible road. Materials used
// by adjacent segments stay alive until the final referencing mesh disappears.
const signC=new Map;
function sweepSigns(all=false){
  const active=new Set();
  if(!all)side.traverse(m=>{if(m.material)active.add(m.material)});
  for(const [cache,max] of [[signC,smallGPU?12:26],[refM,8],[arrT,8]]){
    for(const [k,m] of cache){
      if(!all&&cache.size<=max)break;
      if(active.has(m))continue;
      cache.delete(k);
      m.map?.dispose();m.dispose();
    }
  }
}
function board(lines,bg='#0b4da2',fg='#fff',w=512,h=256){const k=JSON.stringify([lines,bg,fg,w,h]);if(signC.has(k))return signC.get(k);
  const ratio=Math.min(1,(set.q===0?320:set.q===1?512:1024)/w);
  const c=cv(Math.ceil(w*ratio),Math.ceil(h*ratio)),g=c.getContext('2d');
  g.scale(ratio,ratio);
  g.fillStyle=bg;g.fillRect(0,0,w,h);g.strokeStyle=fg;g.lineWidth=8;g.strokeRect(12,12,w-24,h-24);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';lines.forEach((t,i)=>{let f=h/(lines.length+.7)*.72;g.font=`900 ${f}px 'Zen Kaku Gothic New',sans-serif`;const m=g.measureText(t).width;if(m>w-60)g.font=`900 ${f*(w-60)/m}px 'Zen Kaku Gothic New',sans-serif`;g.fillText(t,w/2,h*(i+.5+.12)/(lines.length+.24))});const map=tex(c),m=new THREE.MeshLambertMaterial({map,emissive:0xffffff,emissiveMap:map,emissiveIntensity:NIGHT.value*.55});signC.set(k,m);return m}
const poleAt=i=>{const s=i*32+9;if(!set.est||s>C.len-4)return null;const o=at(s);if(o.bridge)return null;const d=C.hw+.75+o.e,x=o.x+o.dz*d,z=o.z-o.dx*d;if(nearest(x,z)[0]<C.hw+.45||blocked(x,z,.3)||builtNear(o.x,o.z,55)<2)return null;return{x,z,y:groundY(x,z),dx:o.dx,dz:o.dz,s}};
const SHIZ=()=>{const[a,b]=toLL(C.x[0],C.z[0]);return a>34.5&&a<35.7&&b>137.4&&b<139.2};
async function city(S,k,s0,s1,r,g,urban,alive){const hw=C.hw,M=new Mesher,I={car:[],vend:[],mirror:[],lamp:[],bulb:[],pool:[],pole:[],tea:[],fruit:[]};
  /* 実データが無い区間は、写真の屋根色から家を推定 */
  if(V.bad&&!V.bs.get(k)&&urban>.3)for(let s=s0+6;s<s1;s+=12.5)for(const sd of[-1,1])for(const row of[0,1,2,3]){const o=at(s+r()*3);if(o.bridge)continue;const d=hw+o.e+7.5+row*13+r()*2,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]<hw+6.5||blocked(x,z,5.5))continue;const p=photoRGB(x,z);if(Math.max(...p)-Math.min(...p)>38||(p[1]>p[2]*1.12&&p[1]>p[0]))continue;const a=3.6+r()*1.8,b=3.4+r()*1.2,X=o.dx,Z=o.dz;addB([[-a,-b],[a,-b],[a,b],[-a,b]].map(([u,v])=>[x+u*X-v*Z,z+u*Z+v*X]),3101,k)}
  const BS=(V.bs.get(k)||[]).filter(B=>B.p.every((a,i)=>{const b=B.p[(i+1)%B.p.length];for(let t=0;t<1;t+=.25){nearest(mix(a[0],b[0],t),mix(a[1],b[1],t));if(CR[2]>=0&&CR[3]<C.rw[CR[2]]-.5)return false}return true}));{plBuild(M,k,r,g);let n=0;for(const B of BS){const p=plFor(B);if(p.solid)continue;B.ph=p.h;house(M,B,r);if(++n%12===0){await brk();if(!alive())return}}}
  netDraw(M,I,k,g,BS.length>2||urban>.35);
  await brk();if(!alive())return;
  lines(M,k,s0,s1);junctions(M,I,k,s0,s1,g);await brk();if(!alive())return;
  street(M,I,k,s0,s1,r,BS.length>2||urban>.35);await brk();if(!alive())return;
  osmSeg(M,I,k,s0,s1,g);
  /* 塀と生け垣 */
  const near=!set.est?[]:BS.filter(B=>B.ar>35&&B.ar<260);for(const sd of[-1,1]){let s=s0+r()*6;while(s<s1-6){const L=6+r()*8,a=at(s),b=at(Math.min(s1,s+L)),m=at(s+L/2),d=hw+1+Math.max(a.e,b.e)+r()*.4,mx=m.x-m.dz*sd*(d+7),mz=m.z+m.dx*sd*(d+7);
      const A=[a.x-a.dz*sd*d,a.z+a.dx*sd*d],B=[b.x-b.dz*sd*d,b.z+b.dx*sd*d];if(near.some(q=>Math.hypot(q.x-mx,q.z-mz)<9)&&[0,.25,.5,.75,1].every(t=>{const x=mix(A[0],B[0],t),z=mix(A[1],B[1],t);return!blocked(x,z,.35)&&nearest(x,z)[0]>hw+.6})&&r()<.78){
        const hg=r()<.35,h=hg?1.3+r()*.4:.9+r()*.6,t=hg?.7:.15,ya=groundY(...A)-.25,yb=groundY(...B)-.25,nx=-m.dz*sd*t,nz=m.dx*sd*t,K=hg?'tea2':'block',c=hg?[.9,.95,.9]:[.95,.95,.93];
        const p=[[A[0],ya,A[1]],[B[0],yb,B[1]],[B[0]+nx,yb,B[1]+nz],[A[0]+nx,ya,A[1]+nz]],u=p.map(q=>[q[0],q[1]+h+.25,q[2]]);const F=(i,j,l)=>M.quad(K,p[i],p[j],u[j],u[i],0,0,l,hg?h/1.6:h/.8,c);F(0,1,L/1.6);F(1,2,t/1.6);F(2,3,L/1.6);F(3,0,t/1.6);M.quad(K,u[0],u[1],u[2],u[3],0,0,L/1.6,t/1.6,c)}s+=L+2.5+r()*4}}
  /* 電柱・街灯・電線 */
  const wp=[];for(let i=Math.max(0,Math.ceil((s0-9)/32));i*32+9<s1;i++){const a=poleAt(i);if(!a)continue;I.pole.push([a.x,a.y-.2,a.z,1,Math.atan2(a.dx,a.dz)]);if(i%2===0){const an=Math.atan2(-a.dz,a.dx);I.lamp.push([a.x,a.y,a.z,1,an]);I.bulb.push([a.x,a.y,a.z,1,an]);I.pool.push([a.x-a.dz*1.7,a.y+.14,a.z+a.dx*1.7,12,0])}
    const b=poleAt(i+1);if(b)for(const[o,h]of[[-.85,9.28],[0,9.28],[.85,9.28],[-.65,8.58],[.65,8.58],[0,6.9]]){let q=null;for(let t=0;t<=6;t++){const f=t/6,X=mix(a.x+a.dz*-o,b.x+b.dz*-o,f),Z=mix(a.z+a.dx*o,b.z+b.dx*o,f),Y=mix(a.y,b.y,f)+h-3.2*f*(1-f);if(q)wp.push(...q,X,Y,Z);q=[X,Y,Z]}}}
  if(wp.length){const e=new THREE.BufferGeometry;e.setAttribute('position',new THREE.Float32BufferAttribute(wp,3));g.add(new THREE.LineSegments(e,M_wire))}
  await brk();if(!alive())return;
  /* 車・自販機・カーブミラー */
  for(const B of near){if(r()<.42){for(let t=0;t<6;t++){const a=r()*6.3,x=B.x+Math.cos(a)*8,z=B.z+Math.sin(a)*8;if(nearest(x,z)[0]<hw+2.6||blocked(x,z,1.5))continue;const o=obb(B.p);I.car.push([x,groundY(x,z)+.03,z,1,Math.atan2(o.x,o.z)+(r()<.5?Math.PI:0),1,1,[[.93,.94,.94],[.75,.77,.8],[.12,.13,.15],[.5,.1,.1],[.2,.32,.5],[.86,.8,.7]][r()*6|0]]);break}}}
  if(set.est&&!V.osm&&BS.length>3)for(let t=0;t<3;t++){const s=s0+r()*(s1-s0),o=at(s),sd=r()<.5?-1:1,d=hw+1.1+o.e,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(r()<.35&&!blocked(x,z,.7)&&nearest(x,z)[0]>hw+.7&&builtNear(x,z,16))I.vend.push([x,groundY(x,z)-.03,z,1,Math.atan2(o.dz*sd,-o.dx*sd),1,1,[[.95,.95,.95],[.8,.12,.12],[.12,.3,.62]][r()*3|0]])}
  if(set.est)for(let s=s0;s<s1;s+=10){const a=at(s),b=at(s+24),t=a.dx*b.dz-a.dz*b.dx;if(a.dx*b.dx+a.dz*b.dz<.55&&s+12<s1){const o=at(s+12),sd=t>0?-1:1,d=hw+.9+o.e,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]>hw+.5&&!blocked(x,z,.3))I.mirror.push([x,groundY(x,z)-.05,z,1,Math.atan2(o.dz*sd,-o.dx*sd)]);s+=30}}
  /* 静岡らしい茶畑とみかん畑（写真の明るい緑から推定） */
  if(SHIZ())for(let s=s0+12;s<s1;s+=24)for(const sd of[-1,1])for(const row of[0,1]){const o=at(s);if(o.bridge)continue;const d=hw+15+row*25,x=o.x-o.dz*sd*d,z=o.z+o.dx*sd*d;if(nearest(x,z)[0]<hw+13)continue;let ok=0;for(let i=0;i<9;i++){const X=x+(i%3-1)*8,Z=z+((i/3|0)-1)*8,p=photoRGB(X,Z),l=(p[0]+p[1]*2+p[2])/4;if(p[1]>p[0]*.98&&p[1]>p[2]*1.1&&l>92&&l<150&&!blocked(X,Z,2))ok++}if(ok<5)continue;
      const mk=Math.sin(x*.02+3)+Math.cos(z*.023)>.7,an=Math.atan2(-o.dz,o.dx);if(mk)for(let i=-2;i<3;i++)for(let j=-2;j<3;j++){const X=x+i*4*o.dx-j*4*o.dz,Z=z+i*4*o.dz+j*4*o.dx;if(nearest(X,Z)[0]<hw+2.5||blocked(X,Z,1.5))continue;const y=groundY(X,Z)-.3,H=2.1+r()*.6,c=[.3+r()*.06,.43+r()*.08,.17];S.bush.push([X,y,Z,H*1.15,r()*6.3,H,0,c]);I.fruit.push([X,y,Z,H*1.1,r()*6.3,H])}
      else for(let j=-5;j<6;j++)for(const i of[-1,0,1]){const X=x+i*6*o.dx-j*1.75*o.dz,Z=z+i*6*o.dz+j*1.75*o.dx;if(nearest(X,Z)[0]<hw+4||blocked(X,Z,1.6))continue;const y=groundY(X,Z);if(Math.abs(groundY(X+o.dx*3,Z+o.dz*3)-groundY(X-o.dx*3,Z-o.dz*3))>1.6)continue;I.tea.push([X,y+.02,Z,1,an])}}
  await brk();if(!alive())return;
  const add=(ge,mt,l,sh)=>{const m=inst(ge,mt,l,sh);if(m)g.add(m);return m};
  add(GP.pole,M_pole,I.pole,1);add(N.lamp,W.vc,I.lamp,1);add(N.bulb,W.glow,I.bulb);const pm=add(poolG,pool2,I.pool);if(pm){pm.userData.night=1;pm.visible=NIGHT.value>.4;pm.receiveShadow=false}add(N.car,W.vc,I.car,1);add(N.vend,W.vc,I.vend,1);add(N.mirror,W.vc,I.mirror,1);add(N.tea,W.tea,I.tea);add(N.fruit,W.vc,I.fruit);
  M.out(g);
  /* 距離標とゲート */
  for(let q=1;q<C.len/1000;q++){const s=C.len-q*1000;if(s<s0||s>=s1||s<60)continue;const o=at(s),d=o.bridge?hw+o.r+(o.L?SWW:0)+.37:hw+1.2+o.e,x=o.x+o.dz*d,z=o.z-o.dx*d,m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.85),board(['ゴールまで',q+' km']));const y=o.bridge?o.y:groundY(x,z);m.position.set(x,y+2.2,z);m.rotation.y=Math.atan2(-o.dx,-o.dz);const p=new THREE.Mesh(GP.post,M_pole);p.position.set(x+o.dx*.05,y+1.1,z+o.dz*.05);p.scale.y=2.4;m.castShadow=p.castShadow=true;g.add(m,p)}
  for(const[s,t,c]of[[Math.min(26,C.len*.1),'START','#0b4da2'],[C.len-.015,'GOAL','#c4161c']]){if(s<s0||s>=s1)continue;const o=at(s),G1=new THREE.Group,w=hw*2+1.6+o.e*2,b=new THREE.Mesh(new THREE.PlaneGeometry(w,1.15),board([t],c,'#fff',1024,190)),b2=b.clone();b.position.y=b2.position.y=4.5;b.rotation.y=Math.PI;b.position.z=-.06;b2.position.z=.06;G1.add(b,b2);for(const x of[-w/2,w/2]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,5.3,8),M.rail||M_pole);p.position.set(x,2.45,0);p.castShadow=true;G1.add(p)}G1.position.set(o.x,o.y,o.z);G1.rotation.y=Math.atan2(o.dx,o.dz);g.add(G1)}}
W.tea2=new THREE.MeshLambertMaterial({map:W.tea.map,vertexColors:true,side:THREE.DoubleSide});const M_pole=M.pole,M_wire=M.wire;
function resetCity(){
  for(const k of distantDecks.keys())dropDistantDeck(k);
  // The old street meshes must be removed before releasing shared PLATEAU materials.
  [...segs.values()].forEach(killSeg);
  dropPlateau(V);
  V={t:new Map,bh:new Map,rh:new Map,bs:new Map,rs:new Map,an:[],mo:new Map,q:[],cl:[],ed:[],ready:0,osm:null,mj:null,mjn:-1,ph:new Map,pb:new Map,pbs:new Map,pn:0,p2:0,oh:new Map,on:0,moN(){let n=0;for(const l of this.mo.values())n+=l.length;return n},n:0,ok:0,bad:0}}
async function prefetch(){if(!mapAllowed())return V;const v=V,n=65536,l=[...new Set(Array.from({length:Math.ceil(C.n/20)},(_,i)=>Math.floor((C.x[i*20]/O.k+O.u)*n)+'/'+Math.floor((C.z[i*20]/O.k+O.v)*n)))].slice(0,set.q===0?12:40);const ex=new Set(l);for(const k of l){const[a,b]=k.split('/').map(Number);for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){const x=((a+i+.5)/n-O.u)*O.k,z=((b+j+.5)/n-O.v)*O.k;if(farIdx(x,z)[0]<420)ex.add((a+i)+'/'+(b+j))}}l.splice(0,l.length,...[...ex].slice(0,set.q===0?18:smallGPU?48:90));await Promise.all(l.map(k=>vtile(...k.split('/').map(Number))));return V===v?v:null}
