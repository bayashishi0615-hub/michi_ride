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
  read('real'), read('net'), read('junction')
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
({C,fitRoad,osmApply,lines,ribbon,netDraw,approach,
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
console.log('OK: GSI width fallback, OSM matching, lane counts and directions, main and side markings, tyre tracks');
