// Presentation-only motion. No rewards, data access, random timers or external inputs.
const poses={
 calm:       {tilt:0,     nod:0,     bob:0.035, sway:0.14, breath:0.025, energy:0.45, eye:1},
 curious:    {tilt:0.11,  nod:-0.03, bob:0.050, sway:0.23, breath:0.030, energy:0.80, eye:1.08},
 warm:       {tilt:0.025, nod:-0.06, bob:0.075, sway:0.14, breath:0.035, energy:1,    eye:0.92},
 thoughtful: {tilt:-0.08, nod:0.06,  bob:0.020, sway:0.07, breath:0.018, energy:0.25, eye:0.86},
};
const keys=Object.keys(poses.calm);
const poseFor=mood=>Object.prototype.hasOwnProperty.call(poses,mood)?poses[mood]:poses.calm;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

// One clock per renderer. A capped delta prevents jumps on background/resume;
// static poses have open eyes and no periodic motion.
export function createHabitCreatureMotion(){
 let weight={...poses.calm},elapsed=0,last=null;
 return (time=0,animated=false,mood='calm')=>{
  const target=poseFor(mood);
  if(!animated){
   last=null;
   weight={...target};
   return {lift:0.045,yaw:0.05,tilt:weight.tilt,nod:weight.nod,stretch:1,eye:weight.eye,arm:0,leaf:0,wing:0};
  }
  const now=Number.isFinite(time)?time:0;
  const dt=last===null?0:clamp(now-last,0,80);
  last=now;elapsed+=dt;
  const alpha=1-Math.exp(-dt/190);
  for(const key of keys)weight[key]+=(target[key]-weight[key])*alpha;
  const t=elapsed/1000, wave=Math.sin(t*2.15), breath=Math.sin(t*1.85);
  // A short smooth blink every ~4 seconds, with a longer initial open pose.
  const blinkPhase=(elapsed+600)%4200;
  const blink=blinkPhase<220?Math.sin(Math.PI*blinkPhase/220)**2:0;
  return {
   lift:0.045+weight.bob*wave,
   yaw:0.05+weight.sway*Math.sin(t*0.9),
   tilt:weight.tilt+0.018*weight.energy*Math.sin(t*1.6),
   nod:weight.nod,
   stretch:1+weight.breath*breath,
   eye:Math.max(0.10,weight.eye*(1-0.94*blink)),
   arm:0.10*weight.energy*Math.sin(t*2.15+0.5),
   leaf:0.12*weight.energy*Math.sin(t*2.15-0.65),
   wing:0.10*weight.energy*Math.sin(t*2.8),
  };
 };
}
