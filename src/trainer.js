/* Bluetooth. 機器の選択・再接続では負荷を書き込まない。
   制御は FTMS Indoor Bike ＋ Control Point の応答を検証できる場合に限定。 */
const TR = (() => {
  const TIMEOUT = 2200, STALE = 4000;
  let epoch = 0, run = 0, queue = Promise.resolve(), pending, retryTimer, watchdog;
  let listeners = [], powerAt = -Infinity, owns = false, uncertain = false;
  let opening = false, stopping = null, arming = null, targetBusy = false;
  const now = () => performance.now();
  const T = {
    on:false, controlled:false, dev:null, cp:null, name:'', mode:'', status:'未接続', fault:'',
    power:0, cad:null, pt:-Infinity, ct:-Infinity, sent:null, last:-Infinity,
    fresh:()=>T.on && now()-powerAt < STALE,
    connect, resume, release, disconnect,
    grade(p){
      if(!Number.isFinite(p))return;
      p=Math.max(-15,Math.min(20,p));
      if(T.sent!=null && Math.abs(T.sent-p)<.1 && now()-T.last<5000)return;
      const g=Math.round(p*100);
      target([0x11,0,0,g&255,(g>>8)&255,40,51],p,null);
    },
    erg(w){
      if(!Number.isInteger(w)||w<50||w>400)return;
      if(T.ew===w && now()-T.last<8000)return;
      target([5,w&255,w>>8],null,w);
    }
  };
  const show = text => {T.status=text;ui.trainer()};
  function listen(obj,event,handler){
    const id=epoch, fn=e=>{if(id===epoch)handler(e)};
    obj.addEventListener(event,fn);
    listeners.push(()=>obj.removeEventListener(event,fn));
  }
  function clear(){
    ++epoch; ++run;
    clearTimeout(retryTimer);clearTimeout(watchdog);
    for(const remove of listeners)remove();
    listeners=[];
    pending?.reject(Error('切断'));pending=null;
    queue=Promise.resolve();owns=false;opening=false;targetBusy=false;stopping=null;arming=null;
    powerAt=-Infinity;
    Object.assign(T,{on:false,controlled:false,cp:null,mode:'',power:0,cad:null,
                     pt:-Infinity,ct:-Infinity,r:null,t:null,sent:null,ew:null,last:-Infinity});
  }
  function limit(p,ms){
    let timer;
    return Promise.race([p,new Promise((_,fail)=>{timer=setTimeout(()=>fail(Error('応答なし')),ms)})])
      .finally(()=>clearTimeout(timer));
  }
  function guard(id){if(id!==epoch)throw Error('接続を中断しました')}
  function dropped(dev){
    const danger=uncertain||owns||!!pending;
    clear();
    uncertain=danger;
    T.fault=danger?'切断のため負荷解除を確認できません。機器側を確認してください。':'トレーナーが切断されました。';
    show('切断・再接続待ち');
    // 自動再接続は受信のみに限定。解除の確認ができない場合はユーザーの操作を待つ。
    if(!danger)schedule(dev,0);
  }
  function schedule(dev,n){
    if(n>=3)return;
    const id=epoch;
    retryTimer=setTimeout(async()=>{
      if(id!==epoch||T.on||opening)return;
      try{await connect(dev,true)}
      catch(_){if(dev===T.dev&&!T.on&&!opening&&epoch===id+2)schedule(dev,n+1)}
    },2000*(2**n));
  }
  async function connect(dev,automatic=false){
    if(opening||stopping||T.on)throw Error('接続中');
    if(!dev&&!navigator.bluetooth)throw Error('nobt');
    clear();
    const id=epoch;
    opening=true;
    show(automatic?'再接続中':'接続中');
    try{
      const d=dev||await navigator.bluetooth.requestDevice({
        filters:[{services:[0x1826]},{services:[0x1818]},{namePrefix:'KICKR'}],
        optionalServices:[0x1826,0x1818]
      });
      guard(id);T.dev=d;T.name=d.name||'トレーナー';
      listen(d,'gattserverdisconnected',()=>dropped(d));
      await limit(subscribe(d,id),18000);
      guard(id);
      T.on=true;opening=false;T.fault='';uncertain=false;
      if(T.fresh())watch();
      show(T.fresh()?'パワー受信中':'接続済み・パワー待ち');
    }catch(e){
      if(id===epoch){
        clear();
        try{T.dev?.gatt.disconnect()}catch(_){}
        T.fault=e.name==='NotFoundError'?'':'トレーナーに接続できませんでした。';
        show(T.fault?'接続失敗':'未接続');
      }
      throw e;
    }
  }
  async function subscribe(dev,id){
    const g=await dev.gatt.connect();guard(id);
    async function listenChar(service,key,fn){
      guard(id);
      const ch=await service.getCharacteristic(key);guard(id);
      listen(ch,'characteristicvaluechanged',e=>fn(e.target.value));
      await ch.startNotifications();guard(id);return ch;
    }
    let bike=false, cycling=false;
    try{
      const service=await g.getPrimaryService(0x1826);
      await listenChar(service,0x2ad2,ibd);bike=true;
      // 接続できても、制御点がない機器はパワー受信専用。
      const cp=await listenChar(service,0x2ad9,v=>{
        if(v.byteLength<3||v.getUint8(0)!==0x80||pending?.op!==v.getUint8(1))return;
        const result=v.getUint8(2);
        if(result===1)pending.resolve();
        else pending.reject(Error('制御拒否 ('+result+')'));
      });
      guard(id);T.cp=cp;
      await listenChar(service,0x2ada,v=>{
        if(!v.byteLength||!T.controlled)return;
        if([1,2,3,0xff].includes(v.getUint8(0)))fail('機器側で負荷制御が停止しました。');
      });
    }catch(_){}
    guard(id);
    try{
      const s=await g.getPrimaryService(0x1818);
      await listenChar(s,0x2a63,cpm);cycling=true;
    }catch(_){}
    guard(id);
    if(!bike&&!cycling)throw Error('パワー受信に対応していません');
    T.mode=bike?'FTMS':'CPS';
  }
  // 書き込み成功と、同じ命令番号への成功応答の両方が必要。
  // 応答遅延時の誤照合を避けるため、負荷命令を自動再試行しない。
  async function command(bytes,id){
    guard(id);
    const c=T.cp;
    if(!T.on||!c||pending)throw Error('制御できません');
    const ack=new Promise((resolve,reject)=>{pending={op:bytes[0],resolve,reject}});
    const token=pending;
    try{
      const send=Promise.resolve().then(()=>{
        guard(id);
        const write=c.writeValueWithResponse||c.writeValue;
        return write.call(c,Uint8Array.from(bytes));
      });
      await limit(Promise.all([send,ack]),TIMEOUT);
      guard(id);
    }finally{if(pending===token)pending=null}
  }
  function serial(task){
    const next=queue.then(task);
    queue=next.catch(()=>{});
    return next;
  }
  async function resume(control=false){
    if(arming||stopping||!T.fresh()||uncertain||T.controlled)return false;
    T.fault='';
    if(!control){show('パワー受信のみ');return true}
    if(!T.cp){
      T.fault='この機器では負荷制御を利用できません。';
      show('パワー受信のみ');return false;
    }
    const id=epoch, ticket=++run;
    const work=serial(async()=>{
      if(id!==epoch||ticket!==run||!T.fresh())return false;
      try{
        await command([0],id);
        guard(id);owns=true;
        if(ticket!==run)return false;
        if(!T.fresh())throw Error('パワー受信停止');
        await command([7],id);
        guard(id);
        if(ticket!==run)return false;
        if(!T.fresh())throw Error('パワー受信停止');
        T.controlled=true;T.sent=T.ew=null;T.last=-Infinity;
        watch();show('負荷制御中');return true;
      }catch(e){
        if(id===epoch&&ticket===run)fail('負荷制御を開始できません。'+e.message);
        return false;
      }
    });
    arming=work;show('制御権を確認中');
    try{return await work}finally{if(arming===work)arming=null}
  }
  function fail(message){
    T.fault=message;
    void release();
    show('負荷制御停止');
  }
  function target(bytes,grade,erg){
    if(!T.controlled||targetBusy||now()-T.last<1000)return;
    if(!T.fresh()){fail('パワーの受信が停止しました。');return}
    T.last=now();targetBusy=true;
    const id=epoch,ticket=run;
    void serial(async()=>{
      try{
        if(id!==epoch||ticket!==run||!T.controlled||!T.fresh())return;
        await command(bytes,id);
        if(id===epoch&&ticket===run){T.sent=grade;T.ew=erg}
      }catch(e){
        if(id===epoch&&ticket===run)fail('負荷命令に失敗しました。'+e.message);
      }finally{if(id===epoch)targetBusy=false}
    });
  }
  function release(){
    if(stopping)return stopping;
    ++run;
    T.controlled=false;T.sent=T.ew=null;
    if(!arming&&!owns)return Promise.resolve(!uncertain);
    const id=epoch;
    const work=serial(async()=>{
      if(id!==epoch)return false;
      if(!owns)return !uncertain;
      let ok=true;
      // 一方が失敗しても、もう一方は試す。
      for(const bytes of [[8,1],[1]]){
        try{await command(bytes,id)}catch(_){ok=false}
        if(id!==epoch)return false;
      }
      owns=false;uncertain=!ok;
      if(!ok)T.fault='負荷解除を確認できません。機器側を確認してから再接続してください。';
      show(ok?(T.fault?'制御停止':'負荷解除済み'):'負荷解除未確認');
      return ok;
    });
    stopping=work;
    work.finally(()=>{if(stopping===work)stopping=null});
    return work;
  }
  async function disconnect(){
    const d=T.dev,id=epoch;
    const ok=await release();
    if(id!==epoch)return false;
    clear();T.dev=null;T.name='';
    if(ok)T.fault='';
    try{d?.gatt.disconnect()}catch(_){}
    show(ok?'未接続':'切断・負荷解除未確認');
    return ok;
  }
  function watch(){
    clearTimeout(watchdog);
    if(!T.on)return;
    watchdog=setTimeout(()=>{
      if(!T.on)return;
      if(T.fresh()){watch();return}
      T.power=0;T.cad=null;T.ct=-Infinity;
      if(T.controlled)fail('パワーの受信が停止しました。');
      else if(!T.fault)show('パワー受信停止');
    },Math.max(1,STALE-(now()-powerAt)));
  }
  function power(w){
    const first=!T.fresh();
    powerAt=now();T.pt=clock.now;T.power=Math.max(0,w);
    if(first&&T.on){watch();if(!T.controlled&&!T.fault)show('パワー受信中')}
  }
  function ibd(v){
    if(v.byteLength<2)return;
    const f=v.getUint16(0,true);
    let o=2+(f&1?0:2)+(f&2?2:0);
    if(f&4){
      if(v.byteLength<o+2)return;
      T.cad=v.getUint16(o,true)/2;T.ct=clock.now;o+=2;
    }
    o+=(f&8?2:0)+(f&16?3:0)+(f&32?2:0);
    if((f&64)&&v.byteLength>=o+2)power(v.getInt16(o,true));
  }
  function cpm(v){
    if(v.byteLength<4)return;
    const f=v.getUint16(0,true);power(v.getInt16(2,true));
    const o=4+(f&1?1:0)+(f&4?2:0)+(f&16?6:0);
    if(!(f&32)||v.byteLength<o+4)return;
    const r=v.getUint16(o,true), t=v.getUint16(o+2,true);
    if(T.r!=null){
      const dr=(r-T.r)&65535, dt=(t-T.t)&65535;
      if(dt&&dr<20){T.cad=dr/dt*61440;T.ct=clock.now}
      else if(clock.now-T.ct>2.5)T.cad=0;
    }
    T.r=r;T.t=t;
  }
  return T;
})();
