// Exercise the actual rider geometry and transforms without a WebGL context.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');

async function main(){
  const module64=Buffer.from(read('vendor/three.module.min.js')).toString('base64');
  const THREE=await import('data:text/javascript;base64,'+module64);
  // Only texture painting requires the DOM. The mesh geometry and skinning
  // below use the same Three.js module as the browser build.
  const game=new Function('THREE',`
    const scene=new THREE.Scene,UP=new THREE.Vector3(0,1,0),aniso=1;
    const mix=(a,b,t)=>a+(b-a)*t;
    const tex=()=>new THREE.Texture;
    function cv(){
      const noop=()=>{};
      return {getContext:()=>({fillRect:noop,beginPath:noop,arc:noop,ellipse:noop,
        fill:noop,save:noop,restore:noop,translate:noop,scale:noop,fillText:noop})};
    }
    ${read('sdf.js')}
    ${read('rider.js').split('let ENVT=')[0]}
    return {BASE,makeRider,disposeRider,humanGeo,bikeParts,FPV};
  `)(THREE);
  const point=new THREE.Vector3;
  let maxDrift=0;
  function cuff(geometry,target){
    const p=geometry.attributes.position;
    const indices=[];
    for(let i=0;i<p.count;i++){
      const d=point.fromBufferAttribute(p,i).distanceTo(target);
      if(d<.035)indices.push(i);
    }
    assert(indices.length,'no surface near wrist');
    return indices;
  }
  function check(label,options){
    // Start in first person, as when switching bikes in the shop.
    game.FPV.value=1;
    const P={...game.BASE,...options.scan?.pts},r=game.makeRider(options);
    const mesh=g=>{
      const m=r.root.getObjectByProperty('geometry',g);
      assert(m,'rider mesh missing');
      return m;
    };
    const human=game.humanGeo(P),torso=mesh(human.body),bars=mesh(game.bikeParts(P).tape);
    function headVisible(){
      let visible=false;
      r.root.traverseVisible(m=>{if(m.geometry===human.head)visible=true});
      return visible;
    }
    assert.equal(headVisible(),!!options.ghost);
    r.head(true);
    assert(headVisible());
    const wrists=human.hands.map((g,i)=>{
      const target=new THREE.Vector3(i ? .205 : -.205,P.bar[1]+.062,P.bar[0]-.05);
      return {glove:mesh(g),handIndices:cuff(g,target),armIndices:cuff(human.body,target)};
    });
    const home=new THREE.Vector3,world=new THREE.Vector3;
    function checkVertex(object,index){
      home.fromBufferAttribute(object.geometry.attributes.position,index);
      world.copy(home);
      if(object.isSkinnedMesh)object.applyBoneTransform(index,world);
      world.applyMatrix4(object.matrixWorld);
      home.applyMatrix4(bars.matrixWorld);
      const drift=home.distanceTo(world);
      maxDrift=Math.max(drift,maxDrift);
      assert(drift<.0001,label+' '+(object===torso?'wrist':'glove')+' slipped '+drift*1000+' mm');
    }
    r.root.position.set(31,12,-55);
    r.root.rotation.y=1.31;
    for(const grade of [.17,0,-.17,.04]){
      r.root.rotation.x=-Math.atan(grade);
      for(let frame=0;frame<33;frame++){
        game.FPV.value=frame<16?1:0;
        r.head(options.ghost||!game.FPV.value);
        // One turn per 16 frames, including both extremes of bar sway.
        r.step(1/24,7,frame===32?0:90,grade,.21*Math.sin(frame*.2));
        r.root.updateMatrixWorld(true);
        for(const {glove,handIndices,armIndices} of wrists){
          for(const i of handIndices)checkVertex(glove,i);
          for(const i of armIndices)checkVertex(torso,i);
        }
      }
    }
    assert(torso.isSkinnedMesh);
    game.disposeRider(r);
  }
  check('standard',{});
  check('ghost',{ghost:true});
  check('scan',{scan:{img:{},src:'test',m:[100,210,200,0,0,-175],w:320,h:240,
    pts:{bar:[.405,1.01],saddle:[-.23,.95]}}});
  console.log('OK: gloves and wrists on climbs, descents and turns. Max drift', (maxDrift*1000).toFixed(4),'mm');
}
main().catch(e=>{console.error(e);process.exitCode=1});
