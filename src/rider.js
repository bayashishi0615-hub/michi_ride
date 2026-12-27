/* ===== 人と自転車 ===== */
const BASE={rear:[-.5,.34],front:[.49,.34],bb:[-.09,.275],saddle:[-.27,.985],seat:[-.225,.80],htop:[.31,.86],hbot:[.345,.72],bar:[.46,.94]};
const JERSEY={white:['#eef0ee','#b9c2c8','#14181f'],tea:['#2f7d46','#c9dd5b','#12241a'],fuji:['#2562b8','#ffffff','#101c33'],mikan:['#f08a1d','#ffe1a6','#2a190e'],sakura:['#ee7f97','#ffffff','#2e1720']};
const FRAME={white:'#eceff1',red:'#b3121a',green:'#0d4a3a',black:'#17191c'};
const std=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:.55,metalness:.05,...o});
const GEO=new Map,geo=(k,f)=>{if(!GEO.has(k))GEO.set(k,f());return GEO.get(k)};
const FPV={value:0};
const V3=(...a)=>new THREE.Vector3(...a);
/* 服と肌を、縫い目までくっきり塗り分ける */
function skinCloth(mode,J,skin='#c2906f',wr=[0,0,0]){const m=std('#fff',{roughness:.78,metalness:0}),U={j0:{value:new THREE.Color(J[0])},j1:{value:new THREE.Color(J[1])},j2:{value:new THREE.Color(J[2])},fp:FPV,wr:{value:V3(...wr)},sk:{value:new THREE.Color(skin)}};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader='uniform float fp;uniform vec3 wr;attribute vec4 tp;varying vec4 vT;varying vec3 vO;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvT=tp;vO=position;'+(mode===0?'if(fp>.5)transformed.z+=min(0.,transformed.z-wr.z)*(1.-skinWeight.y);':''));
    const pat=[`float sp=vT.x,ar=vT.y,nk=vT.z,bk=vT.w,x=abs(vO.x);col=j0;
      if(sp>.60&&sp<.70)col=j1;if(sp>.725&&sp<.742)col=j1;if(sp>.56&&sp<.577)col=j1;
      float side=smoothstep(.098,.101,x)*step(sp,.52)*step(ar,.02);col=mix(col,j2,side*.88);
      if(bk>.03&&sp>.07&&sp<.315){float l=min(abs(x-.045),abs(sp-.31)*.5);col*=mix(.62,1.,smoothstep(.0,.0022,l));col*=mix(1.,.93,step(.31,sp+.02));}
      if(bk<-.02&&vO.x*vO.x<.00002)col=vec3(.12);
      if(sp<.055){col=j1;}if(sp<.04){col=j2;}
      if(ar>.165)col=j1;if(ar>.185){col=sk;S=1.;}
      if(nk>.05&&ar<.02)col=j1;if(nk>.078&&ar<.02){col=sk;S=1.;}
      if(S>.5)col*=mix(1.,.86,smoothstep(.24,.29,ar)*(1.-smoothstep(.29,.34,ar)));`,
      `float y=vT.x;col=j2;if(y>.655)col=j1;if(y>.70){col=sk;S=1.;col*=1.-.12*smoothstep(.9,1.,y);}col=mix(col,j1,step(abs(vO.z+.012),.0016)*step(y,.655)*step(.02,abs(vO.x)));`,
      `float y=vT.x;col=sk;S=1.;col*=1.-.12*(1.-smoothstep(.0,.12,y));if(y>.60){col=vec3(.93);S=0.;if(y<.64)col=vec3(.86);if(y>.665&&y<.70)col=j0;col*=.94+.06*step(.5,fract(y*46.));}`][mode];
    s.fragmentShader='varying vec4 vT;varying vec3 vO;uniform vec3 j0,j1,j2,sk;uniform float fp;float S;'+NOISE+'\nfloat fold(vec3 p){return ns(p.xy*vec2(26.,15.)+p.z*19.)*.6+ns(p.zy*vec2(34.,21.)+p.x*13.)*.4;}\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>\n{vec3 col;S=0.;${mode===0?'if(fp>.5&&vT.y<.045)discard;':''}${pat}\n if(S<.5)col*=.985+.03*(ns(vO.xy*420.+vO.z*390.)-.5);else col*=.95+.1*ns(vO.xy*70.+vO.z*50.);diffuseColor.rgb=col;}`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.52,S);')
      .replace('#include <normal_fragment_maps>',`{float e=.004,a=mix(${mode?'.10':'.24'},.02,S),f0=fold(vO);vec3 g=vec3(fold(vO+vec3(e,0,0))-f0,fold(vO+vec3(0,e,0))-f0,fold(vO+vec3(0,0,e))-f0)/e*.01;normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*a*4.);}`)};m.customProgramCacheKey=()=>'sc'+mode;return m}
const gear=(T,th,hole=0,arms=0)=>{const r=T*.00202,s=new THREE.Shape;for(let i=0;i<T;i++){const a=i/T*6.2832,d=6.2832/T;for(const[t,q]of[[0,r-.003],[.28,r-.003],[.42,r+.0032],[.58,r+.0032],[.72,r-.003]]){const x=Math.cos(a+d*t)*q,y=Math.sin(a+d*t)*q;i||t?s.lineTo(x,y):s.moveTo(x,y)}}if(hole){const h=new THREE.Path;h.absarc(0,0,r*hole,0,6.2832,true);s.holes.push(h)}
  return new THREE.ExtrudeGeometry(s,{depth:th,bevelEnabled:false,curveSegments:24}).rotateY(Math.PI/2)};
const rod=(a,b,r0,r1=r0,n=10,sx=1)=>{const A=V3(...a),B=V3(...b),g=new THREE.CylinderGeometry(r1,r0,A.distanceTo(B),n,1);if(sx!==1)g.scale(sx,1,1);const m=new THREE.Matrix4().compose(A.clone().lerp(B,.5),new THREE.Quaternion().setFromUnitVectors(UP,B.sub(A).normalize()),V3(1,1,1));return g.applyMatrix4(m)};
const pipeG=(pts,r,n=20,k=8)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V3(...p))),n,r,k);
const torusX=(R,r,a=10,b=72)=>new THREE.TorusGeometry(R,r,a,b).rotateY(Math.PI/2);
const lathX=(pts,n=72)=>new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(...p)),n).rotateZ(-Math.PI/2);
function chainTex(){const c=cv(64,16),g=c.getContext('2d');g.fillStyle='#17181a';g.fillRect(0,0,64,16);g.fillStyle='#a9adb0';g.beginPath();g.ellipse(16,8,15,6.5,0,0,7);g.fill();g.fillStyle='#6d7174';g.beginPath();g.ellipse(48,8,14,5,0,0,7);g.fill();g.fillStyle='#303335';for(const x of[4,28,36,60]){g.beginPath();g.arc(x,8,2.4,0,7);g.fill()}return tex(c,1)}
const CT=chainTex();
const SM={blk:std('#111315',{roughness:.6}),tape:std('#17181a',{roughness:.92}),carb:std('#1b1d20',{roughness:.28,metalness:.35}),met:std('#c3c8cc',{metalness:.95,roughness:.24}),dark:std('#3a3e42',{metalness:.85,roughness:.35}),tire:std('#1a1a1b',{roughness:.95}),chain:std('#fff',{map:CT,metalness:.8,roughness:.4}),bottle:std('#e9edf0',{roughness:.35}),spoke:std('#23262a',{metalness:.6,roughness:.4}),
  shoe:std('#f4f5f5',{roughness:.25}),lens:std('#0c1016',{metalness:.9,roughness:.08}),glove:std('#15171a',{roughness:.85}),red:new THREE.MeshBasicMaterial({color:0xff2a1c}),wht:new THREE.MeshBasicMaterial({color:0xf4f8ff}),screen:new THREE.MeshBasicMaterial({color:0xffffff})};
const flipFix=g=>{const p=g.attributes.position,n=g.attributes.normal,x=g.index.array;let s=0;const a=V3(),b=V3(),c=V3();for(let i=0;i<x.length;i+=3*97){a.fromBufferAttribute(p,x[i]);b.fromBufferAttribute(p,x[i+1]);c.fromBufferAttribute(p,x[i+2]);b.sub(a);c.sub(a);b.cross(c);s+=Math.sign(b.x*n.getX(x[i])+b.y*n.getY(x[i])+b.z*n.getZ(x[i]))}if(s<0)for(let i=0;i<x.length;i+=3){const t=x[i+1];x[i+1]=x[i+2];x[i+2]=t}return g};
const solid=(f,lo,hi,h)=>flipFix(poly(f,lo,hi,h));
function wheelGeo(rear){const R=.335,rim=[[.279,-.004],[.283,-.009],[.300,-.0135],[.318,-.0125],[.3235,-.0105],[.3235,.0105],[.318,.0125],[.300,.0135],[.283,.009],[.279,.004],[.279,-.004]],ty=Array.from({length:15},(_,i)=>{const a=-2.35+i/14*4.7;return[R-.0005+Math.cos(a)*.0142,Math.sin(a)*.0142]}),sp=[];
  for(let i=0;i<20;i++){const a=i/20*6.2832,s=i%2?1:-1,b=a+(i%4<2?.42:-.42),h=rear&&s<0?.017:.024;sp.push(rod([s*h,Math.cos(b)*.021,Math.sin(b)*.021],[s*.002,Math.cos(a)*.281,Math.sin(a)*.281],.0011,.0011,4))}
  return{rim:lathX(rim),tire:lathX(ty),spoke:join(sp),hub:join([rod([-.05,0,0],[.05,0,0],.0075),rod([-.03,0,0],[.03,0,0],.0125,.0125,16),rod([-.027,0,0],[-.022,0,0],.022,.022,20),rod([.022,0,0],[.027,0,0],.022,.022,20),rod([0,-.279,0],[0,-.238,0],.0022)]),rotor:join([torusX(.076,.0055,4,48).scale(.16,1,1).translate(.034,0,0),...Array.from({length:6},(_,i)=>{const a=i/6*6.2832;return rod([.034,Math.cos(a)*.02,Math.sin(a)*.02],[.034,Math.cos(a+.5)*.073,Math.sin(a+.5)*.073],.0028,.0028,4)})])}}
function frameGeo(P,proj){const V=(k,x=0)=>[x,P[k][1],P[k][0]],lp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t)),T=[];const add=(a,b,r0,r1)=>{const f=cone(a,b,r0,r1);f.a=a;f.b=b;T.push(f)};
  const hd=V('hbot').map((v,i)=>v-V('htop')[i]),hl=Math.hypot(...hd),hu=hd.map(v=>v/hl),crown=V('hbot').map((v,i)=>v+hu[i]*.012),seatlug=lp(V('bb'),V('seat'),.93),Y=lp(V('bb'),V('seat'),.80);
  add(V('bb'),V('seat'),.0215,.0165);add(seatlug,lp(V('htop'),V('hbot'),.12),.0165,.0205);add(V('bb'),lp(V('hbot'),V('htop'),.12),.031,.0285);add(V('htop').map((v,i)=>v-hu[i]*.01),V('hbot'),.0225,.0285);add(V('bb',-.036),V('bb',.036),.0255,.0255);
  for(const s of[-1,1]){add(V('bb',.028*s),[.052*s,mix(P.bb[1],P.rear[1],.42)-.004,mix(P.bb[0],P.rear[0],.42)],.0155,.0125);add([.052*s,mix(P.bb[1],P.rear[1],.42)-.004,mix(P.bb[0],P.rear[0],.42)],V('rear',.066*s),.0125,.0095);add([.006*s,Y[1],Y[2]],[.05*s,mix(Y[1],P.rear[1],.42),mix(Y[2],P.rear[0],.42)],.0095,.0075);add([.05*s,mix(Y[1],P.rear[1],.42),mix(Y[2],P.rear[0],.42)],V('rear',.064*s),.0075,.0085);
    add([.014*s,crown[1],crown[2]],[.047*s,crown[1]-.05,crown[2]+.012],.021,.0165);const m=[.05*s,mix(crown[1],P.front[1],.55),mix(crown[2],P.front[0],.42)];add([.047*s,crown[1]-.05,crown[2]+.012],m,.0165,.0125);add(m,V('front',.054*s),.0125,.0095)}
  const f=blend(T,.0105),z0=Math.min(P.rear[0],P.bb[0])-.03,z1=Math.max(P.front[0],P.hbot[0])+.03,g=solid(f,[-.085,P.bb[1]-.05,z0],[.085,Math.max(P.htop[1],P.seat[1])+.05,z1],.0052);
  if(proj)attr(g,'uv',2,(x,y,z)=>{let b=1e9,B=T[0],t=0;for(const q of T){const d=q(x,y,z);if(d<b){b=d;B=q;t=q.t}}t=Math.min(.97,Math.max(.03,t));return proj(mix(mix(B.a[2],B.b[2],t),z,.68),mix(mix(B.a[1],B.b[1],t),y,.68))});return g}
function markTex(c){const k=cv(512,64),g=k.getContext('2d');g.fillStyle=c;g.font="900 50px 'Zen Kaku Gothic New',sans-serif";g.textAlign='center';g.textBaseline='middle';g.save();g.translate(256,34);g.scale(1.25,1);g.fillText('みちライド',0,0);g.restore();return tex(k)}
function bikeParts(P){return geo('parts'+JSON.stringify(P),()=>{const V=(k,x=0)=>[x,P[k][1],P[k][0]],o={},hood=V('bar'),bc=[0,mix(P.htop[1],P.bar[1],.6)+.004,mix(P.htop[0],P.bar[0],.56)];
  const z=P.saddle[0],y=P.saddle[1];o.saddle=solid((x,Y,Z)=>{const a=Math.abs(x),q=(Y-y)/.42;let d=smin(cone([.0,0,z-.115],[.058,0,z-.12],.022,.024)(a,q,Z),cone([.05,0,z-.1],[.012,0,z+.03],.026,.024)(a,q,Z),.05);d=smin(d,cone([0,0,z+.02],[0,-.012,z+.145],.022,.0165)(a,q,Z),.04);return smax(d*.55,-cone([0,.05,z-.1],[0,.05,z+.07],.036,.03)(x,q,Z)*.5,.008)},[-.1,y-.03,z-.17],[.1,y+.03,z+.18],.0058);
  const L=[],tp=[];const st=P.seat,sd=P.saddle;L.push(rod(V('seat'),[0,sd[1]-.045,mix(st[0],sd[0],.86)],.0136),rod([0,sd[1]-.05,mix(st[0],sd[0],.86)-.02],[0,sd[1]-.045,mix(st[0],sd[0],.86)+.03],.013));for(const s of[-1,1])L.push(pipeG([[.018*s,sd[1]-.012,sd[0]-.09],[.022*s,sd[1]-.038,sd[0]-.05],[.022*s,sd[1]-.04,sd[0]+.04],[.008*s,sd[1]-.016,sd[0]+.12]],.0036,16,6));
  L.push(rod(V('htop'),[0,bc[1]+.004,mix(P.htop[0],bc[2],.02)],.0172),rod([0,bc[1]-.004,P.htop[0]],bc,.0165,.0185,14),rod([-.024,bc[1],bc[2]],[.024,bc[1],bc[2]],.0205,.0205,16),rod([-.12,bc[1],bc[2]],[.12,bc[1],bc[2]],.0145,.0145,12));
  for(const s of[-1,1]){const x=.205*s,H=hood;tp.push(pipeG([[.1*s,bc[1],bc[2]],[.165*s,bc[1]+.001,bc[2]+.004],[.196*s,mix(bc[1],H[1],.6),bc[2]+.03],[x,H[1]-.006,H[2]-.012],[.206*s,H[1]-.03,H[2]+.036],[.21*s,H[1]-.085,H[2]+.03],[.213*s,H[1]-.122,H[2]-.02],[.215*s,H[1]-.128,H[2]-.085]],.0158,40,10));
    tp.push(solid(blend([cone([x,H[1]+.004,H[2]-.03],[x,H[1]+.018,H[2]+.045],.0165,.0195),cone([x,H[1]+.02,H[2]+.045],[x,H[1]+.062,H[2]+.062],.0165,.0125)],.02),[Math.min(x*.8,x*1.2),H[1]-.03,H[2]-.06],[Math.max(x*.8,x*1.2),H[1]+.09,H[2]+.09],.0055));
    L.push(pipeG([[x,H[1]+.022,H[2]+.062],[x+.004*s,H[1]-.03,H[2]+.082],[x+.008*s,H[1]-.085,H[2]+.074]],.0062,14,6))}
  L.push(new THREE.BoxGeometry(.06,.014,.092).rotateX(-.25).translate(0,bc[1]+.03,bc[2]+.052),rod([0,bc[1],bc[2]],[0,bc[1]+.02,bc[2]+.045],.007));o.blk=join(L.filter(g=>g));o.tape=join(tp);o.screen=new THREE.PlaneGeometry(.05,.076).rotateZ(Math.PI).rotateX(-Math.PI/2-.25).translate(0,bc[1]+.0385,bc[2]+.052);
  const bot=(a,b)=>{const A=V3(...a),B=V3(...b),d=B.clone().sub(A).normalize(),g=new THREE.LatheGeometry([[0,0],[.034,0],[.0362,.006],[.0362,.085],[.0335,.092],[.0335,.1],[.0362,.107],[.0362,.14],[.026,.158],[.026,.172],[.012,.178],[.011,.192],[0,.193]].map(p=>new THREE.Vector2(...p)),24);return g.applyMatrix4(new THREE.Matrix4().compose(A,new THREE.Quaternion().setFromUnitVectors(UP,d),V3(1,1,1)))};
  const along=(a,b,t,off)=>{const p=V(a).map((v,i)=>mix(v,V(b)[i],t)),d=[V(b)[1]-V(a)[1],V(b)[2]-V(a)[2]],l=Math.hypot(...d),n=[d[1]/l,-d[0]/l];const s=off>0?1:-1;return[0,p[1]+n[0]*Math.abs(off)*s,p[2]+n[1]*Math.abs(off)*s]};
  const d1=along('bb','hbot',.24,.068),d2=along('bb','hbot',.6,.068),s1=along('bb','seat',.25,-.058),s2=along('bb','seat',.7,-.058);const up1=d1[1]>along('bb','hbot',.24,-.068)[1];o.bottle=join([bot(up1?d1:along('bb','hbot',.24,-.068),up1?d2:along('bb','hbot',.6,-.068)),bot(s1[2]>V('bb')[2]||1?(s1[2]>along('bb','seat',.25,.058)[2]?s1:along('bb','seat',.25,.058)):s1,s2[2]>along('bb','seat',.7,.058)[2]?s2:along('bb','seat',.7,.058))]);
  /* 変速機・ブレーキ */const rx=P.rear[0],ry=P.rear[1],cs=[];[11,12,13,14,15,17,19,21,24,27,30].forEach((T,i)=>cs.push(gear(T,.0017,.45).translate(-.024-(10-i)*.0021,0,0)));o.cass=join(cs);
  const gp=[-.036,ry-.062,rx+.018],jp=[-.036,ry-.122,rx+.048];o.rd=join([rod([-.05,ry-.005,rx],[-.055,ry-.05,rx+.004],.011,.013),rod([-.06,ry-.045,rx-.002],[-.04,gp[1],gp[2]],.012,.01),rod([-.044,gp[1],gp[2]],[-.044,jp[1],jp[2]],.0075,.0065,8),rod([-.028,gp[1],gp[2]],[-.028,jp[1],jp[2]],.005,.005,8)]);o.pul=[gp,jp];
  const f=P.front;o.cal=join([solid(blend([cone([.045,f[1]+.062,f[0]-.052],[.045,f[1]+.03,f[0]-.075],.0135,.013)],.01),[.02,f[1],f[0]-.11],[.07,f[1]+.1,f[0]-.02],.006),solid(blend([cone([.045,ry+.03,rx+.072],[.045,ry-.004,rx+.082],.0135,.013)],.01),[.02,ry-.04,rx+.04],[.07,ry+.07,rx+.12],.006)]);
  /* チェーン */const b=P.bb,R1=50*.00202,R2c=17*.00202,X=-.0405,pt=(c,r,a)=>[X,c[1]+Math.sin(a)*r,c[0]+Math.cos(a)*r],path=[];const B=[b[0],b[1]],C1=[rx,ry];for(let i=0;i<=16;i++)path.push(pt(B,R1,-1.75+i/16*3.35));for(let i=0;i<=8;i++)path.push(pt(C1,R2c,1.6+i/8*2.75));path.push([X+.002,gp[1]+.004,gp[2]+.0115],[X+.003,gp[1]-.012,gp[2]+.004],[X+.003,jp[1]+.012,jp[2]-.0125],[X+.003,jp[1]-.01,jp[2]-.004],[X+.002,jp[1]-.012,jp[2]+.012]);
  const cu=new THREE.CatmullRomCurve3(path.map(p=>V3(...p)),true,'centripetal'),N=220,q=[],u=[],n=[],ix=[],len=cu.getLength();for(let i=0;i<=N;i++){const p=cu.getPointAt(i/N%1),t=cu.getTangentAt(i/N%1),v=V3(0,-t.z,t.y).normalize();for(const[s,x]of[[-.0044,-.003],[.0044,-.003],[.0044,.003],[-.0044,.003]]){q.push(p.x+x,p.y+v.y*s,p.z+v.z*s);n.push(x<0?-1:1,v.y*Math.sign(s)*.6,v.z*Math.sign(s)*.6);u.push(i/N*Math.round(len/.0254),s<0?0:1)}if(i<N)for(let k=0;k<4;k++){const a=i*4+k,b2=i*4+(k+1)%4;ix.push(a,b2,a+4,b2,b2+4,a+4)}}const cg=new THREE.BufferGeometry;cg.setAttribute('position',new THREE.Float32BufferAttribute(q,3));cg.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));cg.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));cg.setIndex(ix);o.chain=cg;
  o.crank=join([gear(50,.0022,.80).translate(-.0435,0,0),gear(34,.0022,.86).translate(-.0365,0,0),...[0,1,2,3].map(i=>{const a=i*1.571+.6;return rod([-.044,0,0],[-.042,Math.sin(a)*.083,Math.cos(a)*.083],.0115,.0075,8)})]);
  o.arms=join([-1,1].map(s=>join([rod([.066*s,0,0],[.078*s,s*.172,0],.0155,.0115,12),rod([.05*s,0,0],[.076*s,0,0],.017,.017,16),rod([.07*s,s*.17,0],[.112*s,s*.17,0],.0055)])));o.pedal=join([new THREE.BoxGeometry(.062,.012,.05),new THREE.BoxGeometry(.05,.016,.028).translate(0,0,-.022)]);return o})}
function humanGeo(P){return geo('hum'+JSON.stringify([P.saddle,P.bar,P.bb]),()=>{const S=P.saddle,hood=[P.bar[1],P.bar[0]],hip=[0,S[1]+.088,S[0]+.012],L=Math.min(.58,Math.max(.46,Math.hypot(hood[1]-hip[2],hood[0]-hip[1])*.745)),an=Math.min(1.12,Math.max(.66,Math.atan2(hood[0]+.44-hip[1],hood[1]-hip[2]))),d=[0,Math.sin(an),Math.cos(an)],nb=[0,Math.cos(an),-Math.sin(an)],LL=L*.93,sh=[0,hip[1]+d[1]*LL,hip[2]+d[2]*LL];
  const at2=(t,x=0,b=0)=>{const k=b+.042*Math.sin(Math.PI*Math.min(1,Math.max(0,t)));return[x,hip[1]+d[1]*LL*t+nb[1]*k,hip[2]+d[2]*LL*t+nb[2]*k]},T=[];
  T.push(cone(at2(0,-.07,-.01),at2(0,.07,-.01),.108,.108),cone(at2(.28,-.052,-.012),at2(.28,.052,-.012),.1,.1),cone(at2(.55,-.066,-.01),at2(.55,.066,-.01),.108,.108),cone(at2(.8,-.082,-.012),at2(.8,.082,-.012),.103,.103),cone(at2(.98,-.13,0),at2(.98,.13,0),.056,.056),cone(at2(.93,-.07,.022),at2(.93,.07,.022),.06,.06));
  for(const s of[-1,1])T.push(cone(at2(.3,.082*s,0),at2(.86,.128*s,.0),.05,.062),cone([.062*s,hip[1]-.022,hip[2]-.052],[.07*s,hip[1]-.052,hip[2]-.01],.088,.082),cone(at2(1.03,.02*s,.03),at2(.99,.13*s,.012),.042,.048));
  const hd=[0,sh[1]+.196,sh[2]+.142],nA=[0,sh[1]+.012,sh[2]-.004],nB=[0,hd[1]-.055,hd[2]-.028];const neck=cone(nA,nB,.062,.053);T.push(neck);
  const A=[],arms=[];for(const s of[-1,1]){const a=V3(.158*s,sh[1]-.012,sh[2]+.006),b=V3(.205*s,hood[0]+.062,hood[1]-.05),k=V3();const l1=.285,l2=.262,D=b.clone().sub(a),q=Math.min(l1+l2-.004,D.length());D.normalize();const x=(l1*l1-l2*l2+q*q)/(2*q),h=Math.sqrt(Math.max(0,l1*l1-x*x)),pl=V3(.62*s,-1,-.35);pl.addScaledVector(D,-pl.dot(D)).normalize();k.copy(a).addScaledVector(D,x).addScaledVector(pl,h);
    const p=v=>v.toArray(),lp=(u,v,t)=>p(u.clone().lerp(v,t));arms.push({a:p(a),k:p(k),b:p(b),s});A.push(cone(lp(a,k,-.08),lp(a,k,.3),.060,.050),cone(lp(a,k,.25),lp(a,k,.62),.047,.044),cone(lp(a,k,.6),p(k),.043,.0355),cone(p(k),lp(k,b,.28),.0355,.038),cone(lp(k,b,.28),lp(k,b,.72),.038,.028),cone(lp(k,b,.72),p(b),.030,.0255))}
  const fT=blend(T,.075),fA=blend(A,.03),f=(x,y,z)=>smin(fT(x,y,z),fA(x,y,z),.045),lo=[-.36,Math.min(hip[1]-.17,hood[0]),hip[2]-.19],hi=[.36,nB[1]+.05,hood[1]+.02];
  const seg=(a,b,x,y,z)=>{const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],l=u*u+v*v+w*w,t=((x-a[0])*u+(y-a[1])*v+(z-a[2])*w)/l,c=Math.max(0,Math.min(1,t));return[Math.hypot(x-a[0]-u*c,y-a[1]-v*c,z-a[2]-w*c),t*Math.sqrt(l),Math.sqrt(l)]};
  const body=solid(f,lo,hi,.0112);attr(body,'tp',4,(x,y,z)=>{const rx=[0,y-hip[1],z-hip[2]],sp=(rx[1]*d[1]+rx[2]*d[2])/LL,bk=rx[1]*nb[1]+rx[2]*nb[2]-.042*Math.sin(Math.PI*Math.min(1,Math.max(0,sp)));let ar=0;const q=arms[x<0?0:1],u=seg(q.a,q.k,x,y,z),w=seg(q.k,q.b,x,y,z);if(u[0]<.082&&Math.abs(x)>.12)ar=Math.max(0,Math.min(u[1],u[2]));if(w[0]<.062&&w[0]<=u[0]+.004)ar=u[2]+Math.max(0,w[1]);const n=seg(nA,nB,x,y,z);return[sp,ar,Math.max(0,n[1]-Math.max(0,n[0]-.066)*1.5),bk]});
  // Two influences per vertex. Follow the torso through the shoulder and
  // progressively join the bicycle at the wrist. Use the posed arm length
  // rather than an absolute height so custom handlebar positions work too.
  const tp=body.attributes.tp,indices=new Uint16Array(tp.count*4);
  for(let i=0;i<tp.count;i++)indices[4*i+1]=1;
  body.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
  attr(body,'skinWeight',4,(x,y,z,i)=>{
    const arm=tp.getY(i);
    if(!arm)return [1,0,0,0];
    const {a,k,b}=arms[x<0?0:1];
    const len=Math.hypot(a[0]-k[0],a[1]-k[1],a[2]-k[2])+Math.hypot(b[0]-k[0],b[1]-k[1],b[2]-k[2]);
    const t=Math.min(1,Math.max(0,(arm-.12)/(len-.18)));
    const grip=t*t*(3-2*t);
    return [1-grip,grip,0,0];
  });
  /* 頭 */const he=blend([ell([0,.022,-.014],[.0745,.097,.094]),ell([0,-.03,.03],[.057,.078,.06]),cone([-.03,-.075,.02],[0,-.094,.058],.024,.019),cone([.03,-.075,.02],[0,-.094,.058],.024,.019),cone([-.032,.02,.076],[.032,.02,.076],.0125,.0125),cone([-.036,-.02,.058],[-.046,-.018,.03],.019,.02),cone([.036,-.02,.058],[.046,-.018,.03],.019,.02)],.028),
    no=blend([cone([0,.012,.088],[0,-.026,.109],.0065,.0095),cone([-.009,-.032,.098],[.009,-.032,.098],.0072,.0072)],.012),lipf=cone([-.017,-.058,.083],[.017,-.058,.083],.0062,.0062),ear=(x,y,z)=>ell([.076,-.008,-.006],[.0105,.031,.019])(Math.abs(x),y,z),H=(x,y,z)=>smin(smin(smin(he(x,y,z),no(x,y,z),.014),ear(x,y,z),.01),lipf(x,y,z),.008);
  const head=solid(H,[-.1,-.13,-.12],[.1,.135,.13],.0056);attr(head,'color',3,(x,y,z)=>{const hair=(y>.0+Math.max(0,z)*1.2&&z<.05)||(z<-.045&&y>-.055);const e=ear(x,y,z)<.004;if(hair&&!e)return[.028,.022,.02];const lip=lipf(x,y,z)<.0035;const bd=z>.0&&y<-.06&&!lip?.9:1;return lip?[.47,.2,.145]:[.55*bd,.275*bd,.17*bd]});
  /* ヘルメット */const out=blend([ell([0,.046,-.02],[.098,.093,.137]),ell([0,.043,-.118],[.064,.05,.05])],.03),cut=(y,z)=>(.034+z*.24)-y,gr=[];for(const x of[0,.034,.066]){gr.push(cone([x,.148-x*.75,.085-x*.3],[x*1.02,.15-x*.62,.0],.0105,.0125),cone([x*1.02,.15-x*.62,.0],[x*.82,.112-x*.42,-.135],.0125,.0095))}gr.push(cone([.04,.075,-.17],[.02,.075,-.15],.013,.013));const gv=(x,y,z)=>{const a=Math.abs(x);let m=1;for(const q of gr)m=Math.min(m,q(a,y,z));return m},inn=ell([0,.04,-.018],[.083,.08,.112]);
  const helm=solid((x,y,z)=>smax(smax(smax(out(x,y,z),cut(y,z),.008),-gv(x,y,z),.006),-inn(x,y,z),.004),[-.115,-.03,-.19],[.115,.155,.135],.0052);attr(helm,'color',3,(x,y,z)=>{const D=out(x,y,z);return D<-.0065||cut(y,z)>-.006?[.02,.022,.025]:[1,1,1]});
  const strap=join([-1,1].flatMap(s=>[pipeG([[.079*s,.03,.02],[.078*s,-.03,.004],[.045*s,-.085,.018],[0,-.112,.03]],.0028,14,5),pipeG([[.076*s,.02,-.06],[.081*s,-.015,-.028],[.078*s,-.035,.003]],.0028,8,5)])),lens=(()=>{const e=ell([0,.004,.004],[.0835,.092,.104]),q=(x,y,z)=>{const a=Math.abs(x),w=Math.max(0,a-.056),top=y-(.024-a*a*2.2),bot=(-.017+Math.max(0,.017-a)*1.15-a*.06)-y;return Math.max(top,bot,w*1.4-.012)};return solid((x,y,z)=>smax(smax(Math.abs(e(x,y,z))-.0032,q(x,y,z),.006),.018-z,.004),[-.09,-.03,.0],[.09,.04,.125],.0042)})(),temple=join([-1,1].map(s=>pipeG([[.079*s,.016,.03],[.083*s,.014,.0],[.079*s,.008,-.03]],.0032,10,6)));
  /* 手 */const hands=[-1,1].map(s=>{const H0=hood[0],z=hood[1],x=.205*s,F=[cone([x,H0+.062,z-.055],[x+.002*s,H0+.05,z+.012],.0245,.027),cone([x-.013*s,H0+.05,z+.014],[x+.02*s,H0+.045,z+.014],.0175,.0165)];for(let i=0;i<4;i++){const q=z+.004+i*.0165,yo=H0+.04-i*.001;F.push(cone([x+.022*s,yo,q],[x+.031*s,H0+.012,q+.007],.0098,.0092),cone([x+.031*s,H0+.012,q+.007],[x+.018*s,H0-.012,q+.011],.0092,.0085),cone([x+.018*s,H0-.012,q+.011],[x-.002*s,H0-.014,q+.01],.0085,.008))}F.push(cone([x-.018*s,H0+.046,z-.012],[x-.029*s,H0+.022,z+.012],.012,.0105),cone([x-.029*s,H0+.022,z+.012],[x-.02*s,H0+.0,z+.034],.0105,.009));return solid(blend(F,.009),[x-.06,H0-.04,z-.085],[x+.06,H0+.1,z+.1],.0056)});
  /* 脚 */let mx=0;for(let a=0;a<6.3;a+=.1){const t=.16-.24*Math.sin(a-.5),c=Math.cos(t),s=Math.sin(t),py=P.bb[1]+Math.cos(a)*.17,pz=P.bb[0]+Math.sin(a)*.17;mx=Math.max(mx,Math.hypot(hip[1]-.01-(py+.107*c+.123*s),hip[2]+.01-(pz-.123*c+.107*s)))}const lg=mx/2/.974;
  const thigh=solid(blend([cone([0,-.03,-.012],[0,lg*.45,0],.092,.077),cone([0,lg*.45,0],[0,lg,.0],.076,.049),cone([.014,lg*.18,.032],[.006,lg*.76,.026],.056,.042),cone([-.02,lg*.4,.022],[-.018,lg*.86,.016],.045,.034),cone([0,lg*.12,-.034],[0,lg*.78,-.022],.054,.035),ell([0,lg+.004,.026],[.032,.036,.026])],.04),[-.13,-.14,-.13],[.13,lg+.07,.12],.0105);attr(thigh,'tp',4,(x,y)=>[y/lg,0,0,0]);
  const calf=solid(blend([cone([0,-.005,.002],[0,lg*.2,-.002],.049,.046),cone([0,lg*.18,0],[0,lg*.7,.006],.044,.031),cone([0,lg*.7,.006],[0,lg*1.02,.0],.031,.0315),cone([.017,lg*.1,-.02],[.012,lg*.46,-.018],.037,.030),cone([-.018,lg*.1,-.02],[-.012,lg*.42,-.018],.036,.029),cone([0,lg*.5,-.014],[0,lg*.98,-.018],.024,.014)],.03),[-.085,-.075,-.09],[.085,lg+.05,.08],.0085);attr(calf,'tp',4,(x,y)=>[y/lg,0,0,0]);
  const sf=blend([cone([0,.043,.036],[0,.043,.115],.034,.036),cone([0,.043,.115],[.002,.03,.225],.036,.0245),cone([-.018,.031,.168],[.02,.031,.176],.027,.026),cone([0,.06,.045],[0,.108,.043],.0345,.033)],.03),shoe=solid((x,y,z)=>smax(sf(x,y,z),-y,.006),[-.06,-.012,-.01],[.06,.125,.27],.0062);attr(shoe,'color',3,(x,y,z)=>y<.012?[.025,.025,.03]:z<.016?[.05,.05,.055]:[1,1,1]);const boa=join([rod([0,.074,.118],[0,.083,.122],.0085,.0085,14)]);
  return{temple,hip,sh,hd,lg,body,head,helm,strap,lens,hands,thigh,calf,shoe,boa}})}
const WG={r:null,f:null};
// Geometry shared by the default bike and its ghost stays cached. A scanned
// bike is transient, including its frame projection and human pose meshes.
function disposeRider(old){
  if(!old?.root)return;
  scene.remove(old.root);
  const keep=new Set(Object.values(SM)), materials=new Set(),geometry=new Set(),textures=new Set();
  old.root.traverse(o=>{
    if(o.geometry)geometry.add(o.geometry);
    if(o.isSkinnedMesh)o.skeleton.dispose();
    if(o.material&&!keep.has(o.material))materials.add(o.material);
  });
  for(const m of materials){if(m.map)textures.add(m.map);m.dispose()}
  for(const t of textures)t.dispose();
  const baseParts='parts'+JSON.stringify(BASE);
  const baseHuman='hum'+JSON.stringify([BASE.saddle,BASE.bar,BASE.bb]);
  for(const key of GEO.keys()){
    if((key.startsWith('parts')&&key!==baseParts)||
       (key.startsWith('hum')&&key!==baseHuman)||
       (key.startsWith('fr')&&key!=='fr0'))GEO.delete(key);
  }
  // Walk only the small geometry containers, never Three's typed buffers.
  function shared(o){
    if(o?.isBufferGeometry){geometry.delete(o);return}
    if(o&&typeof o==='object'&&(Array.isArray(o)||Object.getPrototypeOf(o)===Object.prototype))
      for(const v of Object.values(o))shared(v);
  }
  for(const x of GEO.values())shared(x);
  shared(WG);
  for(const g of geometry)g.dispose();
  old.root.clear();
}
function makeRider({jersey='white',frame='white',scan=null,ghost=false}){
  const root=new THREE.Group,bike=new THREE.Bone,body=new THREE.Group,P={...BASE,...(scan?.pts||{})},J=JERSEY[jersey]||JERSEY.white;root.add(bike,body);
  const mk=(g,m,to=bike,sh=1)=>{const q=new THREE.Mesh(g,m);q.castShadow=!!sh&&!ghost;to.add(q);return q},V=(k,x=0)=>[x,P[k][1],P[k][0]];
  let fm,proj=null;if(scan?.img){const t=new THREE.Texture(scan.img);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=aniso;t.needsUpdate=true;fm=new THREE.MeshPhysicalMaterial({color:'#fff',map:t,roughness:.42,clearcoat:.8,clearcoatRoughness:.12});proj=(z,y)=>{const m=scan.m;return[(m[0]+z*m[2]+y*m[4])/scan.w,(m[1]+z*m[3]+y*m[5])/scan.h]}}else fm=new THREE.MeshPhysicalMaterial({color:FRAME[frame]||FRAME.white,roughness:.38,metalness:.15,clearcoat:1,clearcoatRoughness:.06});
  mk(geo('fr'+(proj?scan.src.length+JSON.stringify(P):'0'),()=>frameGeo(P,proj)),fm);const Q=bikeParts(P);
  if(!proj&&!ghost){const a=V3(...V('bb')),b=V3(...V('hbot')),d=b.clone().sub(a),c=a.clone().addScaledVector(d,.52),dk=frame==='white';for(const s of[-1,1]){const m=new THREE.Mesh(new THREE.PlaneGeometry(.27,.034),new THREE.MeshStandardMaterial({map:markTex(dk?'#14202c':'#fff'),transparent:true,depthWrite:false,roughness:.4,polygonOffset:true,polygonOffsetFactor:-4}));const X=V3(0,d.y,d.z).normalize().multiplyScalar(-s*-1),Y=V3(0,-d.z,d.y).normalize();if(Y.y<0)Y.negate();const z=V3(s,0,0);const x=V3().crossVectors(Y,z);m.matrixAutoUpdate=false;m.matrix.makeBasis(x,Y,z).setPosition(s*.0312,c.y,c.z);bike.add(m)}}
  mk(Q.saddle,SM.blk);mk(Q.blk,SM.carb);mk(Q.tape,SM.tape);mk(Q.screen,SM.screen,bike,0);mk(Q.bottle,SM.bottle);const cs=mk(Q.cass,SM.met);cs.position.set(...V('rear'));mk(Q.rd,SM.dark);mk(Q.cal,SM.dark);const chm=ghost?SM.chain:SM.chain.clone();if(!ghost){chm.map=CT.clone();chm.map.needsUpdate=true}mk(Q.chain,chm);const pul=Q.pul.map(p=>{const m=mk(geo('pul',()=>gear(12,.003,.25)),SM.blk);m.position.set(p[0],p[1],p[2]);return m});
  const wheels=[];for(const k of['rear','front']){const G0=WG[k[0]]||(WG[k[0]]=wheelGeo(k==='rear')),w=new THREE.Group;w.position.set(...V(k));mk(G0.rim,SM.carb,w);mk(G0.tire,SM.tire,w);mk(G0.spoke,SM.spoke,w,0);mk(G0.hub,SM.dark,w);mk(G0.rotor,SM.met,w);bike.add(w);wheels.push(w)}
  const cr=new THREE.Group;cr.position.set(...V('bb'));bike.add(cr);mk(Q.crank,SM.dark,cr);mk(Q.arms,SM.carb,cr);const ped=[-1,1].map(s=>{const m=mk(Q.pedal,SM.blk,cr);m.position.set(.122*s,s*.17,0);return m});
  const st=V('seat'),sd=V('saddle'),rl=mk(new THREE.CapsuleGeometry(.0105,.034,3,10),SM.red,bike,0);rl.position.set(0,mix(st[1],sd[1],.45),mix(st[2],sd[2],.45)-.022);const fl=mk(new THREE.CylinderGeometry(.013,.013,.05,14).rotateX(Math.PI/2),SM.blk);fl.position.set(0,P.bar[1]-.045,P.htop[0]+.115);const fw=mk(new THREE.CircleGeometry(.0112,16),SM.wht,bike,0);fw.position.set(0,P.bar[1]-.045,P.htop[0]+.1405);
  /* 体 */const Hm=humanGeo(P),{hip,hd,lg}=Hm,mt=skinCloth(0,J,undefined,[0,P.bar[1]+.06,P.bar[0]-.05]),mth=skinCloth(1,J),mc=skinCloth(2,J),vsk=std('#fff',{vertexColors:true,roughness:.5}),hel=std(J[0],{vertexColors:true,roughness:.22}),sho=SM.shoeV||(SM.shoeV=std('#f6f7f7',{vertexColors:true,roughness:.28}));
  // Gloves and hoods share a rigid transform. Only the elbows and upper
  // arms flex as the torso counterbalances the rocking frame on a climb.
  const up=new THREE.Bone;
  body.add(up);
  const torso=new THREE.SkinnedMesh(Hm.body,mt);
  root.add(torso);
  torso.bind(new THREE.Skeleton([up,bike]));
  torso.castShadow=!ghost;
  const hg=new THREE.Group;
  hg.visible=ghost||!FPV.value;
  hg.position.set(...hd);hg.rotation.x=.1;up.add(hg);mk(Hm.head,vsk,hg);mk(Hm.helm,hel,hg);mk(Hm.strap,SM.glove,hg);mk(Hm.lens,SM.lens,hg);mk(Hm.temple,SM.glove,hg);for(const h of Hm.hands)mk(h,SM.glove,bike);
  const A=V3(),Bv=V3(),K=V3(),D=V3(),Pp=V3(),Xx=V3(),Yy=V3(),Zz=V3(),F=V3(0,.15,1),mm=new THREE.Matrix4;
  const legs=[1,-1].map(s=>{const l={s,th:mk(Hm.thigh,mth,body),ca:mk(Hm.calf,mc,body),sh:mk(Hm.shoe,sho,body)};mk(Hm.boa,SM.dark,l.sh);for(const m of[l.th,l.ca,l.sh])m.matrixAutoUpdate=false;return l});
  const place=(m,o,to,fw)=>{Yy.copy(to).sub(o).normalize();Zz.copy(fw).addScaledVector(Yy,-fw.dot(Yy)).normalize();Xx.crossVectors(Yy,Zz);mm.makeBasis(Xx,Yy,Zz).setPosition(o);m.matrix.copy(mm);m.matrixWorldNeedsUpdate=true};
  const gm=new THREE.MeshBasicMaterial({color:0x7fd0ff,transparent:true,opacity:.26,depthWrite:false});if(ghost)root.traverse(m=>{m.castShadow=false;if(m.material)m.material=gm});
  let ang=0,wa=0,tl=0;
  return{root,eye:[0,P.bar[1]+.50,P.bar[0]-.55],head(v){hg.visible=v},step(dt,v,cad,g,lean){const da=cad/60*6.283*dt;ang+=da;wa+=v/.349*dt;tl+=dt;cr.rotation.x=ang;ped.forEach((p,i)=>{const t=.16-.24*Math.sin(ang+(i?0:Math.PI)-.5);p.rotation.x=t-ang});for(const w of wheels)w.rotation.x=wa;if(cad>1){cs.rotation.x=wa;for(const p of pul)p.rotation.x+=da*4;if(!ghost)chm.map.offset.x-=da/6.283*25}
    const on=cad>3,rock=Math.cos(ang)*(on?.011:0);up.rotation.z=-rock*1.5;up.position.x=-Math.sin(rock*1.5)*hip[1];up.position.y=Math.abs(rock)*.25;hg.position.x=rock*.4;hg.rotation.z=rock*1.1;
    for(const l of legs){const s=l.s,t=.16-.24*Math.sin(ang+(s<0?Math.PI:0)-.5),c=Math.cos(t),q=Math.sin(t),py=P.bb[1]+Math.cos(ang)*.17*s,pz=P.bb[0]+Math.sin(ang)*.17*s,x=.122*s;A.set(.088*s,hip[1]-.012+rock*s*.8,hip[2]+.012);Bv.set(x,py+.107*c+.123*q,pz-.123*c+.107*q);
      D.copy(Bv).sub(A);const dl=Math.min(lg*2-.002,D.length());D.normalize();const h=Math.sqrt(Math.max(0,lg*lg-dl*dl/4));Pp.copy(F).addScaledVector(D,-F.dot(D)).normalize();K.copy(A).addScaledVector(D,dl/2).addScaledVector(Pp,h);place(l.th,A,K,Pp);place(l.ca,K,Bv,Pp);
      Xx.set(1,0,0);Yy.set(0,c,q);Zz.set(0,-q,c);mm.makeBasis(Xx,Yy,Zz).setPosition(x,py+.012*c+.17*q,pz+.012*q-.17*c);l.sh.matrix.copy(mm);l.sh.matrixWorldNeedsUpdate=true}
    const sw=on?Math.sin(ang)*Math.min(.05,Math.max(0,g)*.5):0;bike.rotation.z=sw;body.rotation.z=-sw*.4;root.rotation.z=lean;if(!ghost)rl.visible=tl%1<.62}}}
/* 金属や塗装に空を映す */
let ENVT=null,envR=null;const envS=new THREE.Scene,envM=new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{t:{value:new THREE.Color},h:{value:new THREE.Color},s:SUN,c:{value:new THREE.Color}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;uniform vec3 t,h,s,c;void main(){vec3 n=normalize(d);vec3 k=n.y>0.?mix(h,t,pow(n.y,.6)):mix(h*.55,vec3(.10,.11,.08)*(h.r+.2),min(1.,-n.y*3.));k+=c*pow(max(dot(n,s),0.),220.)*9.;gl_FragColor=vec4(k,1.);}'});envS.add(new THREE.Mesh(new THREE.SphereGeometry(5,24,16),envM));
function envUpdate(){envM.uniforms.t.value.copy(skyM.uniforms.top.value);envM.uniforms.h.value.copy(FOG.value);envM.uniforms.c.value.copy(SUNC.value);if(!ENVT)ENVT=new THREE.PMREMGenerator(ren);const r=ENVT.fromScene(envS,.02);envR?.dispose();envR=r;scene.environment=r.texture;scene.environmentIntensity=.55}
