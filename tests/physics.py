"""Use the game's own terrain sampler and physics step. Requires Pillow and Node 20+."""
from pathlib import Path
from PIL import Image
import tempfile, subprocess
src=Path(__file__).resolve().parents[1]/'src'
def read(name):return (src/(name+'.js')).read_text(encoding='utf-8')
program="""
const fs=require('node:fs'),assert=require('node:assert/strict'),betaOnline=()=>false;
const clock={now:0},o1={},o2={},V={an:[]},ui={gems(){}},store={set(){}},senVal=()=>null,advise=()=>{},toast=()=>{},finish=()=>app.st='done',own={gems:0},TR={on:false},app={},set={weight:65,bike:8.5,ap:1};
let watts=200, pauses=0;
const $=id=>({value:watts}),savePlace=()=>{},pauseRide=()=>{app.paused=true;app.pw=0;pauses++};
""" + read('world').split('const scene=new THREE.Scene')[0] + '\n'+next(l for l in read('real').splitlines() if l.startswith('function tangents('))+'\n'+read('physics')+'\nfunction physics(dt){'+read('app').split('function physics(dt){')[1].split('function notifyRide()')[0]+"""
// Replay a test-only grid through the same 256px tile sampler as a map route.
const heights=decodeDem({data:fs.readFileSync('d14')});
demTile=(z,x,y)=>{
 const h=new Float32Array(65536);
 assert(z===14 && x>=14493 && x<14495 && y>=6489 && y<6492);
 for(let row=0;row<256;row++){
   const pos=((y-6489)*256+row)*512+(x-14493)*256;
   h.set(heights.subarray(pos,pos+256),row*256);
 }
 return {h,p:Promise.resolve(h)};
};
function reset(source='demo'){
 Object.assign(app,{st:'ride',source,paused:false,remainder:0,sv:0,log:[],idle:0,t:0,kj:0,s:0,v:0,up:0,next:1000})
}
(async()=>{
 const path=JSON.parse(fs.readFileSync('route.json'));
 await makeCourse('nihondaira','n',path,2.5);
 console.log('course',C.len,C.up,Math.max(...C.tg));
 assert(C.len>4800&&C.len<4900&&C.up>290&&C.up<296);
 for(watts of [80,100,150,200,250,300]){
   reset();while(app.st==='ride'&&app.t<7200)advanceTicks(app,1/30,physics,assert.fail);
   console.log(watts,'W',app.t.toFixed(2),'s',app.s.toFixed(2),'m',app.kj.toFixed(2),'kJ');
   assert.equal(app.st,'done');assert(Math.abs(app.kj-watts*app.t/1000)<1e-6);
 }
 reset('trainer');watts=200;
 for(let i=0;i<600;i++)advanceTicks(app,1/60,physics,assert.fail);
 assert.equal(app.s,0);assert.equal(app.t,0);assert.equal(app.kj,0);assert.equal(pauses,1);
 reset('trainer');TR.on=true;TR.fresh=()=>false;
 advanceTicks(app,.1,physics,assert.fail);assert.equal(app.t,0);assert.equal(pauses,2);
 reset();advanceTicks(app,3.2,physics,pauseRide);assert.equal(pauses,3);assert.equal(app.t,0);
 C.y.fill(0);C.tg.fill(0);
 let ref;
 for(const fps of [5,10,30,60,120]){
   reset();for(let i=0;i<fps*60;i++)advanceTicks(app,1/fps,physics,assert.fail);
   console.log(fps,'fps',app.t.toFixed(3),app.s.toFixed(3),app.kj.toFixed(3));
   assert(Math.abs(app.t-60)<1e-7);assert(Math.abs(app.kj-12)<1e-7);
   ref??=app.s;assert.equal(app.s,ref)
 }
 reset();watts=0;for(let i=0;i<600;i++)physics(TICK);assert.equal(app.s,0);assert.equal(app.kj,0);
 reset();watts=200;C.len=1e6;C.s[C.n-1]=C.len;
 for(let i=0;i<3600*5;i++)advanceTicks(app,.2,physics,assert.fail);
 assert(Math.abs(app.t-3600)<1e-6);assert(Math.abs(app.kj-720)<1e-6);
 console.log('1h simulated time, 5 fps:',app.log.length,'samples. PASS');
 const bends=[[35,139],[35,139],[35,139.0022],[35.00007,139.0022],[35.00007,139.00030]];
 await makeCourse('hairpin','bend',bends,2,bends.map(()=>20));
 for(const i of [0,-1]){
   const [x,z]=toXZ(...bends.at(i));
   assert(Math.hypot(C.x.at(i)-x,C.z.at(i)-z)<1e-6,'keep both endpoints');
 }
 const [x,z]=toXZ(...bends[2]);
 assert(Math.min(...C.x.map((v,i)=>Math.hypot(v-x,C.z[i]-z)))<5,'keep hairpin');
 assert(C.len>360&&C.len<390);
 console.log('GPX endpoints, repeated coordinate and hairpin. PASS')

})()
"""
with tempfile.TemporaryDirectory() as t:
 d=Path(t)
 for n in ['d14']:(d/n).write_bytes(Image.open(src/(n+'.png')).convert('RGBA').tobytes())
 (d/'route.json').write_bytes((src/'route.json').read_bytes())
 (d/'run.cjs').write_text(program,encoding='utf8')
 subprocess.run(['node','run.cjs'],cwd=d,check=True)
