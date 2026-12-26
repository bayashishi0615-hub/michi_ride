/* ===== 自転車と人 ===== */
const BASE={rear:[-.5,.34],front:[.49,.34],bb:[-.09,.275],saddle:[-.27,.985],seat:[-.225,.80],htop:[.31,.86],hbot:[.345,.72],bar:[.46,.94]};
const JERSEY={white:['#f4f5f2','#d8dde0','#1b2430'],tea:['#2f7d46','#c9dd5b','#17301f'],fuji:['#2562b8','#ffffff','#14233f'],mikan:['#f08a1d','#ffe1a6','#3b2413'],sakura:['#ee7f97','#ffffff','#40202c']};
const FRAME={white:'#eceff1',red:'#c4161c',green:'#0d4a3a',black:'#17191c'};
const lam=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.55,metalness:.05,...o});
function tube(a,b,r0,r1,mat,proj,sx=1){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),L=A.distanceTo(B),g=new THREE.CylinderGeometry(r1,r0,L,12,6);g.scale(sx,1,1);
  const m=new THREE.Mesh(g,mat);m.position.copy(A).lerp(B,.5);m.quaternion.setFromUnitVectors(UP,B.clone().sub(A).normalize());m.updateMatrix();
  if(proj){g.applyMatrix4(m.matrix);m.position.set(0,0,0);m.quaternion.identity();const p=g.attributes.position,u=g.attributes.uv,d=B.clone().sub(A),v=new THREE.Vector3;
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const t=v.clone().sub(A).dot(d)/d.lengthSq(),c=A.clone().addScaledVector(d,Math.min(.97,Math.max(.03,t)));u.setXY(i,...proj(mix(c.z,v.z,.62),mix(c.y,v.y,.62)))}}
  m.castShadow=true;return m}
function makeRider({jersey='white',frame='white',scan=null,ghost=false}){
  const root=new THREE.Group,bike=new THREE.Group,body=new THREE.Group,P={...BASE,...(scan?.pts||{})},J=JERSEY[jersey]||JERSEY.white;root.add(bike,body);
  const V=(k,x=0)=>[x,P[k][1],P[k][0]],lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
  let fm,proj=null;const blk=lam('#15171a'),met=lam('#b9bfc4',{metalness:.8,roughness:.3}),tire=lam('#1b1c1e',{roughness:.9});
  if(scan?.img){const t=new THREE.Texture(scan.img);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.needsUpdate=true;fm=lam('#ffffff',{map:t,roughness:.4});proj=(z,y)=>{const m=scan.m;return[(m[0]+z*m[2]+y*m[4])/scan.w,(m[1]+z*m[3]+y*m[5])/scan.h]}}else fm=lam(FRAME[frame]||FRAME.white,{roughness:.28,metalness:.15});
  const T=(a,b,r0,r1,m=fm,sx=1)=>bike.add(tube(a,b,r0,r1,m,m===fm?proj:null,sx));
  T(V('bb'),V('seat'),.021,.018);T(V('seat'),V('saddle'),.0145,.0145,blk);T(V('seat'),V('htop'),.017,.02);T(V('bb'),V('hbot'),.027,.026);T(V('hbot'),V('htop'),.025,.022);
  for(const s of[-1,1]){T(V('bb',.03*s),V('rear',.065*s),.012,.009);T(lerp(V('seat'),V('bb'),.06).with(0,.018*s),V('rear',.06*s),.008,.008);T(V('hbot',.03*s),V('front',.052*s),.016,.01)}
  const sad=new THREE.Mesh(new THREE.CapsuleGeometry(.05,.16,4,10),blk);sad.rotation.x=Math.PI/2;sad.scale.set(1.25,1,.45);sad.position.set(...V('saddle'));bike.add(sad);
  T(V('htop'),lerp(V('htop'),V('bar'),.55),.016,.016,blk);const bc=lerp(V('htop'),V('bar'),.55),hood=V('bar');T([-.2,bc[1],bc[2]],[.2,bc[1],bc[2]],.0135,.0135,blk);
  for(const s of[-1,1]){const c=new THREE.CatmullRomCurve3([[.2*s,bc[1],bc[2]],[.205*s,hood[1]-.01,hood[2]],[.208*s,hood[1]-.05,hood[2]+.055],[.212*s,hood[1]-.12,hood[2]+.02],[.215*s,hood[1]-.135,hood[2]-.08]].map(p=>new THREE.Vector3(...p)));bike.add(new THREE.Mesh(new THREE.TubeGeometry(c,18,.0145,8),blk));const h=new THREE.Mesh(new THREE.CapsuleGeometry(.018,.05,3,8),blk);h.position.set(.205*s,hood[1]+.02,hood[2]+.035);h.rotation.x=.9;bike.add(h)}
  const wheels=[],R=.335;for(const k of['rear','front']){const w=new THREE.Group,t=new THREE.Mesh(new THREE.TorusGeometry(R,.0145,8,48),tire),r=new THREE.Mesh(new THREE.TorusGeometry(R-.032,.017,6,48),lam('#26292d',{roughness:.35}));r.scale.z=.6;t.castShadow=true;w.add(t,r);
    const p=[];for(let i=0;i<22;i++){const a=i/22*6.283;p.push(0,0,(i%2?.025:-.025),Math.cos(a)*(R-.035),Math.sin(a)*(R-.035),0)}w.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(p,3)),new THREE.LineBasicMaterial({color:0xaeb4b8,transparent:true,opacity:.6})));
    w.rotation.y=Math.PI/2;const o=new THREE.Group;o.position.set(...V(k));o.add(w);bike.add(o);wheels.push(w)}
  const cr=new THREE.Group;cr.position.set(...V('bb'));bike.add(cr);const ring=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.006,32),blk);ring.rotation.z=Math.PI/2;ring.position.x=-.05;cr.add(ring);
  for(const s of[-1,1]){const a=tube([.075*s,0,0],[.085*s,s*.17,0],.013,.01,met);cr.add(a);const p=new THREE.Mesh(new THREE.BoxGeometry(.07,.014,.06),blk);p.position.set(.12*s,s*.17,0);cr.add(p)}
  /* 体 */
  const jc=cv(256),g=jc.getContext('2d');g.fillStyle=J[0];g.fillRect(0,0,256,256);g.fillStyle=J[1];g.fillRect(0,96,256,26);g.fillRect(0,132,256,8);g.fillStyle='rgba(0,0,0,.08)';for(let i=0;i<3;i++)g.fillRect(90+i*28,196,24,40);
  const jt=new THREE.CanvasTexture(jc);jt.colorSpace=THREE.SRGBColorSpace;const jm=lam('#fff',{map:jt,roughness:.8}),bib=lam(J[2],{roughness:.75}),skin=lam('#d9a17f',{roughness:.7}),sock=lam('#f3f3f0'),shoe=lam('#f7f7f7',{roughness:.3});
  const S=V('saddle'),hip=[0,S[1]+.085,S[2]+.0],L=Math.min(.6,Math.max(.46,Math.hypot(hood[2]-hip[2],hood[1]-hip[1])*.76)),an=Math.min(1.12,Math.max(.55,Math.atan2(hood[1]+.42-hip[1],hood[2]-hip[2]))),sh=[0,hip[1]+Math.sin(an)*L*.93,hip[2]+Math.cos(an)*L*.93];
  const prof=[[0,-.1],[.09,-.09],[.128,-.03],[.125,.05],[.115,.16],[.128,.3],[.15,.42],[.135,.5],[.075,.55],[0,.565]].map(p=>new THREE.Vector2(p[0],p[1]*L/.53)),to=new THREE.Mesh(new THREE.LatheGeometry(prof,24),jm);to.scale.set(1.28,1,.82);to.position.set(...hip);to.quaternion.setFromUnitVectors(UP,new THREE.Vector3(...sh).sub(new THREE.Vector3(...hip)).normalize());to.castShadow=true;body.add(to);
  const bt=new THREE.Mesh(new THREE.SphereGeometry(.14,18,14),bib);bt.scale.set(1.2,.9,1.1);bt.position.set(0,hip[1]-.005,hip[2]);bt.castShadow=true;body.add(bt);
  const hd=[0,sh[1]+.17,sh[2]+.13],head=new THREE.Mesh(new THREE.SphereGeometry(.098,18,14),skin);head.scale.set(.86,1.1,1);head.position.set(...hd);body.add(head,tube(sh,[0,hd[1]-.05,hd[2]-.02],.055,.05,skin));
  const he=new THREE.Mesh(new THREE.SphereGeometry(.125,20,12,0,6.3,0,1.75),lam(J[0],{roughness:.25}));he.scale.set(.9,1,1.2);he.position.set(0,hd[1]+.02,hd[2]-.01);he.rotation.x=.15;he.castShadow=true;body.add(he);for(const x of[-.045,0,.045]){const v=new THREE.Mesh(new THREE.CapsuleGeometry(.012,.13,3,6),blk);v.position.set(x,hd[1]+.122-Math.abs(x)*.3,hd[2]-.05);v.rotation.x=1.35;body.add(v)}
  const lm=(r0,r1,m)=>{const q=new THREE.Mesh(new THREE.LatheGeometry([[0,-.5],[r0*.8,-.49],[r0,-.42],[mix(r0,r1,.35)*1.1,-.12],[r1,.4],[r1*.8,.49],[0,.5]].map(p=>new THREE.Vector2(...p)),12),m);q.castShadow=true;body.add(q);return q};
  const A=new THREE.Vector3,Bv=new THREE.Vector3,K=new THREE.Vector3,D=new THREE.Vector3,Pp=new THREE.Vector3;
  const put=(m,a,b)=>{D.copy(b).sub(a);m.scale.y=D.length();m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(UP,D.normalize())};
  const ik=(a,b,l1,l2,pole,o)=>{D.copy(b).sub(a);const d=Math.min(l1+l2-.002,D.length());D.normalize();const x=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-x*x));Pp.copy(pole).addScaledVector(D,-pole.dot(D)).normalize();return o.copy(a).addScaledVector(D,x).addScaledVector(Pp,h)};
  const legs=[1,-1].map(s=>({s,th:lm(.083,.053,bib),ca:lm(.05,.033,skin),so:lm(.036,.034,sock),sh:lm(.043,.034,shoe)}));
  for(const s of[1,-1]){const a=new THREE.Vector3(.17*s,sh[1]-.02,sh[2]-.01),b=new THREE.Vector3(.205*s,hood[1]+.045,hood[2]+.02),k=ik(a,b,.29,.27,new THREE.Vector3(.5*s,-1,-.4),new THREE.Vector3);const u=lm(.054,.044,jm),f=lm(.04,.027,skin),h=new THREE.Mesh(new THREE.SphereGeometry(.036,10,8),blk);put(u,a,k);put(f,k,b);h.scale.z=1.4;h.position.copy(b);body.add(h)}
  const leg=Math.min(1.02,Math.hypot(hip[1]-P.bb[1]+.17,hip[2]-P.bb[0])*1.035-.05)/2,F=new THREE.Vector3(0,.15,1);let ang=0,wa=0;
  if(ghost)root.traverse(m=>{m.castShadow=false;if(m.material)m.material=new THREE.MeshBasicMaterial({color:0x7fd0ff,transparent:true,opacity:.3,depthWrite:false})});
  return{root,step(dt,v,cad,g,lean){ang+=cad/60*6.283*dt;wa+=v/.349*dt;cr.rotation.x=ang;for(const w of wheels)w.rotation.z=-wa;
    for(const l of legs){const s=l.s;A.set(.1*s,hip[1]-.01,hip[2]+.01);const py=P.bb[1]+Math.cos(ang)*.17*s,pz=P.bb[0]+Math.sin(ang)*.17*s;Bv.set(.12*s,py+.115,pz-.09);ik(A,Bv,leg,leg,F,K);put(l.th,A,K);const an2=Bv.clone(),mid=K.clone().lerp(Bv,.72);put(l.ca,K,an2);put(l.so,mid,an2);const heel=new THREE.Vector3(.12*s,py+.055,pz-.12),toe=new THREE.Vector3(.12*s,py+.03,pz+.11);put(l.sh,heel,toe)}
    const sw=Math.sin(ang)*Math.min(.05,Math.max(0,g)*.5)*(cad>0);bike.rotation.z=sw;body.rotation.z=-sw*.4;root.rotation.order='YXZ';root.rotation.z=lean}}}
