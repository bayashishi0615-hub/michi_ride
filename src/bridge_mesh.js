/* 橋面は通常の舗装と歩道を使い、床版、桁、高欄、橋脚を同じ沿道メッシュにまとめる。 */
function bridgeMesh(M,s0,s1){
  if(!C.bridges?.length)return;
  const concrete=[.93,.93,.9],shade=[.67,.7,.71],girder=[.12,.24,.31];
  const handrail=[.68,.76,.79],rail=[.45,.55,.61],post=[.27,.35,.4];
  const face=(k,a,b,c,d,col)=>M.quad(k,a,b,c,d,0,0,1,1,col);
  const join=(k,a,b,col,cap=false)=>{
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face(k,a[i],b[i],b[j],a[j],col);
    }
    if(cap){face(k,...a,col);face(k,...b,col)}
  };
  // x is measured along the road, z to its right. Piers stand vertically
  // even on approaches where the deck has a gradient.
  const local=(o,x,z,h)=>[o.x+o.dx*x-o.dz*z,o.y+h,o.z+o.dz*x+o.dx*z];
  function block(o,center,depth,base,top,h0,h1,color){
    const ring=(w,h)=>[local(o,-depth,center-w,h),local(o,depth,center-w,h),
                        local(o,depth,center+w,h),local(o,-depth,center+w,h)];
    join('flat',ring(base,h0),ring(top,h1),color,true);
  }
  function section(s){
    const o=at(s),w=C.hw+o.r;
    let left=o.L?1:0,right=o.R?1:0;
    // An OSM sidewalk can end halfway across a span. Taper the adjacent
    // shoulder instead of stepping the handrail sideways by a whole sidewalk.
    for(let i=1;i<5&&(!left||!right);i++){
      const a=at(s-2.5*i),b=at(s+2.5*i);
      if(!left&&(a.L||b.L))left=1-.2*i;
      if(!right&&(a.R||b.R))right=1-.2*i;
    }
    return {o,w,l:w+.52+SWW*left,r:w+.52+SWW*right};
  }
  function edge(q,side,depth){
    const d=side<0?q.l:q.r,p=(x,y)=>lat(q.o,side,d+x,y);
    const rect=(a,b,y,h)=>[p(a,y),p(b,y),p(b,h),p(a,h)];
    return {
      bottom:p(0,-.44),edge:p(0,-.04),
      beam:rect(-.96,-.45,-depth,-.43),
      curb:rect(-.32,0,-.045,.23),
      bars:[rect(-.24,-.16,.44,.49),rect(-.24,-.16,.70,.75),rect(-.25,-.12,.96,1.05)]
    };
  }
  function postAt(q,i,terminal){
    for(const side of [-1,1]){
      const d=side<0?q.l:q.r;
      if(terminal){
        block(q.o,side*(d-.16),.19,.16,.15,.2,1.1,concrete);
        block(q.o,side*(d-.16),.21,.18,.18,1.1,1.16,shade);
      }else{
        const p=h=>lat(q.o,side,d-.12,h);
        bar(M,'steel',p(.22),p(1.02),.08,post);
        if(i%4===0){
          // Reflectors on the upstream face, angled toward the rider.
          const mark=(x,y)=>local(q.o,-.071-.45*x,side*(d-.12+x),y);
          face('steel',mark(-.078,.775),mark(.078,.775),mark(.078,.935),mark(-.078,.935),post);
          const dot=(x,y)=>local(q.o,-.076-.45*x,side*(d-.12+x),y);
          face('steel',dot(-.06,.795),dot(.06,.795),dot(.06,.915),dot(-.06,.915),
            side<0?[1,.94,.78]:[1,.38,.025]);
        }
      }
    }
  }
  function support(q,depth,end){
    const {o,l,r,w}=q,c=(r-l)*.5,half=(r+l)*.5,head=half-.26;
    const ground=rawH(o.x,o.z);
    const bottom=Number.isFinite(ground)?Math.min(-10,ground-o.y-1.5):-10;
    if(end){
      block(o,c,.5,half-.08,half-.08,bottom,-.08,shade);
    }else{
      const foot=Math.min(head-.15,Math.max(.82,half*.42));
      block(o,c,.84,foot,foot,bottom,-depth-1.55,shade);
      block(o,c,.84,foot,head,-depth-1.55,-depth-.55,concrete);
      block(o,c,.87,head,head,-depth-.55,-depth+.08,concrete);
    }
    // A narrow expansion joint across the asphalt.
    const joint=(x,z)=>local(o,x,z,.008+x*o.g);
    face('paint',joint(-.045,-w),joint(-.045,w),joint(.045,w),joint(.045,-w),[.075,.078,.08]);
  }
  for(const span of C.bridges){
    const start=span.s0,end=span.s1,from=Math.max(start,s0),to=Math.min(end,s1);
    if(to<=from)continue;
    // Snap post/pier indices to this bridge's start, never to the current
    // 80 m scenery chunk. Adjacent chunks share a cross section, not a post.
    const length=end-start,count=Math.max(1,Math.round(length/2.5)),step=length/count;
    const bays=Math.max(1,Math.round(length/35)),depth=Math.min(1.48,.55+length*.018);
    let prev=section(from);
    for(let i=Math.max(0,Math.floor((from-start)/step)-1);i<count;i++){
      const s=start+i*step,t=i+1===count?end:start+(i+1)*step;
      if(s>=to)break;
      if(t<=from)continue;
      if(s>=from)postAt(prev,i,i===0);
      const next=section(Math.min(t,to));
      const a=prev,b=next;
      face('flat',lat(a.o,-1,a.l,-.44),lat(a.o,1,a.r,-.44),
          lat(b.o,1,b.r,-.44),lat(b.o,-1,b.l,-.44),shade);
      for(const side of [-1,1]){
        const A=edge(a,side,depth),B=edge(b,side,depth);
        face('flat',A.edge,B.edge,B.bottom,A.bottom,concrete);
        face('flat',A.edge,B.edge,lat(b.o,side,b.w-.1,-.04),lat(a.o,side,a.w-.1,-.04),concrete);
        join('steel',A.beam,B.beam,girder);
        join('flat',A.curb,B.curb,concrete);
        for(let k=0;k<3;k++)join('steel',A.bars[k],B.bars[k],k===2?handrail:rail);
      }
      prev=next;
    }
    if(to===end)postAt(prev,count,true);
    if(from===start)support(section(start),depth,true);
    if(to===end)support(prev,depth,true);
    for(let j=Math.max(1,Math.floor((from-start)*bays/length));j<bays;j++){
      const s=start+j*length/bays;
      if(s>=to)break;
      if(s>=from)support(section(s),depth,false);
    }
  }
}

// Draw a low-detail continuation beyond the active scenery chunks. A long
// crossing must still meet the far bank when drawing just 260 m of full detail.
const distantDecks=new Map();
function dropDistantDeck(k){
  const g=distantDecks.get(k);
  side.remove(g);g.traverse(m=>m.geometry?.dispose());distantDecks.delete(k);
}
function farBridges(s){
  if(!C.bridges.length)return;
  const wanted=new Set();
  for(const span of C.bridges){
    if(span.s1<s-500||span.s0>s+4000)continue;
    const start=Math.floor(Math.max(0,span.s0-40,s-500)/SEG);
    const end=Math.floor(Math.min(C.len-.01,span.s1+80,s+4000)/SEG);
    for(let k=start;k<=end;k++){
      if(segs.has(k))continue;
      wanted.add(k);
      if(distantDecks.has(k))continue;
      const M=new Mesher(),g=new THREE.Group(),t0=k*SEG,t1=Math.min(C.len,t0+SEG);
      const edge=(p,sd,h)=>lat(p,sd,C.hw+p.r+.36+((sd<0?p.L:p.R)?SWW:0),h);
      const quad=(a,b,c,d,color)=>M.quad('flat',a,b,c,d,0,0,1,1,color);
      for(let t=t0;t<t1;t+=8){
        const next=Math.min(t1,t+8),a=at(t),b=at(next);
        quad(edge(a,1,0),edge(a,-1,0),edge(b,-1,0),edge(b,1,0),[.156,.16,.166]);
        if(!at((t+next)*.5).bridge)continue;
        for(const sd of [-1,1]){
          quad(edge(a,sd,.6),edge(a,sd,-.2),edge(b,sd,-.2),edge(b,sd,.6),[.79,.83,.85]);
          quad(edge(a,sd,-.2),edge(a,sd,-1.4),edge(b,sd,-1.4),edge(b,sd,-.2),[.24,.35,.39]);
        }
      }
      const bays=Math.max(1,Math.round((span.s1-span.s0)/35));
      const pitch=(span.s1-span.s0)/bays;
      for(let j=Math.max(1,Math.ceil((t0-span.s0)/pitch));j<bays;j++){
        const t=span.s0+j*pitch;
        if(t>=t1)break;
        const p=at(t),d=Math.max(.75,(C.hw+p.r)*.4);
        const point=(side,height)=>lat(p,side,d,height);
        quad(point(-1,-1),point(1,-1),point(1,-45),point(-1,-45),[.63,.65,.66]);
        quad([p.x+p.dx,-45+p.y,p.z+p.dz],[p.x-p.dx,-45+p.y,p.z-p.dz],
             [p.x-p.dx,p.y-1,p.z-p.dz],[p.x+p.dx,p.y-1,p.z+p.dz],[.6,.63,.66]);
      }
      M.out(g);distantDecks.set(k,g);side.add(g);
    }
  }
  for(const k of distantDecks.keys())if(!wanted.has(k))dropDistantDeck(k);
}
