/* ===== スマートトレーナー（Bluetooth） ===== */
const U=x=>`0000${x}-0000-1000-8000-00805f9b34fb`,WCP='a026e005-0a7d-4ab3-97fa-f1500f9feb8b';
const TR={on:false,mode:'',power:0,cad:null,name:'',last:0,sent:null,
  async connect(dev){
    if(!navigator.bluetooth)throw Error('nobt');
    this.dev=dev||await navigator.bluetooth.requestDevice({filters:[{services:[0x1826]},{services:[0x1818]},{namePrefix:'KICKR'}],optionalServices:[0x1826,0x1818,'a026ee0b-0a7d-4ab3-97fa-f1500f9feb8b']});
    this.name=this.dev.name||'トレーナー';
    if(!dev)this.dev.addEventListener('gattserverdisconnected',()=>{this.on=false;this.cp=null;this.power=0;ui.trainer();this.retry(0)});
    await this.open()},
  async retry(n){if(n>6||this.on||this.stop)return;await new Promise(r=>setTimeout(r,1500+n*1500));try{await this.open()}catch(_){this.retry(n+1)}},
  async open(){const g=await this.dev.gatt.connect();this.q=Promise.resolve();this.cp=null;this.mode='';this.sent=null;
    try{const s=await g.getPrimaryService(0x1826),c=await s.getCharacteristic(0x2ad9);
      c.addEventListener('characteristicvaluechanged',e=>{const v=e.target.value;if(v.getUint8(0)===0x80){this.ack=[v.getUint8(1),v.getUint8(2)];if(v.getUint8(2)!==1)console.warn('trainer refused',...this.ack);this.res?.()}});await c.startNotifications();
      try{const d=await s.getCharacteristic(0x2ad2);d.addEventListener('characteristicvaluechanged',e=>this.ibd(e.target.value));await d.startNotifications()}catch(_){}
      this.cp=c;this.mode='FTMS';await this.w([0]);await this.w([7])}catch(e){this.cp=null;this.mode=''}
    try{const s=await g.getPrimaryService(0x1818);const d=await s.getCharacteristic(0x2a63);d.addEventListener('characteristicvaluechanged',e=>this.cpm(e.target.value));await d.startNotifications();
      if(!this.cp){const c=await s.getCharacteristic(WCP);try{await c.startNotifications()}catch(_){}this.cp=c;this.mode='WAHOO';await this.w([0x20,0xee,0xfc]);await this.sim0()}}catch(e){if(!this.mode)throw e}
    this.on=true;ui.trainer()},
  sim0(){const m=Math.round((set.weight+set.bike)*100);return this.w([0x43,m&255,m>>8,40,0,51*10&255,51*10>>8])},
  w(b){const c=this.cp;this.q=this.q.then(async()=>{const a=this.mode==='FTMS'?new Promise(r=>{this.res=r;setTimeout(r,900)}):0;await(c.writeValueWithResponse?c.writeValueWithResponse(Uint8Array.from(b)):c.writeValue(Uint8Array.from(b)));await a}).catch(e=>console.warn('write',e));return this.q},
  grade(p){if(!this.cp||!this.on)return;p=Math.max(-15,Math.min(20,p));if(this.sent!==null&&Math.abs(p-this.sent)<.1&&clock.now-this.last<5)return;if(clock.now-this.last<1)return;if(this.ew){this.ew=0;if(this.mode==='WAHOO')this.sim0()}this.sent=p;this.last=clock.now;
    if(this.mode==='FTMS'){const g=Math.round(p*100)&0xffff;this.w([0x11,0,0,g&255,g>>8,40,51])}else{const g=Math.max(0,Math.min(65535,Math.round((p/100+1)*32768)));this.w([0x46,g&255,g>>8])}},
  erg(w){if(!this.cp||!this.on||clock.now-this.last<1||(this.ew===w&&clock.now-this.last<8))return;this.ew=w;this.last=clock.now;this.sent=null;this.w([this.mode==='FTMS'?5:0x42,w&255,w>>8])},
  ibd(v){const f=v.getUint16(0,true);let o=2;if(!(f&1))o+=2;if(f&2)o+=2;if(f&4){this.cad=v.getUint16(o,true)/2;this.ct=clock.now;o+=2}if(f&8)o+=2;if(f&16)o+=3;if(f&32)o+=2;if(f&64){this.set(v.getInt16(o,true))}},
  cpm(v){const f=v.getUint16(0,true);this.set(v.getInt16(2,true));let o=4;if(f&1)o+=1;if(f&4)o+=2;if(f&16)o+=6;if(f&32&&v.byteLength>=o+4){const r=v.getUint16(o,true),t=v.getUint16(o+2,true);if(this.r!=null){const dr=(r-this.r)&65535,dt=(t-this.t)&65535;if(dt&&dr<20){this.cad=dr/dt*1024*60;this.ct=clock.now}else if(clock.now-(this.ct||0)>2.5&&this.cad!=null)this.cad=0}this.r=r;this.t=t}},
  set(p){this.power=Math.max(0,p);this.pt=clock.now}};
