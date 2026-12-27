/* 地図からルートを作る。コースを選ぶまでは標高や沿道を取得しない。 */
let map, activeLayer, pts=[], marks=[], line, found=null, seq=0, locationName='';
let nextRoute=0,routingTimer,routeAbort,searchId=0,tileTimer;

function mapStatus(step,main,detail,retry=false){
  $('stepPin').textContent=$('stepPin').dataset.step=step;
  $('mi').textContent=main;$('mapDetail').textContent=detail;
  $('retryRoute').hidden=!retry;
}
function mapProblem(message,offline=false){
  $('mapProblem').textContent=message;
  $('mapAlert').hidden=!message;
  $('retryMap').hidden=offline||!message;
  $('mapEnable').hidden=!offline;
}
function baseLayer(url){
  const layer=L.tileLayer(GSI+url,{minZoom:5,maxZoom:18,noWrap:true,referrerPolicy:'origin',
    attribution:'<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院</a>'});
  const onFailure=()=>{
    if(layer===activeLayer&&map.hasLayer(layer))
      mapProblem('地図を取得できません。通信を確認してください。');
  };
  layer.on('loading',()=>{
    activeLayer=layer;
    clearTimeout(tileTimer);
    tileTimer=setTimeout(onFailure,14000);
  });
  layer.on('tileload',()=>{
    if(layer!==activeLayer)return;
    clearTimeout(tileTimer);mapProblem('');
  });
  layer.on('load',()=>{
    if(layer!==activeLayer)return;
    clearTimeout(tileTimer);
    const shown=[...layer.getContainer().querySelectorAll('img.leaflet-tile-loaded')];
    if(!shown.some(im=>im.naturalWidth))onFailure();
  });
  return layer;
}
function openMap(){
  $('mapClose').hidden=!app.ready;
  $('home').hidden=true;
  $('mp').textContent=set.proj==='bike'?'自転車向き':'大きな道';
  savedList();
  const offline=!mapAllowed();
  for(const k of ['sf','mrow','mg','mapNotice'])$(k).hidden=offline;
  if(offline){
    mapProblem('外部地図はオフです。オンにすると表示範囲・検索語・経路が地図サービスに送信されます。',true);
    mapStatus('↑','標高付きのGPXで走れます','読み込んだ道の標高から簡易地形を作ります。');
    return;
  }
  if(map){
    requestAnimationFrame(()=>map.invalidateSize({pan:false}));
    if(pts.length>=2&&!found&&$('retryRoute').hidden)route();
    return;
  }
  // A shared map link only moves the view. It never selects a route or
  // sends coordinates to the routing service until the rider places pins.
  const hash=/^#map=(\d{1,2})\/(\d{2}(?:\.\d{1,7})?)\/(\d{3}(?:\.\d{1,7})?)$/.exec(location.hash);
  const shared=hash&&+hash[1]>=5&&+hash[1]<=18&&+hash[2]>=20&&+hash[2]<=46&&+hash[3]>=122&&+hash[3]<=154;
  map=L.map('leaf',{zoomControl:false,doubleClickZoom:false,minZoom:5,maxZoom:18,
    maxBounds:[[19,120],[47,156]],maxBoundsViscosity:1}).setView(shared?[+hash[2],+hash[3]]:[34.982,138.478],shared?+hash[1]:14);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
  const std=baseLayer('std/{z}/{x}/{y}.png').addTo(map);
  const photo=baseLayer('seamlessphoto/{z}/{x}/{y}.jpg');
  L.control.layers({地図:std,写真:photo}).addTo(map);
  L.control.zoom({position:'bottomright',zoomInTitle:'拡大',zoomOutTitle:'縮小'}).addTo(map);
  new ResizeObserver(()=>{if(!$('mapv').hidden)map.invalidateSize({pan:false})}).observe($('leaf'));
  map.on('click',e=>{
    if(!$('mapAlert').hidden)return;
    if(pts.length>=20)return ask('地点は20か所までです','ピンを動かすか、「戻す」で最後の点を取り消せます。');
    pts.push([e.latlng.lat,e.latlng.lng]);route();
  });
}
$('mapEnable').onclick=()=>{ $('allowMap').checked=true;$('acceptInfo').click() };
$('mapHelp').onclick=bootView.help;
$('retryMap').onclick=()=>{mapProblem('');activeLayer?.redraw()};
$('mapHistory').onclick=()=>{ $('histv').hidden=false;history_() };
$('mapClose').onclick=()=>{if(app.ready){closeAll();$('home').hidden=false;resize()}};
function cancelRoute(){
  ++seq;clearTimeout(routingTimer);routeAbort?.abort();
}
function route(){
  cancelRoute();
  const me=seq;
  marks.forEach(m=>m.remove());
  marks=pts.map((p,i)=>{
    const goal=i>0&&i===pts.length-1,label=i===0?'S':goal?'G':String(i);
    const icon=L.divIcon({className:'',iconSize:[34,34],html:'<div class="pin'+(goal?' goal':'')+'">'+label+'</div>'});
    return L.marker(p,{draggable:true,icon,title:i===0?'スタート':goal?'ゴール':'経由地 '+i}).addTo(map).on('dragend',e=>{
      const q=e.target.getLatLng();pts[i]=[q.lat,q.lng];route();
    });
  });
  line?.remove();line=null;found=null;$('mg').disabled=true;
  $('mu').disabled=$('clearPath').disabled=!pts.length;$('mr').disabled=pts.length<2;
  if(!pts.length){mapStatus('S','スタート地点をタップ','地図を移動するか、地名で検索できます。');return}
  if(pts.length===1){mapStatus('G','ゴール地点をタップ','スタートから150 m〜120 kmの道を選べます。');return}
  mapStatus('…','経路を検索中','ピンを動かすと経路を調整できます。');
  routingTimer=setTimeout(()=>findRoute(me),Math.max(350,nextRoute-performance.now()));
}
async function findRoute(me){
  if(me!==seq||!mapAllowed()||$('mapv').hidden)return;
  nextRoute=performance.now()+1100;
  const request=routeAbort=new AbortController(),timeout=setTimeout(()=>request.abort(),12000);
  try{
    const positions=pts.map(p=>p[1].toFixed(6)+','+p[0].toFixed(6)).join(';');
    const r=await fetch('https://routing.openstreetmap.de/routed-'+set.proj+'/route/v1/driving/'+positions+
      '?overview=full&geometries=geojson&continue_straight=true',{signal:request.signal,credentials:'omit',referrerPolicy:'origin'});
    if(me!==seq)return;
    if(r.status===429)nextRoute=performance.now()+10000;
    if(!r.ok)throw Error('routing');
    const j=await r.json();if(me!==seq)return;
    const R=j.routes?.[0],coords=R?.geometry?.coordinates;
    if(j.code!=='Ok'||!Array.isArray(coords)||coords.length<2||!Number.isFinite(R.distance))throw Error('routing');
    if(R.distance<150||R.distance>120000){
      mapStatus('!',R.distance<150?'もう少し遠くにゴールを置いてください':'120 km以内の道を選んでください','ピンをドラッグして変更できます。');
      return;
    }
    if(coords.some(p=>!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||
       p[1]<20||p[1]>46||p[0]<122||p[0]>154)){
      mapStatus('!','日本国内の道を選んでください','地理院の標高データがある範囲で走れます。');return;
    }
    const ll=coords.map(([lon,lat])=>[lat,lon]);
    line=L.layerGroup([
      L.polyline(ll,{color:'#fff',weight:10,opacity:.95,interactive:false}),
      L.polyline(ll,{color:'#085cc8',weight:6,opacity:.96,interactive:false})
    ]).addTo(map);
    // Keep the start in view even when the goal was selected after a search.
    const bounds=L.latLngBounds(ll).extend(L.latLngBounds(pts));
    if(!map.getBounds().contains(bounds)){
      map.fitBounds(bounds,{paddingTopLeft:[32,76],paddingBottomRight:[54,42],animate:false,maxZoom:17});
    }
    found={ll,d:R.distance};
    const dist=R.distance<1000?Math.round(R.distance)+' m':(R.distance/1000).toFixed(1)+' km';
    mapStatus('✓',dist+' のルート','ピンを動かすか、次の地点をタップして延長できます。');
    $('mg').disabled=false;
  }catch(_){
    if(me===seq)mapStatus('!','経路が見つかりません','地点を道路上に移すか、時間をおいて再試行してください。',true);
  }finally{clearTimeout(timeout)}
}
$('retryRoute').onclick=route;
$('mu').onclick=()=>{pts.pop();route()};
$('mr').onclick=()=>{pts.reverse();route()};
$('clearPath').onclick=()=>{pts=[];route()};
$('mp').onclick=()=>{
  set.proj=set.proj==='car'?'bike':'car';
  store.set('set',bootView.light?{...set,q:savedQuality}:set);
  $('mp').textContent=set.proj==='car'?'大きな道':'自転車向き';
  if(pts.length>1)route();
};
$('sf').onsubmit=async e=>{
  e.preventDefault();
  const q=$('sq').value.trim();
  if(!q||!map||!mapAllowed())return;
  const ticket=++searchId;
  $('sq').blur();$('sf').setAttribute('aria-busy','true');
  try{
    const r=await mapRequest('https://msearch.gsi.go.jp/address-search/AddressSearch?q='+encodeURIComponent(q));
    if(!r.ok)throw Error('search');
    const items=await r.json();
    if(ticket!==searchId)return;
    if(!items.length)return ask('地名が見つかりません','市区町村名を加えるか、別の地名を入力してください。');
    const [lon,lat]=items[0].geometry.coordinates;
    if(!Number.isFinite(lon)||!Number.isFinite(lat))throw Error('search');
    locationName=q.slice(0,28);
    map.setView([lat,lon],15);
  }catch(_){if(ticket===searchId)ask('検索できませんでした','通信を確認して再度検索するか、地図を直接動かしてください。')}
  finally{if(ticket===searchId)$('sf').removeAttribute('aria-busy')}
};
$('mg').onclick=()=>{
  const f=found;if(!f||loadingCourse)return;
  const k=Math.ceil(f.ll.length/4000);
  const ll=f.ll.filter((_,i)=>i%k===0||i===f.ll.length-1).map(p=>p.map(v=>+v.toFixed(6)));
  const existing=store.get('courses',[]).find(d=>d.id.startsWith('c')&&d.ll.length===ll.length&&
    ll.every((p,i)=>p[0]===d.ll[i][0]&&p[1]===d.ll[i][1]));
  const d=existing||{id:'c'+Date.now().toString(36),name:(locationName||'マイルート')+' '+(f.d/1000).toFixed(1)+' km',
    note:'地図で選んだ道',hw:2.2,ll};
  if(!store.validCourse(d))return ask('この道を走れません','地点を動かして、150 m〜120 kmの経路にしてください。');
  closeAll();openCourse(d);
};
function savedList(){
  $('saved').replaceChildren(...store.get('courses',[]).map(d=>{
    const b=document.createElement('button');b.textContent=d.name;
    const go=()=>{closeAll();openCourse(d)};
    b.onclick=()=>{
      if(!mapAllowed()&&!d.eles)return ask('標高の取得が必要です','外部地図をオンにしてから開いてください。');
      if(mapAllowed())return ask('保存した道を開きますか？','周辺を表示するため経路の座標を地図サービスに送信します。',[['やめる'],['開く',go,'pri']]);
      go();
    };
    const w=document.createElement('span'),x=document.createElement('button');
    w.className='sv';x.textContent='×';x.setAttribute('aria-label',d.name+'を削除');
    x.onclick=()=>ask('「'+d.name+'」を削除しますか？','走った記録は残ります。',[['やめる'],['削除する',()=>{
      store.set('courses',store.get('courses',[]).filter(q=>q.id!==d.id));savedList();
    },'pri']]);
    w.append(b,x);return w;
  }));
}
