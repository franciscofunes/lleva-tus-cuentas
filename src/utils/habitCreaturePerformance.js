// Local presentation budget only. No device identifiers, telemetry, battery API,
// persistence or XP inputs. Timings are rAF gaps and CPU submission, not GPU time.
const profiles=Object.freeze([
 Object.freeze({name:'economy',fps:15,dpr:1,particles:.5}),
 Object.freeze({name:'balanced',fps:24,dpr:1.25,particles:.75}),
 Object.freeze({name:'full',fps:30,dpr:1.5,particles:1})
]);

export function createHabitCreaturePerformance({coarse=false}={}){
 const ceiling=coarse?1:2;
 let level=ceiling,next=null,last=null,start=null,samples=0,slow=0,submissions=0,cost=0,bad=0,good=0;
 const clearWindow=()=>{start=null;samples=slow=submissions=cost=0;};
 const resetTiming=()=>{next=last=null;bad=good=0;clearWindow();};
 const quality=()=>profiles[level];
 const due=time=>{
  if(!Number.isFinite(time))return false;
  if(next!==null&&time+1<next)return false;
  const interval=1000/quality().fps;
  // Advance a deadline, not the most recent rAF time (avoids 24fps becoming
  // 20fps on a 60Hz panel). Never accumulate a burst after a stall.
  next=next===null?time+interval:Math.max(next+interval,time+interval/2);
  return true;
 };
 const sample=(time,renderMs)=>{
  if(!Number.isFinite(time))return;
  if(start===null)start=time;
  if(last!==null&&time>last){samples++;if(time-last>28)slow++;}
  last=time;
  if(Number.isFinite(renderMs)&&renderMs>=0){submissions++;cost+=renderMs;}
  if(time-start<1000||samples<12||submissions<3)return;
  const slowShare=slow/samples,meanCost=cost/submissions;
  const overloaded=slowShare>=.25||meanCost>=10;
  const healthy=slowShare<=.08&&meanCost<=5;
  bad=overloaded?bad+1:0;good=healthy?good+1:0;
  const previous=level;
  if(bad>=2&&level>0)level--;
  else if(good>=5&&level<ceiling)level++;
  if(previous!==level){bad=good=0;next=null;}
  clearWindow();
 };
 return {quality,due,sample,resetTiming};
}

export function nubyRenderBudget(quality,devicePixelRatio,stageParticles){
 const ratio=Number.isFinite(devicePixelRatio)&&devicePixelRatio>0?devicePixelRatio:1;
 return {dpr:Math.min(ratio,quality.dpr),particles:Math.max(1,Math.ceil(stageParticles*quality.particles))};
}
