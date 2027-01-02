import React,{useEffect,useState} from 'react';
import {FiAward,FiChevronDown,FiStar,FiTarget,FiClock,FiRefreshCw} from 'react-icons/fi';
import {watchHabitProgress,loadHabitEvolution} from '../services/habitChallengeService';
import {evolutionProgress,validChallengeAward} from '../utils/habitEvolution';
import HabitLearningAnalytics from './HabitLearningAnalytics';
import HabitCreature from './HabitCreature';
const action='flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300';
const dateLabel=day=>new Date(day+'T12:00:00').toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
export default function HabitEvolution({uid,habits=[],revision=0,initialHistoryOpen=false,onPreferences,habitSnapshot}){
 const [data,setData]=useState(null),[error,setError]=useState(false),[detailsOpen,setDetailsOpen]=useState(initialHistoryOpen),[panel,setPanel]=useState(initialHistoryOpen?'history':'');
 const [retry,setRetry]=useState(0),[history,setHistory]=useState(null),[historyError,setHistoryError]=useState(false),[historyRetry,setHistoryRetry]=useState(0);
 useEffect(()=>{
  let live=true,stop,settled=false,fallbackStarted=false;
  const controller=new AbortController();
  setError(false);
  const fallback=async()=>{
   if(!live||settled||fallbackStarted)return;
   fallbackStarted=true;
   try{const result=await loadHabitEvolution(uid,false,controller.signal);if(live&&!settled){setData(result.progress);setError(false);}}
   catch{if(live&&!settled)setError(true);}
  };
  const timer=setTimeout(fallback,6000);
  try{stop=watchHabitProgress(uid,value=>{if(live){settled=true;clearTimeout(timer);setData(value);setError(false);}},()=>{settled=false;fallback();});}catch{fallback();}
  return()=>{live=false;clearTimeout(timer);controller.abort();if(typeof stop==='function')stop();};
 },[uid,revision,retry]);
 const historyOpen=detailsOpen&&panel==='history';
 const expanded=detailsOpen&&panel==='achievements';
 const learningOpen=detailsOpen&&panel==='learning';
 const togglePanel=value=>setPanel(current=>current===value?'':value);
 useEffect(()=>{if(initialHistoryOpen){setDetailsOpen(true);setPanel('history');}},[initialHistoryOpen]);
 useEffect(()=>{
  if(!historyOpen)return undefined;
  let live=true;const controller=new AbortController();setHistory(null);setHistoryError(false);
  loadHabitEvolution(uid,true,controller.signal).then(result=>{if(live){setData(result.progress);setError(false);setHistory(result.awards.filter(a=>validChallengeAward(a)&&typeof a.habitId==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(a.day)));}},()=>{if(live)setHistoryError(true);});
  return()=>{live=false;controller.abort();};
 },[uid,historyOpen,revision,historyRetry]);
 const p=evolutionProgress(data||{});
 return <section aria-label="Lita · Evolución" className="mb-3 min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/70">
  <div className="flex items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><FiAward className="shrink-0" aria-hidden="true"/> Lita · Evolución</div>
  {error&&<div role="status" className="space-y-1 text-sm text-slate-600 dark:text-slate-300"><p>{data?'No pudimos actualizar tu progreso. Mostramos el último total confirmado.':'No se pudo cargar tu progreso.'}</p><button type="button" className={action} onClick={()=>setRetry(n=>n+1)}><FiRefreshCw aria-hidden="true"/> Reintentar</button></div>}
  {!data&&!error&&<p role="status" className="text-xs text-slate-500 dark:text-slate-400">Cargando progreso…</p>}
  {data&&<>
   <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
    <HabitCreature key={uid} uid={uid} progress={data} habitSnapshot={habitSnapshot}/>
    <div data-nuby-target="progress" className="min-w-[110px] flex-1 space-y-1">
     <p className="text-xs text-slate-600 dark:text-slate-300">Puntos acumulados</p>
     <p className="text-2xl font-bold tabular-nums text-violet-700 dark:text-violet-300">{p.xp} XP</p>
     <h3 className="break-words text-sm font-bold">Nivel {p.index+1} · {p.level.name}</h3>
     <p className="text-xs text-slate-600 dark:text-slate-300">{p.completed} {p.completed===1?'desafío':'desafíos'}</p>
    </div>
   </div>
   <div data-nuby-target="progress" role="progressbar" aria-label="Progreso al próximo nivel" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.percent} className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-full rounded-full bg-violet-600 motion-safe:transition-all dark:bg-violet-400" style={{width:p.percent+'%'}}/></div>
   <p className="text-xs text-slate-600 dark:text-slate-300">{p.next?(p.next.xp-p.xp)+' XP para '+p.next.name:'Último nivel de esta edición. Seguí aprendiendo a tu ritmo.'}</p>
  </>}
  <button type="button" aria-expanded={detailsOpen} onClick={()=>setDetailsOpen(v=>!v)} className={action+' w-full justify-between border-t border-slate-200 pt-1 dark:border-slate-700'}><span>{detailsOpen?'Ocultar progreso':'Ver progreso'}</span><FiChevronDown className={detailsOpen?'rotate-180':''} aria-hidden="true"/></button>
  {detailsOpen&&<div className="space-y-2">
  <button type="button" aria-expanded={historyOpen} onClick={()=>togglePanel('history')} className={action+' w-full justify-between text-left'}><span className="flex items-center gap-2"><FiClock aria-hidden="true"/> Ver mis puntos</span><FiChevronDown className={historyOpen?'rotate-180':''} aria-hidden="true"/></button>
  {historyOpen&&<div className="space-y-2" aria-label="Historial de puntos">
   <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Últimas 20 recompensas</p>
   {historyError?<div role="status"><p className="text-sm">No se pudo cargar el historial.</p><button type="button" className={action} onClick={()=>setHistoryRetry(n=>n+1)}>Reintentar historial</button></div>:!history?<p role="status" className="text-xs">Cargando recompensas…</p>:!history.length?<p className="text-xs text-slate-600 dark:text-slate-300">Todavía no hay recompensas acreditadas.</p>:history.map(a=><div key={a.habitId+':'+a.day} className="flex min-w-0 items-center gap-2 border-b border-slate-200 py-2 last:border-b-0 dark:border-slate-700"><FiCheckReward/><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{habits.find(h=>h.id===a.habitId)?.title||'Desafío de hábito'}</p><p className="text-xs text-slate-600 dark:text-slate-300">{dateLabel(a.day)} · {a.frequency==='weekly'?'Semanal':'Diario'}</p></div><strong className="shrink-0 text-sm tabular-nums text-violet-700 dark:text-violet-300">+{a.xp} XP</strong></div>)}
  </div>}
  {data&&<><button type="button" aria-expanded={expanded} onClick={()=>togglePanel('achievements')} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-200"><span className="flex items-center gap-2"><FiStar aria-hidden="true"/> Logros · {p.achievements.filter(a=>a.unlocked).length}/{p.achievements.length}</span><FiChevronDown className={expanded?'rotate-180':''} aria-hidden="true"/></button>
   {expanded&&<div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-700">{p.achievements.map(a=><div key={a.name} className="flex items-center gap-2 text-xs"><FiTarget className={a.unlocked?'text-violet-700 dark:text-violet-300':'text-slate-500'} aria-hidden="true"/><span className="min-w-0 flex-1"><strong>{a.name}</strong> · {a.description}</span><span className="text-slate-600 dark:text-slate-300">{a.unlocked?'Obtenido':'Pendiente'}</span></div>)}<p className="text-xs text-slate-500 dark:text-slate-400">Los XP reflejan tu participación, no tu bienestar ni tu valor personal.</p></div>}
  </>}
  <HabitLearningAnalytics uid={uid} habits={habits} revision={revision} open={learningOpen} onToggle={()=>togglePanel('learning')} onPreferences={onPreferences}/>
  </div>}
 </section>;
}
function FiCheckReward(){return <FiAward className="shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true"/>;}


