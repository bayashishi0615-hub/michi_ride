// Exercise the production routing filter in metres, without a routing server.
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const poly=read('city').split('\n').find(l=>l.startsWith('const inPoly='));
const {rideRoute,finishOnPass,alternateBearing,acceptAlternate,compactRoute,barrierBetween}=
  vm.runInNewContext(poly+'\n'+read('finish')+
    '\n({rideRoute,finishOnPass,alternateBearing,acceptAlternate,compactRoute,barrierBetween})');
const m=111195,k=m*Math.cos(35*Math.PI/180);
const pin=([x,y])=>[35+y/m,139+x/k];
function route(points,legs,name='駅前通り',goal=[0,0]){
  let distance=0;
  for(let i=1;i<points.length;i++)
    distance+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);
  const ll=points.map(pin),geometry={coordinates:ll.map(([lat,lon])=>[lon,lat])};
  const r={distance,geometry,legs:legs?.map(distance=>({distance}))};
  return rideRoute({code:'Ok',routes:[r],waypoints:[{name}]},[ll[0],...(legs?[ll[1]]:[]),pin(goal)]);
}
const pass=[[-250,15],[155,15],[155,0],[0,0]],a=route(pass);
const shorter=finishOnPass(a);
assert(Math.abs(shorter.d-250)<.01);
assert.equal(shorter.ll.length,2);
assert(Math.abs(shorter.ll.at(-1)[0]-pin([0,15])[0])<1e-8);
assert.equal(shorter.ll.at(-1)[1],139);
assert.equal(a.ll.length,4,'do not change original after a water veto');
assert(Math.abs(finishOnPass(route([[-250,15],[0,15],[0,15],...pass.slice(1)])).d-250)<.01);
assert(Math.abs(finishOnPass(route(pass.map(([x,y])=>[-x,-y]))).d-250)<.01);
// Protect an explicit via beyond the goal. Retain a via on the approach.
assert.equal(finishOnPass(route(pass,[405,170])),null);
assert.equal(finishOnPass(route(pass,[])),null);
assert.equal(finishOnPass(route(pass,[NaN,170])),null);
const via=finishOnPass(route([pass[0],[-150,15],...pass.slice(1)],[100,475]));
assert(Math.abs(via.d-250)<.01&&via.ll.length===3);
assert.equal(finishOnPass(route([[-300,0],[0,0]])),null);
assert.equal(finishOnPass(route([[-300,0],[80,0],[80,120],[0,120],[0,0]])),null);
assert.equal(finishOnPass(route([[-300,45],[80,45],[80,0],[0,0]])),null);
assert.equal(finishOnPass(route(pass,null,'',[0,60])),null);
assert.throws(()=>rideRoute({code:'NoRoute'},[]));
assert.throws(()=>route([[0,0],[0,0]]));
assert.throws(()=>route([[NaN,0],[0,0]]));
const block=route([[-250,15],[-250,90],[155,90],[155,0],[0,0]]);
assert.equal(finishOnPass(block),null);
assert.equal(alternateBearing(block),90);
const simple=[[-250,15],[0,15]];
assert.equal(alternateBearing(route(simple)),null);
assert(acceptAlternate(block,route(simple)));
assert(!acceptAlternate(block,route(simple,null,'別の通り')));
assert(!acceptAlternate(block,route([[-250,15],[0,35]])));
assert(!acceptAlternate(block,route([[-250,15],[0,90],[0,15]])));
assert(!acceptAlternate(block,route([[-200,15],[0,15]])));
assert(!acceptAlternate(block,route([[-250,15],[10,15]])));
const ring=(a,b)=>[[a,0],[b,0],[b,1],[a,1]],water=(...r)=>[{ty:3,r}];
const veto=areas=>barrierBetween(areas,[0,.5],[1,.5]);
assert(veto(water(ring(.3,.62))));
assert(!veto(water(ring(-.1,1.1))),'both carriageways can be on a bridge');
assert(!veto(water(ring(-.2,1.2),ring(-.1,1.1))),'island');
assert(!veto([]));
assert(barrierBetween(water(ring(.18,.85)),[0,.5],[1,.5],false),'buildings between streets');
const bend=Array.from({length:8000},(_,i)=>pin([i,i===3171?10:0]));
const reduced=compactRoute(bend);
assert(reduced.length<=4001&&reduced.includes(bend[3171]));
assert.equal(reduced[0],bend[0]);assert.equal(reduced.at(-1),bend.at(-1));
console.log('OK: finish projection, waypoints, crossing, water, alternate bearing, bends');
