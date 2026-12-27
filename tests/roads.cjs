// Run the actual geometry and markings code on an offline synthetic route.
// No map requests, browser or native GPU needed.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'../src/'+file+'.js'),'utf8');
const world = read('world');
function slice(begin,end) {
  const a=world.indexOf(begin), b=world.indexOf(end,a);
  assert(a>=0 && b>a);
  return world.slice(a,b);
}
const source = [
  slice('const DS=','async function makeCourse('),
  slice('const CR=','function shape('),
  slice('function at(','const scene=new THREE.Scene'),
  slice('function ribbon(','const brk='),
  read('real'), read('net'), read('junction'),
  'function rideSide('+read('app').split('function rideSide(')[1].split('const behindRider=')[0]
].join('\n');
const THREE = {
  BufferGeometry:class {
    setAttribute(k,attr){ this[k]=attr }
    setIndex(ix){ this.indices=ix }
  },
  Float32BufferAttribute:class { constructor(a){ this.array=a } }
};
const V={cl:[],ed:[],mo:new Map(),moN:()=>0,rh:new Map(),rs:new Map(),nk:new Map()};
const env={
  THREE,V,set:{est:false},mix:(a,b,t)=>a+(b-a)*t,
  toXZ:(x,z)=>[x,z],CK:(x,z)=>Math.floor(x/30)+','+Math.floor(z/30),
  put2(m,k,v){if(!m.has(k))m.set(k,[]);m.get(k).push(v)},
  lat:(o,sd,d,h)=>[o.x-o.dz*sd*d,o.y+h,o.z+o.dx*sd*d],
};
const api = vm.runInNewContext(source+`
const n=61;
C={hw:3,n,s:new Float64Array(n),x:Float64Array.from({length:n},(_,i)=>5*i),
   z:new Float64Array(n),y:new Float64Array(n)};
rehash();
({C,fitRoad,osmApply,lines,zebra,rideSide,ribbon,netDraw,netAdd,rehash,wayAt,approach,
  layout:(t,w=8,dir=1)=>roadLayout(w,{tags:roadTags(t),dir})})
`,env);
const {C,fitRoad,osmApply,lines,ribbon,netDraw,approach,layout}=api;
assert.equal(layout({lanes:'1'},12).lanes,1);
assert.equal(layout({lanes:'2',lane_markings:'no'}).lanes,1);
assert.equal(layout({highway:'residential'},6.6).lanes,1);
assert.equal(layout({highway:'service'},9).lanes,1);
assert.equal(layout({highway:'cycleway'},10).lanes,1);
assert.equal(layout({lanes:'2'},16).lanes,2);
assert.equal(layout({highway:'secondary'},6.6).lanes,2);
assert.equal(layout({lanes:'2',width:'3.6 m'}).lanes,1);
assert.equal(layout({lanes:'1',width:'3.6 m'}).width,3.6);
assert.equal(layout({oneway:'yes'}).lanes,1);
assert.equal(layout({oneway:'yes',lanes:'2'}).lanes,2);
assert.equal(layout({oneway:'yes',lanes:'2'}).split,0);
assert.equal(approach(layout({oneway:'-1'}),1,3),null);
assert.deepEqual([...approach(layout({oneway:'-1'}),-1,3)],[-3,3]);
const directional={'lanes:forward':'2','lanes:backward':'1'};
assert.equal(layout(directional,9).split,2);
assert.equal(layout(directional,9,-1).split,1);
assert.equal(layout({lanes:'999',width:'20ft'},4.2).lanes,1);

// A pair of wide edges from a crossing must not turn a narrow road into two lanes.
// No data exists in the last half, so don't inherit the first road's width.
V.cl=[{p:[[0,0],[150,0]],w:4}];
V.ed=[-6,6].map(z=>({p:[[0,z],[150,z]]}));
fitRoad();
assert(C.roads.every(r=>r.lanes===1));
assert(C.rw[12]<=2.71 && C.rw[48]<=2.41);
const way=(p,t)=>({p,t:{highway:'residential',...t}});
osmApply([
  way([[0,0],[100,0]],{lanes:'1',width:'3.8'}),
  way([[100,0],[200,0]],{lanes:'2',width:'6.2'}),
  way([[300,0],[200,0]],{...directional,width:'9.3'}),
  way([[50,-80],[50,80]],{lanes:'4'}),
  way([[0,50],[100,50]],{lanes:'1'}),
  way([[100,50],[200,50]],{lanes:'2'})
]);
assert.equal(C.roads[10].lanes,1,'crossing must not win over parallel segments');
assert.equal(C.roads[30].lanes,2);
assert.equal(C.roads[50].lanes,3);
assert.equal(C.roads[50].split,1);
assert(Math.abs(C.rw[10]-1.9)<.01 && Math.abs(C.rw[30]-3.1)<.01);
const paint=[];
const mesh={quad(kind,a,b,c,d){if(kind==='paint')paint.push((a[2]+b[2]+c[2]+d[2])/4)}};
function dividers(start,limit){
  paint.length=0;
  lines(mesh,0,start,start+40);
  return new Set(paint.filter(z=>Math.abs(z)<limit).map(z=>Math.round(z*10)));
}
assert.equal(dividers(20,1).size,0);
assert.deepEqual(dividers(120,2),new Set([0]));
assert.deepEqual(dividers(220,3),new Set([-16,16]));
// Crossing bars and stop lines stay within the edge paint and end of route.
const crossing=[];
const stripes={quad(kind,a,b,c,d){crossing.push(a,b,c,d)}};
api.zebra(stripes,1);
assert.equal(crossing.length,0);
api.zebra(stripes,150);
assert(crossing.length>20&&crossing.every(p=>Math.abs(p[2])<2.83));
for(const half of [1.2,1.8,3.2,4,6,9]){
  const gap=half+api.rideSide({r:half-C.hw});
  assert(gap>=.75&&gap<=1.401,'cyclist stays in the left lane');
}
assert(layout({overtaking:'no',lanes:'2'}).noPass);
// Check texture repetitions even when the number changes within an 80 m chunk.
const road=ribbon(60,140,-C.hw,C.hw,0,0,9);
const uv=road.uv.array;
assert.equal(uv[2],1);
assert.equal(uv[uv.length-2],2);
assert(road.indices.every(i=>i>=0&&i<uv.length/2));
// Matching side-road edges, including a road which has no painted divider.
function side(x){
  paint.length=0;
  V.rs.set(0,[[x,x+3].map((j,i)=>[j,50,0,8,0,1,1,i*3,25,0,50])]);
  netDraw(mesh,{},0,{},false);
  return paint.includes(50);
}
assert.equal(side(50),false);
assert.equal(side(150),true);
const clipped=[];
V.rs.set(0,[[[155,50,0,8,0,1,1,3.8,25,0,50],[158,50,0,8,0,1,1,6.8,25,0,50]]]);
netDraw({quad(k,a,b,c,d){if(k==='paint'&&Math.abs((a[2]+b[2])*.5-50)<.01)clipped.push(c[0]-a[0])}}, {},0,{},false);
assert.equal(clipped.length,1);
assert(Math.abs(clipped[0]-1.2)<.001,'clip side-road dash between vertices');

const center=(w,z=0,start=0,end=300)=>({p:[[start,z],[end,z]],w});
const edges=(w,a,b)=>[-w/2,w/2].map(z=>center(0,z,a,b));
function straight(cl=[],ed=[],overviewRoads=[]){
  C.hw=3;C.z.fill(0);C.y.fill(0);C.x.forEach((_,i)=>C.x[i]=i*5);
  C.bridgeMask=null;
  Object.assign(V,{cl,ed,overviewRoads,osm:null});
  api.rehash();fitRoad();
}

// Detailed centreline data wins over the broad overview. A brief tile seam
// keeps the two identical neighbouring widths, long gaps get width only.
straight([center(4,0,0,65),center(4,0,85,150)],[],[center(14,3)]);
assert(C.z.every(v=>v===0),'coarse geometry must never shift the rider');
assert.equal(C.baseWidth[15],4);
assert.equal(C.roads[18].lanes,1);
assert.equal(C.roads[48].lanes,2);
assert(C.rw[48]<=4.51);
straight([center(20)],edges(22));
assert(C.roads.every(r=>r.lanes===4&&r.split===2));
assert(C.rw.every(v=>v<=7.81));
straight([center(20)],edges(22,110,135));
assert(C.roads.every(r=>r.lanes===2),'no extra lanes at an isolated intersection');
straight([center(20,0),center(20,-12)],edges(22));
assert(C.roads.every(r=>r.flow===-1&&r.lanes===2&&r.split===0),
       'separate GSI centre lines are independent carriageways');
osmApply([way([[0,0],[300,0]],{highway:'primary',oneway:'no',lanes:'2'})]);
assert(C.roads.every(r=>r.flow===0&&r.split===1),'explicit OSM directions have priority');

// A passing place and a bad pairing with the opposite street are not lanes.
straight([center(6.6)],[...edges(6.4,0,130),...edges(8,130,150),...edges(6.4,150,300)]);
assert(C.roads.every(r=>r.lanes===1));
osmApply([way([[130,0],[150,0]],{lanes:'2'})]);
assert.equal(C.roads[28].lanes,2,'retain a short explicit lane change');
straight([center(4)],[center(0,-1.8),center(0,9)]);
assert(C.roads.every(r=>r.lanes===1)&&C.z.every(z=>z===0));
straight([center(4,0,0,145),center(20,0,150,300)]);
for(let i=1;i<C.n;i++)
  assert(Math.abs(C.rw[i]-C.rw[i-1])<=.17*(C.s[i]-C.s[i-1])+.0001,'width taper');

// A parallel cycleway should be matched using the original route. Data
// arriving after the bridge pass may change tags but never deck positions.
const tracks=[
  way([[0,0],[300,0]],{highway:'cycleway',lanes:'1',width:'3.2',sidewalk:'left'}),
  way([[0,2.6],[300,2.6]],{highway:'primary',lanes:'4',ref:'123',sidewalk:'right'}),
  way([[0,8],[300,8]],{highway:'footway',footway:'sidewalk'})
];
straight([center(4,2.6)]);
assert(C.z[30]>2.5);
assert.equal(C.z[0],0);assert.equal(C.z.at(-1),0);
osmApply(tracks);
assert(Math.abs(C.z[30])<.01);
assert(C.roads.every(r=>r.lanes===1));
assert.equal(C.sw[-1][30],1);assert.equal(C.sw[1][30],0);
assert.equal(V.osm.ref.length,0,'no route number from the adjacent highway');
assert.equal(api.wayAt(304,0,1,0).tags,null,'a completed way cannot supply lanes past its end');
straight([center(4,2.6)]);
C.bridgeMask=new Uint8Array(C.n).fill(1);
const fixed=C.z.slice();
osmApply(tracks);
assert.deepEqual(C.z,fixed);assert.equal(C.roads[30].lanes,1);

// A single wide GSI line between separately routed directions should not
// displace the course, even if there is a short seam in the GSI features.
straight([center(20,6.5,0,135),center(20,6.5,155,300)]);
assert(C.z.every(v=>v===0));
assert(C.roads.every(r=>r.flow===1&&r.split===0&&r.lanes===2));
assert(C.rw.every(v=>v<4.01));
osmApply([
  way([[0,0],[300,0]],{highway:'primary',oneway:'yes',lanes:'2'}),
  way([[300,13],[0,13]],{highway:'primary',oneway:'yes',lanes:'2'})
]);
assert(C.roads.every(r=>r.flow===1&&r.split===0&&r.lanes===2));
C.bridgeMask=new Uint8Array(C.n).fill(1);
Object.assign(env,{
  SEG:80,brk:async()=>{},rawH:()=>-12,
  smooth:(a,b,v)=>{const f=Math.min(1,Math.max(0,(v-a)/(b-a)));return f*f*(3-2*f)},
  farIdx(x,z){const i=Math.max(0,Math.min(C.n-1,Math.round(x/5)));return[Math.hypot(x-5*i,z),i]}
});
V.rs.clear();
async function oppositeRoad(){
  await api.netAdd([center(20,6.5),center(20,6.5,300,0)]);
  assert.equal(V.ch.size,1,'avoid double rendering a shared GSI tile boundary');
  const other=Array.from(V.ch.values())[0];
  assert(other.every(p=>Math.abs(p[1]-13)<.01&&p[12]<0));
  assert(other.every(p=>Math.abs(p[2])<.05),'opposing bridge deck remains at route height');
  const faces=[];
  netDraw({quad(k,a,b,c,d){faces.push([k,(a[2]+b[2]+c[2]+d[2])/4])}},{},1,{},false);
  assert(faces.some(([k,z])=>k==='paint'&&Math.abs(z-13)<.1),'opposing lane markings');
  assert(faces.some(([k,z])=>k==='curb'&&z>4&&z<10),'raised median edge');
}
oppositeRoad().then(()=>{
  console.log('OK: GSI seams, measured widths, lane counts, dual carriageways, OSM matching, sidewalks, deck heights, markings and tyre tracks');
}).catch(e=>{console.error(e);process.exitCode=1});
