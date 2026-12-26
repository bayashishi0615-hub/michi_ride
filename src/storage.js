/* 地図のキャッシュはメモリだけに置く。走行記録と写真は同一端末の IndexedDB へ。 */
const store=(()=>{
  const data=new Map(), maps=new Map(), pending=new Set();
  const cacheKey=k=>/^osm\d+\./.test(k);
  const idOK=x=>typeof x==='string'&&/^[a-z0-9_-]{1,80}$/i.test(x);
  const num=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
  const str=(x,n)=>typeof x==='string'&&x.length<=n;
  const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const only=(x,keys)=>object(x)&&Object.keys(x).every(k=>keys.includes(k));
  const point=p=>Array.isArray(p)&&p.length===2&&num(p[0],-85,85)&&num(p[1],-180,180);
  const check=x=>{if(!x)throw Error('invalid data')};
  const copy=x=>JSON.parse(JSON.stringify(x));
  const mapLimit=4, maxBytes=48*1024*1024;
  let db,rev=0,failure='',writing=null,replacing=false;

  // Mercator の投影距離で上限を検証。異常な GPX から巨大な地形を作らない。
  function validCourse(d){
    if(!only(d,['id','ll','name','note','hw','eles'])||!idOK(d.id)||!/^([gc])/.test(d.id)||
      !str(d.name,512)||!str(d.note,300)||!num(d.hw,1,8)||
      !Array.isArray(d.ll)||d.ll.length<2||d.ll.length>4001||!d.ll.every(point))return false;
    if(d.eles!==undefined&&(!Array.isArray(d.eles)||d.eles.length!==d.ll.length||
      !d.eles.every(h=>num(h,-500,9000))))return false;
    const scale=6378137*Math.cos(d.ll[d.ll.length>>1][0]*Math.PI/180);
    let distance=0,x,y;
    for(const [lat,lon] of d.ll){
      const u=lon*Math.PI/180,v=Math.asinh(Math.tan(lat*Math.PI/180));
      if(x!=null)distance+=Math.hypot(x-u,y-v)*scale;
      x=u;y=v;
    }
    return distance>=100&&distance<=121000;
  }
  const options={time:['morning','day','evening','night','now'],wx:['clear','cloud','rain','fog','now'],
    snd:[0,1],q:[0,1,2],proj:['car','bike'],mode:['sim','erg'],ap:[0,1],est:[0,1]};
  const ranges={weight:[35,120],bike:[2,60],diff:[0,100],erg:[50,400]};
  const item=/^(j\.(white|tea|fuji|mikan|sakura)|f\.(white|red|green|black|scan)|s\.(now|sakura|momiji))$/;
  function valid(k,v){
    switch(k){
      case 'set':return object(v)&&Object.entries(v).every(([key,x])=>
        Object.hasOwn(ranges,key)?num(x,...ranges[key]):Object.hasOwn(options,key)&&options[key].includes(x));
      case 'own':return only(v,['gems','items','j','f','s'])&&num(v.gems,0,1e10)&&Number.isInteger(v.gems)&&
        Array.isArray(v.items)&&v.items.length<=64&&v.items.every(i=>str(i,20)&&item.test(i))&&
        ['j','f','s'].every(i=>str(v[i],16)&&item.test(i+'.'+v[i]));
      case 'courses':return Array.isArray(v)&&v.length<=12&&v.every(validCourse)&&new Set(v.map(c=>c.id)).size===v.length;
      case 'hist.demo':
      case 'hist':return Array.isArray(v)&&v.length<=300&&v.every(r=>object(r)&&idOK(r.id)&&str(r.name,512)&&
        [undefined,'legacy','trainer','demo'].includes(r.source)&&num(r.d,0,9e13)&&num(r.t,0,604800)&&
        num(r.km,0,1e4)&&num(r.up,0,1e6)&&num(r.w,0,32767)&&num(r.kj,0,2e7)&&
        (r.hr==null||num(r.hr,0,65535))&&[0,1,false,true].includes(r.full));
      case 'scan':return only(v,['src','pts','m'])&&str(v.src,3e6)&&
        /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(v.src)&&Array.isArray(v.m)&&
        v.m.length===6&&v.m.every(x=>num(x,-4096,4096))&&only(v.pts,Object.keys(BASE))&&
        Object.entries(BASE).every(([part,b])=>{const p=v.pts[part];return point(p)&&Math.hypot(p[0]-b[0],p[1]-b[1])<.31});
    }
    if(/^resume\.(?:(?:trainer|demo|legacy)\.)?[\w-]{1,80}$/.test(k))return num(v,0,5e5);
    if(/^best\.(?:(?:trainer|demo|legacy)\.)?[\w-]{1,80}$/.test(k))return object(v)&&num(v.t,0,172800)&&
      Array.isArray(v.p)&&v.p.length>=2&&v.p.length<=172802&&v.p.every((x,i)=>num(x,0,5e5)&&(!i||x>=v.p[i-1]));
    return false;
  }
  function warn(msg){
    failure=msg;
    const note=document.getElementById('storageNote');
    if(note)note.textContent=msg;
    let bar=document.getElementById('saveWarning');
    if(bar){bar.textContent=msg;bar.hidden=false;return}
    bar=document.createElement('button');bar.id='saveWarning';bar.type='button';
    bar.setAttribute('role','alert');
    bar.style.cssText='position:fixed;top:max(env(safe-area-inset-top),8px);left:50%;transform:translateX(-50%);width:min(92%,540px);font-size:13px;white-space:normal;color:white;background:#9d2a16;z-index:10000;padding:9px';
    bar.textContent=msg;bar.onclick=()=>{bar.hidden=true};
    document.body.append(bar);
  }
  const failSave=()=>warn('未保存のデータがあります。記録画面からバックアップを保存してください。');
  function open(){
    return new Promise((resolve,reject)=>{
      const r=indexedDB.open('michi-ride',1);
      let expired=false;
      const timer=setTimeout(()=>{expired=true;reject(Error('timeout'))},5000);
      r.onupgradeneeded=()=>r.result.createObjectStore('records');
      r.onblocked=r.onerror=()=>{expired=true;clearTimeout(timer);reject(Error('unavailable'))};
      r.onsuccess=()=>{clearTimeout(timer);if(expired)r.result.close();else resolve(r.result)};
    });
  }
  function read(){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('records'),os=tx.objectStore('records'),keys=os.getAllKeys(),vals=os.getAll();
      tx.onabort=()=>reject(tx.error);
      tx.oncomplete=()=>resolve(new Map(keys.result.map((k,i)=>[k,vals.result[i]])));
    });
  }
  // 更新世代を同じトランザクションで確認し、別タブの記録を上書きしない。
  function commit(batch,replace=false){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('records','readwrite'),os=tx.objectStore('records'),r=os.get('_rev');
      let conflict=false;
      tx.onabort=()=>reject(conflict?Error('stale'):(tx.error||Error('write')));
      tx.oncomplete=()=>{rev++;resolve()};
      r.onsuccess=()=>{
        if((r.result||0)!==rev){conflict=true;tx.abort();return}
        try{
          if(replace)os.clear();
          for(const [k,v] of batch)v===undefined?os.delete(k):os.put(v,k);
          os.put(rev+1,'_rev');
        }catch(_){tx.abort()}
      };
    });
  }
  function fromLegacy(o,strict){
    const entries=new Map();
    for(const [key,strVal] of Object.entries(o)){
      const k=key.slice(6);
      if(key.startsWith('michi.')&&cacheKey(k))continue;
      if(!strict&&!/^(?:set$|own$|hist$|courses$|scan$|best\.|resume\.)/.test(k))continue;
      check(key.startsWith('michi.')&&typeof strVal==='string');
      const v=JSON.parse(strVal);check(valid(k,v));
      entries.set(k.replace(/^(best|resume)\.([\w-]+)$/,'$1.legacy.$2'),v);
    }
    return entries;
  }
  function oldKeys(){
    const o=Object.create(null);
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&key.startsWith('michi.'))o[key]=localStorage.getItem(key);
    }
    return o;
  }
  function clearLegacy(o,all=false){
    for(const [key,value] of Object.entries(o)){
      if(!all&&!/^(?:set$|own$|hist$|courses$|scan$|best\.|resume\.|osm\d+\.)/.test(key.slice(6)))continue;
      if(localStorage.getItem(key)===value)localStorage.removeItem(key);
    }
  }
  async function init(){
    let entries,legacy,complete=true;
    try{
      db=await open();
      db.onversionchange=()=>{db.close();db=null;failSave()};
      entries=await read();rev=entries.get('_rev')||0;entries.delete('_rev');
    }catch(_){db=null}
    if(!rev){
      try{
        legacy=oldKeys();
        entries=fromLegacy(legacy,false);
      }catch(_){
        // 旧データを破棄せず、有効な項目のみを復旧する。再起動でも復旧途中の値で上書きしない。
        entries=new Map();
        for(const [key,val] of Object.entries(legacy||{})){
          try{for(const [k,v] of fromLegacy({[key]:val},false))entries.set(k,v)}catch(_){}
        }
        complete=false;
        warn('旧データの一部を読み込めません。記録画面でバックアップしてください。');
      }
    }
    for(const [k,v] of entries||[])data.set(k,v);
    if(!db){warn('端末への保存が使えません。閉じる前に記録画面からバックアップを保存してください。');return}
    if(!rev){
      try{await commit(data,true)}
      catch(_){db=null;failSave();return}
      try{if(complete)clearLegacy(legacy)}catch(_){warn('旧保存領域の整理に失敗しました。')}
    }
  }
  function flush(){
    if(!db)return Promise.resolve(false);
    if(writing)return writing;
    if(!pending.size)return Promise.resolve(!failure);
    writing=Promise.resolve().then(async()=>{
      while(pending.size){
        const batch=Array.from(pending,k=>[k,data.get(k)]);pending.clear();
        try{await commit(batch)}
        catch(error){
          for(const [k] of batch)pending.add(k);
          if(error?.message==='stale')warn('別タブの更新があり、変更を保存できません。バックアップを保存してから再読み込みしてください。');
          else failSave();
          return false;
        }
      }
      if(failure.startsWith('未保存')){failure='';document.getElementById('saveWarning')?.remove()}
      return !failure;
    }).finally(()=>{writing=null});
    return writing;
  }
  function put(k,v){
    if(replacing)return false;
    if(cacheKey(k)){
      maps.delete(k);
      if(JSON.stringify(v).length<=1200000){
        maps.set(k,v);
        if(maps.size>mapLimit)maps.delete(maps.keys().next().value);
      }
      return true;
    }
    if(!valid(k,v)){warn('保存できないデータがありました。設定や入力内容を確認してください。');return false}
    if((k==='set'||k==='own')&&JSON.stringify(data.get(k))===JSON.stringify(v))return true;
    if(k==='courses')for(const old of data.get(k)||[]){
      if(v.some(d=>d.id===old.id))continue;
      for(const key of data.keys())if(key.endsWith('.'+old.id)){data.delete(key);pending.add(key)}
      for(const key of maps.keys())if(key.endsWith('.'+old.id))maps.delete(key);
    }
    data.set(k,copy(v));pending.add(k);flush();
    return true;
  }
  function get(k,d){return cacheKey(k)?maps.get(k)??d:data.has(k)?copy(data.get(k)):d}
  const backup=()=>JSON.stringify({format:'michi-ride',version:2,data:Object.fromEntries(data)});
  function parse(text){
    check(text.length<=maxBytes);
    const o=JSON.parse(text);check(object(o));
    if(o.format===undefined){
      const result=fromLegacy(o,true);
      check(result.has('own')&&result.has('set'));return result;
    }
    check(o.format==='michi-ride'&&o.version===2&&object(o.data));
    const result=new Map(Object.entries(o.data));
    check(result.has('own')&&result.has('set')&&result.size<=200);
    for(const [k,v] of result)check(valid(k,v));
    return result;
  }
  async function replace(entries){
    if(!db||replacing)return false;
    replacing=true;
    try{
      if(writing)await writing;
      await commit(entries,true);
      data.clear();maps.clear();pending.clear();
      for(const [k,v] of entries)data.set(k,v);
      clearLegacy(oldKeys(),!entries.size);
      if(!entries.size)localStorage.removeItem('michiBeta.online');
      return true;
    }catch(_){replacing=false;warn('データの変更を完了できませんでした。別タブを閉じ、空き容量を確認してください。');return false}
  }
  function status(){
    if(failure)return failure;
    return (pending.size||writing?'保存中':'このブラウザに保存済み')+' ・ 約 '+(new Blob([backup()]).size/1048576).toFixed(2)+' MB';
  }
  return {get,set:put,init,flush,status,backup,parse,replace,validCourse,maxBytes};
})();
