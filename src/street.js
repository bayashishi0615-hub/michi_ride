/* ===== 道まわり：歩道・縁石・側溝・ガードレール・路面標示 ===== */
const walkTex=()=>{const c=cv(512),g=c.getContext('2d'),r=rng(31);g.fillStyle='#8d8a84';g.fillRect(0,0,512,512);const bw=64,bh=32;for(let y=0;y<16;y++)for(let x=-1;x<8;x++){const L=150+r()*46,t=r();g.fillStyle=t<.12?`rgb(${L*.92|0},${L*.72|0},${L*.62|0})`:`rgb(${L|0},${L*.975|0},${L*.92|0})`;g.fillRect(x*bw+(y%2)*32+1.5,y*bh+1.5,bw-3,bh-3);g.fillStyle='rgba(255,255,255,.16)';g.fillRect(x*bw+(y%2)*32+1.5,y*bh+1.5,bw-3,2)}
  for(let i=0;i<9000;i++){const L=r()*255;g.fillStyle=`rgba(${L},${L},${L},.08)`;g.fillRect(r()*512,r()*512,2,2)}for(let i=0;i<26;i++){g.fillStyle='rgba(40,38,32,.07)';g.beginPath();g.ellipse(r()*512,r()*512,8+r()*50,6+r()*28,r()*3,0,7);g.fill()}return tex(c,1)};
const curbTex=()=>{
  const c=cv(256,64),g=c.getContext('2d'),r=rng(32);
  g.fillStyle='#b6b5af';g.fillRect(0,0,256,64);
  for(let i=0;i<3300;i++){
    const L=115+r()*123;
    g.fillStyle=`rgba(${L},${L},${L-6},.33)`;g.fillRect(r()*256,r()*64,2,2);
  }
  // A chamfered joint and the contact-darkening at each end of a curb stone.
  const end=g.createLinearGradient(0,0,256,0);
  end.addColorStop(0,'#474644');end.addColorStop(.012,'#888682');
  end.addColorStop(.024,'#deddd4');end.addColorStop(.045,'#deddd400');
  end.addColorStop(.94,'#49484400');end.addColorStop(1,'#494844aa');
  g.fillStyle=end;g.fillRect(0,0,256,64);
  return tex(c,1);
};
const gutTex=()=>{
  const c=cv(1024,96),g=c.getContext('2d'),r=rng(33);
  g.fillStyle='#4d4d4a';g.fillRect(0,0,1024,96);
  // Eight concrete covers with lifting holes and an inset steel drain grate.
  for(let i=0;i<8;i++){
    const x=128*i,L=147+r()*20;
    g.fillStyle=`rgb(${L},${L},${L-5})`;g.fillRect(x+1,1,126,94);
    g.fillStyle='#d0d0c9';g.fillRect(x+1,1,2,92);
    g.fillStyle='#72726d';g.fillRect(x+125,1,2,92);
    for(const y of [7,82]){
      g.fillStyle='#c7c6bc';g.fillRect(x+48,y,32,8);
      g.fillStyle='#444644';g.fillRect(x+48,y,32,6);
    }
  }
  for(let i=0;i<15000;i++){
    const L=80+r()*148;
    g.fillStyle=`rgba(${L},${L},${L-6},.3)`;g.fillRect(r()*1024,r()*96,2,2);
  }
  g.fillStyle='#5c605e';g.fillRect(512,1,128,94);
  g.fillStyle='#292e2c';g.fillRect(518,6,116,84);
  for(let x=518;x<634;x+=8){
    g.fillStyle='#868b87';g.fillRect(x,6,4,84);
    g.fillStyle='#b7bcb6';g.fillRect(x,6,1,84);
  }
  g.fillStyle='#828684';for(const y of [4,33,60,88])g.fillRect(514,y,124,3);
  const q=g.createLinearGradient(0,0,0,96);
  q.addColorStop(0,'#211f1c80');q.addColorStop(.11,'#211f1c00');
  q.addColorStop(.74,'#221f1b00');q.addColorStop(1,'#221f1b8c');
  g.fillStyle=q;g.fillRect(0,0,1024,96);
  return tex(c,1);
};
const tomTex=()=>{const c=cv(256,512),g=c.getContext('2d'),r=rng(34);g.fillStyle='#f2f1ea';g.textAlign='center';g.textBaseline='middle';g.font="900 150px 'Zen Kaku Gothic New','Noto Sans JP',sans-serif";['止','ま','れ'].forEach((t,i)=>{g.save();g.translate(128,90+i*166);g.scale(1.45,1.08);g.fillText(t,0,0);g.restore()});g.globalCompositeOperation='destination-out';for(let i=0;i<1500;i++){g.fillStyle=`rgba(0,0,0,${r()*.6})`;g.fillRect(r()*256,r()*512,1+r()*4,1+r()*3)}return tex(c)};
const signTex=()=>{const c=cv(256),g=c.getContext('2d');g.beginPath();g.moveTo(10,22);g.lineTo(246,22);g.lineTo(128,232);g.closePath();g.lineJoin='round';g.lineWidth=18;g.strokeStyle='#fff';g.fillStyle='#c8161d';g.stroke();g.fill();g.lineWidth=5;g.strokeStyle='#fff';g.stroke();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font="900 62px 'Zen Kaku Gothic New','Noto Sans JP',sans-serif";g.fillText('止まれ',128,78);return tex(c)};
const manTex=()=>{
  const c=cv(256),g=c.getContext('2d'),r=rng(34);
  const ring=(rad,col,w)=>{g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(128,128,rad,0,Math.PI*2);g.stroke()};
  g.fillStyle='#515250';g.beginPath();g.arc(128,128,125,0,Math.PI*2);g.fill();
  ring(121,'#2a2927',6);ring(115,'#7c7b73',6);ring(109,'#2d2f2e',5);
  for(let y=-7;y<=7;y++)for(let x=-7;x<=7;x++){
    const d=Math.hypot(x,y);
    if(d>6.8||d<1.1)continue;
    g.save();g.translate(128+x*14,128+y*14);g.rotate((x+y)%2?-.7:.7);
    g.fillStyle='#373735';g.fillRect(-5,-2,11,7);
    g.fillStyle='#81827c';g.fillRect(-5,-3,10,5);g.restore();
  }
  ring(19,'#383837',5);ring(17,'#93948e',3);ring(10,'#777974',4);
  g.fillStyle='#262624';for(const x of [31,205])g.fillRect(x,122,20,12);
  for(let i=0;i<8000;i++){
    const x=r()*256,y=r()*256;
    if((x-128)**2+(y-128)**2<116**2){
      g.fillStyle=r()<.54?'#11110f29':'#d1cbc026';g.fillRect(x,y,1.5,1.5);
    }
  }
  return tex(c);
};
const PO=(f=-2)=>({polygonOffset:true,polygonOffsetFactor:f,polygonOffsetUnits:f*2});
Object.assign(W,{wasp:new THREE.MeshLambertMaterial({map:W.flat.map,vertexColors:true}),walk:new THREE.MeshLambertMaterial({map:walkTex(),vertexColors:true}),curb:new THREE.MeshLambertMaterial({map:curbTex(),vertexColors:true,side:THREE.DoubleSide}),gut:new THREE.MeshLambertMaterial({map:gutTex(),vertexColors:true,...PO()}),
  paint:new THREE.MeshLambertMaterial({vertexColors:true,...PO(-4)}),tact:new THREE.MeshLambertMaterial({vertexColors:true,...PO(-3)}),tom:new THREE.MeshLambertMaterial({map:tomTex(),transparent:true,depthWrite:false,vertexColors:true,...PO(-4)}),man:new THREE.MeshLambertMaterial({map:manTex(),transparent:true,depthWrite:false,vertexColors:true,...PO(-3)}),
  sign:new THREE.MeshLambertMaterial({map:signTex(),alphaTest:.5,vertexColors:true}),steel:new THREE.MeshPhongMaterial({vertexColors:true,shininess:55,specular:0x555555,side:THREE.DoubleSide})});
W.tact.map=(()=>{const c=cv(128),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,128,128);g.fillStyle='rgba(90,60,0,.35)';for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.beginPath();g.arc(x*32+16,y*32+17,10,0,7);g.fill()}g.fillStyle='rgba(255,255,255,.7)';for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.beginPath();g.arc(x*32+16,y*32+14,9,0,7);g.fill()}g.strokeStyle='rgba(60,40,0,.5)';g.lineWidth=3;g.strokeRect(0,0,128,128);return tex(c,1)})();
const NOSH=new Set(['road','walk','wasp','gut','paint','tact','tom','man']);for(const k of['road','walk','wasp','gut','paint','tact','tom','man'])UPK.add(k);
const rhNear=(x,z,m)=>{const i=Math.floor(x/30),j=Math.floor(z/30);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const r of V.rh.get((i+a)+','+(j+b))||[])if((r[0]-x)**2+(r[1]-z)**2<(r[2]+m)**2)return true;return false};
const lat=(o,sd,d,h)=>[o.x-o.dz*sd*d,o.y+h,o.z+o.dx*sd*d];
/* Curb sections share road vertices. Fade the pavement down at driveways
   and at reported pedestrian crossings, never cover a junction with a curb. */
function pavementEdge(M,s0,s1,sd,dense,cross){
  const pale=[.93,.93,.91],shade=[.76,.76,.73];
  const paved=hash1(Math.round(C.len/100)+sd*11)<.58;
  const section=s=>{
    const o=at(s),w=C.hw+o.r,sw=!!(sd<0?o.L:o.R),h=w+(sw?SWW*.5:.28);
    const junction=!o.bridge&&(mGap(s,sd,-.2)||rhNear(o.x-o.dz*sd*h,o.z+o.dx*sd*h,sw?.45:.18));
    const walk=sw&&!junction;
    let ramp=walk?1:0;
    if(walk)for(const t of cross)ramp=Math.min(ramp,smooth(1.4,4,Math.abs(t-s)));
    const curb=.018+.142*ramp,outer=walk?SWW:.28;
    const point=(d,y)=>lat(o,sd,w+d,y);
    return {
      s,walk,junction,bridge:o.bridge,
      face:point(.004,.004),lip:point(.026,curb),top:point(.19,curb+.005),
      rim:point(outer-.05,curb+.01),back:point(outer,curb+.012),sole:point(outer+.015,-.2),
      drain0:point(walk?-.34:-.02,.009),drain1:point(walk?.004:.38,.007)
    };
  };
  let a=section(s0);
  while(a.s<s1){
    const b=section(Math.min(s1,a.s+2.5));
    const band=(kind,p,q,repeat,v,col)=>M.quad(kind,a[p],b[p],b[q],a[q],a.s/repeat,0,b.s/repeat,v,col);
    if(a.walk||b.walk){
      band('curb','face','lip',.6,.85,shade);
      band('curb','lip','top',.6,.8,pale);
      band(paved?'walk':'wasp','top','rim',paved?1.6:4,paved?1.1:.5,paved?pale:[.54,.55,.56]);
      band('curb','rim','back',.6,.6,pale);
      band('curb','back','sole',.6,.8,shade);
      if(a.walk&&b.walk&&set.est)for(const t of cross){
        const start=Math.max(a.s,t-.9),end=Math.min(b.s,t+.9);
        if(end<=start)continue;
        const tile=(s,f)=>{
          const u=(s-a.s)/(b.s-a.s);
          const xyz=a.top.map((q,i)=>mix(mix(q,a.rim[i],f),mix(b.top[i],b.rim[i],f),u));
          xyz[1]+=.009;return xyz;
        };
        M.quad('tact',tile(start,.07),tile(end,.07),tile(end,.39),tile(start,.39),
               (start-t)/.3,0,(end-t)/.3,2,[.94,.57,.046]);
      }
    }
    if(!(a.junction||b.junction||a.bridge||b.bridge)&&(a.walk||b.walk||dense))
      band('gut','drain0','drain1',5.6,1,pale);
    a=b;
  }
}
/* 波形ガードレール（断面つき）と、歩道側のガードパイプ */
const WB=[[0,.43],[.05,.47],[.055,.52],[.005,.565],[.005,.60],[.055,.645],[.05,.695],[0,.735]];
function guard(M,s0,s1,sd,d,r){const K=Math.max(1,Math.round((s1-s0)/2));let P=null;for(let i=0;i<=K;i++){const s=s0+(s1-s0)*i/K,o=at(s),end=i===0||i===K,q=WB.map(([a,h])=>lat(o,sd,d+o.e-a-(end?-.06:0),h));if(P)for(let j=0;j<q.length-1;j++){const sh=[1,.97,.9,.86,.94,1,.96][j]*(.93+((i*7)%5)*.015);M.quad('steel',P[j],q[j],q[j+1],P[j+1],0,0,1,1,[.86*sh,.88*sh,.87*sh])}P=q}
  for(let s=s0+.3;s<=s1;s+=4){const o=at(s),b=lat(o,sd,d+o.e+.1,-.3),u=(a,h)=>[b[0]+o.dx*a[0]-o.dz*sd*a[1],b[1]+h,b[2]+o.dz*a[0]+o.dx*sd*a[1]],c=[[-.06,-.05],[.06,-.05],[.06,.07],[-.06,.07]];for(let j=0;j<4;j++)M.quad('steel',u(c[j],0),u(c[(j+1)%4],0),u(c[(j+1)%4],1.08),u(c[j],1.08),0,0,1,1,[.74,.76,.75]);M.quad('steel',u(c[0],1.08),u(c[1],1.08),u(c[2],1.08),u(c[3],1.08),0,0,1,1,[.7,.72,.71]);
    const w=((s-s0)/4|0)%3===0;if(w)for(const f of[-1,1])M.quad('paint',u([-.05+f*.02,-.12],.86),u([.05+f*.02,-.12],.86),u([.05+f*.02,-.12],.97),u([-.05+f*.02,-.12],.97),0,0,1,1,sd<0?[1,.95,.85]:[1,.42,.05])}}
function bar(M,k,a,b,t,col){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],L=Math.hypot(dx,dy,dz)||1,up=Math.abs(dy/L)>.8;const u=up?[1,0,0]:[0,1,0];let v=[dy*u[2]-dz*u[1],dz*u[0]-dx*u[2],dx*u[1]-dy*u[0]];const l=Math.hypot(...v)||1;v=v.map(q=>q/l*t);let w=[(dy*v[2]-dz*v[1])/L,(dz*v[0]-dx*v[2])/L,(dx*v[1]-dy*v[0])/L];const c=[0,1,2,3,4].map(i=>{const g=i/5*6.283,x=Math.cos(g),y=Math.sin(g);return[v[0]*x+w[0]*y,v[1]*x+w[1]*y,v[2]*x+w[2]*y]}),q=(p,o)=>[p[0]+o[0],p[1]+o[1],p[2]+o[2]];for(let i=0;i<5;i++)M.quad(k,q(a,c[i]),q(b,c[i]),q(b,c[(i+1)%5]),q(a,c[(i+1)%5]),0,0,1,1,col)}
function pipe(M,s0,s1,sd,d,col){const n=Math.max(1,Math.round((s1-s0)/2));let P=null;for(let i=0;i<=n;i++){const o=at(s0+(s1-s0)*i/n),q=h=>lat(o,sd,d,h);bar(M,'steel',q(.1),q(.98),.035,col);if(P)for(const h of[.42,.68,.94]){bar(M,'steel',P(h),q(h),h>.9?.03:.022,col)}P=q}}
function street(M,I,k,s0,s1,r,dense){
  const hw=C.hw,cross=crossings().filter(s=>s>s0-4&&s<s1+4);
  for(const sd of[-1,1]){
    pavementEdge(M,s0,s1,sd,dense,cross);
    /* 谷側の波形ガードレール */
    let g0=null;for(let s=s0;s<=s1+.1;s+=5){const o=at(s),e=o.e,X=d=>groundY(o.x-o.dz*sd*d,o.z+o.dx*sd*d),x=o.x-o.dz*sd*(hw+e+.6),z=o.z+o.dx*sd*(hw+e+.6),on=!o.bridge&&!(V.osm&&V.osm.rail.length)&&s<s1-.1&&!rhNear(x,z,.8)&&o.y-X(hw+e+13)>2.2&&!blocked(x,z,.2);if(on&&g0===null)g0=s;if(!on&&g0!==null){const e1=Math.min(s,s1);if(e1-g0>9)guard(M,g0,e1,sd,hw+.62,r);g0=null}}}
  // Keep utility covers near the shoulder, clear of junctions and decks.
  // Their corners sample the local grade rather than floating on a plane.
  if(dense&&set.est)for(let s=s0+6+r()*12;s<s1-3;s+=26+r()*30){
    const o=at(s),w=hw+o.r;
    if(o.bridge||w<1.55||mGap(s,0,2)||cross.some(t=>Math.abs(s-t)<2.5))continue;
    const sd=r()<.5?-1:1,t=.32,d=w-.94;
    const a=at(s-t),b=at(s+t);
    M.quad('man',lat(a,sd,d-t,.011),lat(b,sd,d-t,.011),
            lat(b,sd,d+t,.011),lat(a,sd,d+t,.011),0,0,1,1,[.91,.91,.9]);
  }
}
const hash1=v=>{const s=Math.sin(v*12.9898)*43758.5453;return s-Math.floor(s)},blocked2=(x,z,m)=>{for(const B of V.bh.get(CK(x,z))||[])if(inPoly(B.p,x,z))return true;return false};
/* 地面の質感（芝・土・砂利） */
const gTex=(()=>{const mk=(f)=>{const c=cv(512),g=c.getContext('2d');f(g,rng(41));const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=aniso;return t};
  const wrap=(g,x,y,f)=>{for(const a of[0,-512,512])for(const b of[0,-512,512])if(x+a>-20&&x+a<532&&y+b>-20&&y+b<532){g.save();g.translate(x+a,y+b);f();g.restore()}};
  return{grass:mk((g,r)=>{g.fillStyle='#5a5a5a';g.fillRect(0,0,512,512);for(let i=0;i<9000;i++){const L=60+r()*150*(i/9000)+20,a=r()*6.28,l=6+r()*13,w=1+r()*1.5;wrap(g,r()*512,r()*512,()=>{g.rotate(a);g.fillStyle=`rgb(${L},${L},${L})`;g.beginPath();g.moveTo(-w,0);g.lineTo(0,-l);g.lineTo(w,0);g.fill()})}}),
   soil:mk((g,r)=>{g.fillStyle='#858585';g.fillRect(0,0,512,512);for(let i=0;i<30000;i++){const L=90+r()*90;g.fillStyle=`rgba(${L},${L},${L},.5)`;g.fillRect(r()*512,r()*512,1+r()*3,1+r()*3)}for(let i=0;i<1500;i++){const L=95+r()*125,q=1.5+r()*r()*8;wrap(g,r()*512,r()*512,()=>{g.fillStyle='rgba(20,20,20,.35)';g.beginPath();g.ellipse(1.5,2,q,q*.75,r()*3,0,7);g.fill();g.fillStyle=`rgb(${L},${L},${L})`;g.beginPath();g.ellipse(0,0,q,q*.75,r()*3,0,7);g.fill()})}})}})();
