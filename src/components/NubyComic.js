import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {evolutionProgress} from '../utils/habitEvolution';

const topics=[
 {name:'Mis logros',lines:['Lo que repetís con intención puede convertirse en parte de quien sos. ¿Qué pequeño logro merece que lo reconozcas hoy?','A veces el progreso parece invisible. ¿Qué cambió en tu manera de actuar, aunque nadie más lo haya notado?']},
 {name:'Mis metas',lines:['Una meta no tiene por qué ser una carrera. ¿Qué dirección te gustaría elegir, aun si avanzaras despacio?','¿Cuál sería un paso pequeño y concreto que podrías dar sin exigirte perfección?']},
 {name:'Mis aprendizajes',lines:['Aprender también es cambiar de perspectiva. ¿Qué idea de estos días te gustaría llevar a tu vida cotidiana?','¿Qué pregunta sigue abierta para vos? No siempre necesitamos una respuesta inmediata.']},
];
const action='min-h-11 rounded-full border px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';

export default function NubyComic({progress,form,renderCreature,onClose}){
 const dialog=useRef(null),close=useRef(null),[topic,setTopic]=useState(0),[step,setStep]=useState(0);
 const p=evolutionProgress(progress);
 useEffect(()=>{
  const element=dialog.current,previous=document.activeElement,overflow=document.body.style.overflow;
  // A native modal makes the rest of the application inert and traps keyboard focus.
  element.showModal();
  document.body.style.overflow='hidden';
  close.current?.focus();
  return()=>{
   if(element.open)element.close();
   document.body.style.overflow=overflow;
   if(previous?.isConnected)previous.focus();
  };
 },[]);
 return createPortal(<dialog ref={dialog} aria-label="Universo de Nuby"
  onCancel={e=>{e.preventDefault();onClose();}}
  className="fixed inset-0 m-0 h-[100dvh] max-h-none w-full max-w-none overflow-y-auto bg-transparent p-0 text-slate-900 backdrop:bg-slate-950/70 backdrop:backdrop-blur-md dark:text-slate-50"
  style={{paddingTop:'max(8px, env(safe-area-inset-top))',paddingBottom:'max(8px, env(safe-area-inset-bottom))',paddingLeft:'max(8px, env(safe-area-inset-left))',paddingRight:'max(8px, env(safe-area-inset-right))'}}>
  <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col relative isolate overflow-hidden rounded-3xl bg-[#17132d] text-white shadow-2xl">
   <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"><div className="absolute inset-0 scale-110 opacity-60 blur-sm motion-safe:animate-pulse" style={{backgroundImage:'radial-gradient(circle at 25% 30%, #7653b5, transparent 35%), radial-gradient(circle at 80% 70%, #247e85, transparent 40%), repeating-linear-gradient(0deg, transparent 0 18px, #30264e 18px 36px), repeating-linear-gradient(90deg, transparent 0 18px, #49336a 18px 36px)'}}/><div className="absolute inset-0 opacity-50" style={{backgroundImage:'radial-gradient(circle, #e4d5ff 1px, transparent 2px)',backgroundSize:'39px 43px'}}/></div>
   <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
    <div>
     <h2 className="font-mono text-lg font-bold tracking-wide text-violet-100">NUBY</h2>
     <p className="text-xs text-slate-200">El aura de Lita</p>
    </div>
    <button ref={close} type="button" onClick={onClose} className={action+' border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-600 dark:bg-slate-900 dark:text-violet-100'}>Salir</button>
   </header>
   <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
    <div className="flex flex-col items-center gap-2">
     <div className="relative flex min-h-[200px] flex-col items-center justify-center p-3 text-white">
      <div aria-hidden="true" className="absolute inset-0 opacity-60" style={{backgroundImage:'radial-gradient(circle, #d9c7ff 1px, transparent 1px)',backgroundSize:'28px 28px'}}/>
      <span aria-hidden="true" className="absolute left-8 top-6 h-3 w-3 bg-teal-200 motion-safe:animate-pulse"/>
      <span aria-hidden="true" className="absolute right-8 top-10 h-2 w-2 bg-amber-200 motion-safe:animate-pulse"/>
      <div className="scale-125 motion-safe:animate-wavy">{renderCreature()}</div>
      <p className="relative mt-2 text-center font-mono text-xs font-semibold text-violet-100">{form.name}</p>
     </div>
     <div className="flex min-w-0 flex-col items-center gap-1 text-center">
      <p className="font-mono text-xs font-bold uppercase tracking-wider text-violet-800 dark:text-violet-200">Tu camino</p>
      <p className="text-2xl font-bold tabular-nums text-violet-800 dark:text-violet-200">{p.xp} XP</p>
      <p className="text-sm text-slate-100">{p.completed} {p.completed===1?'desafío completado':'desafíos completados'} · Nivel {p.index+1}</p>
      <p className="text-xs text-slate-600 dark:text-slate-300">Tu progreso no mide tu valor ni lo que sabés.</p>
     </div>
    </div>
    <div className="relative mx-auto max-w-lg rounded-3xl border border-violet-300/40 bg-slate-900/90 p-4 text-white shadow-xl" aria-live="polite">
     <span aria-hidden="true" className="absolute -top-2 left-8 h-3 w-3 rotate-45 border-l border-t border-violet-300/40 bg-slate-900"/>
     <p className="mb-2 font-mono text-xs font-bold text-violet-800 dark:text-violet-200">NUBY · {topics[topic].name}</p>
     <p className="text-base leading-relaxed sm:text-lg">{topics[topic].lines[step]}</p>
    </div>
    <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Elegí una reflexión">
     {topics.map((t,i)=><button type="button" key={t.name} aria-pressed={topic===i}
      className={action+' '+(topic===i?'border-violet-700 bg-violet-700 text-white dark:border-violet-300 dark:bg-violet-300 dark:text-slate-900':'border-violet-300 bg-white text-violet-800 dark:border-violet-600 dark:bg-slate-800 dark:text-violet-100')}
      onClick={()=>{setTopic(i);setStep(0);}}>{t.name}</button>)}
    </div>
    <button type="button" className={action+' self-start border-violet-300 bg-white text-violet-800 dark:border-violet-600 dark:bg-slate-800 dark:text-violet-100'} onClick={()=>setStep(s=>(s+1)%topics[topic].lines.length)}>Otra pregunta</button>
    <p className="text-xs text-slate-600 dark:text-slate-300">Reflexiones guiadas, sin IA. No se guardan respuestas ni se otorgan XP.</p>
   </div>
  </div>
 </dialog>,document.body);
}
