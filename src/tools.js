/* ===== 便利機能 ===== */
/* 心拍計・ケイデンスセンサー（標準Bluetooth） */
const SN={hr:{v:null,t:0,svc:0x180d,ch:0x2a37,n:'心拍計'},cad:{v:null,t:0,svc:0x1816,ch:0x2a5b,n:'ケイデンスセンサー'}};
function sensorReset(s){
  if(s.listener)s.channel?.removeEventListener('characteristicvaluechanged',s.listener);
  s.listener=null;s.channel=null;s.on=false;s.v=null;s.r=null;s.e=null;s.t=0;
}
async function senConnect(k){
  const s=SN[k];
  if(s.busy)return;
  clearTimeout(s.retry);
  if(s.on){s.stop=true;sensorReset(s);s.dev.gatt.disconnect();s.dev=null;devList();return}
  if(PREVIEW)return ask('Bluetoothを利用できません','Android またはパソコンの Chrome で直接開いてください。');
  s.stop=false;s.busy=true;
  try{
    const dev=await navigator.bluetooth.requestDevice({filters:[{services:[s.svc]}]});
    s.dev=dev;
    dev.addEventListener('gattserverdisconnected',()=>{
      if(s.dev!==dev)return;
      sensorReset(s);devList();if(!s.stop)senRetry(k,0);
    });
    await senOpen(k);
  }catch(e){
    s.stop=true;sensorReset(s);s.dev?.gatt.disconnect();s.dev=null;
    if(e.name!=='NotFoundError')ask('接続できませんでした',s.n+'を起動し、ほかのアプリとの接続を切ってからお試しください。');
  }finally{s.busy=false;devList()}
}
async function senOpen(k){
  const s=SN[k],dev=s.dev,g=await dev.gatt.connect();
  const c=await(await g.getPrimaryService(s.svc)).getCharacteristic(s.ch);
  if(s.stop||s.dev!==dev)return;
  sensorReset(s);s.channel=c;
  s.listener=e=>{if(s.channel===c)(k==='hr'?hrData:cadData)(e.target.value)};
  c.addEventListener('characteristicvaluechanged',s.listener);
  await c.startNotifications();
  if(g.connected&&s.channel===c){s.on=true;devList()}
}
function senRetry(k,n){
  const s=SN[k];
  clearTimeout(s.retry);
  if(n>=6||s.on||s.stop)return;
  s.retry=setTimeout(async()=>{
    if(s.stop||s.on||s.busy||!s.dev)return;
    s.busy=true;
    try{await senOpen(k)}catch(_){sensorReset(s);senRetry(k,n+1)}
    finally{s.busy=false;devList()}
  },2000+n*1500);
}
function hrData(v){
  if(v.byteLength<2)return;
  const f=v.getUint8(0),wide=f&1;
  if(wide&&v.byteLength<3)return;
  const bpm=wide?v.getUint16(1,true):v.getUint8(1);
  SN.hr.v=(f&6)===4||!bpm||bpm>300?null:bpm;
  SN.hr.t=performance.now();
}
function cadData(v){
  if(v.byteLength<1)return;
  const s=SN.cad,f=v.getUint8(0),o=1+(f&1?6:0);
  if(!(f&2)||v.byteLength<o+4)return;
  const r=v.getUint16(o,true),t=v.getUint16(o+2,true),now=performance.now();
  if(s.r!=null&&now-s.lastPacket<6000){
    const dr=(r-s.r)&65535,dt=(t-s.e)&65535,cad=dr/dt*61440;
    if(dt&&dr&&dr<20&&cad<300){s.v=cad;s.t=now}
    else if(now-s.t>2500)s.v=0;
  }else s.v=null;
  s.r=r;s.e=t;s.lastPacket=now;
}
function senVal(k){
  const s=SN[k];
  if(!s.on||s.v==null||performance.now()-s.t>=6000)return null;
  return k==='cad'&&performance.now()-s.t>2500?0:s.v;
}
function devList(){const L=[['トレーナー',TR.on?TR.name:'',()=>trainerClick()],...['hr','cad'].map(k=>[SN[k].n,SN[k].on?SN[k].dev.name||'接続中':'',()=>senConnect(k)])];$('devs').replaceChildren(...L.map(([n,s,f])=>{const d=document.createElement('div'),t=document.createElement('span'),b=document.createElement('button');d.className='dev';t.textContent=n+(s?'：'+s:'');b.className=s?'ghost':'pri';b.textContent=s?'切断':'接続';b.onclick=async()=>{b.disabled=true;await f();b.disabled=false;devList()};d.append(t,b);return d}))}
/* ミニマップ（進行方向が上） */
function minimap(){const c=$('mini'),d=Math.min(2,devicePixelRatio),w=c.clientWidth;if(!w)return;if(c.width!==w*d){c.width=c.height=w*d}const g=c.getContext('2d'),a=at(app.s,minimap.o||(minimap.o={})),k=w/2/230;g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,w);g.save();g.beginPath();g.arc(w/2,w/2,w/2-1,0,7);g.clip();g.fillStyle='rgba(255,255,255,.9)';g.fillRect(0,0,w,w);g.translate(w/2,w*.62);g.rotate(-Math.atan2(a.dx,-a.dz));g.scale(k,k);g.lineJoin=g.lineCap='round';
  const i0=Math.max(0,(app.s-420)/DS|0),i1=Math.min(C.n-1,(app.s+460)/DS|0),path=(p,q)=>{g.beginPath();for(let i=p;i<=q;i+=2)i===p?g.moveTo(C.x[i]-a.x,C.z[i]-a.z):g.lineTo(C.x[i]-a.x,C.z[i]-a.z);g.stroke()},m=Math.min(i1,Math.round(app.s/C.len*(C.n-1)));
  g.strokeStyle='#c3ccd4';g.lineWidth=3/k;for(let s=Math.max(0,(app.s/SEG|0)-4);s<app.s/SEG+5;s++)for(const r of V.rs.get(s)||[]){g.beginPath();r.forEach((p,i)=>i?g.lineTo(p[0]-a.x,p[1]-a.z):g.moveTo(p[0]-a.x,p[1]-a.z));g.stroke()}
  g.strokeStyle='#8fa9c6';g.lineWidth=6/k;path(i0,m);g.strokeStyle='#0b4da2';path(m,i1);for(const l of LMK){g.fillStyle='#c4161c';g.beginPath();g.arc(l.x-a.x,l.z-a.z,5/k,0,7);g.fill()}g.restore();g.fillStyle='#ffd21a';g.strokeStyle='#10202e';g.lineWidth=2;g.beginPath();g.moveTo(w/2,w*.62-9);g.lineTo(w/2+7,w*.62+7);g.lineTo(w/2,w*.62+3);g.lineTo(w/2-7,w*.62+7);g.closePath();g.fill();g.stroke()}
/* サイクルコンピューターの画面 */
let cyT=null;function cyclo(){if(!FPV.value&&cyT)return;if(!cyT){cyT=tex(cv(200,304));SM.screen.map=cyT;SM.screen.needsUpdate=true}const c=cyT.image,g=c.getContext('2d');g.fillStyle='#e8efe9';g.fillRect(0,0,200,304);g.fillStyle='#10202e';g.textAlign='center';[[(app.v*3.6).toFixed(1),'km/h'],[app.pw|0,'W'],[Math.round((at(app.s,cyclo.o||(cyclo.o={})).g||0)*100)+'%','勾配']].forEach(([a,b],i)=>{g.font="700 66px 'Barlow Condensed',sans-serif";g.fillText(a,100,62+i*101);g.font="700 20px 'Zen Kaku Gothic New',sans-serif";g.fillText(b,100,86+i*101);if(i)g.fillRect(10,i*101-3,180,2)});cyT.needsUpdate=true}
/* 先の上りを見つけて知らせる */
function climbs(){const L=[];let i=0;while(i<C.n-1){let j=i,top=i;while(j<C.n-1){j++;if(C.y[j]>C.y[top])top=j;if(C.y[top]-C.y[j]>4||C.s[j]-C.s[top]>160)break}const h=C.y[top]-C.y[i],l=C.s[top]-C.s[i];if(l>250&&h/l>.03&&h>12){L.push({s:C.s[i],l,g:h/l*100});i=top}else i+=8}return C.cl=L}
function advise(){const L=C.cl||climbs(),c=L.find(c=>!c.d&&app.s>c.s-130&&app.s<c.s+60);if(c&&app.t>6&&app.t-(app.ann||-9)>5){c.d=1;app.ann=app.t;toast(`この先 ${c.l>=1000?(c.l/1000).toFixed(1)+' km':Math.round(c.l/10)*10+' m'} の上り　平均${c.g.toFixed(0)}%`)}
  const m=LMK.find(l=>!l.seen&&l.d<320&&Math.abs(app.s-l.s)<170);if(m&&app.t-(app.ann||-9)>5){m.seen=1;app.ann=app.t;toast(m.n)}}
/* 記録。おためしで実機の保存枠を消費しない。旧版の記録は集計から分ける。 */
const hist=()=>[...store.get('hist',[]),...store.get('hist.demo',[])].sort((a,b)=>b.d-a.d);
function addHist(r){
  const key=r.source==='demo'?'hist.demo':'hist';
  return store.set(key,[r,...store.get(key,[])].slice(0,300));
}
function history_(){
  const all=hist(),real=all.filter(r=>r.source==='trainer'),week=Date.now()-6048e5;
  const sum=(title,list)=>{
    const s=list.reduce((a,r)=>[a[0]+r.km,a[1]+r.t,a[2]+r.up],[0,0,0]);
    return '<div class="board sum"><b>'+title+' ・ '+list.length+'回</b><div class="big3"><span>'+s[0].toFixed(1)+'<small>km</small></span><span>'+fmt(s[1])+'<small>時間</small></span><span>'+Math.round(s[2]).toLocaleString()+'<small>m 上昇</small></span></div></div>';
  };
  const row=r=>{
    const d=new Date(r.d);
    return '<div class="hr"><div style="overflow-wrap:anywhere"><b>'+esc(r.name)+'</b><small>'+d.toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+(r.full?'　完走':'')+'</small></div><span>'+r.km.toFixed(1)+' km</span><span>'+fmt(r.t)+'</span><span>'+Math.round(r.w)+' W'+(r.hr?'<small>'+Math.round(r.hr)+' bpm</small>':'')+'</span></div>';
  };
  const block=(title,list,open=false)=>list.length?'<details '+(open?'open':'')+'><summary style="cursor:pointer;padding:12px 0;font-weight:700">'+title+' ・ '+list.length+'回</summary>'+list.map(row).join('')+'</details>':'';
  $('histc').innerHTML=(real.length?sum('実機の直近7日間',real.filter(r=>r.d>week))+sum('実機の保存記録',real):'<p class="note">実機の走行記録はまだありません。</p>')+
    '<p class="note" id="storageNote" role="status"></p><div class="row"><button class="ghost" id="bkup">バックアップを保存</button><button class="ghost" id="rest">バックアップから戻す</button></div>'+
    '<p class="note">体重・心拍・コース・愛車写真などを含むファイルです。共有せず保管してください。</p>'+
    block('実機',real,true)+block('体験走行・おためし（集計外）',all.filter(r=>r.source==='demo'),!real.length)+
    block('旧版（機器不明・集計外）',all.filter(r=>!r.source||r.source==='legacy'))+
    '<div class="row"><button class="ghost" style="color:#9d2a16" id="eraseRideData">この端末のデータを削除</button></div>';
  $('storageNote').textContent=store.status();
  store.flush().then(()=>{if($('storageNote'))$('storageNote').textContent=store.status()});
  $('bkup').onclick=()=>save(new Blob([store.backup()],{type:'application/json'}),'michi-ride-backup.json');
  const replace=async entries=>{
    if(await store.replace(entries))location.reload();
    else ask('変更を完了できませんでした','別のタブを閉じ、保存領域を確認してください。');
  };
  $('rest').onclick=()=>pick('.json,application/json',async f=>{
    try{
      if(f.size>store.maxBytes)throw Error();
      const entries=store.parse(await f.text());
      if(entries.has('scan')){
        const image=await loadImg(entries.get('scan').src);
        if(!image.width||!image.height||image.width>1024||image.height>1024)throw Error();
      }
      ask('バックアップから戻しますか？','現在の記録、ポイント、コース、写真、設定をすべて置き換えます。自分で保存したファイルだけを使ってください。',
        [['戻す',()=>replace(entries)],['やめる',null,'pri']]);
    }catch(_){ask('読み込めませんでした','みちライドで保存した有効なバックアップを選んでください。上限は48 MBです。')}
  });
  $('eraseRideData').onclick=()=>ask('端末のデータを削除しますか？','このブラウザのみちライドの記録、設定、コース、写真、ポイントが消えます。元に戻せません。ダウンロード済みのファイルは残ります。',[['すべて削除',()=>replace(new Map())],['やめる',null,'pri']]);
}
function save(b,n){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)}
function pick(ac,f){const i=document.createElement('input');i.type='file';i.accept=ac;i.onchange=()=>i.files[0]&&f(i.files[0]);i.click()}
/* 写真 */
async function photo(){
  try{
    ren.render(scene,cam);
    const s=ren.domElement,c=cv(s.width,s.height),g=c.getContext('2d');
    g.drawImage(s,0,0);
    const u=Math.min(c.width,c.height)/100,a=at(app.s);
    const label=(text,weight,size,bottom)=>{
      g.font=weight+' '+size*u+'px "Zen Kaku Gothic New",sans-serif';
      g.fillText(text,4*u,c.height-bottom*u,c.width-8*u);
    };
    g.fillStyle='#0b4da2';g.fillRect(0,c.height-19*u,c.width,19*u);
    g.fillStyle='#fff';g.textBaseline='middle';
    label('みちライド　'+C.name,900,4.2,15.5);
    label((app.s/1000).toFixed(2)+' km　標高 '+Math.round(a.y)+' m　'+fmt(app.t),700,3.4,10.5);
    label('国土地理院 地理院タイル・国土交通省 PLATEAU（加工）',500,2.6,6.3);
    label('© OpenStreetMap contributors · openstreetmap.org/copyright',500,2.6,2.7);
    const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.92));
    if(!b)throw Error('photo');
    const f=new File([b],'michi-ride.jpg',{type:'image/jpeg'});
    if(window.top!==window)return toast('公開したページで保存できます');
    try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}}
    catch(e){if(e.name==='AbortError')return}
    save(b,'michi-ride.jpg');
  }catch(_){toast('写真を保存できませんでした。空き容量を確認してください。')}
}
/* GPX */
function gpxCourse(text,filename,online){
  if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error('xml');
  const x=new DOMParser().parseFromString(text,'application/xml');
  if(x.documentElement.localName!=='gpx'||x.getElementsByTagName('parsererror').length)throw Error('xml');
  let track=x.getElementsByTagNameNS('*','trkpt');
  if(track.length<2)track=x.getElementsByTagNameNS('*','rtept');
  if(track.length<2||track.length>100000)throw Error('size');
  const num=s=>s?.trim()?Number(s):NaN;
  const k=Math.ceil(track.length/4000),ll=[],ele=[];let complete=true;
  for(let i=0;i<track.length;i++){
    const e=track[i],a=num(e.getAttribute('lat')),b=num(e.getAttribute('lon'));
    if(!(Math.abs(a)<=85&&Math.abs(b)<=180))throw Error('location');
    const height=num(e.getElementsByTagNameNS('*','ele')[0]?.textContent);
    if(!(height>=-500&&height<=9000))complete=false;
    if(i%k&&i!==track.length-1)continue;
    ll.push([+a.toFixed(5),+b.toFixed(5)]);
    ele.push(height);
  }
  const jp=ll.every(([a,b])=>a>20&&a<46&&b>122&&b<154);
  const name=(x.getElementsByTagNameNS('*','name')[0]?.textContent?.trim()||filename.replace(/\.gpx$/i,'')).slice(0,30);
  const d={id:'g'+Date.now().toString(36),name,note:'GPXから読み込んだコース',hw:3.1,ll};
  if(complete)d.eles=ele;
  else if(!online||!jp)throw Error('height');
  if(!store.validCourse(d))throw Error('distance');
  return d;
}
function gpxIn(){
  pick('.gpx,application/gpx+xml,application/octet-stream,text/xml',async f=>{
    try{
      if(f.size>8*1024*1024)throw Error('size');
      const xml=await f.text(),online=betaOnline()&&LIVE;
      const d=gpxCourse(xml,f.name,online);
      const use=()=>{
        if(!store.set('courses',[d,...store.get('courses',[])].slice(0,12)))return;
        closeAll();openCourse(d);
      };
      if(online)ask('経路の周辺情報を取得しますか？','地形や建物などを表示するため、経路の座標や周辺の範囲を外部の地図サービス等へ送信します。GPXファイル自体は送信しません。',[['読み込む',use],['やめる',null,'pri']]);
      else use();
    }catch(e){
      ask('GPXを読み込めませんでした',e.message==='height'?'外部通信を利用しないときや日本国外のコースでは、全地点の標高が入ったGPXが必要です。':'有効な位置情報を含むGPXを選んでください。目安は150 m〜120 km、最大8 MB・10万地点です。');
    }
  });
}
