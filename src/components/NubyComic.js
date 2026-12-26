import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {evolutionProgress} from '../utils/habitEvolution';

// Original pixel portrait, no external assets, network requests or second WebGL scene.
const pixels=[
 '................',
 '......T..T......',
 '.....TT..TT.....',
 '....OOOTTOOO....',
 '...OVVVVVVVVO...',
 '..OVVHHVVHHVVO..',
 '..OVVEEVVEEVVO..',
 '..OVVEEVVEEVVO..',
 '..OVVVVHHVVVVO..',
 '...OVHHHHHHVO...',
 '...OVHHHHHHVO...',
 '....OVVVVVVO....',
 '.....OOOOOO.....',
 '................',
];
const palette={O:'#322356',V:'#9473db',H:'#d9c7ff',E:'#211837',T:'#5eead4'};

function PixelNuby({stage}){
 return <div aria-hidden="true" className="relative mx-auto w-36 sm:w-48">
  {stage>=2&&<div className="absolute inset-x-0 top-1/3 h-1/3 border-x-8 border-teal-300 motion-safe:animate-pulse"/>}
  {stage>=4&&<div className="absolute inset-0 border-4 border-amber-300/80 motion-safe:animate-pulse"/>}
  <div className="relative grid" style={{gridTemplateColumns:'repeat(16,minmax(0,1fr))'}}>
   {pixels.flatMap((row,y)=>[...row].map((pixel,x)=><span key={y*16+x} className="aspect-square" style={{backgroundColor:palette[pixel]||'transparent'}}/>))}
  </div>
  <div className="mx-auto h-2 w-2/3 bg-violet-950/60"/>
 </div>;
}
const topics=[
 {name:'Mis logros',lines:['Lo que repetís con intención puede convertirse en parte de quien sos. ¿Qué pequeño logro merece que lo reconozcas hoy?','A veces el progreso parece invisible. ¿Qué cambió en tu manera de actuar, aunque nadie más lo haya notado?']},
 {name:'Mis metas',lines:['Una meta no tiene por qué ser una carrera. ¿Qué dirección te gustaría elegir, aun si avanzaras despacio?','¿Cuál sería un paso pequeño y concreto que podrías dar sin exigirte perfección?']},
 {name:'Mis aprendizajes',lines:['Aprender también es cambiar de perspectiva. ¿Qué idea de estos días te gustaría llevar a tu vida cotidiana?','¿Qué pregunta sigue abierta para vos? No siempre necesitamos una respuesta inmediata.']},
];
const action='min-h-11 rounded-none border-2 px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2';

export default function NubyComic({progress,form,onClose}){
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
  <div className="mx-auto flex min-h-full w-full max-w-4xl flex-col border-2 border-violet-300 bg-violet-50 shadow-2xl dark:border-violet-600 dark:bg-slate-900">
   <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-violet-300 bg-white px-4 py-2 dark:border-violet-700 dark:bg-slate-800">
    <div>
     <h2 className="font-mono text-lg font-bold tracking-wide text-violet-800 dark:text-violet-200">NUBY</h2>
     <p className="text-xs text-slate-600 dark:text-slate-300">El aura de Lita</p>
    </div>
    <button ref={close} type="button" onClick={onClose} className={action+' border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-600 dark:bg-slate-900 dark:text-violet-100'}>Salir</button>
   </header>
   <div className="flex flex-1 flex-col gap-4 p-4 sm:p-6">
    <div className="grid gap-4 sm:grid-cols-[2fr_3fr]">
     <div className="relative flex min-h-[180px] flex-col items-center justify-center overflow-hidden border-4 border-violet-400 bg-[#211837] p-3 text-white dark:border-violet-600">
      <div aria-hidden="true" className="absolute inset-0 opacity-60" style={{backgroundImage:'radial-gradient(circle, #d9c7ff 1px, transparent 1px)',backgroundSize:'28px 28px'}}/>
      <span aria-hidden="true" className="absolute left-8 top-6 h-3 w-3 bg-teal-200 motion-safe:animate-pulse"/>
      <span aria-hidden="true" className="absolute right-8 top-10 h-2 w-2 bg-amber-200 motion-safe:animate-pulse"/>
      <PixelNuby stage={form.stage}/>
      <p className="relative mt-2 text-center font-mono text-xs font-semibold text-violet-100">{form.name}</p>
     </div>
     <div className="flex min-w-0 flex-col justify-center gap-2">
      <p className="font-mono text-xs font-bold uppercase tracking-wider text-violet-800 dark:text-violet-200">Tu camino</p>
      <p className="text-2xl font-bold tabular-nums text-violet-800 dark:text-violet-200">{p.xp} XP</p>
      <p className="text-sm text-slate-700 dark:text-slate-200">{p.completed} {p.completed===1?'desafío completado':'desafíos completados'} · Nivel {p.index+1}</p>
      <p className="text-xs text-slate-600 dark:text-slate-300">Tu progreso no mide tu valor ni lo que sabés.</p>
     </div>
    </div>
    <div className="relative border-2 border-violet-500 bg-white p-4 shadow-[4px_4px_0_#8b5cf6] dark:border-violet-400 dark:bg-slate-800" aria-live="polite">
     <span aria-hidden="true" className="absolute -top-2 left-8 h-3 w-3 rotate-45 border-l-2 border-t-2 border-violet-500 bg-white dark:border-violet-400 dark:bg-slate-800"/>
     <p className="mb-2 font-mono text-xs font-bold text-violet-800 dark:text-violet-200">NUBY · {topics[topic].name}</p>
     <p className="text-base leading-relaxed sm:text-lg">{topics[topic].lines[step]}</p>
    </div>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label="Elegí una reflexión">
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
