import React,{useEffect,useState} from 'react';
import {FiBookOpen,FiChevronDown,FiRefreshCw} from 'react-icons/fi';
import {loadHabitChallengeHistory} from '../services/habitChallengeService';
import {learningEvidence} from '../utils/habitEvolution';
const action='flex min-h-11 items-center gap-2 text-sm font-semibold text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300';
const muted='text-xs text-slate-600 dark:text-slate-300';
const dateLabel=day=>new Date(day+'T12:00:00').toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
function Evidence({uid,habitId,revision}){
 const [state,setState]=useState({loading:true}),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;
  setState({loading:true});
  loadHabitChallengeHistory(uid,habitId).then(rows=>{if(active)setState({summary:learningEvidence(rows,habitId)});},()=>{if(active)setState({error:true});});
  return()=>{active=false;};
 },[uid,habitId,revision,retry]);
 if(state.loading)return <p role="status" className={muted}>Cargando aprendizajes…</p>;
 if(state.error)return <div role="status"><p className={muted}>No se pudo cargar tu historial de aprendizaje.</p><button type="button" className={action} onClick={()=>setRetry(n=>n+1)}><FiRefreshCw aria-hidden="true"/> Reintentar</button></div>;
 const summary=state.summary;
 if(!summary.completed)return <p className={muted}>No hay quizzes de conocimientos respondidos en los últimos 12 desafíos de este hábito. Elegí el modo Conocimientos al configurar un desafío para comenzar.</p>;
 return <div className="space-y-3">
  <dl className="grid grid-cols-2 gap-2">
   <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><dt className={muted}>Quizzes respondidos</dt><dd className="text-xl font-bold tabular-nums">{summary.completed}</dd></div>
   <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><dt className={muted}>Días de práctica</dt><dd className="text-xl font-bold tabular-nums">{summary.days}</dd></div>
  </dl>
  <p className={muted}>Última práctica: {dateLabel(summary.lastDay)}. Basado en los últimos 12 desafíos guardados, no en todo tu historial.</p>
  <h4 className="text-sm font-semibold">Qué practicaste</h4>
  {summary.recent.map((entry,i)=><details key={entry.id||entry.day+':'+i} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"><summary className="min-h-11 cursor-pointer break-words text-sm font-medium leading-relaxed"><span className="block text-xs text-slate-600 dark:text-slate-300">{dateLabel(entry.day)}</span>{entry.question}</summary><p className="mt-2 text-xs font-semibold">Tu respuesta</p><p className="whitespace-pre-wrap break-words text-sm">{entry.answer}</p><p className="mt-3 text-xs font-semibold">Devolución guardada de Lita</p><p className="whitespace-pre-wrap break-words text-sm">{entry.feedback}</p></details>)}
  <p className={muted}>La devolución fue generada por IA y puede contener errores. La actividad no mide dominio ni retención. Lita puede proponer repasos cuando abras un nuevo quiz.</p>
 </div>;
}
export default function HabitLearningAnalytics({uid,habits=[],revision=0}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState('');
 const available=habits.filter(h=>h&&typeof h.id==='string');
 const habitId=available.some(h=>h.id===selected)?selected:'';
 return <div className="border-t border-slate-200 pt-1 dark:border-slate-700">
  <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className={action+' w-full justify-between text-left'}><span className="flex items-center gap-2"><FiBookOpen className="shrink-0" aria-hidden="true"/> Mi aprendizaje</span><FiChevronDown className={open?'rotate-180':''} aria-hidden="true"/></button>
  {open&&<section aria-label="Mi aprendizaje" className="space-y-3 pb-2">
   <p className={muted}>Explorá tus respuestas de conocimientos y las devoluciones de Lita. Esta consulta no envía información a la IA.</p>
   {!available.length?<p className={muted}>Creá un hábito para empezar.</p>:<><label className="block text-sm font-medium">Elegí un hábito<select className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-800" value={habitId} onChange={e=>setSelected(e.target.value)}><option value="">Seleccionar hábito</option>{available.map(h=><option key={h.id} value={h.id}>{h.title}</option>)}</select></label>{habitId&&<Evidence key={uid+':'+habitId} uid={uid} habitId={habitId} revision={revision}/>}</>}
  </section>}
 </div>;
}
