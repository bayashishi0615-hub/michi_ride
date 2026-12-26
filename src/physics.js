/* Pure SI-unit motion model. Keep simulation time independent from render budget. */
const TICK=1/60;
function nextSpeed(v,power,grade,mass,dt){
  const resistance=mass*9.81*(Math.sin(Math.atan(grade))+.0045)+.204*v*v;
  const coast=v-resistance*dt/mass;
  if(power<=0)return Math.max(0,Math.min(23,coast));
  // Implicit drive force P / v_next. The positive quadratic root is finite
  // from rest. A traction ceiling limits launch acceleration, not climbing speed.
  const drive=.97*power*dt/mass;
  const root=Math.sqrt(coast*coast+4*drive);
  const powered=coast<0 ? 2*drive/(root-coast) : (coast+root)*.5;
  return Math.max(0,Math.min(23, powered,coast+420*dt/mass));
}
function advanceTicks(state,elapsed,step,interrupted){
  if(!Number.isFinite(elapsed)||elapsed<0||elapsed>2){
    state.remainder=0;interrupted();return;
  }
  state.remainder=(state.remainder||0)+elapsed;
  while(state.remainder+1e-10>=TICK){
    state.remainder-=TICK;
    if(step(TICK)===false){state.remainder=0;break}
  }
}
