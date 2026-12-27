// Run with node tests/bridges.cjs. Synthetic map tiles, no requests to map providers.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8');
const world=read('world'),city=read('city'),street=read('street');
const code=[world.split('const scene=new THREE.Scene')[0],city.split('function vtile(')[0],
  city.split('\n').find(l=>l.startsWith('const inPoly=')),
  city.slice(city.indexOf('class Mesher'),city.indexOf('function obb(')),
  street.split('\n').find(l=>l.startsWith('const lat=')),
  street.slice(street.indexOf('function bar('),street.indexOf('function pipe(')),
  read('real'),read('net'),read('bridges'),read('bridge_mesh')].join('\n');
function check(){
  const box=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]];
  const channel=(kind=5100)=>({a:{vt_code:kind},ty:3,r:[box(.25,0,.75,1),box(.4,.15,.6,.25)]});
  const line=(code,p=[[.2,.5],[.8,.5]])=>({a:{vt_code:code,vt_rnkwidth:'5.5m-13m未満'},ty:2,r:[p]});
  function fixture(reverse=false){
    O.u=O.v=0;O.k=400*65536;
    const n=81;
    V={cl:[],ed:[],osm:null};
    C={hw:3,n,s:new Float64Array(n),x:Float64Array.from({length:n},(_,i)=>reverse?400-i*5:i*5),
       z:new Float64Array(n).fill(200),y:Float64Array.from({length:n},(_,i)=>i>=20&&i<60?0:3)};
    C.groundProfile=C.y.slice();
    rehash();fitRoad();
    rawH=()=>0;
  }
  for(const reverse of [false,true]){
    fixture(reverse);
    hydroTile(16,0,0,{RdCL:[line(2703)],WA:[channel()]});
    assert.equal(waterAt(200,80),0,'preserve island holes');
    assert.equal(waterAt(200,200),SEA);
    assert.equal(waterAt(35,200),0);
    fitBridges();
    assert.equal(C.bridges.length,1);
    assert.equal(C.bridges[0].water,SEA);
    assert(at(200).bridge && !at(10).bridge);
    assert(C.y[40]>5 && C.y[20]>3);
    assert(Math.max(...C.tg.map(Math.abs))<.1);
    assert.equal(shape(200,200,0),0,'do not lift seabed to the deck');
    assert.equal(C.min,Math.min(...C.y));assert.equal(C.max,Math.max(...C.y));
    const M=new Mesher;
    for(let i=0;i<5;i++)bridgeMesh(M,i*80,i*80+80);
    for(const k of ['flat','steel','paint']){
      const g=M.m[k];assert(g.p.length>0&&g.p.every(Number.isFinite));
      assert.equal(g.n.length,g.p.length);assert.equal(g.c.length,g.p.length);
    }
    assert.equal(C.y[0],3);
  }
  fixture();
  hydroTile(16,0,0,{RdCL:[line(2703,[[.5,.2],[.5,.8]])],WA:[channel()]});
  fitBridges();assert.equal(C.bridges.length,0,'perpendicular route must not be elevated');
  fixture();
  hydroTile(16,0,0,{RdCL:[line(2704)],WA:[channel()]});
  fitBridges();assert.equal(C.bridges.length,0,'tunnel');
  fixture();
  hydroTile(16,0,0,{RdCL:[line(2701)],WA:[channel()]});
  fitBridges();assert.equal(C.bridges.length,0,'shoreline alone is not a bridge');
  fixture();
  hydroTile(16,0,0,{RdCL:[line(2703)],WA:[channel()]});
  V.osm={wh:segHash([{p:[[0,200],[400,200]],tags:roadTags({tunnel:'yes'})}])};
  fitBridges();assert.equal(C.bridges.length,0);
  fixture();
  hydroTile(16,0,0,{WA:[channel(5200)]});
  V.osm={wh:segHash([{p:[[80,200],[320,200]],tags:roadTags({bridge:'yes'})}])};
  fitBridges();assert.equal(C.bridges.length,1);assert.equal(C.bridges[0].water,FRESH);
  fixture();
  C.trackHeights=true;C.y.fill(15);
  hydroTile(16,0,0,{RdCL:[line(2713)],WA:[channel()]});
  fitBridges();assert.equal(C.bridges.length,1);assert(C.y.every(v=>v===15));
  fixture();
  hydroTile(14,0,0,{RdCL:[line(2703,[[.05,.125],[.2,.125]])]});
  fitBridges();assert.equal(C.bridges.length,1);assert.equal(C.bridges[0].water,0);
  const dem=decodeDem({data:[128,0,0,255,0,0,0,255,0,0,100,255]});
  assert.equal(dem.ocean[0],255);assert.equal(dem.ocean[1],0);assert.equal(dem[2],1);
  console.log('OK: sea and river spans, holes, direction, dry overpass, tunnels, OSM, GPX, grades and bridge meshes');
}
vm.runInNewContext(code+'\n('+check.toString()+')()',{assert:require('node:assert/strict'),console,AbortController});
