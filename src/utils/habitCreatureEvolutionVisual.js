// Presentation only: the caller supplies the existing confirmed-XP form.
// No persistence, reward calculation, AI input, or independent progression.
const profiles=[
 {aura:0xb9a0ff,particles:3,energy:0.65},
 {aura:0xc5b2ff,particles:5,energy:0.85},
 {aura:0x92e8da,particles:7,energy:1},
 {aura:0x9baaff,particles:9,energy:0.85},
 {aura:0xe4caff,particles:12,energy:1.15}
];
export const NUBY_MAX_PARTICLES=12;
export const NUBY_EVOLUTION_MS=960;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const rgb=(a,b,t)=>[16,8,0].reduce((v,s)=>v|(Math.round(mix((a>>s)&255,(b>>s)&255,t))<<s),0);

export function createHabitCreatureEvolutionVisual(initial){
 let target=initial,from=initial,scale=initial.scale,color=initial.color;
 let high=initial.stage,previous=initial.stage,elapsed=NUBY_EVOLUTION_MS,last=null,clock=0;
 const setForm=(next,animate)=>{
  if(next.stage===target.stage&&next.color===target.color&&next.scale===target.scale){
   if(!animate){elapsed=NUBY_EVOLUTION_MS;scale=target.scale;color=target.color;last=null;}
   return;
  }
  const rising=next.stage>high;
  const stageChanged=next.stage!==target.stage;
  if(stageChanged){
   previous=target.stage;from={scale,color};elapsed=animate&&rising?0:NUBY_EVOLUTION_MS;
  }
  high=Math.max(high,next.stage);target=next;
  if(!animate||(stageChanged&&!rising)){scale=next.scale;color=next.color;}
  if(!animate){elapsed=NUBY_EVOLUTION_MS;last=null;}
 };
 const frame=(time,animated)=>{
  const now=Number.isFinite(time)?time:0;
  const dt=animated&&last!==null?clamp(now-last,0,80):0;
  last=animated?now:null;clock+=dt/1000;
  elapsed=animated?Math.min(NUBY_EVOLUTION_MS,elapsed+dt):NUBY_EVOLUTION_MS;
  const progress=elapsed/NUBY_EVOLUTION_MS,blend=ease(progress);
  const evolving=progress<1;
  scale=evolving?mix(from.scale,target.scale,blend):animated?mix(scale,target.scale,1-Math.exp(-dt/180)):target.scale;
  if(Math.abs(scale-target.scale)<0.00001)scale=target.scale;
  color=evolving?rgb(from.color,target.color,blend):target.color;
  const profile=profiles[target.stage];
  return {stage:target.stage,previous,evolving,progress:blend,scale,color,clock,profile,
   pulse:evolving?Math.sin(Math.PI*progress):0};
 };
 return {setForm,frame};
}
