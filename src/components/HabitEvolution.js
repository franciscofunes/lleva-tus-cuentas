import React,{useEffect,useState} from 'react';
import {FiAward,FiChevronDown,FiStar,FiTarget} from 'react-icons/fi';
import {watchHabitProgress} from '../services/habitChallengeService';
import {evolutionProgress} from '../utils/habitEvolution';
export default function HabitEvolution({uid}){
 const [data,setData]=useState(null),[error,setError]=useState(false),[expanded,setExpanded]=useState(false);
 useEffect(()=>{let live=true;setData(null);setError(false);let stop;try{stop=watchHabitProgress(uid,value=>{if(live){setData(value);setError(false);}},()=>{if(live)setError(true);});}catch{setError(true);}return()=>{live=false;if(typeof stop==='function')stop();};},[uid]);
 const p=evolutionProgress(data||{});
 return <section aria-label="Lita · Evolución" className="mb-3 min-w-0 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/70">
  <div className="flex items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><FiAward className="shrink-0" aria-hidden="true"/> Lita · Evolución</div>{data&&!error&&<span className="shrink-0 text-sm font-bold tabular-nums">{p.xp} XP</span>}</div>
  {error?<p role="status" className="text-xs text-slate-600 dark:text-slate-300">No se pudo cargar tu progreso.</p>:!data?<p role="status" className="text-xs text-slate-500 dark:text-slate-400">Cargando progreso…</p>:<>
   <div className="flex flex-wrap items-baseline justify-between gap-1"><h3 className="text-base font-bold">Nivel {p.index+1} · {p.level.name}</h3><span className="text-xs text-slate-600 dark:text-slate-300">{p.completed} {p.completed===1?'desafío':'desafíos'}</span></div>
   <div role="progressbar" aria-label="Progreso al próximo nivel" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.percent} className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full rounded-full bg-violet-600 dark:bg-violet-400" style={{width:p.percent+'%'}}/></div>
   <p className="text-xs text-slate-600 dark:text-slate-300">{p.next?(p.next.xp-p.xp)+' XP para '+p.next.name:'Último nivel de esta edición. Seguí aprendiendo a tu ritmo.'}</p>
   <button type="button" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-200"><span className="flex items-center gap-2"><FiStar aria-hidden="true"/> Logros · {p.achievements.filter(a=>a.unlocked).length}/{p.achievements.length}</span><FiChevronDown className={expanded?'rotate-180':''} aria-hidden="true"/></button>
   {expanded&&<div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-700">{p.achievements.map(a=><div key={a.name} className="flex items-center gap-2 text-xs"><FiTarget className={a.unlocked?'text-violet-700 dark:text-violet-300':'text-slate-500'} aria-hidden="true"/><span className="min-w-0 flex-1"><strong>{a.name}</strong> · {a.description}</span><span className="text-slate-600 dark:text-slate-300">{a.unlocked?'Obtenido':'Pendiente'}</span></div>)}<p className="text-xs text-slate-500 dark:text-slate-400">Los XP reflejan tu participación, no tu bienestar ni tu valor personal. No se pierden por descansar.</p></div>}
  </>}
 </section>;
}
