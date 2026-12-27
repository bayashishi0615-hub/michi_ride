/* ===== 区画線と交差点 ===== */
/* 点をコース上の距離に直す。side: -1=左, 1=右 */
function projS(x,z){nearest(x,z);const I=CR[2];if(I<0)return null;const t=(x-C.x[I])*C.tx[I]+(z-C.z[I])*C.tz[I],l=-(x-C.x[I])*C.tz[I]+(z-C.z[I])*C.tx[I];return{s:Math.max(0,Math.min(C.len,C.s[I]+t)),side:l<0?-1:1,I}}
/* そのコースにある交差の口を、位置と向きつきで整理する */
function mouths(){if(V.mj&&V.mjn===V.moN()&&V.mjOSM===V.osm)return V.mj;const L=[];for(const l of V.mo.values())for(const m of l){let x=m.x,z=m.z,n=0;while(nearest(x,z)[2]>=0&&CR[3]>C.rw[CR[2]]&&n++<30){x-=m.dx*.3;z-=m.dz*.3}n=0;while(nearest(x,z)[2]>=0&&CR[3]<C.rw[CR[2]]&&n++<40){x+=m.dx*.3;z+=m.dz*.3}const p=projS(x,z);if(!p||p.s<8||p.s>C.len-4)continue;const sn=Math.abs(-m.dx*C.tz[p.I]+m.dz*C.tx[p.I]);if(sn<.1||!leads(m,x,z))continue;{const road=roadLayout(m.w,wayAt(m.x,m.z,m.dx,m.dz)),w=road.width;L.push({...m,x,z,s:p.s,side:p.side,sn,sh:sn<.3,w,road,R:Math.min(5,Math.max(2.2,1.2+w*.45)),I:p.I})}}
  L.sort((a,b)=>a.s-b.s);V.mj=L.filter((m,i)=>!L.some((q,j)=>j<i&&q.side===m.side&&Math.abs(q.s-m.s)<Math.max(3,(q.w+m.w)/3)));V.mjn=V.moN();V.mjOSM=V.osm;return V.mj}
/* 本線の切れ端ではなく、ちゃんと外へ続いている道か */
function leads(m,x,z){const i=Math.floor(x/30),j=Math.floor(z/30);for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)for(const r of V.rh.get((i+a)+','+(j+c))||[]){const u=(r[0]-x)*m.dx+(r[1]-z)*m.dz,d=Math.hypot(r[0]-x,r[1]-z);if(d>10&&d<24&&u>d*.6){nearest(r[0],r[1]);if(CR[2]<0||CR[3]-C.rw[CR[2]]>6)return true}}return false}
const mGap=(s,side,pad)=>{for(const m of V.mj||[])if((side===0||m.side===side&&!m.sh)&&Math.abs(m.s-s)<Math.min(12,m.w/2/m.sn)+pad)return m;return null};
const WHT=[.93,.93,.9],YEL=[.95,.6,.05];
const bez=(a,c,b,t)=>a.map((v,i)=>(1-t)*(1-t)*v+2*t*(1-t)*c[i]+t*t*b[i]);
/* 矢印の絵 */
const arrT=new Map;function arrowMat(k){if(!arrT.has(k)){const c=cv(128,384),g=c.getContext('2d'),r=rng(k.length+7);g.fillStyle=g.strokeStyle='#f2f1ea';g.lineCap='butt';const has=t=>k.includes(t),th=has('through')||k==='none'||k==='',lf=has('left'),rt=has('right');if(th){g.fillRect(56,120,16,250);g.beginPath();g.moveTo(64,14);g.lineTo(100,130);g.lineTo(28,130);g.fill()}else g.fillRect(56,210,16,160);
    for(const[on,s]of[[lf,-1],[rt,1]])if(on){const y=th?236:190;g.lineWidth=th?20:24;g.beginPath();g.moveTo(64,y+70);g.quadraticCurveTo(64,y,64+s*26,y);g.stroke();g.beginPath();g.moveTo(64+s*62,y);g.lineTo(64+s*22,y-42);g.lineTo(64+s*22,y+42);g.fill()}
    g.globalCompositeOperation='destination-out';for(let i=0;i<700;i++){g.fillStyle=`rgba(0,0,0,${r()*.55})`;g.fillRect(r()*128,r()*384,1+r()*3,1+r()*3)}arrT.set(k,new THREE.MeshLambertMaterial({map:tex(c),transparent:true,depthWrite:false,...PO(-5)}))}return arrT.get(k)}
const crossings=()=>(V.osm?.cross||[]).map(q=>q.s);
// Coordinates increase towards the right side of the road, facing the route.
// In left-hand traffic, the approaching side depends on direction and lane split.
function approach(road,dir,w){
  if(road.flow&&dir!==road.flow)return null;
  if(!road.split)return[-w,w];
  const cut=(2*road.split/road.lanes-1)*w;
  return dir>0?[-w,cut-.1]:[cut+.1,w];
}
// Keep paint inside the curb channel. Follow variable width, grade and
// heading on both edges of the stripe instead of painting a rigid rectangle.
const paintMargin=(p,sd)=>(sd<0?p.L:p.R) ? .47 : .28;
function stopLine(M,s,e){
  if(s<.5||s>C.len-.5||mGap(s,0,-.4))return;
  const a=at(s),b=at(s+e*.45);
  const bounds=p=>{
    const hw=C.hw+p.r,limits=approach(p.road,-e,hw);
    if(!limits)return null;
    return [Math.max(-hw+paintMargin(p,-1),limits[0]),Math.min(hw-paintMargin(p,1),limits[1])];
  };
  const A=bounds(a),B=bounds(b);
  if(!A||!B)return;
  M.quad('paint',lat(a,1,A[0],.016),lat(b,1,B[0],.016),lat(b,1,B[1],.016),lat(a,1,A[1],.016),0,0,1,1,WHT);
}
function zebra(M,s){
  if(s<1.6||s>C.len-1.6)return;
  const P=[at(s-1.6),at(s),at(s+1.6)];
  const half=Math.min(...P.map(p=>C.hw+p.r-((p.L||p.R) ? .5 : .33)));
  const n=Math.max(1,Math.floor((half*2+.45)/.9));
  for(let j=0;j<n;j++){
    const d=(j-(n-1)*.5)*.9;
    for(let k=1;k<P.length;k++){
      const a=P[k-1],b=P[k];
      M.quad('paint',lat(a,1,d-.225,.016),lat(b,1,d-.225,.016),lat(b,1,d+.225,.016),lat(a,1,d+.225,.016),0,0,1,1,WHT);
    }
  }
  // For a pair of crossings flanking a junction, stop on the outer sides.
  for(const e of[-1,1]){
    if(crossings().some(c=>(c-s)*e>0&&(c-s)*e<32&&mGap((s+c)*.5,0,3)))continue;
    stopLine(M,s+e*3.8,e);
  }
}
/* 車道の線 */
function lines(M,k,s0,s1){for(const m of mouths()){m.cw=null;for(const q of V.osm?.sx||[]){const a=(q.x-m.x)*m.dx+(q.z-m.z)*m.dz,b=-(q.x-m.x)*m.dz+(q.z-m.z)*m.dx;if(a>.3&&a<13&&Math.abs(b)<m.w/2+2){m.cw=Math.max(2.2,a);break}}}const X=crossings(),nx=(s,d)=>X.some(c=>Math.abs(c-s)<d),sg=s=>(V.osm?.sig||[]).some(q=>Math.abs(q.s-s)<34),st=2.5;
  const ln=(a,b,d,w,c)=>{const p=at(a),q=at(b);M.quad('paint',lat(p,1,d(p)-w,.012),lat(q,1,d(q)-w,.012),lat(q,1,d(q)+w,.012),lat(p,1,d(p)+w,.012),0,0,1,1,c)};
  for(let i=Math.ceil(s0/st-1e-6);i*st<s1-.01;i++){const s=i*st,e=Math.min(C.len,s+st),mid=s+st/2,o=at(mid),w=C.hw+o.r;if(w>1.72)for(const sd of[-1,1]){const g=mGap(mid,sd,.2);if(nx(mid,2.6)||(!g&&(V.mj||[]).some(m=>m.side===sd&&!m.sh&&m.w>=3.4&&Math.abs(m.s-mid)<m.w/2/m.sn+m.R-1)))continue;{const h=sd*(w+.15);if(cutAt(o.x-o.dz*h,o.z+o.dx*h,o.dx,o.dz,-1,-.25,.985))if(!g)continue}const D=p=>sd*(C.hw+p.r-paintMargin(p,sd));if(!g)ln(s,e,D,.075,WHT);else if(g.w<4.4&&!g.cw)for(let t=0;t<2;t++)ln(s+t*1.25,s+t*1.25+.6,D,.075,WHT)}
    const {lanes,split}=o.road;
    if(lanes<2||w*2<lanes*2.15)continue;
    const gap=mGap(mid,0,1.5);
    if((gap&&gap.w>=4)||nx(mid,4.4))continue;
    const solid=sg(mid)||X.some(c=>Math.abs(c-mid)<26);
    for(let j=1;j<lanes;j++){
      const restricted=j===split&&o.road.noPass;
      if(!restricted&&!solid&&!(j===split&&lanes>2)&&i%4>=2)continue;
      ln(s,e,p=>(2*j/lanes-1)*(C.hw+p.r),.075,restricted?YEL:WHT);
    }
  }
}
function junctions(M,I,k,s0,s1,g){const hw=C.hw,O2=V.osm,inS=s=>s>=s0&&s<s1,W1=[1,1,1];
  for(const m of mouths()){if(!inS(m.s))continue;const o=at(m.s),w=hw+o.r,hh=m.w/2,nxx=-m.dz,nzz=m.dx,Y=(x,z)=>{const y=groundY(x,z);return sideAt(x,z)<.6?SY[1]+.03:y+.13};
    const P=(a,b,h=.012)=>{const X=m.x+m.dx*a+nxx*b,Z=m.z+m.dz*a+nzz*b;return[X,Y(X,Z)+h,Z]};
    const a9=Math.min(16,hh*Math.sqrt(Math.max(0,1-m.sn*m.sn))/m.sn);
    if(!m.sh){/* 口の舗装：本線の縁から脇道まで、すき間なく敷く */
    {const Tn=C.tx[m.I]*nxx+C.tz[m.I]*nzz,Td=C.tx[m.I]*m.dx+C.tz[m.I]*m.dz,N=6,G=[];for(let i=0;i<=N;i++){const b=(i/N*2-1)*hh,a=Math.max(-7,Math.min(7,Math.abs(Tn)>.05?b/Tn*Td:0))-.12,e=Math.max(4,a+.3),c=[];for(let j=0;j<=5;j++){const u=j/5,q=P(mix(a,e,u),b,-.008);if(j<2){nearest(q[0],q[2]);q[1]=mix(CR[1]-.006,q[1],j?.45:0)}c.push(q)}G.push(c)}for(let i=0;i<N;i++)for(let j=0;j<5;j++)M.quad('road',G[i][j],G[i+1][j],G[i+1][j+1],G[i][j+1],i*.12,j*.1,i*.12+.12,j*.1+.1,W1)}
    /* 角の丸み（隅切り） */
    const R=m.R;for(const e of[-1,1]){const sc=m.s+e*hh/m.sn;if(sc-R*1.2<0||sc+R*1.2>C.len)continue;const oc=at(sc),c=lat(oc,m.side,hw+oc.r-.03,-.012),ot=at(sc+e*R),t1=lat(ot,m.side,hw+ot.r-.03,-.012),q=[c[0]+m.dx*R,0,c[2]+m.dz*R];q[1]=Y(q[0],q[2])-.012;const A=[];for(let i=0;i<=9;i++)A.push(bez(t1,c,q,i/9));const F=A.map((p,i)=>{const a=A[Math.max(0,i-1)],b=A[Math.min(9,i+1)],L=Math.hypot(b[0]-a[0],b[2]-a[2])||1,ix=-(b[2]-a[2])/L,iz=(b[0]-a[0])/L,g=(c[0]-A[4][0])*ix+(c[2]-A[4][2])*iz>0?1:-1;return d=>[p[0]+ix*g*d,p[1]+.02,p[2]+iz*g*d]});for(let i=1;i<=9;i++){M.tri('road',c,A[i-1],A[i],[0,0],[.4,0],[0,.4],W1);if(w>1.72&&m.w>=3.4)M.quad('paint',F[i-1](.2),F[i](.2),F[i](.35),F[i-1](.35),0,0,1,1,WHT)}}
    }/* 脇道側：停止線・止まれ・横断歩道・中央線 */
    const off=hh*m.road.split/m.road.lanes,cw=(hh-off)*.84,sig=O2?.sig.some(q=>Math.abs(q.s-m.s)<m.w/2+16),stop=O2?.stop.some(q=>Math.hypot(q.x-m.x,q.z-m.z)<18),minor=m.w<=hw*2+o.r*2+.6;let a0=1.1+a9;
    if(m.cw!=null){for(let d=-hh+.25;d<hh-.3;d+=.9)M.quad('paint',P(m.cw-1.5,d),P(m.cw-1.5,d+.45),P(m.cw+1.5,d+.45),P(m.cw+1.5,d),0,0,1,1,WHT);a0=Math.max(a0,m.cw+3)}
    if(m.road.flow<=0&&m.w>=2.8&&(sig||stop||m.cw!=null||(set.est&&minor&&w>2.3))){M.quad('paint',P(a0,off-cw),P(a0,off+cw),P(a0+.45,off+cw),P(a0+.45,off-cw),0,0,1,1,WHT);if(!sig&&(stop||set.est&&w>2.3)&&m.w>3.2){const t=Math.min(.85,cw*.85);M.quad('tom',P(a0+1,off+t),P(a0+1,off-t),P(a0+4.4,off-t),P(a0+4.4,off+t),1,1,0,0,W1)}}
    for(let j=1;j<m.road.lanes;j++){
      const d=(2*j/m.road.lanes-1)*hh;
      M.quad('paint',P(a0,d-.075),P(a0,d+.075),P(a0+14,d+.075),P(a0+14,d-.075),0,0,1,1,j===m.road.split&&m.road.noPass?YEL:WHT);
    }
    if(stop&&m.road.flow<=0){const s=P(a0,-(hh+.5),0),q=[s[0],s[1]-.3,s[2]];if(nearest(s[0],s[2])[0]>hw+.4&&!blocked2(s[0],s[2])){bar(M,'steel',q,[s[0],s[1]+2.75,s[2]],.032,[.82,.83,.83]);const t=.42,a=(u,h)=>[s[0]+nxx*u+m.dx*.05,s[1]+h,s[2]+nzz*u+m.dz*.05];M.quad('sign',a(t,1.95),a(-t,1.95),a(-t,2.79),a(t,2.79),0,0,1,1,W1)}}}
  for(const s of crossings())if(inS(s))zebra(M,s);
  /* 信号の手前の停止線（横断歩道が無いとき） */
  for(const q of O2?.sig||[]){if(!inS(q.s))continue;const X=crossings();if(X.some(c=>Math.abs(c-q.s)<5))continue;const mw=Math.max(4,...mouths().filter(m=>Math.abs(m.s-q.s)<20).map(m=>m.w));for(const e of[-1,1]){const s=q.s+e*(mw/2+3.5);if(s<2||s>C.len-2||X.some(c=>Math.abs(c-s)<9))continue;stopLine(M,s,e)}}
  /* 車線ごとの矢印 */
  for(const t of O2?.turn||[])for(const d of[9,30]){const s=t.dir>0?t.s1-d:t.s0+d;if(!inS(s)||s<Math.max(2.5,t.s0)||s>Math.min(C.len-2.5,t.s1)||mGap(s,0,2)||crossings().some(c=>Math.abs(c-s)<6.5))continue;const o=at(s),w=hw+o.r,n=t.L.length,limits=approach(o.road,t.dir,w);
    if(!limits||n>o.road.lanes||!o.road.split&&!o.road.flow)continue;
    const lw=(limits[1]-limits[0])/n;if(lw<1.9)continue;
    t.L.forEach((l,i)=>{if(!l||l==='none')return;const c=t.dir>0?limits[0]+(i+.5)*lw:limits[1]-(i+.5)*lw,e=t.dir,q=(a,b)=>{const p=lat(at(s+a*e),1,c+b*e,.018);return p},G0=new THREE.BufferGeometry,v=[q(-2.5,-.62),q(-2.5,.62),q(2.5,.62),q(2.5,-.62)];G0.setAttribute('position',new THREE.Float32BufferAttribute([...v[0],...v[1],...v[2],...v[0],...v[2],...v[3]],3));G0.setAttribute('normal',new THREE.Float32BufferAttribute(Array(6).fill([0,1,0]).flat(),3));G0.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));const h=new THREE.Mesh(G0,arrowMat(l));h.receiveShadow=true;g.add(h)})}
  /* 国道・県道の番号標識 */
  for(const r of O2?.ref||[]){if(!inS(r.s))continue;const o=at(r.s),p=lat(o,-1,hw+o.e+.75,0),y=groundY(p[0],p[2]);bar(M,'steel',[p[0],y-.2,p[2]],[p[0],y+3,p[2]],.035,[.8,.81,.8]);const h=new THREE.Mesh(geo('refp',()=>new THREE.PlaneGeometry(.78,.7)),refMat(r.nat,r.n));h.position.set(p[0]-o.dx*.05,y+2.6,p[2]-o.dz*.05);h.rotation.y=Math.atan2(-o.dx,-o.dz);h.castShadow=true;g.add(h)}}
const refM=new Map;function refMat(nat,n){const k=nat+n;if(!refM.has(k)){const c=cv(256,230),g=c.getContext('2d');g.beginPath();if(nat){g.moveTo(20,30);g.quadraticCurveTo(128,4,236,30);g.quadraticCurveTo(240,120,128,222);g.quadraticCurveTo(16,120,20,30)}else for(let i=0;i<6;i++){const a=i/6*6.283;g.lineTo(128+Math.cos(a)*122,115+Math.sin(a)*108)}g.closePath();g.fillStyle='#0b4da2';g.fill();g.lineWidth=8;g.strokeStyle='#fff';g.stroke();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font="900 34px 'Zen Kaku Gothic New',sans-serif";g.fillText(nat?'国道':'県道',128,64);g.font="700 92px 'Barlow Condensed',sans-serif";g.fillText(n,128,128);refM.set(k,new THREE.MeshLambertMaterial({map:tex(c),alphaTest:.4,side:THREE.DoubleSide}))}return refM.get(k)}
