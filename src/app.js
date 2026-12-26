/* ===== アプリ本体 ===== */
const store={get(k,d){try{return JSON.parse(localStorage.getItem('michi.'+k))??d}catch(_){return d}},set(k,v){try{localStorage.setItem('michi.'+k,JSON.stringify(v))}catch(_){}}};
const set=Object.assign({weight:65,bike:8.5,diff:50,time:'day',wx:'clear',snd:1,q:2,proj:'car',mode:'sim',erg:150,ap:1,est:1},store.get('set',{}));
const own=Object.assign({gems:1200,items:['j.white','f.white','s.now'],j:'white',f:'white',s:'now'},store.get('own',{}));
let scanData=store.get('scan',null),scanObj=null;
const PREVIEW=window.top!==window||!navigator.bluetooth;
const app={st:'load',s:0,v:0,t:0,cam:0,kj:0,log:[],pw:0,up:0};
const fmt=t=>{t=Math.max(0,t|0);const h=t/3600|0,m=(t/60|0)%60,s=String(t%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${s}`:`${m}:${s}`};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
function ask(t,p,btns=[['閉じる']]){$('dt').textContent=t;$('dp').textContent=p;$('db').replaceChildren(...btns.map(([l,f,c])=>{const b=document.createElement('button');b.textContent=l;b.className=c||'ghost';b.onclick=()=>{$('dlg').hidden=true;f?.()};return b}));$('dlg').hidden=false;$('db').lastChild.focus()}
const ui={
  gems(){document.querySelectorAll('.gems').forEach(e=>e.textContent=own.gems.toLocaleString());store.set('own',own)},
  trainer(){$('conn').textContent=TR.on?'接続中：'+TR.name:TR.dev?'再接続する':'Wahooに接続';$('demo').hidden=TR.on;devList();if(app.st==='ride')toast(TR.on?'トレーナーに接続しました':'トレーナーの接続が切れました')},
  course(){$('cname').textContent=C.name;$('cnote').textContent=C.note||'';$('fd').textContent=(C.len/1000).toFixed(1)+' km';$('fu').textContent=Math.round(C.up)+' m';$('fg').textContent=((C.y[C.n-1]-C.y[0])/C.len*100).toFixed(1)+' %';profile($('hprof'),-1);const r=store.get('resume.'+C.id,0);$('cont').hidden=!(r>150&&r<C.len-100);$('cont').textContent=`続きから（${(r/1000).toFixed(1)} km地点）`}};
let tt;function toast(m){$('msg').textContent=m;$('msg').style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>$('msg').style.opacity=0,2600)}
const GC=g=>g<-1?'#7fb4dc':g<2?'#6aa84f':g<5?'#f1c21b':g<8?'#ef8a17':g<11?'#d8432b':'#8c1d2c';
function profile(c,s){const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio);if(!w)return;if(c.width!==w*d|0||c.height!==h*d|0){c.width=w*d;c.height=h*d}const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
  const r=Math.max(40,C.max-C.min),Y=y=>h-6-(y-C.min)/r*(h-14);for(let x=0;x<w;x+=2){const a=at(x/w*C.len),y0=a.y,b=at(Math.min(C.len,(x+4)/w*C.len)),gr=(b.y-y0)/Math.max(1,4/w*C.len)*100;g.fillStyle=GC(gr);g.globalAlpha=s>=0&&x/w*C.len<s?1:s<0?1:.5;g.fillRect(x,Y(y0),2.2,h)}g.globalAlpha=1;
  if(s>=0){const x=s/C.len*w,a=at(s);g.fillStyle='#10202e';g.fillRect(x-1,0,2,h);g.beginPath();g.arc(x,Y(a.y),6,0,7);g.fill();g.fillStyle='#ffd21a';g.beginPath();g.arc(x,Y(a.y),3.5,0,7);g.fill()}}

/* --- 起動とコース --- */
const NIHON={id:'nihondaira',name:'日本平',note:'清水側の市街地から農道を抜けて山頂へ。晴れた日は正面に富士山。',hw:2.5,ll:DATA.route};
let rider,ghost,def=NIHON;
function buildRider(){if(rider)scene.remove(rider.root);const t0=performance.now();rider=makeRider({jersey:own.j,frame:own.f,scan:own.f==='scan'?scanObj:null});app.rt=performance.now()-t0;scene.add(rider.root);if(!ghost){ghost=makeRider({ghost:true});scene.add(ghost.root);ghost.root.visible=false}}
const SE={now:0,sakura:1,momiji:2};
async function openCourse(d){app.st='load';$('ride').disabled=true;$('ride').textContent='地形を準備中';def=d;SEASON.value=SE[own.s]||0;
  const ll=d.ll;try{await makeCourse(d.id,d.name,ll,d.hw||3,d.eles,d.note)}catch(e){ask('このコースは作れませんでした','別の道でお試しください。');if(d!==NIHON)return openCourse(NIHON);throw e}
  resetCity();await landmarks();await loadReal();resetWorld();buildLM();app.s=Math.min(30,C.len*.1);app.v=0;ui.course();weather();noteReal();app.st='home';heroCam();placeRider(0);
  const t0=performance.now();const w=()=>{if(terrReady()||performance.now()-t0>25000){$('ride').disabled=false;$('ride').textContent='走る'}else setTimeout(w,300)};w()}
/* 実データを読み、道の位置と幅を合わせてから世界を作る */
async function loadReal(){const c0=C,v=V,w=ms=>new Promise(r=>setTimeout(r,ms));C.rw=new Float32Array(C.n).fill(C.hw);$('ride').textContent='道のデータを読み込み中';await Promise.race([prefetch(),w(11000)]);if(C!==c0)return;fitRoad();v.ready=1;let k=0;{const R=[];for(const q of v.q){R.push(...q.r);useTile({b:q.b,r:[]});if(++k%3===0)await brk()}v.q=[];await netAdd(R);if(C!==c0)return}$('ride').textContent='街の情報を読み込み中';const pl=plLoad();const o=Promise.all([osmLoad(),Promise.race([pl,w(8500)])]).then(r=>r[0]);pl.then(()=>{if(C===c0)noteReal()});const r=await Promise.race([o,w(10000)]);if(r===undefined)o.then(ok=>{if(ok&&C===c0){[...segs.values()].forEach(killSeg);noteReal()}});$('ride').textContent='地形を準備中'}
function noteReal(){const v=V,a=[];if(v.n&&LIVE)a.push(`建物${v.n.toLocaleString()}棟`);if(v.edge)a.push(`道幅${Math.round(v.edge*100)}%`);if(v.pn+v.p2)a.push(`PLATEAU${(v.p2?`立体${v.p2.toLocaleString()}棟・`:'')+`高さ${v.pn.toLocaleString()}棟`}`);if(v.osmN)a.push(`店や信号など${v.osmN}件`);$('cnote').textContent=(C.note||'')+(a.length?` 実データ：${a.join('、')}。`:'')}
function applyQ(){const q=+set.q;density=[.35,.7,1][q];sun.castShadow=q>0;ren.setPixelRatio(Math.min(devicePixelRatio,[.8,1.2,1.7][q]));LODK=[.8,1.05,1.25][q];resize()}
function resize(){const w=innerWidth,h=innerHeight;ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();if(C){if(app.st==='home')ui.course();}}
addEventListener('resize',resize);

/* --- カメラ --- */
const cp=new THREE.Vector3,ct=new THREE.Vector3,o1={},o2={},o3={};let hero=0;
function heroCam(){hero=0;if(C.id==='nihondaira'){const a=at(C.len*.9);cp.set(a.x-560,a.y+210,a.z+900);const f=toXZ(35.3606,138.7274);ct.set(f[0]-1500,900,f[1])}else{const a=at(C.len*.02),b=at(Math.min(C.len,400));cp.set(a.x-a.dx*60-a.dz*40,a.y+45,a.z-a.dz*60+a.dx*40);ct.set(b.x,b.y,b.z)}cam.position.copy(cp);cam.lookAt(ct)}
function camera(dt){
  if(app.st==='home'||app.st==='done'){hero+=dt;const port=cam.aspect<1;cam.fov=C.id==='nihondaira'?(port?34:27):50;cam.updateProjectionMatrix();cam.position.set(cp.x+Math.sin(hero*.05)*60,cp.y+Math.sin(hero*.07)*8,cp.z);cam.lookAt(ct);if(port)cam.rotateX(-.09);else cam.rotateX(-.03);return}
  const f=app.cam===1?(cam.aspect<1?80:72):cam.aspect<1?70:58;if(cam.fov!==f){cam.fov=f;cam.updateProjectionMatrix()}
  const p=rider.root.position,a=at(app.s-3,o2),b=at(app.s+9,o3);let dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  const fp=app.cam===1;if(FPV.value!==+fp){FPV.value=+fp;rider.head(!fp);$('hud').classList.toggle('fp',fp);cam.near=fp?.09:.5;cam.updateProjectionMatrix()}
  if(fp){/* 頭の位置から。ハンドルと手が下に見える */rider.root.updateMatrixWorld(true);const e=rider.eye;fv.set(e[0],e[1],e[2]);rider.root.localToWorld(fv);cam.position.copy(fv);const c=at(app.s+14,o3),yw=rider.root.rotation.y,cy=Math.atan2(c.x-fv.x,c.z-fv.z);let dy=((cy-yw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;fpY+=(Math.max(-.5,Math.min(.5,dy))-fpY)*Math.min(1,dt*3);const ya=yw+fpY*.75,pt=Math.atan(o1.g||0)*.8-(cam.aspect<1?.33:.36);cam.rotation.order='YXZ';cam.rotation.set(pt,ya+Math.PI,rider.root.rotation.z*-.5);return}
  if(app.cam===3){const k=app.snap?1:1-Math.exp(-dt*7);app.snap=0;const w=cam.aspect<1?4.1:3.3,tx=p.x-dz*w+dx*.5,tz=p.z+dx*w+dz*.5,ty=Math.max(p.y+1.15,groundY(tx,tz)+.7);cam.position.x+=(tx-cam.position.x)*k;cam.position.y+=(ty-cam.position.y)*k;cam.position.z+=(tz-cam.position.z)*k;cam.lookAt(p.x+dx*.2,p.y+(cam.aspect<1?.6:.45),p.z+dz*.2);return}
  const D=app.cam===2?16:cam.aspect<1?5.6:4.6,H=app.cam===2?8:2.15,tx=p.x-dx*D-dz*.55,tz=p.z-dz*D+dx*.55,back=at(app.s-D,o2);const ty=Math.max(back.y+H*.8,p.y+H,groundY(tx,tz)+.9);
  const k=app.snap?1:1-Math.exp(-dt*5);app.snap=0;cam.position.x+=(tx-cam.position.x)*k;cam.position.y+=(ty-cam.position.y)*k;cam.position.z+=(tz-cam.position.z)*k;cam.lookAt(p.x+dx*7,p.y+(app.cam===2?0:cam.aspect>1.3?.35:1.25)+(b.y-p.y)*.45,p.z+dz*7)}
let lean=0,yaw=null,fpY=0;const fv=new THREE.Vector3;
function pose(r,s,dt,v,cad){const a=at(s,o1),b=at(s+6,o2);const lx=-a.dz*-1.1,lz=a.dx*-1.1;r.root.position.set(a.x+lx,a.y+.005,a.z+lz);r.root.rotation.order='YXZ';let ty=Math.atan2(a.dx,a.dz),yr=0;if(r===rider){if(yaw===null||app.snap||dt===0)yaw=ty;const df=((ty-yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI,st=df*(1-Math.exp(-dt*9));yaw+=st;yr=dt>0?st/dt:0;ty=yaw}r.root.rotation.y=ty;r.root.rotation.x=-Math.atan(a.g);
  if(r===rider){const L=Math.max(-.36,Math.min(.36,Math.atan(-yr*v/9.8)));lean+=(L-lean)*Math.min(1,dt*2.6)}r.step(dt,v,cad,a.g,r===rider?lean:0);return a}
/* 脚の回転：実測rpmがあればそれを、無ければ出力と勾配から推定（画面のrpm表示には使わない） */
let legCad=0;
function legs(dt){const P=app.pw,g=C?at(app.s,o1).g*100:0,real=app.cad>15?app.cad:0,want=app.st!=='ride'||P<8?0:real||Math.max(52,Math.min(96,74+P*.06-Math.max(0,g)*2));
  legCad+=(want-legCad)*Math.min(1,dt*(want?3.5:2.2));if(!want&&legCad<4)legCad=0;return legCad}
const placeRider=dt=>pose(rider,app.s,dt,app.v,legs(dt));

/* --- 走行 --- */
let wake=null;
async function start(from){from=typeof from==='number'?from:0;audio();app.st='ride';legCad=0;Object.assign(app,{pw:0,cad:null,s:from||Math.min(8,C.len*.05),hrs:0,hrn:0,idle:0,v:0,t:0,kj:0,up:0,log:[],snap:1,next:(from/1000|0)*1000+1000});C.cl?.forEach(c=>c.d=0);LMK.forEach(l=>l.seen=0);app.s0=app.s;app.ann=-9;V.an.forEach(a=>a.done=0);$('home').hidden=true;$('hud').hidden=false;$('demo').hidden=TR.on;placeRider(.01);resize();
  app.best=from?null:store.get('best.'+C.id,null);$('gho').hidden=!app.best;ghost.root.visible=!!app.best;TR.sent=null;
  try{wake=await navigator.wakeLock?.request('screen')}catch(_){}
  if(!PREVIEW)try{await document.documentElement.requestFullscreen()}catch(_){}
  toast(app.best?'前回の自分と勝負！':C.name+' スタート')}
document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&app.st==='ride')try{wake=await navigator.wakeLock?.request('screen')}catch(_){}});
function physics(dt){const a=at(app.s,o1),m=set.weight+set.bike,P=TR.on?(clock.now-(TR.pt||0)<4?TR.power:0):+$('dw').value;app.pw=P;
  const hr=senVal('hr'),sc=senVal('cad');if(hr){app.hrs+=hr*dt;app.hrn+=dt}
  if(set.ap&&P<1&&app.v<.25){if((app.idle+=dt)>2){app.v=0;app.cad=TR.on?null:0;if(app.idle-dt<=2)$('auto').hidden=false;return}}else if(app.idle){app.idle=0;$('auto').hidden=true}
  app.cad=sc!=null?sc:TR.on?(TR.cad!=null&&clock.now-(TR.ct||0)<4?TR.cad:null):P?78+Math.sin(clock.now*.3)*3:0;
  const n=Math.max(1,Math.ceil(dt/.05)),h=dt/n;for(let i=0;i<n;i++){const v=app.v,F=Math.min(P*.97/Math.max(v,1.2),260)-m*9.81*(Math.sin(Math.atan(a.g))+.0045)-.5*1.2*.34*v*v;app.v=Math.min(23,Math.max(0,v+F/m*h))}
  const y=a.y;app.s+=app.v*dt;app.t+=dt;app.kj+=P*dt/1000;const b=at(app.s,o1);app.up+=Math.max(0,b.y-y);
  if(!app.log.length||app.t-app.log[app.log.length-1][0]>=1)app.log.push([+app.t.toFixed(1),+app.s.toFixed(1),P|0,app.cad==null?0:app.cad|0,+b.y.toFixed(1)]);
  if(TR.on){if(set.mode==='erg')TR.erg(set.erg);else{const f=at(app.s+app.v*.8,o2);TR.grade(f.g*100*set.diff/100)}}
  if(app.t-(app.sv||0)>10||app.t<app.sv){app.sv=app.t;store.set('resume.'+C.id,Math.round(app.s))}advise();
  if(app.s>app.next){own.gems+=5;ui.gems();toast(`${app.next/1000} km 通過　ライドポイント +5`);app.next+=1000}
  if(app.t-(app.ann||-9)>12&&app.s>120){const a=V.an.find(a=>!a.done&&a.s>app.s+5&&a.s<app.s+110);if(a){V.an.forEach(b=>{if(b.t===a.t)b.done=1});app.ann=app.t;toast('この近く：'+a.t)}}
  if(app.s>=C.len-1)finish(true)}
function hud(){const a=at(app.s,o1),g=a.g*100;$('nw').textContent=app.pw|0;$('nv').textContent=(app.v*3.6).toFixed(0);$('nc').textContent=app.cad==null?'–':app.cad|0;$('ng').textContent=Math.abs(g).toFixed(0)+'%';$('dn').textContent=g>.5?'上り':g<-.5?'下り':'平坦';
  $('nd').textContent=(app.s/1000).toFixed(2);$('ne').textContent=Math.round(a.y);$('nt').textContent=fmt(app.t);const hr=senVal('hr');$('nh').parentNode.hidden=hr==null;$('mini').style.marginTop=hr==null?'':'34px';if(hr!=null)$('nh').textContent=hr;const av=app.t>20?(app.s-app.s0)/app.t:0;$('eta').textContent=av>.8?`あと ${Math.max(1,Math.round((C.len-app.s)/av/60))}分`:`残り ${((C.len-app.s)/1000).toFixed(1)}km`;minimap();cyclo();profile($('prof'),app.s);
  if(app.best){const i=app.best.p.findIndex(q=>q>=app.s),d=(i<0?app.best.p.length:i)-app.t;$('gho').replaceChildren(Object.assign(document.createElement('small'),{textContent:'前回より '}),(d>=0?'−':'+')+fmt(Math.abs(d)))}}
function ghostStep(dt){if(!app.best||app.st!=='ride')return;const p=app.best.p,i=Math.min(p.length-2,app.t|0),s=i<0?0:Math.min(p[p.length-1],mix(p[i],p[i+1],Math.min(1,app.t-i))),v=(p[i+1]-p[i])||0;ghost.root.visible=Math.abs(s-app.s)>2.5||0;pose(ghost,s,dt,v,v?80:0);ghost.root.position.x-=o1.dz*1;ghost.root.position.z+=o1.dx*1}
function finish(full){if(app.st!=='ride')return;app.st='done';ghost.root.visible=false;try{wake?.release()}catch(_){}
  if(document.fullscreenElement)document.exitFullscreen();TR.last=0;TR.grade(0);$('auto').hidden=true;store.set('resume.'+C.id,full?0:Math.round(app.s));const km=(app.s-app.s0)/1000,gain=Math.round(km*8+app.up*.15)+(full?50:0);own.gems+=gain;ui.gems();
  let rec=false;if(full&&app.s0<60){const o=app.best;if(!o||app.t<o.t){rec=!!o;const p=[];let j=0;for(let t=0;t<=app.t;t++){while(j<app.log.length-1&&app.log[j][0]<t)j++;p.push(Math.round(app.log[j][1]*10)/10)}store.set('best.'+C.id,{t:app.t,p})}}
  const av=app.log.reduce((a,b)=>a+b[2],0)/(app.log.length||1);if(km>.05)addHist({d:Date.now(),id:C.id,name:C.name,t:Math.round(app.t),km:+km.toFixed(2),up:Math.round(app.up),w:av,kj:Math.round(app.kj),hr:app.hrn>5?Math.round(app.hrs/app.hrn):0,full:full?1:0});$('hud').hidden=true;$('res').hidden=false;$('rt').textContent=full?C.name+' 完走！':'おつかれさまでした';$('rs').textContent=(rec?'自己ベスト更新。':'')+`ライドポイントを ${gain} もらいました。`;
  $('rb').innerHTML=[[fmt(app.t),'時間'],[km.toFixed(2)+' km','距離'],[Math.round(app.up)+' m','獲得標高'],[Math.round(av)+' W','平均パワー'],[(app.t?km/app.t*3600:0).toFixed(1),'平均 km/h'],[Math.round(app.kj)+' kJ','運動量'],...(app.hrn>5?[[Math.round(app.hrs/app.hrn),'平均心拍']]:[])].map(q=>`<div>${q[0]}<small>${q[1]}</small></div>`).join('');$('rx').hidden=window.top!==window||app.log.length<5;app.end=Date.now();$('rh').focus()}
$('rx').onclick=()=>{const t0=app.end-app.t*1000,x=app.log.map(l=>{const a=at(l[1]),g=toLL(a.x,a.z);return`<Trackpoint><Time>${new Date(t0+l[0]*1000).toISOString()}</Time><Position><LatitudeDegrees>${g[0].toFixed(6)}</LatitudeDegrees><LongitudeDegrees>${g[1].toFixed(6)}</LongitudeDegrees></Position><AltitudeMeters>${l[4]}</AltitudeMeters><DistanceMeters>${(l[1]-app.s0).toFixed(1)}</DistanceMeters><Cadence>${Math.min(254,l[3])}</Cadence><Extensions><TPX xmlns="http://www.garmin.com/xmlschemas/ActivityExtension/v2"><Watts>${l[2]}</Watts></TPX></Extensions></Trackpoint>`}).join('');
  const f=`<?xml version="1.0" encoding="UTF-8"?><TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="Biking"><Id>${new Date(t0).toISOString()}</Id><Lap StartTime="${new Date(t0).toISOString()}"><TotalTimeSeconds>${app.t.toFixed(1)}</TotalTimeSeconds><DistanceMeters>${(app.s-app.s0).toFixed(1)}</DistanceMeters><Calories>${Math.round(app.kj)}</Calories><Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>${x}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([f],{type:'application/xml'}));a.download='michi-ride.tcx';a.click()};
$('rh').onclick=()=>{$('res').hidden=true;$('home').hidden=false;app.st='home';app.s=Math.min(30,C.len*.1);heroCam();ui.course()};
$('ride').onclick=start;$('camb').onclick=()=>{app.cam=(app.cam+1)%4;app.snap=1;toast(['うしろから','自分の目線','上から','横から'][app.cam])};
$('pau').onclick=()=>ask('一時停止中','終わっても、記録とライドポイントは残り、次は続きから走れます。',[['終わる',()=>finish(false)],['写真を撮る',()=>photo()],['続ける',null,'pri']]);$('cont').onclick=()=>start(store.get('resume.'+C.id,0));$('phb').onclick=photo;
$('dw').oninput=()=>$('dwv').textContent=$('dw').value+'W';
$('conn').onclick=()=>trainerClick();async function trainerClick(){if(TR.on)return ask('接続中です',`${TR.name}（${TR.mode==='FTMS'?'FTMS':'Wahoo'}方式）につながっています。`,[['閉じる'],['切断する',()=>{TR.stop=true;TR.dev.gatt.disconnect()}]]);
  if(PREVIEW)return ask('この画面ではBluetoothを使えません','Wahooとの接続は、アプリのファイルを自分のURLで公開し、AndroidのChromeで開いたときに使えます。ここでは「おためし」のスライダーで走れます。');
  TR.stop=false;$('conn').textContent='接続しています';try{await TR.connect(TR.dev&&!TR.on?TR.dev:null)}catch(e){ui.trainer();if(e.name!=='NotFoundError')ask('接続できませんでした','ZwiftやWahooアプリを閉じ、KICKRを一度こいで起こしてから、もう一度お試しください。')}}

/* --- ショップ --- */
const SHOP=[['ジャージ','j',[['white','スタンダード',0],['tea','茶畑グリーン',150],['fuji','富士ブルー',200],['mikan','みかん',200],['sakura','桜えび',250]]],['フレーム','f',[['white','ホワイト',0],['red','レッド',150],['green','深緑',200],['black','ブラック',200],['scan','自分の愛車',500]]],['景色','s',[['now','いまの季節',0],['sakura','桜の季節',300],['momiji','紅葉の季節',300]]]];
const SW=(t,k)=>t==='j'?`background:linear-gradient(${JERSEY[k][0]} 38%,${JERSEY[k][1]} 38% 52%,${JERSEY[k][0]} 52% 56%,${JERSEY[k][1]} 56% 60%,${JERSEY[k][0]} 60% 82%,${JERSEY[k][2]} 82%)`:t==='f'?(k==='scan'?(scanData?`background:center/cover url(${scanData.src})`:'background:repeating-linear-gradient(45deg,#0b4da2 0 10px,#3f79c0 10px 20px)'):`background:linear-gradient(100deg,${FRAME[k]},${FRAME[k]} 55%,#ffffff90 60%,${FRAME[k]} 66%)`):`background:${{now:'linear-gradient(#8fc0e6 45%,#4c7a35 45%)',sakura:'linear-gradient(#a9d2ef 40%,#f7b9cb 40% 75%,#6f9a4a 75%)',momiji:'linear-gradient(#9cc4e3 40%,#d9622b 40% 60%,#efab35 60% 78%,#74572f 78%)'}[k]}`;
function shop(){$('shopc').innerHTML=SHOP.map(([t,k,l])=>`<h3>${t}</h3><div class="items">${l.map(([i,n,p])=>{const has=own.items.includes(k+'.'+i),on=own[k]===i;return`<div class="it ${on?'on':''}"><div class="sw" style="${SW(k,i)}"></div><b>${n}</b><button data-k="${k}" data-i="${i}" data-p="${p}" data-n="${n}">${on?'使用中':has?'使う':`<i class="jem"></i>${p}`}</button></div>`}).join('')}</div>`).join('')+
  `<h3>ライドポイントを追加</h3><p class="warn">試作版のため、お金はかかりません。押すとテスト用のライドポイントが増えます。金額は案です。</p><div class="items">${[[160,'160円'],[980,'900円'],[3200,'2,800円']].map(([g,y])=>`<div class="it"><b><i class="jem"></i> ${g.toLocaleString()} ポイント</b><span class="note">${y}（案）</span><button data-g="${g}">テスト追加</button></div>`).join('')}</div>`}
$('shopc').onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.g){own.gems+=+d.g;ui.gems();return shop()}
  const id=d.k+'.'+d.i,use=()=>{if(d.i==='scan'&&!scanData){open_('scan');return}own[d.k]=d.i;ui.gems();if(d.k==='s'){SEASON.value=SE[d.i];[...segs.values()].forEach(killSeg)}else buildRider(),placeRider(0);shop()};
  if(own.items.includes(id))return use();if(own.gems<d.p)return ask('ライドポイントが足りません',`あと ${d.p-own.gems} ポイント必要です。走ってためるか、下から追加できます。`);
  ask(`「${d.n}」を手に入れますか？`,`${d.p} ライドポイントを使います。`,[['やめる'],['手に入れる',()=>{own.gems-=d.p;own.items.push(id);use()},'pri']])};

/* --- 愛車スキャン：写真の上で骨組みを合わせ、寸法と色を3Dに写す --- */
const PT=[['rear','後輪の中心'],['front','前輪の中心'],['bb','ペダルの軸'],['seat','フレームとサドル棒の境目'],['saddle','サドルの上'],['htop','ハンドル側フレームの上'],['hbot','ハンドル側フレームの下'],['bar','ブレーキの握り']];
const SK=[['rear','bb'],['bb','seat'],['seat','htop'],['bb','hbot'],['htop','hbot'],['hbot','front'],['seat','rear'],['seat','saddle'],['htop','bar']];
let sc=null;
async function scanInit(){scanObj=null;if(scanData)try{const im=await loadImg(scanData.src);scanObj={...scanData,img:im,w:im.width,h:im.height}}catch(_){scanData=null}}
function scan(){const has=own.items.includes('f.scan');$('scanc').innerHTML=!has?`<p>自転車を真横から撮った写真で、実車の寸法・色・ロゴを写した3Dの愛車を作ります。</p><canvas id="sdemo" style="width:100%;aspect-ratio:16/9;background:var(--g);border-radius:12px;margin:12px 0"></canvas><div class="row"><button class="pri go" id="sbuy"><i class="jem"></i> 500 で解放する</button></div>`:
  `<p>右側（チェーン側）を真横から、車体全体が入るように撮ってください。写真はこの端末の中だけで使います。</p><div class="row"><button class="pri" id="spick">${sc?'写真を変える':'写真を撮る・選ぶ'}</button><button class="ghost" id="sflip" ${sc?'':'hidden'}>左右反転</button><button class="ghost" id="sdone" ${sc?'':'hidden'}>この自転車で走る</button></div><input type="file" id="sfile" accept="image/*" hidden><p class="note" id="sh" style="margin:10px 0">${sc?'丸を動かして、写真の自転車に骨組みを合わせてください。':''}</p><div id="sc"></div>`;
  if(!has){drawSk($('sdemo').getContext('2d'));$('sbuy').onclick=()=>{if(own.gems<500)return ask('ライドポイントが足りません','走ってためるか、ショップで追加できます。');own.gems-=500;own.items.push('f.scan');ui.gems();scan()};return}
  $('spick').onclick=()=>$('sfile').click();$('sfile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const b=await createImageBitmap(f,{imageOrientation:'from-image'}),k=Math.min(1,1024/Math.max(b.width,b.height)),c=cv(Math.round(b.width*k),Math.round(b.height*k));c.getContext('2d').drawImage(b,0,0,c.width,c.height);scStart(c)}catch(_){ask('写真を開けませんでした','JPEGかPNGの写真でお試しください。')}};
  if(!sc)return;$('sflip').onclick=()=>{const c=cv(sc.c.width,sc.c.height),g=c.getContext('2d');g.scale(-1,1);g.drawImage(sc.c,-c.width,0);sc.c=c;for(const k in sc.p)sc.p[k][0]=c.width-sc.p[k][0];[sc.p.rear,sc.p.front]=[sc.p.rear,sc.p.front];scDraw()};$('sdone').onclick=scDone;
  $('sc').append(sc.v);scDraw()}
function scStart(c){const w=c.width,h=c.height,s=Math.min(w*.62,h*.95),x0=w/2,y0=h*.72+0;const p={};for(const[k]of PT)p[k]=[x0+BASE[k][0]*s,y0-(BASE[k][1]-.34)*s];const v=cv(w,h);sc={c,p,v,cur:null};
  const pos=e=>{const r=v.getBoundingClientRect();return[(e.clientX-r.left)/r.width*w,(e.clientY-r.top)/r.height*h]};
  v.onpointerdown=e=>{const q=pos(e);let b=1e9;for(const k in p){const d=Math.hypot(p[k][0]-q[0],p[k][1]-q[1]);if(d<b){b=d;sc.cur=k}}if(b>w*.09){sc.cur=null;return}v.setPointerCapture(e.pointerId);sc.of=[p[sc.cur][0]-q[0],p[sc.cur][1]-q[1]];$('sh').textContent=PT.find(q=>q[0]===sc.cur)[1];scDraw()};
  v.onpointermove=e=>{if(!sc.cur||!e.buttons)return;const q=pos(e);p[sc.cur]=[Math.min(w,Math.max(0,q[0]+sc.of[0])),Math.min(h,Math.max(0,q[1]+sc.of[1]))];scDraw()};v.onpointerup=()=>{sc.cur=null;scDraw()};scan()}
function drawSk(g){const c=g.canvas;c.width=800;c.height=450;const P=k=>[400+BASE[k][0]*400,390-BASE[k][1]*340];g.lineCap='round';g.strokeStyle='#10202e';g.lineWidth=10;for(const k of['rear','front']){g.beginPath();g.arc(...P(k),124,0,7);g.stroke()}g.strokeStyle='#c4161c';g.lineWidth=15;for(const[a,b]of SK){g.beginPath();g.moveTo(...P(a));g.lineTo(...P(b));g.stroke()}for(const[k]of PT){g.fillStyle='#ffd21a';g.beginPath();g.arc(...P(k),13,0,7);g.fill();g.strokeStyle='#10202e';g.lineWidth=4;g.stroke()}}
function scDraw(){const{v,c,p,cur}=sc,g=v.getContext('2d'),u=v.width/400;g.drawImage(c,0,0);g.lineWidth=2.4*u;g.strokeStyle='#ffd21a';g.beginPath();for(const[a,b]of SK){g.moveTo(...p[a]);g.lineTo(...p[b])}g.stroke();const R=Math.hypot(p.front[0]-p.rear[0],p.front[1]-p.rear[1])*.349/.99;for(const k of['rear','front']){g.beginPath();g.arc(...p[k],R,0,7);g.stroke()}
  for(const k in p){g.beginPath();g.arc(...p[k],(k===cur?10:7)*u,0,7);g.fillStyle=k===cur?'#ffd21a80':'#0b4da2';g.fill();g.strokeStyle='#fff';g.lineWidth=2*u;g.stroke()}
  if(cur){const[x,y]=p[cur],r=52*u,cx=x<v.width/2?v.width-r-8*u:r+8*u,cy=r+8*u;g.save();g.beginPath();g.arc(cx,cy,r,0,7);g.clip();g.drawImage(c,x-r/2.6,y-r/2.6,r*2/2.6,r*2/2.6,cx-r,cy-r,r*2,r*2);g.restore();g.strokeStyle='#ffd21a';g.beginPath();g.arc(cx,cy,r,0,7);g.moveTo(cx-9*u,cy);g.lineTo(cx+9*u,cy);g.moveTo(cx,cy-9*u);g.lineTo(cx,cy+9*u);g.stroke()}}
async function scDone(){let{p,c}=sc;if(p.front[0]<p.rear[0])return ask('自転車の向きが逆です','前輪が右に来るように「左右反転」を押してから、丸を合わせてください。');
  const s=Math.hypot(p.front[0]-p.rear[0],p.front[1]-p.rear[1])/.99;if(s<60)return ask('丸の位置を確かめてください','前輪と後輪の丸が近すぎます。');
  const ex=[(p.front[0]-p.rear[0])/.99,(p.front[1]-p.rear[1])/.99],ey=[ex[1],-ex[0]],q={};for(const k in p){const d=[p[k][0]-p.rear[0],p[k][1]-p.rear[1]];q[k]=[(d[0]*ex[0]+d[1]*ex[1])/s/s-.5,(d[0]*ey[0]+d[1]*ey[1])/s/s+.34]}
  const ok=Object.entries(q).every(([k,v])=>Math.hypot(v[0]-BASE[k][0],v[1]-BASE[k][1])<.3);if(!ok)return ask('骨組みが自転車の形から外れています','丸の位置をもう一度合わせてください。触ると場所の名前が出ます。');
  const m=[p.rear[0]+.5*ex[0]-.34*ey[0],p.rear[1]+.5*ex[1]-.34*ey[1],ex[0],ex[1],ey[0],ey[1]];scanData={src:c.toDataURL('image/jpeg',.8),pts:q,m};store.set('scan',scanData);await scanInit();own.f='scan';ui.gems();buildRider();placeRider(0);$('scan').hidden=true;ask('愛車ができました','次に走るときから、この自転車で走ります。',[['閉じる'],['走る',()=>{closeAll();if(app.st==='home'&&!$('ride').disabled)start()},'pri']])}

/* --- 地図で選ぶ --- */
let map,pts=[],marks=[],line,found=null,seq=0;
const css=(t,a)=>new Promise((ok,ng)=>{const e=Object.assign(document.createElement(t),a);e.onload=ok;e.onerror=ng;document.head.append(e)});
const offline=()=>{$('leaf').innerHTML=`<p class="warn" style="margin:14px">このプレビュー画面では外部の地図を読み込めません。自分のURLで公開すると、ここに地図が出て全国の道を選べます。</p>`;$('mrow').hidden=$('sf').hidden=true;$('mi').textContent='いま走れるコース'};
async function openMap(){$('mp').textContent=set.proj==='car'?'大きな道':'自転車向き';savedList();if(!LIVE)return offline();if(map)return setTimeout(()=>map.invalidateSize(),50);
  try{const u='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';await Promise.all([css('link',{rel:'stylesheet',href:u+'leaflet.css'}),css('script',{src:u+'leaflet.js'})])}catch(_){return offline()}
  map=L.map('leaf',{zoomControl:false}).setView([34.982,138.478],14);const a='<a href="https://maps.gsi.go.jp/development/ichiran.html">国土地理院</a>';const s=L.tileLayer(GSI+'std/{z}/{x}/{y}.png',{maxZoom:18,attribution:a}).addTo(map);L.control.layers({地図:s,写真:L.tileLayer(GSI+'seamlessphoto/{z}/{x}/{y}.jpg',{maxZoom:18,attribution:a})}).addTo(map);map.on('click',e=>{pts.push([e.latlng.lat,e.latlng.lng]);route()})}
async function route(){const me=++seq;marks.forEach(m=>m.remove());marks=pts.map((p,i)=>L.marker(p,{draggable:true,icon:L.divIcon({className:'',iconSize:[28,28],html:`<div class="pin">${i?i===pts.length-1?'G':i:'S'}</div>`})}).addTo(map).on('dragend',e=>{const q=e.target.getLatLng();pts[i]=[q.lat,q.lng];route()}));line?.remove();found=null;$('mg').disabled=true;
  if(pts.length<2){$('mi').textContent=pts.length?'次にゴールをタップしてください。':'地図をタップして、スタート、通過点、ゴールの順に置いてください。';return}$('mi').textContent='道を探しています';
  try{const r=await fetch(`https://routing.openstreetmap.de/routed-${set.proj}/route/v1/driving/${pts.map(p=>p[1].toFixed(6)+','+p[0].toFixed(6)).join(';')}?overview=full&geometries=geojson&continue_straight=true`),j=await r.json();if(me!==seq)return;if(j.code!=='Ok')throw 0;
    const R=j.routes[0],ll=R.geometry.coordinates.map(c=>[c[1],c[0]]);line=L.polyline(ll,{color:'#0b4da2',weight:7,opacity:.85}).addTo(map);if(R.distance<150)return $('mi').textContent='短すぎます。もう少し先をゴールにしてください。';if(R.distance>120000)return $('mi').textContent='長すぎます。120km以内にしてください。';found={ll,d:R.distance};$('mi').textContent=`${(R.distance/1000).toFixed(1)} km の道が見つかりました。`;$('mg').disabled=false}
  catch(_){if(me===seq)$('mi').textContent='道が見つかりませんでした。点を道の近くに動かしてください。'}}
$('mu').onclick=()=>{if(map){pts.pop();route()}};$('mr').onclick=()=>{if(map&&pts.length>1){pts.reverse();route()}};$('mp').onclick=()=>{set.proj=set.proj==='car'?'bike':'car';store.set('set',set);$('mp').textContent=set.proj==='car'?'大きな道':'自転車向き';if(pts.length>1)route()};
const place=async q=>{const r=await fetch('https://msearch.gsi.go.jp/address-search/AddressSearch?q='+encodeURIComponent(q));return(await r.json())[0]};
$('sf').onsubmit=async e=>{e.preventDefault();const q=$('sq').value.trim();if(!q||!map)return;$('sq').blur();try{const j=await place(q);if(!j)throw 0;map.setView([j.geometry.coordinates[1],j.geometry.coordinates[0]],15)}catch(_){$('mi').textContent='見つかりませんでした。市町村名から入れてみてください。'}};
$('mg').onclick=()=>{const f=found;if(!f)return;const n=new Date,name=($('sq').value.trim()||'マイコース')+` ${(f.d/1000).toFixed(1)}km`,k=Math.max(1,Math.ceil(f.ll.length/3000)),d={id:'c'+n.getTime().toString(36),name,note:'地図で選んだコース',hw:set.proj==='car'?3.1:2.5,ll:f.ll.filter((_,i)=>i%k===0||i===f.ll.length-1).map(p=>p.map(v=>+v.toFixed(5)))};store.set('courses',[d,...store.get('courses',[])].slice(0,12));closeAll();openCourse(d)};
function savedList(){const l=[NIHON,{...NIHON,id:'nihondaira-dn',name:'日本平（下り）',note:'山頂から清水の街へ。駿河湾側へ一気に下る。',ll:[...NIHON.ll].reverse()},...store.get('courses',[])];$('saved').replaceChildren(...l.map(d=>{const b=document.createElement('button');b.textContent=d.name;b.onclick=()=>{closeAll();openCourse(d)};if(!/^[cg]/.test(d.id))return b;const w=document.createElement('span'),x=document.createElement('button');w.className='sv';x.textContent='×';x.setAttribute('aria-label',d.name+'を削除');x.onclick=()=>ask(`「${d.name}」を削除しますか？`,'走った記録は残ります。',[['やめる'],['削除する',()=>{store.set('courses',store.get('courses',[]).filter(q=>q.id!==d.id));savedList()},'pri']]);w.append(b,x);return w}))}

/* --- 画面の開け閉め --- */
const closeAll=()=>['shop','sets','mapv','scan','histv'].forEach(i=>$(i).hidden=true);
function open_(i){closeAll();$(i).hidden=false;({shop,scan,mapv:openMap,histv:history_,sets:devList}[i])?.()}
document.querySelectorAll('.x').forEach(b=>b.onclick=closeAll);$('gemb').onclick=$('shopb').onclick=()=>open_('shop');$('scanb').onclick=()=>open_('scan');$('mapb').onclick=()=>open_('mapv');$('setb').onclick=()=>open_('sets');$('histb').onclick=()=>open_('histv');$('gpx').onclick=gpxIn;
$('md').onchange=e=>{set.mode=e.target.value;sync()};$('eg').oninput=e=>{set.erg=+e.target.value;sync()};$('es').onchange=e=>{set.est=+e.target.value;sync();[...segs.values()].forEach(killSeg)};$('ap').onchange=e=>{set.ap=+e.target.value;sync()};
const sync=()=>{$('w').value=set.weight;$('wv').textContent=set.weight;$('df').value=set.diff;$('dfv').textContent=set.diff;$('tm').value=set.time;$('wx').value=set.wx;$('sd').value=set.snd;$('md').value=set.mode;$('eg').value=set.erg;$('egv').textContent=set.erg;$('egl').hidden=set.mode!=='erg';$('ap').value=set.ap;$('es').value=set.est;$('ql').value=set.q;store.set('set',set)};
$('w').oninput=e=>{set.weight=+e.target.value;sync()};$('df').oninput=e=>{set.diff=+e.target.value;sync()};$('tm').onchange=e=>{set.time=e.target.value;weather();sync()};$('wx').onchange=e=>{set.wx=e.target.value;$('wxn').textContent='';weather();sync()};$('sd').onchange=e=>{set.snd=+e.target.value;sync();if(set.snd)audio()};$('ql').onchange=e=>{set.q=+e.target.value;sync();applyQ();[...segs.values()].forEach(killSeg)};

/* --- ループ --- */
let last=0,lt=0,ht=0,slow=0,hold=false;
function frame(dt){clock.now+=dt;TIME.value=clock.now;if(!C||app.st==='load')return;
  if(app.st==='ride'){if($('dlg').hidden)physics(dt);if(app.st==='ride'){placeRider(dt);ghostStep(dt)}if((ht+=dt)>.12){ht=0;if(app.st==='ride')hud()}}
  camera(dt);moodStep(dt);if((lt+=dt)>.4){lt=0;lod();roadside(app.s,set.q>1?560:380)}
  const p=app.st==='ride'?rider.root.position:cam.position;sun.target.position.copy(p);sun.position.copy(p).addScaledVector(SUN.value,180);sky.position.copy(cam.position);ren.render(scene,cam)}
function loop(t){requestAnimationFrame(loop);const dt=Math.min(.1,(t-last)/1000);last=t;if(hold)return;frame(dt);
  if(app.st==='ride'&&!document.hidden){slow=dt>.045?slow+dt:Math.max(0,slow-dt*.5);if(slow>4&&ren.getPixelRatio()>.75){slow=0;ren.setPixelRatio(ren.getPixelRatio()*.85);resize()}}}
(async()=>{sync();ui.gems();mood();await initBaked();
  try{const r=await fetch(GSI+'dem_png/14/14493/6490.png',{signal:AbortSignal.timeout(6000)});LIVE=r.ok}catch(_){}
  if(new URLSearchParams(location.search).has('baked'))LIVE=false;
  await scanInit();if(own.f==='scan'&&!scanObj)own.f='white';applyQ();resize();
  C=null;buildRider();requestAnimationFrame(loop);await openCourse(NIHON)})().catch(e=>{console.error(e);$('cname').textContent='表示できませんでした';$('cnote').textContent='ChromeでWebGLが有効か確かめて、もう一度開いてください。'});
if(new URLSearchParams(location.search).has('test'))window.__t={app,TR,frame,THREE,cam,scene,ren,at,lod,segs,nodes,own,set,V:()=>V,mood,weather,W,rider:()=>rider,hud,LMK:()=>LMK,minimap,hist,vtile,blocked,start,finish,hold(v){hold=v},get C(){return C},setSt:s=>app.st=s};
