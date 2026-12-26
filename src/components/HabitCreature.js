import React,{useEffect,useRef,useState} from 'react';
import {habitCreatureForm} from '../utils/habitCreatureForm';

function FallbackCreature({stage}){
 return <div aria-hidden="true" className="relative flex h-full w-full items-center justify-center">
  <div className="absolute bottom-2 h-3 w-16 rounded-full bg-violet-300/40 dark:bg-violet-900/50"/>
  {stage>=2&&<><span className="absolute left-2 top-11 h-12 w-7 -rotate-12 rounded-full bg-teal-300"/><span className="absolute right-2 top-11 h-12 w-7 rotate-12 rounded-full bg-teal-300"/></>}
  <div className="relative mt-3 h-16 w-16 rounded-[42%] bg-gradient-to-br from-violet-200 via-violet-400 to-violet-700 shadow-sm">
   <span className="absolute -top-3 left-6 h-4 w-4 -rotate-45 rounded-full bg-teal-300"/><span className="absolute -top-3 right-5 h-4 w-4 rotate-45 rounded-full bg-teal-300"/>
   <span className="absolute bottom-1 left-4 h-7 w-8 rounded-full bg-violet-200"/>
   <span className="absolute left-3 top-5 h-2.5 w-2.5 rounded-full bg-slate-900 ring-1 ring-violet-100"/><span className="absolute right-3 top-5 h-2.5 w-2.5 rounded-full bg-slate-900 ring-1 ring-violet-100"/>
   <span className="absolute left-7 top-8 h-1 w-2 rounded-full bg-slate-900"/>
  </div>
 </div>;
}

export default function HabitCreature({progress}){
 const form=habitCreatureForm(progress),host=useRef(null),[ready,setReady]=useState(null);
 const {stage,scale,color}=form,key=stage+':'+scale+':'+color;
 const [loadingScene,setLoadingScene]=useState(false);
 useEffect(()=>{
  const element=host.current;
  if(!element||typeof window==='undefined'||!window.WebGL2RenderingContext)return undefined;
  let live=true,visible=false,instance=null,loading=false,failed=false,frame=0,last=0;
  const media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const stop=()=>{if(frame)window.cancelAnimationFrame(frame);frame=0;};
  const remove=()=>{stop();instance?.dispose();instance=null;};
  const tick=time=>{
   if(!live||!instance||!visible||document.hidden||media?.matches){frame=0;return;}
   if(time-last>=42){last=time;instance.render(time,true);}
   frame=window.requestAnimationFrame(tick);
  };
  const sync=()=>{
   stop();if(!live||!instance||!visible||document.hidden)return;
   instance.render(0,false);
   if(!media?.matches&&typeof window.requestAnimationFrame==='function')frame=window.requestAnimationFrame(tick);
  };
  const load=async()=>{
   if(!live||loading||instance||failed||!visible)return;
   loading=true;setLoadingScene(true);
   try{
    const module=await import('../utils/habitCreatureScene');
    if(!live||!visible)return;
    instance=module.createHabitCreatureScene(element,{stage,scale,color},()=>{failed=true;remove();if(live)setReady(null);});
    if(!instance){failed=true;return;}
    instance.render(0,false);setReady(key);sync();
   }catch{failed=true;remove();if(live)setReady(null);}
   finally{loading=false;if(live)setLoadingScene(false);}
  };
  const observe=value=>{visible=value;if(value){load();sync();}else{stop();}};
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>observe(entries.some(e=>e.isIntersecting)),{rootMargin:'0px'}):null;
  if(observer)observer.observe(element);else observe(true);
  document.addEventListener('visibilitychange',sync);
  media?.addEventListener?.('change',sync);
  return()=>{live=false;observer?.disconnect();document.removeEventListener('visibilitychange',sync);media?.removeEventListener?.('change',sync);remove();};
 },[stage,scale,color,key]);
 return <div className="flex shrink-0 flex-col items-center">
  <div className="relative h-[125px] w-[112px] overflow-hidden rounded-2xl bg-violet-100 dark:bg-slate-800" aria-hidden="true">
   <div className={'absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none '+(ready===key?'opacity-0':'opacity-100')}><div className={'h-full w-full '+(loadingScene?'motion-safe:animate-pulse':'')}><FallbackCreature stage={stage}/></div></div>
   <div ref={host} className={'absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none '+(ready===key?'opacity-100':'opacity-0')}/>
   {loadingScene&&ready!==key&&<div className="absolute inset-2 rounded-full border-2 border-dashed border-violet-400/70 motion-safe:animate-spin"/>}
   {loadingScene&&ready!==key&&<span className="absolute bottom-1 inset-x-0 text-center text-[10px] font-semibold text-violet-900 dark:text-violet-100">Despertando…</span>}
  </div>
  <span className="mt-1 text-xs font-semibold text-violet-700 dark:text-violet-200">Nuby · {form.name}</span>
 </div>;
}
