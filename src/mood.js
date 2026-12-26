/* ===== 天気・時刻・音 ===== */
const sunPos=(d,lat,lon)=>{const J=d/864e5+2440587.5-2451545,g=(357.529+.98560028*J)*R2,q=280.459+.98564736*J,L=(q+1.915*Math.sin(g)+.02*Math.sin(2*g))*R2,e=23.439*R2,ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)),de=Math.asin(Math.sin(e)*Math.sin(L)),H=((18.697374558+24.06570982441908*J)*15+lon)*R2-ra,f=lat*R2;
  const el=Math.asin(Math.sin(f)*Math.sin(de)+Math.cos(f)*Math.cos(de)*Math.cos(H)),az=Math.atan2(-Math.sin(H),Math.tan(de)*Math.cos(f)-Math.sin(f)*Math.cos(H));return[el/R2,(az/R2+360)%360]};
const PAL=[[-90,'#060b1a','#18233c','#9db4e2',.32,.34],[-9,'#0a1330','#2a3350','#9db4e2',.32,.36],[-2,'#27396d','#b87a6a','#ffab7a',.7,.7],[7,'#3a5c9e','#f2b88a','#ffa25e',2.6,1.45],[18,'#2f74c4','#e4dccb','#ffdca8',2.5,1.4],[38,'#1f6fce','#c3dcee','#fff4dc',2.7,1.55],[90,'#1f6fce','#c3dcee','#fff4dc',2.7,1.55]];
const FIX={morning:[15,112],day:[50,200],evening:[7,262],night:[-30,300]};
const WX={clear:{c:.5,s:1,h:1,f:52000,g:0},cloud:{c:.92,s:.35,h:.95,f:20000,g:.62},rain:{c:1.05,s:.14,h:.78,f:4200,g:.85,p:1},fog:{c:1,s:.2,h:.95,f:260,g:.92}};
let wxNow='clear';
function mood(){let[el,az]=FIX[set.time]||FIX.day;if(set.time==='now'){const[a,b]=C?toLL(C.x[0],C.z[0]):[35,138.5];[el,az]=sunPos(Date.now(),a,b)}
  let i=0;while(i<PAL.length-2&&PAL[i+1][0]<el)i++;const A=PAL[i],B2=PAL[i+1],t=Math.max(0,Math.min(1,(el-A[0])/(B2[0]-A[0]))),cl=k=>new THREE.Color(A[k]).lerp(new THREE.Color(B2[k]),t),w=WX[wxNow],n=1-smooth(-8,1,el);NIGHT.value=n;
  const se=n>.6?46:Math.max(3,el),sa=n>.6?170:az,e=se*R2,a=sa*R2;SUN.value.set(Math.sin(a)*Math.cos(e),Math.sin(e),-Math.cos(a)*Math.cos(e));
  const gr=new THREE.Color('#aeb9c2').multiplyScalar(mix(1,.13,n)),top=cl(1).lerp(gr.clone().multiplyScalar(.82),w.g),hor=cl(2).lerp(gr,w.g);skyM.uniforms.top.value.copy(top);FOG.value.copy(hor);scene.fog.color.copy(hor);scene.fog.far=w.f;SUNC.value.copy(cl(3)).multiplyScalar(n>.6?.25:w.s);CLD.value=w.c;
  sun.color.copy(cl(3));sun.intensity=mix(A[4],B2[4],t)*w.s;hemi.intensity=mix(A[5],B2[5],t)*w.h*(w.g?1.12:1);hemi.color.copy(hor).lerp(new THREE.Color(n>.5?'#5a6ea0':'#fff'),.4);hemi.groundColor.set(n>.5?'#1a1f26':'#6b7350');
  for(const k of['house','apt','office','shop'])W[k].emissiveIntensity=n*(k==='shop'?.95:.8);W.glow.color.set(n>.4?'#ffe2b0':'#dfe2e2');for(const m of signC.values())m.emissiveIntensity=n*.55;const pow=n*90;head.intensity=pow;side.traverse(m=>{if(m.userData.night)m.visible=n>.4});if(M.road)wet();moodLM();envUpdate()}
const wet=()=>{M.road.color.setScalar(w0()?.62:1);M.roadN.color.setScalar(w0()?.62:1);W.road.color.setHex(w0()?0x4d5052:0x77797a)},w0=()=>wxNow==='rain';
let lastWeather;
async function weather(){
  wxNow=WX[set.wx]?set.wx:'clear';mood();
  $('wxn').textContent='';
  if(set.wx!=='now'||!C)return;
  if(!mapAllowed()){$('wxn').textContent='現地の天気にはオンライン地図への接続が必要です。現在は晴れです。';return}
  const c0=C;
  try{
    const [a,b]=toLL(C.x[C.n>>1],C.z[C.n>>1]);
    const url='https://api.open-meteo.com/v1/forecast?latitude='+a.toFixed(2)+'&longitude='+b.toFixed(2)+'&current=weather_code,cloud_cover,temperature_2m';
    if(lastWeather?.url!==url||Date.now()-lastWeather.time>600000){
      lastWeather={url,time:Date.now(),data:mapRequest(url,7000).then(async r=>{
        if(!r.ok)throw r.status;
        const q=(await r.json()).current;
        if(!Number.isFinite(q?.weather_code)||!Number.isFinite(q.temperature_2m))throw Error('天気データが不正です');
        return q;
      })};
    }
    const q=await lastWeather.data,w=q.weather_code;
    if(C!==c0||set.wx!=='now'||!mapAllowed())return;
    wxNow=w===45||w===48?'fog':w>=51?'rain':q.cloud_cover>75?'cloud':'clear';
    mood();
    $('wxn').textContent='現地はいま'+({clear:'晴れ',cloud:'くもり',rain:'雨',fog:'霧'})[wxNow]+'、'+Math.round(q.temperature_2m)+'℃';
  }catch(_){
    if(C!==c0||set.wx!=='now')return;
    lastWeather=null;
    $('wxn').textContent='現地の天気を取得できなかったので、晴れにしています。';
  }
}
const head=new THREE.SpotLight(0xfff1d6,0,60,.42,.65,1.6);scene.add(head,head.target);
/* 雨・花びら・落ち葉 */
const PN=1100,pp=new Float32Array(PN*6),ps=Array.from({length:PN},()=>[Math.random(),Math.random(),Math.random(),Math.random()]),rainG=new THREE.BufferGeometry;rainG.setAttribute('position',new THREE.BufferAttribute(pp,3).setUsage(THREE.DynamicDrawUsage));
const rainM=new THREE.LineSegments(rainG,new THREE.LineBasicMaterial({color:0xc9d6e0,transparent:true,opacity:.42,fog:false}));rainM.frustumCulled=false;rainM.visible=false;scene.add(rainM);
const petC=cv(32),pg=petC.getContext('2d');pg.fillStyle='#fff';pg.beginPath();pg.ellipse(16,16,13,8,.6,0,7);pg.fill();const PT0=260,petG=new THREE.BufferGeometry,petP=new Float32Array(PT0*3);petG.setAttribute('position',new THREE.BufferAttribute(petP,3).setUsage(THREE.DynamicDrawUsage));
const petM=new THREE.Points(petG,new THREE.PointsMaterial({map:tex(petC),size:.09,color:0xffc4d4,alphaTest:.4,fog:false}));petM.frustumCulled=false;petM.visible=false;scene.add(petM);
/* とんび */
const kites=Array.from({length:4},(_,i)=>{const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.35,0,0,-.35,-1,.12,-.1,0,0,.35,1,.12,-.1,0,0,-.35],3));const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x2c241d,side:THREE.DoubleSide}));m.userData={r:35+i*14,h:38+i*9,p:i*1.9};scene.add(m);return m});
function moodStep(dt){const p=cam.position,t=clock.now,ride=app.st==='ride';rainM.visible=wxNow==='rain';if(rainM.visible){for(let i=0;i<PN;i++){const q=ps[i],w=26,x=((q[0]*w-p.x)%w+w)%w-w/2+p.x,z=((q[1]*w-p.z)%w+w)%w-w/2+p.z,y=p.y+9-((q[2]*18+t*(11+q[3]*4))%18);pp.set([x,y,z,x+.05,y+.42,z+.03],i*6)}rainG.attributes.position.needsUpdate=true}
  petM.visible=SEASON.value>0&&ride&&wxNow!=='rain';if(petM.visible){petM.material.color.set(SEASON.value===1?0xffc9d8:0xe0812c);for(let i=0;i<PT0;i++){const q=ps[i],w=22,x=q[0]*w+Math.sin(t*.7+q[3]*9)*1.2+t*.5,z=q[1]*w+Math.cos(t*.6+q[2]*9)*1.2;petP.set([((x-p.x)%w+w)%w-w/2+p.x,p.y+6-((q[2]*11+t*(.7+q[3]*.6))%11),((z-p.z)%w+w)%w-w/2+p.z],i*3)}petG.attributes.position.needsUpdate=true}
  for(const m of kites){const u=m.userData;m.visible=ride&&NIGHT.value<.3&&wxNow!=='rain'&&wxNow!=='fog';if(!m.visible)continue;const a=t*.16+u.p,o=at(Math.min(C.len,Math.floor(app.s/500)*500+320));m.position.set(o.x+Math.cos(a)*u.r,o.y+u.h+Math.sin(t*.3+u.p)*3,o.z+Math.sin(a)*u.r);m.rotation.set(0,-a,-.32);const f=1+Math.sin(t*5+u.p)*.0;m.scale.set(1.1*f,1,1.1)}
  if(ride&&NIGHT.value>.05){const q=rider.root.position,o=at(app.s+16,moodStep.o||(moodStep.o={}));head.position.set(q.x,q.y+1.15,q.z);head.target.position.set(o.x,o.y+.1,o.z)}else head.intensity=0;if(ride&&NIGHT.value>.05)head.intensity=NIGHT.value*90;sigStep();LM.red.color.setHex(t%2<1&&NIGHT.value>.2?0xff3020:0x6a1a1a);sound(dt)}
/* --- 音はすべてその場で合成 --- */
let AU=null;function audio(){if(!set.snd||AU)return AU?.x.resume();try{const x=new(window.AudioContext||window.webkitAudioContext),n=x.createBuffer(1,x.sampleRate*3,x.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;const out=x.createGain();out.gain.value=.55;out.connect(x.destination);
  const ch=(type,f,q)=>{const s=x.createBufferSource(),b=x.createBiquadFilter(),g=x.createGain();s.buffer=n;s.loop=true;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(out);s.start(0,Math.random()*2);return{b,g}};
  AU={x,out,wind:ch('bandpass',500,.5),road:ch('lowpass',190,.4),chain:ch('bandpass',2600,3),rain:ch('highpass',1500,.3),bug:ch('bandpass',4300,28),nt:0,bt:2}}catch(_){}}
function tick(f,v,l,t0,type='square',f2){const x=AU.x,o=x.createOscillator(),g=x.createGain(),t=x.currentTime+(t0||0);o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+l);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+Math.min(.01,l/3));g.gain.exponentialRampToValueAtTime(.0005,t+l);o.connect(g).connect(AU.out);o.start(t);o.stop(t+l+.02)}
function sound(dt){if(!AU)return;const on=set.snd&&app.st==='ride'&&!document.hidden&&$('dlg').hidden,v=app.v,g=(c,k)=>c.g.gain.setTargetAtTime(on?k:0,AU.x.currentTime,.25);g(AU.wind,Math.min(.5,v*v*.0032+.012));AU.wind.b.frequency.setTargetAtTime(300+v*62,AU.x.currentTime,.3);g(AU.road,Math.min(.5,v*.045));g(AU.chain,legCad>5?.012+Math.min(.02,app.pw*.00006):0);g(AU.rain,wxNow==='rain'?.16:0);g(AU.bug,NIGHT.value>.5&&wxNow!=='rain'?.05*(.6+.4*Math.sin(clock.now*19)):0);if(!on)return;
  if(legCad<5&&v>1.2){AU.nt-=dt;if(AU.nt<0){tick(3300+Math.random()*500,.022,.012);AU.nt=Math.max(.035,.62/v)}}
  AU.bt-=dt;if(AU.bt<0){AU.bt=2.5+Math.random()*7;if(NIGHT.value<.4&&wxNow!=='rain'){const f=2600+Math.random()*1800,n=2+Math.random()*5|0,vol=.012+Math.random()*.03;if(Math.random()<.14)for(let i=0;i<5;i++)tick(2300-i*40,.02,.16,i*.17,'sine',1900);else for(let i=0;i<n;i++)tick(f*(1+Math.random()*.2),vol,.07+Math.random()*.06,i*(.1+Math.random()*.05),'sine',f*(.75+Math.random()*.5))}}}
