/* ===== 曲がらない側の道：国土地理院の道路中心線を1本ずつの道につなぎ直し、本線と同じ作りにする ===== */
const RF=w=>Math.min(5,Math.max(2.2,1.2+w*.45));
function inNet(x,z){const v=V;if(v.cgC!==C){v.cgC=C;v.cg=new Set;const st=Math.max(1,Math.round(30/(C.len/C.n)));for(let i=0;i<C.n;i+=st){const a=Math.floor(C.x[i]/60),b=Math.floor(C.z[i]/60);for(let p=-6;p<7;p++)for(let q=-6;q<7;q++)if(p*p+q*q<37)v.cg.add((a+p)+','+(b+q))}}return v.cg.has(Math.floor(x/60)+','+Math.floor(z/60))}
function nodeOf(p){const v=V,i=Math.floor(p[0]),j=Math.floor(p[1]);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const n of v.nd.get((i+a)+','+(j+b))||[])if(Math.hypot(n.x-p[0],n.z-p[1])<.8)return n;const n={x:p[0],z:p[1],y:null,L:[],E:[],k:null};put2(v.nd,i+','+j,n);return n}
/* 道路縁を少しずつ升目へ足す */
function edgeHash(){const v=V;if(v.eN<v.ed.length){for(const[k,l]of segHash(v.ed.slice(v.eN))){const o=v.eh.get(k);o?o.push(...l):v.eh.set(k,l)}v.eN=v.ed.length}return v.eh}
/* 別の道の幅の中か（同じ向きの道は除く） */
function cutAt(x,z,dx,dz,id,pad,cm,rm=0){const i=Math.floor(x/30),j=Math.floor(z/30);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const r of V.rh.get((i+a)+','+(j+b))||[]){if(r[7]===id||r[2]<rm||Math.abs(r[4]*dx+r[5]*dz)>cm)continue;const u=x-r[0],w=z-r[1];if(Math.abs(u*r[4]+w*r[5])<1.75&&Math.abs(-u*r[5]+w*r[4])<r[2]+pad)return true}return false}
async function netAdd(roads){const v=V,c0=C;if(!v.nd){v.nd=new Map;v.eh=new Map;v.eN=0;v.ch=new Map;v.nk=new Map;v.cid=0}
  const R=[];for(const r of roads){let ok=false;for(let i=0;i<r.p.length&&!ok;i++){ok=inNet(...r.p[i]);if(i&&!ok){const a=r.p[i-1],b=r.p[i],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/50);for(let j=1;j<n&&!ok;j++)ok=inNet(mix(a[0],b[0],j/n),mix(a[1],b[1],j/n))}}if(ok)R.push({p:r.p,w:r.w,l:[null,null],use:0})}
  /* 交差点（端点）で、いちばんまっすぐな相手とつなぐ */
  const T=new Set;for(const r of R){const n=r.p.length;r.n=[nodeOf(r.p[0]),nodeOf(r.p[n-1])];for(const e of[0,1]){const a=r.p[e?n-1:0];let b=r.p[e?n-2:1];const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;r.n[e].E.push({r,e,dx:(b[0]-a[0])/L,dz:(b[1]-a[1])/L});T.add(r.n[e])}}
  for(const n of T){const E=n.E,P=[];for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++)if(E[i].r!==E[j].r){const d=E[i].dx*E[j].dx+E[i].dz*E[j].dz,dw=Math.abs(E[i].r.w-E[j].r.w);if(E.length===2?d<-.1:d<-.8)P.push([d+dw*.03,E[i],E[j]])}P.sort((a,b)=>a[0]-b[0]);const u=new Set;for(const[,a,b]of P)if(!u.has(a)&&!u.has(b)){u.add(a);u.add(b);a.r.l[a.e]=b;b.r.l[b.e]=a}n.E=[]}
  const chains=[];for(const r0 of R){if(r0.use)continue;let r=r0,e=0,g=0;while(r.l[e]&&g++<4000){const q=r.l[e];if(q.r===r0)break;r=q.r;e=1-q.e}
    const pts=[],nds=[];let s=e;g=0;while(!r.use&&g++<4000){r.use=1;const l=s?[...r.p].reverse():r.p;l.forEach((p,i)=>{if(i||!pts.length)pts.push([p[0],p[1],r.w])});if(!nds.length)nds.push(r.n[s]);nds.push(r.n[1-s]);const q=r.l[1-s];if(!q)break;r=q.r;s=q.e}
    if(pts.length>1)chains.push({pts,nds})}
  let c=0;for(const ch of chains){if(++c%25===0){await brk();if(V!==v||C!==c0)return}chain(ch)}}
function chain({pts,nds}){const v=V,q=[];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(L/3.2));for(let j=q.length?1:0;j<=n;j++)q.push([mix(a[0],b[0],j/n),mix(a[1],b[1],j/n),j?b[2]:a[2]])}
  const n=q.length;if(n<2)return;const id=++v.cid,on=q.map(p=>inNet(p[0],p[1]));let X=Float64Array.from(q,p=>p[0]),Z=Float64Array.from(q,p=>p[1]),W0=Float64Array.from(q,p=>p[2]);
  const pin=(A,sg)=>{const B=gauss(A,sg);for(const e of[0,1]){const i=e?n-1:0,d=A[i]-B[i];for(let j=0;j<4&&j<n;j++)B[e?n-1-j:j]+=d*(1-j/4)}return B};if(n>4){X=pin(X,1);Z=pin(Z,1);W0=gauss(W0,1.5)}
  let tx,tz;const tan=()=>{tx=new Float64Array(n);tz=new Float64Array(n);for(let i=0;i<n;i++){const a=Math.max(0,i-1),b=Math.min(n-1,i+1),l=Math.hypot(X[b]-X[a],Z[b]-Z[a])||1;tx[i]=(X[b]-X[a])/l;tz[i]=(Z[b]-Z[a])/l}};tan();
  const D=new Float64Array(n).fill(1e9),K=new Int32Array(n);for(let i=0;i<n;i++)if(on[i]){const[d,I]=farIdx(X[i],Z[i]);D[i]=d;K[i]=Math.floor(C.s[I]/SEG)}
  /* 両側の道路縁に合わせて、実際の幅と中心にする */
  if(v.ed.length&&n>3){const eh=edgeHash(),c=new Float64Array(n).fill(NaN),w=new Float64Array(n).fill(NaN);let hit=0,all=0;for(let i=0;i<n;i++){if(D[i]>170)continue;all++;const x=X[i],z=Z[i],ax=tx[i],az=tz[i],lim=W0[i]*1.05+1.4,b=[lim,lim];near9(eh,x,z,s=>{const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],L=Math.hypot(dx,dz)||1;if(Math.abs(dx*ax+dz*az)/L<.8)return;const E=-az*dz-ax*dx;if(Math.abs(E)<1e-6)return;const px=s.a[0]-x,pz=s.a[1]-z,t=(px*dz-pz*dx)/E,u=(px*ax+pz*az)/E;if(u<-.02||u>1.02||Math.abs(t)<.4)return;const k=t<0?0:1;if(Math.abs(t)<b[k])b[k]=Math.abs(t)});if(b[0]<lim&&b[1]<lim){c[i]=(b[1]-b[0])/2;w[i]=b[0]+b[1];hit++}}
    if(hit>2&&hit>all*.3){const c1=gauss(med(fillNaN(c,0),5),1.6),w1=gauss(med(fillNaN(w,W0[0]),5),1.6);for(let i=0;i<n;i++){if(D[i]>190)continue;const f=Math.max(-2.5,Math.min(2.5,c1[i]));X[i]+=-tz[i]*f;Z[i]+=tx[i]*f;W0[i]=Math.max(Math.max(1.8,W0[i]*.55),Math.min(W0[i]<5.5?5.4:Math.max(4,W0[i]*1.7),w1[i]))}tan();v.sf=(v.sf||0)+1}}
  /* 高さ：交差点で段差が出ないように、端は共有の高さへ寄せる */
  let ys=Array.from(X,(x,i)=>D[i]<420?rawH(x,Z[i]):NaN);{let l=NaN;for(let i=0;i<n;i++)isNaN(ys[i])?ys[i]=l:l=ys[i];l=NaN;for(let i=n-1;i>=0;i--)isNaN(ys[i])?ys[i]=l:l=ys[i]}if(isNaN(ys[0]))return;if(n>3)ys=[...gauss(ys,Math.min(3,n/4))];
  const jn=nds.map(N=>{let b=1e9,j=0;for(let i=0;i<n;i++){const d=(X[i]-N.x)**2+(Z[i]-N.z)**2;if(d<b){b=d;j=i}}if(N.y===null)N.y=ys[j];return j}),dy=jn.map((j,a)=>nds[a].y-ys[j]);jn.forEach((j,a)=>{if(Math.abs(dy[a])>3)return;for(let i=Math.max(0,j-4);i<=Math.min(n-1,j+4);i++)ys[i]+=dy[a]*(1-Math.abs(i-j)/5)*(jn.some((g,b)=>b!==a&&Math.abs(g-i)<Math.abs(j-i))?0:1)});
  const P=[];let Ls=0;for(let i=0;i<n;i++){if(i)Ls+=Math.hypot(X[i]-X[i-1],Z[i]-Z[i-1]);const p=[X[i],Z[i],ys[i],W0[i],-tz[i],tx[i],id,Ls,99,0,D[i]];if(D[i]<330){nearest(X[i],Z[i]);const J=CR[2];if(J>=0){p[8]=CR[3]-C.rw[J];p[9]=Math.abs(tx[i]*C.tx[J]+tz[i]*C.tz[J]);p[11]=CR[1]}}P.push(p)}
  v.ch.set(id,P);
  /* 本線と重なる部分を除き、離れていく道だけを残す */
  const out=i=>D[i]<330&&P[i][8]>(P[i][9]>.93?1.2:0);for(let i=0;i<n;){if(!out(i)){i++;continue}let e=i;while(e+1<n&&out(e+1))e++;let a=i,b=e,mx=0;for(let j=a;j<=b;j++)mx=Math.max(mx,P[j][8]);const tA=a>0&&D[a-1]<330,tB=b<n-1&&D[b+1]<330;i=e+1;if((tA||tB)&&mx<4.5)continue;if(b<=a)continue;
    const lo=j=>P[j][8]>-Math.min(P[j][3]/2+.3,C.hw+.6);let g=0;if(tA)while(a>0&&g++<14&&D[a-1]<330&&P[a-1][8]<P[a][8]&&lo(a-1))a--;g=0;if(tB)while(b<n-1&&g++<14&&D[b+1]<330&&P[b+1][8]<P[b][8]&&lo(b+1))b++;
    const mouth=(j,s)=>{let o=j;while(o+s>=a&&o+s<=b&&Math.abs(o-j)<14&&P[o][8]<1.5)o+=s;let f=o;for(let t=0;t<2&&f+s>=a&&f+s<=b;t++)f+=s;const g=f===o?j:o,l=Math.hypot(P[f][0]-P[g][0],P[f][1]-P[g][1])||1;nearest(P[j][0],P[j][1]);const S=CR[2]>=0?C.s[CR[2]]:0;put2(v.mo,Math.floor(S/SEG),{x:P[g][0],z:P[g][1],dx:(P[f][0]-P[g][0])/l,dz:(P[f][1]-P[g][1])/l,w:P[f][3],s:S})};
    let run=null,k0=-1;for(let j=a;j<=b;j++){const p=P[j],nd=p[8];if(nd<22)p[2]=mix(p[11]-(nd<.3?.07:.02),p[2],smooth(0,22,nd));const gr=(P[Math.min(b,j+1)][2]-P[Math.max(a,j-1)][2])/(P[Math.min(b,j+1)][7]-P[Math.max(a,j-1)][7]||1);put2(v.rh,CK(p[0],p[1]),[p[0],p[1],p[3]/2,p[2],tx[j],tz[j],nd<22?0:gr,id]);if(!run||K[j]!==k0){if(run){run.push(p);put2(v.rs,k0,run)}run=[];k0=K[j]}run.push(p)}if(run&&run.length>1)put2(v.rs,k0,run);
    if(tA)mouth(a,1);if(tB)mouth(b,-1)}
  /* 脇道どうしの交差点 */
  jn.forEach((j,a)=>{const N=nds[a];if(D[j]>260)return;for(const s of[1,-1]){const o=j+s*2,f=j+s*5;if(o<0||o>=n)continue;const e=Math.max(0,Math.min(n-1,f)),A=e===o?j:o,l=Math.hypot(X[e]-X[A],Z[e]-Z[A])||1;N.L.push({x:X[o],z:Z[o],dx:(X[e]-X[A])/l,dz:(Z[e]-Z[A])/l,h:W0[o]/2,end:j<2||j>n-3})}if(N.k===null&&P[j][8]>W0[j]/2+4){N.k=K[j];put2(v.nk,N.k,N)}})}
/* 本線・脇道共通。交差する道路を除き、距離と角度で同じ道路を探す。 */
function wayAt(x,z,dx,dz){
  const H=V.osm?.wh;
  const r={L:0,R:0,dir:1,tags:null};
  if(!H)return r;
  const norm=Math.hypot(dx,dz)||1;
  let best=5.5;
  near9(H,x,z,s=>{
    const ux=s.b[0]-s.a[0],uz=s.b[1]-s.a[1],L=Math.hypot(ux,uz)||1;
    const c=(ux*dx+uz*dz)/(L*norm);
    if(Math.abs(c)<.86)return;
    const t=Math.max(0,Math.min(1,((x-s.a[0])*ux+(z-s.a[1])*uz)/(L*L)));
    const score=Math.hypot(s.a[0]+ux*t-x,s.a[1]+uz*t-z)+(1-Math.abs(c))*9;
    if(score>=best)return;
    best=score;r.dir=c>0?1:-1;r.tags=s.l.tags;
    r.L=c>0?s.l.lf:s.l.rt;r.R=c>0?s.l.rt:s.l.lf;
  });
  return r;
}
function netDraw(M,I,k,g,dense){const v=V,G=[.93,.93,.9];
  for(const q of v.rs.get(k)||[]){const widths=q.map(p=>roadLayout(p[3],p[10]>200?null:wayAt(p[0],p[1],p[5],-p[4])).width);
    const E=q.map((p,i)=>(f,o=0,h=.015)=>{const w=f*widths[i]/2+o;return[p[0]+p[4]*w,p[2]+h,p[1]+p[5]*w]});
    for(let i=1;i<q.length;i++){const p=q[i-1],o=q[i],a=E[i-1],b=E[i],L=p[7]/4,L1=o[7]/4;M.quad('road',a(1),a(-1),b(-1),b(1),0,L,widths[i-1]/4,L1,[1,1,1]);
      const mx=(p[0]+o[0])/2,mz=(p[1]+o[1])/2,dl=Math.hypot(o[0]-p[0],o[1]-p[1])||1,dx=(o[0]-p[0])/dl,dz=(o[1]-p[1])/dl,w=(widths[i-1]+widths[i])/2,nd=Math.min(p[8],o[8]),sh=p[9]>.95,far=p[10]>200,wy=far?null:wayAt(mx,mz,dx,dz),road=roadLayout(w,wy);
      if(w>=3.2&&!far)for(const f of[-1,1]){const e=f*(w/2-.2),x=mx-dz*e,z=mz+dx*e;if(nd<30){if(sh){nearest(x,z);if(CR[2]>=0&&CR[3]-C.rw[CR[2]]<.2)continue}else if(nd<RF(w)-.4)continue}
          if(cutAt(x,z,dx,dz,p[6],.7+Math.min(w,6)*.3,.9))continue;const l=(F,c,d,h,m,u,vv,c0)=>M.quad(F,a(f,f*c,h),a(f,f*d,m),b(f,f*d,m),b(f,f*c,h),0,L*u,vv,L1*u,c0);
          l('paint',-.32,-.18,.028,.028,1,1,[.86,.86,.83]);const sw=f<0?wy.L:wy.R;
          if(sw){l('curb',0,.04,.015,.17,6,.5,[.95,.95,.94]);l('curb',.04,.2,.17,.175,6,.8,[1,1,1]);l('wasp',.2,1.9,.17,.18,1,.5,[.62,.62,.63]);l('curb',1.9,1.95,.18,-.2,6,.6,[.8,.8,.78])}else if(dense&&p[10]<130)l('gut',-.02,.36,.02,.01,1,1,[.93,.93,.9])}
      if(road.lanes>1&&!far&&nd>16.5&&Math.floor(p[7]/5)%2===0&&!cutAt(mx,mz,dx,dz,p[6],1.4,.8,1.8)){
        for(let j=1;j<road.lanes;j++){
          const f=2*j/road.lanes-1;
          M.quad('paint',a(f,-.07,.028),a(f,.07,.028),b(f,.07,.028),b(f,-.07,.028),0,0,1,1,G);
        }
      }
    }
  }
  /* 角の丸みと停止線 */
  const Y=(x,z)=>sideAt(x,z)<2.2?SY[1]+.022:groundY(x,z)+.13;
  for(const N of v.nk.get(k)||[]){const L=[];for(const l of N.L)if(!L.some(o=>o.dx*l.dx+o.dz*l.dz>.95))L.push({...l,h:roadLayout(2*l.h,wayAt(l.x,l.z,l.dx,l.dz)).width/2,a:Math.atan2(l.dz,l.dx)});if(L.length<3)continue;L.sort((a,b)=>a.a-b.a);const H=Math.max(...L.map(l=>l.h));
    L.forEach((a,i)=>{const b=L[(i+1)%L.length],th=(b.a-a.a+6.2832)%6.2832;if(th<.4||th>2.75)return;const p=[a.x-a.dz*a.h,a.z+a.dx*a.h],q=[b.x+b.dz*b.h,b.z-b.dx*b.h],d=a.dx*b.dz-a.dz*b.dx,t=((q[0]-p[0])*b.dz-(q[1]-p[1])*b.dx)/d,K=[p[0]+a.dx*t,p[1]+a.dz*t];if(Math.hypot(K[0]-N.x,K[1]-N.z)>16)return;const R=1+Math.min(a.h,b.h,3)*.6,c=[K[0],0,K[1]],A=[K[0]+a.dx*R,0,K[1]+a.dz*R],B=[K[0]+b.dx*R,0,K[1]+b.dz*R],o=[c[0]-(a.dx+b.dx)*.1,0,c[2]-(a.dz+b.dz)*.1],S=[];for(let j=0;j<=7;j++){const s=bez(A,c,B,j/7);s[1]=Y(s[0],s[2]);S.push(s)}o[1]=Y(o[0],o[2]);
      const F=S.map((s,j)=>{const u=S[Math.max(0,j-1)],w=S[Math.min(7,j+1)],l=Math.hypot(w[0]-u[0],w[2]-u[2])||1,x=-(w[2]-u[2])/l,z=(w[0]-u[0])/l,g=(c[0]-s[0])*x+(c[2]-s[2])*z>0?1:-1;return e=>[s[0]+x*g*e,s[1]+.02,s[2]+z*g*e]});for(let j=1;j<8;j++){M.tri('road',o,S[j-1],S[j],[0,0],[.3,0],[0,.3],[1,1,1]);if(a.h>1.55&&b.h>1.55)M.quad('paint',F[j-1](.18),F[j](.18),F[j](.32),F[j-1](.32),0,0,1,1,[.86,.86,.83])}});
    for(const l of L)if(l.end&&l.h>=1.7&&l.h<H+.2){const st=v.osm?.stop.some(q=>Math.hypot(q.x-N.x,q.z-N.z)<14);if(!st&&!set.est)continue;const T=L.filter(o=>o!==l).reduce((m,o)=>Math.max(m,Math.abs(o.dx*l.dx+o.dz*l.dz)<.7?o.h:0),0);if(!T)continue;const A=T+1.3-((l.x-N.x)*l.dx+(l.z-N.z)*l.dz),road=roadLayout(2*l.h,wayAt(l.x,l.z,l.dx,l.dz)),H=road.width/2,of=H*road.split/road.lanes,cw=H-of-.35,P=(a,b)=>{const x=l.x+l.dx*a-l.dz*b,z=l.z+l.dz*a+l.dx*b;return[x,Y(x,z)+.012,z]};/* 出てくる車の左側 */if(road.flow>0)continue;
      M.quad('paint',P(A,of-cw),P(A,of+cw),P(A+.4,of+cw),P(A+.4,of-cw),0,0,1,1,G)}}
  /* 脇道の電柱と電線 */
  if(set.est){const w=[],seen=new Set;for(const q of v.rs.get(k)||[])for(let i=1;i<q.length;i++){const id=q[i][6];if(q[i][10]>150||q[i][3]<3)continue;const n=Math.floor((q[i][7]-12)/33);if(n<0||n===Math.floor((q[i-1][7]-12)/33)||seen.has(id+'/'+n))continue;seen.add(id+'/'+n);const a=poleN(id,n),b=poleN(id,n+1);if(!a)continue;I.pole.push([a[0],a[1]-.2,a[2],.92,Math.atan2(a[3],a[4])]);if(b)for(const[o,h]of[[-.8,8.5],[0,8.5],[.8,8.5],[0,6.3]]){let Q=null;for(let t=0;t<=5;t++){const f=t/5,p=[mix(a[0]-a[4]*o,b[0]-b[4]*o,f),mix(a[1],b[1],f)+h-3*f*(1-f),mix(a[2]+a[3]*o,b[2]+b[3]*o,f)];if(Q)w.push(...Q,...p);Q=p}}}
    if(w.length){const e=new THREE.BufferGeometry;e.setAttribute('position',new THREE.Float32BufferAttribute(w,3));g.add(new THREE.LineSegments(e,M_wire))}}}
function poleN(id,n){const P=V.ch.get(id),L=n*33+12;if(!P||P[P.length-1][7]<L)return null;let i=1;while(P[i][7]<L)i++;const p=P[i],sd=hash1(id)<.5?-1:1,d=sd*(roadLayout(p[3],wayAt(p[0],p[1],p[5],-p[4])).width/2+.8),x=p[0]+p[4]*d,z=p[1]+p[5]*d;if(p[10]>190||p[8]<6||builtNear(x,z,40)<2||blocked(x,z,.2))return null;nearest(x,z);if(CR[2]>=0&&CR[3]-C.rw[CR[2]]<2.5)return null;return[x,groundY(x,z),z,p[5],-p[4]]}
