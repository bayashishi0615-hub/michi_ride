/* The same GSI WA rings drive the shoreline, bridge profiles and vegetation.
   Keep islands transparent in the mask. Reuse terrain UVs; no second ocean plane. */
function waterTexture(n,h){
  const size=256;
  let canvas,ctx;
  function begin(){
    if(!canvas){
      canvas=cv(size);ctx=canvas.getContext('2d');
      ctx.fillStyle='black';ctx.fillRect(0,0,size,size);
    }
  }
  // Offshore, detailed vector tiles may be absent. On routes with a mapped
  // coastline only, use the *encoded* DEM void, never zero elevation or a 404.
  if(V.coast&&h?.ocean){
    const factor=2**Math.max(0,n.z-DZ),sx=(n.x%factor)*size/factor,sy=(n.y%factor)*size/factor;
    begin();
    const image=ctx.createImageData(size,size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const pixel=(j*size+i)*4;
      image.data[pixel]=h.ocean[Math.floor(sy+j/factor)*size+Math.floor(sx+i/factor)];
      image.data[pixel+3]=255;
    }
    ctx.putImageData(image,0,0);
  }
  if(n.z>=14&&V.hydro?.size){
    for(const level of [14,16]){
      const span=2**(n.z-level),k=size*span,loX=Math.floor(n.x/span),loY=Math.floor(n.y/span);
      const hiX=Math.ceil((n.x+1)/span),hiY=Math.ceil((n.y+1)/span);
      for(let X=loX;X<hiX;X++)for(let Y=loY;Y<hiY;Y++){
        const tile=V.hydro.get(level+'/'+X+'/'+Y);
        if(!tile||(!canvas&&!tile.water.length))continue;
        begin();
        const left=(X*span-n.x)*size,top=(Y*span-n.y)*size;
        ctx.save();ctx.beginPath();ctx.rect(left,top,k,k);ctx.clip();
        // The finer tile replaces the coarser shoreline, including its holes.
        ctx.fillStyle='black';ctx.fillRect(left,top,k,k);
        for(const f of tile.water){
          if(left+k*f.minX>size||top+k*f.minY>size||left+k*f.maxX<0||top+k*f.maxY<0)continue;
          ctx.fillStyle=f.kind===SEA?'#f00':'#0f0';
          ctx.beginPath();
          for(const ring of f.rings){
            ctx.moveTo(left+ring[0][0]*k,top+ring[0][1]*k);
            for(let i=1;i<ring.length;i++)ctx.lineTo(left+ring[i][0]*k,top+ring[i][1]*k);
            ctx.closePath();
          }
          ctx.fill('evenodd');
        }
        ctx.restore();
      }
    }
  }
  if(!canvas)return null;
  const tex=new THREE.CanvasTexture(canvas);tex.flipY=false;
  return tex;
}
function waterShader(shader,mask){
  Object.assign(shader.uniforms,{michiWater:{value:mask},waterTime:TIME,waterSky:FOG,waterSun:SUN,waterSunColor:SUNC,waterCloud:CLD});
  shader.fragmentShader='uniform sampler2D michiWater;uniform float waterTime,waterCloud;uniform vec3 waterSky,waterSun,waterSunColor;\n'+
    shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 coverage=texture2D(michiWater,vMapUv).rg;
    float wet=clamp(coverage.r+coverage.g,0.,1.);
    if(wet>.01){
      vec3 viewRay=normalize(cameraPosition-wP);
      float sea=coverage.r/wet;
      float distanceToEye=length(cameraPosition-wP);
      float detail=1.-smoothstep(100.,800.,distanceToEye);
      vec2 pos=vec2(.83*wP.x+.56*wP.z,-.56*wP.x+.83*wP.z);
      float slow=ns(pos*vec2(.042,.11)+vec2(waterTime*.084,0.));
      float wave=ns(pos*vec2(.47,1.4)+vec2(waterTime*.41,slow+waterTime*.19));
      float fine=ns(pos*vec2(1.1,3.6)-vec2(.27,.85)*waterTime);
      vec3 N=normalize(vec3((wave-.5)*.23,1.,(fine+slow-1.)*.17)*vec3(detail,1.,detail));
      float grazing=pow(1.-clamp(dot(N,viewRay),0.,1.),3.);
      vec3 color=mix(vec3(.017,.177,.195),vec3(.008,.172,.315),sea);
      color+=vec3(.0,.073,.045)*(slow-.25)*detail;
      color*=.95+detail*(wave+fine-1.)*.22;
      color*=mix(1.-.45*waterCloud,.078,ng);
      color=mix(color,waterSky,.08+.46*grazing);
      float sparkle=max(0.,dot(reflect(-waterSun,N),viewRay));
      color+=waterSunColor*(.18*pow(sparkle,45.)+1.55*pow(sparkle,410.))*(1.-ng)*(1.-waterCloud*.9);
      color+=vec3(.19,.29,.34)*smoothstep(.76,.97,fine)*smoothstep(.6,.95,wave)*detail*(1.-ng);
      outgoingLight=mix(outgoingLight,color,wet);
    }
    #include <opaque_fragment>`);
}
