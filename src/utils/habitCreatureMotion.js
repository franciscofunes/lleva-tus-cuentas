// Presentation-only motion. No rewards, data access, random timers or remote inputs.
const poses={
 calm:       {tilt:0,     nod:0,     bob:0.035, sway:0.14, breath:0.025, energy:0.45, eye:1},
 curious:    {tilt:0.11,  nod:-0.03, bob:0.050, sway:0.23, breath:0.030, energy:0.80, eye:1.08},
 warm:       {tilt:0.025, nod:-0.06, bob:0.075, sway:0.14, breath:0.035, energy:1,    eye:0.92},
 thoughtful: {tilt:-0.08, nod:0.06,  bob:0.020, sway:0.07, breath:0.018, energy:0.25, eye:0.86},
};
// Listening/processing are local interaction cues, never model response moods.
const body={
 calm:       {gaze:0,     gazeY:0,     mouth:1,    aura:0.18, pulse:0.20, nodBeat:0.008, reach:0},
 curious:    {gaze:0.018, gazeY:0.012, mouth:1.10, aura:0.50, pulse:0.55, nodBeat:0.018, reach:0.05},
 warm:       {gaze:0,     gazeY:0.008, mouth:1.35, aura:0.82, pulse:0.85, nodBeat:0.035, reach:0.12},
 thoughtful: {gaze:-0.018,gazeY:-0.014,mouth:0.80, aura:0.28, pulse:0.18, nodBeat:0.012, reach:-0.03},
 listening:  {gaze:0.012, gazeY:0.015, mouth:0.90, aura:0.55, pulse:0.35, nodBeat:0.025, reach:0.03},
 processing: {gaze:-0.012,gazeY:0.018, mouth:0.75, aura:0.65, pulse:0.70, nodBeat:0.012, reach:-0.03},
};
poses.listening={tilt:0.055,nod:-0.095,bob:0.025,sway:0.055,breath:0.020,energy:0.50,eye:1.12};
poses.processing={tilt:-0.065,nod:0.035,bob:0.035,sway:0.065,breath:0.025,energy:0.45,eye:0.90};
for(const mood of Object.keys(poses))Object.assign(poses[mood],body[mood]);
const keys=Object.keys(poses.calm);
const poseFor=mood=>Object.prototype.hasOwnProperty.call(poses,mood)?poses[mood]:poses.calm;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));

// Only the portrait's own primary mouse/pen hover may produce a direction.
// Never keep screen coordinates; out-of-bounds, degenerate or invalid input is neutral.
export function nubyPortraitAttention(event,rect){
 if(!event||event.isPrimary!==true||event.buttons!==0||!['mouse','pen'].includes(event.pointerType)||!rect)return null;
 const {clientX:x,clientY:y}=event,{left,top,width,height}=rect;
 if(![x,y,left,top,width,height].every(Number.isFinite)||width<=0||height<=0)return null;
 const nx=(x-left)/width,ny=(y-top)/height;
 if(nx<0||nx>1||ny<0||ny>1)return null;
 return {x:2*nx-1,y:1-2*ny};
}

// One clock per renderer. A capped delta prevents jumps on background/resume;
// static poses have open eyes and no periodic motion.
export function createHabitCreatureMotion(){
 let weight={...poses.calm},elapsed=0,last=null,lookX=0,lookY=0;
 const motion=(time=0,animated=false,mood='calm',attention=null)=>{
  const target=poseFor(mood);
  if(!animated){
   last=null;lookX=0;lookY=0;
   weight={...target};
   return {lift:0.045,yaw:0.05,tilt:weight.tilt,nod:weight.nod,stretch:1,eye:weight.eye,arm:0,leaf:0,wing:0,gaze:weight.gaze,gazeY:weight.gazeY,mouth:weight.mouth,aura:weight.aura,auraWave:0,ear:0,earBias:0,leafAccent:0,cheek:1};
  }
  const now=Number.isFinite(time)?time:0;
  const dt=last===null?0:clamp(now-last,0,80);
  last=now;elapsed+=dt;
  const alpha=1-Math.exp(-dt/230);
  const lookAlpha=1-Math.exp(-dt/(attention?130:230));
  const safe=n=>Number.isFinite(n)?clamp(n,-1,1):0;
  lookX+=(safe(attention?.x)-lookX)*lookAlpha;
  lookY+=(safe(attention?.y)-lookY)*lookAlpha;
  for(const key of keys)weight[key]+=(target[key]-weight[key])*alpha;
  const t=elapsed/1000, wave=Math.sin(t*2.15), breath=Math.sin(t*1.85);
  // A short smooth blink every ~4 seconds, with a longer initial open pose.
  const blinkPhase=(elapsed+600)%4200;
  const blink=blinkPhase<220?Math.sin(Math.PI*blinkPhase/220)**2:0;
  const flickPhase=(elapsed+1300)%5600;
  const flick=flickPhase<420?Math.sin(Math.PI*flickPhase/420)**2:0;
  return {
   lift:0.045+weight.bob*wave,
   yaw:0.05+weight.sway*Math.sin(t*0.9)+lookX*.12,
   tilt:weight.tilt+0.018*weight.energy*Math.sin(t*1.6),
   nod:weight.nod+weight.nodBeat*Math.sin(t*2.2)-lookY*.06,
   stretch:1+weight.breath*breath,
   eye:Math.max(0.10,weight.eye*(1-0.94*blink)),
   arm:weight.reach+0.10*weight.energy*Math.sin(t*2.15+0.5),
   leaf:0.12*weight.energy*Math.sin(t*2.15-0.65),
   wing:0.10*weight.energy*Math.sin(t*2.8),
   gaze:clamp(weight.gaze+lookX*.045,-.065,.065),gazeY:clamp(weight.gazeY+lookY*.035,-.055,.055),mouth:weight.mouth,
   aura:weight.aura,auraWave:weight.pulse*(0.5+0.5*breath),
   ear:.065*weight.energy*flick,earBias:lookX*.055,
   leafAccent:.05*weight.energy*flick+lookX*.025,
   cheek:1+.12*weight.aura*(.5+.5*breath),
  };
 };
 motion.resetAttention=()=>{lookX=0;lookY=0;last=null;};
 return motion;
}
