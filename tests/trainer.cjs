// Offline tests only. No browser permissions, physical device, or real Bluetooth writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../src/trainer.js'),'utf8');
const turn = () => new Promise(r=>setImmediate(r));
const evt='characteristicvaluechanged';
class Mock extends EventTarget {
  fire(bytes){
    this.value = new DataView(Uint8Array.from(bytes).buffer);
    this.dispatchEvent(new Event(evt));
  }
  async startNotifications(){return this}
}
async function setup(protocol='FTMS'){
  let ms=0;
  const writes=[],tasks=new Map();
  const env={
    navigator:{},clock:{now:0},ui:{trainer(){}},performance:{now:()=>ms},
    setTimeout(fn,dt){tasks.set(fn,ms+dt);return fn}, clearTimeout(fn){tasks.delete(fn)}
  };
  const advance=async dt=>{
    ms+=dt;env.clock.now=ms/1000;
    for(const [f,deadline] of [...tasks])if(deadline<=ms&&tasks.delete(f))f();
    await turn();
  };
  const T=vm.runInNewContext(source+';TR',env);
  const dev=new Mock(), cp=new Mock(), bike=new Mock(), sensor=new Mock(), status=new Mock();
  const isBike=protocol==='FTMS';
  cp.reply=x=>cp.fire([128,x[0],1]);
  cp.writeValueWithResponse=async x=>{writes.push([...x]);cp.reply(x)};
  dev.gatt={
    async connect(){return this},
    async getPrimaryService(n){
      if(n===0x1826&&isBike)return {getCharacteristic:async k=>({0x2ad2:bike,0x2ad9:cp,0x2ada:status})[k]};
      if(n===0x1818&&!isBike)return {getCharacteristic:async k=>{assert.equal(k,0x2a63);return sensor}};
      throw Error('service absent');
    },
    disconnect(){dev.dispatchEvent(new Event('gattserverdisconnected'))}
  };
  await T.connect(dev);
  const data=()=>isBike?bike.fire([68,0,0,0,160,0,200,0]):sensor.fire([0,0,200,0]);
  return {T,cp,writes,advance,dev,data,bike,status};
}
(async()=>{
  {
    const {T,writes,data,bike,dev,advance}=await setup();
    assert.equal(T.fresh(),false);
    assert.equal(await T.resume(true),false);
    bike.fire([68,0,0]);assert.equal(T.fresh(),false);
    data();assert(T.fresh());assert.equal(T.power,200);assert.equal(T.cad,80);
    assert(await T.resume(false));T.grade(6);T.erg(250);await turn();
    assert(await T.release());assert.deepEqual(writes,[]);
    await advance(4001);assert(!T.fresh());assert.equal(T.power,0);
    dev.gatt.disconnect();assert(!T.on);assert(T.fault);assert.equal(T.power,0);
    data();assert(!T.fresh());assert.equal(T.power,0);
    assert(await T.release());await advance(2000);
    assert(T.on);assert(!T.fresh());assert(!T.controlled);assert.deepEqual(writes,[]);
  }
  {
    const {T,writes,data}=await setup('CPS');
    data();assert.equal(T.power,200);assert.equal(T.mode,'CPS');
    assert.equal(await T.resume(true),false);assert(T.fault);assert(!T.controlled);
    assert(await T.resume(false));assert(!T.fault);assert(await T.disconnect());
    assert.deepEqual(writes,[]);
  }
  {
    const {T,writes,data,advance}=await setup();data();
    assert(await T.resume(true));assert(T.controlled);
    T.grade(-5);T.grade(17);await turn();assert.equal(T.sent,-5);
    await advance(1100);T.erg(150);await turn();
    assert(await T.release());assert(!T.controlled);
    T.grade(0);T.erg(300);await turn();
    assert.deepEqual(writes,[[0],[7],[17,0,0,12,254,40,51],[5,150,0],[8,1],[1]]);
    assert(await T.disconnect());assert(!T.on);
  }
  for(const opcode of [0,7,17,5,8,1]){
    const {T,writes,data,cp}=await setup();data();
    cp.reply=x=>cp.fire([128,x[0],x[0]===opcode?5:1]);
    assert.equal(await T.resume(true),![0,7].includes(opcode));
    if(opcode===17)T.grade(7);if(opcode===5)T.erg(250);
    await turn();const ok=await T.release();
    assert.equal(ok,![8,1].includes(opcode));assert(T.fault);assert(!T.controlled);
    if(!opcode)assert.deepEqual(writes,[[0]]);
    else assert.deepEqual(writes.slice(-2),[[8,1],[1]]);
  }
  {
    const {T,writes,data,cp,advance}=await setup();data();
    cp.reply=x=>cp.fire([128,5,1]); // mismatched acknowledgement
    const request=T.resume(true);await turn();await advance(2300);
    assert.equal(await request,false);assert(T.fault);assert(!T.controlled);assert.deepEqual(writes,[[0]]);
  }
  {
    const {T,writes,data,cp}=await setup();data();
    cp.reply=x=>{if(x[0]!==7)cp.fire([128,x[0],1])};
    const request=T.resume(true);await turn();
    assert.deepEqual(writes,[[0],[7]]);const release=T.release();cp.fire([128,7,1]);
    assert(!await request);assert(await release);assert(!T.controlled);
    assert.deepEqual(writes.slice(-2),[[8,1],[1]]);
  }
  {
    const {T,writes,data,dev,advance}=await setup();data();assert(await T.resume(true));
    dev.gatt.disconnect();assert(!T.on);assert(!T.controlled);assert(T.fault);
    assert.equal(await T.release(),false);await advance(15000);
    assert.deepEqual(writes,[[0],[7]]);assert(!T.on);
  }
  {
    const {T,writes,data,advance}=await setup();data();assert(await T.resume(true));
    await advance(4100);assert(!T.fresh());assert(T.fault);assert(!T.controlled);
    assert.deepEqual(writes.slice(-2),[[8,1],[1]]);
  }
  {
    const {T,writes,data,status}=await setup();data();assert(await T.resume(true));
    status.fire([255]);await turn();assert(!T.controlled);assert(T.fault);
    assert.deepEqual(writes.slice(-2),[[8,1],[1]]);
  }
  {
    const {T,writes,data,cp,advance}=await setup();data();assert(await T.resume(true));
    cp.reply=x=>{if(x[0]!==5)cp.fire([128,x[0],1])};
    T.erg(235);await turn();await advance(2300);
    assert(!T.controlled);assert(T.fault);
    assert.deepEqual(writes.slice(-3),[[5,235,0],[8,1],[1]]);
  }
  console.log('trainer: FTMS/CPS mock tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
