import React,{useEffect,useState} from 'react';
import {FiBookOpen,FiChevronDown,FiRefreshCw,FiCalendar} from 'react-icons/fi';
import {loadHabitChallengeHistory,loadHabitReviewEvidence,loadHabitEvolution} from '../services/habitChallengeService';
import {learningEvidence,buildReviewQueue,localReviewDay,assessmentSummary,habitAssessmentTrend} from '../utils/habitEvolution';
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
 if(!summary.completed)return <p className={muted}>No hay quizzes de conocimientos respondidos en los últimos 12 desafíos. Activá Conocimientos en Preferencias.</p>;
 return <div className="space-y-3">
  <dl className="grid grid-cols-2 gap-2">
   <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><dt className={muted}>Quizzes respondidos</dt><dd className="text-xl font-bold tabular-nums">{summary.completed}</dd></div>
   <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><dt className={muted}>Días de práctica</dt><dd className="text-xl font-bold tabular-nums">{summary.days}</dd></div>
  </dl>
  <p className={muted}>Última práctica: {dateLabel(summary.lastDay)} · Últimos 12 desafíos</p>
  <h4 className="text-sm font-semibold">Qué practicaste</h4>
  {summary.recent.map((entry,i)=><details key={entry.id||entry.day+':'+i} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"><summary className="min-h-11 cursor-pointer break-words text-sm font-medium leading-relaxed"><span className="block text-xs text-slate-600 dark:text-slate-300">{dateLabel(entry.day)}</span>{entry.question}</summary><p className="mt-2 text-xs font-semibold">Tu respuesta</p><p className="whitespace-pre-wrap break-words text-sm">{entry.answer}</p><p className="mt-3 text-xs font-semibold">Devolución guardada de Lita</p><p className="whitespace-pre-wrap break-words text-sm">{entry.feedback}</p></details>)}
  <p className={muted}>Las devoluciones de inteligencia artificial pueden contener errores. La práctica no mide dominio ni retención.</p>
 </div>;
}
function ReviewList({items,today,showAll,onToggle,kind}){
 return <>
  <ul className="divide-y divide-slate-200 dark:divide-slate-700">
   {(showAll?items:items.slice(0,5)).map(item=><li key={item.key} className="min-w-0 space-y-1 py-3">
    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
     <p className="min-w-0 break-words text-sm font-semibold">{item.concept}</p>
     <span className={item.due?'text-xs font-medium text-amber-700 dark:text-amber-300':'text-xs font-medium text-slate-600 dark:text-slate-300'}>{item.due?(item.dueDay===today?'Hoy':'Desde '+dateLabel(item.dueDay)):dateLabel(item.dueDay)}</span>
    </div>
    <p className={muted}>{item.reinforce?'Refuerzo sugerido':item.confirmedDays===1?'Comprensión observada una vez':'Comprensión observada en '+item.confirmedDays+' días'}</p>
    <p className={muted}>Última evidencia: {dateLabel(item.lastDay)}</p>
   </li>)}
  </ul>
  {items.length>5&&<button type="button" className={action} aria-expanded={showAll} aria-label={(showAll?'Ver menos':'Ver todos')+' los repasos '+kind} onClick={onToggle}>{showAll?'Ver menos':'Ver todos ('+items.length+')'}</button>}
 </>;
}
function ReviewQueue({uid,habitId,revision}){
 const [open,setOpen]=useState(false),[state,setState]=useState({loading:true}),[retry,setRetry]=useState(0),[showAll,setShowAll]=useState(false),[futureOpen,setFutureOpen]=useState(false),[showAllFuture,setShowAllFuture]=useState(false);
 const today=localReviewDay();
 useEffect(()=>{
  if(!open)return undefined;
  let active=true;
  setState({loading:true});
  loadHabitReviewEvidence(uid,habitId,today).then(rows=>{if(active)setState({items:buildReviewQueue(rows,habitId,today)});},()=>{if(active)setState({error:true});});
  return()=>{active=false;};
 },[uid,habitId,revision,open,retry,today]);
 const items=state.items||[],due=items.filter(item=>item.due),future=items.filter(item=>!item.due);
 return <div className="border-t border-slate-200 pt-1 dark:border-slate-700">
  <button type="button" aria-expanded={open} onClick={()=>setOpen(v=>!v)} className={action+' w-full justify-between text-left'}><span className="flex items-center gap-2"><FiCalendar className="shrink-0" aria-hidden="true"/> Próximos repasos</span><FiChevronDown className={open?'rotate-180':''} aria-hidden="true"/></button>
  {open&&<section aria-label="Próximos repasos" className="space-y-3 pb-2">
   {state.loading?<p role="status" className={muted}>Cargando repasos…</p>:state.error?<div role="status"><p className={muted}>No se pudieron consultar los repasos.</p><button type="button" className={action} onClick={()=>setRetry(n=>n+1)}><FiRefreshCw aria-hidden="true"/> Reintentar repasos</button></div>:!items.length?<p className={muted}>Todavía no hay observaciones de aprendizaje guardadas para este hábito. Se incorporarán al completar nuevos quizzes cuando exista evidencia suficiente.</p>:<>
    <section aria-label="Para repasar" className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
     <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Para repasar</h4><span className="text-lg font-bold tabular-nums">{due.length}</span></div>
     {due.length>0?<><p className={muted}>Primero se sugieren los conceptos pendientes de refuerzo; después, los repasos por antigüedad. Lita puede elegir otro tema para evitar repetir preguntas.</p><ReviewList items={due} today={today} showAll={showAll} onToggle={()=>setShowAll(v=>!v)} kind="pendientes"/></>:<p className={muted}>No hay repasos sugeridos para hoy.</p>}
    </section>
    {future.length>0&&<div className="rounded-lg border border-slate-200 px-3 dark:border-slate-700">
     <button type="button" aria-expanded={futureOpen} onClick={()=>setFutureOpen(v=>!v)} className={action+' w-full justify-between text-left'}><span className="flex flex-wrap items-center gap-2">Más adelante <span className="tabular-nums text-slate-600 dark:text-slate-300">({future.length})</span></span><FiChevronDown className={futureOpen?'rotate-180':''} aria-hidden="true"/></button>
     {futureOpen&&<ReviewList items={future} today={today} showAll={showAllFuture} onToggle={()=>setShowAllFuture(v=>!v)} kind="futuros"/>}
    </div>}
   </>}
   <p className={muted}>Sugerencias basadas en hasta 128 observaciones de IA; pueden contener errores. No son obligatorias ni miden dominio.</p>
  </section>}
 </div>;
}
function AssessmentOverview({uid,revision,habitId}){
 const [state,setState]=useState({loading:true}),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;const controller=new AbortController();setState({loading:true});
  Promise.resolve().then(()=>loadHabitEvolution(uid,true,controller.signal)).then(data=>{if(active)setState({summary:assessmentSummary(data.awards),rows:data.awards});},()=>{if(active)setState({error:true});});
  return()=>{active=false;controller.abort();};
 },[uid,revision,retry]);
 if(state.loading)return <p role="status" className={muted}>Cargando evaluaciones…</p>;
 if(state.error)return <div><p className={muted}>No se pudieron cargar las evaluaciones.</p><button type="button" className={action} onClick={()=>setRetry(n=>n+1)}>Reintentar evaluaciones</button></div>;
 const s=state.summary;
 const trend=habitAssessmentTrend(state.rows,habitId);
 return <section aria-label="Resumen de evaluaciones" className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50">
 <h4 className="text-sm font-semibold">Resumen de evaluaciones</h4><p className={muted}>Últimas 20 recompensas como máximo · {s.count} registros válidos</p>
 <dl className="grid grid-cols-2 gap-3">{[['XP de participación',s.participation],['XP de aprendizaje',s.learning],['Evaluaciones válidas',s.graded],['Sin calificación',s.ungraded],['Sin datos verificables',s.unknown]].map(([label,value])=><div key={label} className="min-w-0"><dt className={muted}>{label}</dt><dd className="text-lg font-bold tabular-nums">{value}</dd></div>)}</dl>
 {s.averages?<><h5 className="text-sm font-semibold">Promedio de criterios evaluados</h5>{[['relevance','Relevancia'],['clarity','Claridad conceptual'],['application','Aplicación práctica']].map(([key,label])=><div key={key} className="flex justify-between gap-2 text-sm"><span>{label}</span><strong>{s.averages[key].toFixed(1)}/2</strong></div>)}</>:<p className={muted}>Todavía no hay evaluaciones verificables en esta muestra.</p>}
 {habitId&&<section aria-label="Evolución por hábito" className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
 <h5 className="text-sm font-semibold">Evolución del hábito seleccionado</h5>
 <p className={muted}>Dentro de las últimas 20 recompensas de todos tus hábitos. {trend.filter(t=>t.graded).length} días con evaluación válida.</p>
 {!trend.length?<p className={muted}>No hay recompensas de este hábito en la muestra.</p>:<div className="space-y-2">{trend.map(t=><div key={t.day} className="rounded-lg border border-slate-200 p-2 dark:border-slate-700"><p className="text-sm font-medium">{dateLabel(t.day)}</p>{t.averages?<dl className="grid grid-cols-3 gap-1 text-xs">{[['relevance','Relevancia'],['clarity','Claridad'],['application','Aplicación']].map(([key,label])=><div key={key} className="min-w-0"><dt className="break-words">{label}</dt><dd className="font-semibold tabular-nums">{t.averages[key].toFixed(1)}/2</dd><div aria-hidden="true" className="mt-1 h-1.5 rounded bg-slate-200 dark:bg-slate-700"><div className="h-full rounded bg-violet-600 dark:bg-violet-400" style={{width:t.averages[key]*50+'%'}}/></div></div>)}</dl>:<p className={muted}>{t.ungraded?'Sin calificación':'Sin datos verificables'}</p>}</div>)}</div>}
 <p className={muted}>Las preguntas pueden tener distinta dificultad; los cambios no prueban dominio ni retención.</p></section>}
 <p className={muted}>Muestra reciente, no total histórico ni medida de dominio.</p></section>;
}
export default function HabitLearningAnalytics({uid,habits=[],revision=0,open:controlledOpen,onToggle}){
 const [localOpen,setLocalOpen]=useState(false),[selected,setSelected]=useState('');
 const open=controlledOpen??localOpen;
 const toggle=()=>onToggle?onToggle():setLocalOpen(v=>!v);
 const available=habits.filter(h=>h&&typeof h.id==='string');
 const habitId=available.some(h=>h.id===selected)?selected:'';
 return <div className="border-t border-slate-200 pt-1 dark:border-slate-700">
  <button type="button" aria-expanded={open} onClick={toggle} className={action+' w-full justify-between text-left'}><span className="flex items-center gap-2"><FiBookOpen className="shrink-0" aria-hidden="true"/> Mi aprendizaje</span><FiChevronDown className={open?'rotate-180':''} aria-hidden="true"/></button>
  {open&&<section aria-label="Mi aprendizaje" className="space-y-3 pb-2">
   <p className={muted}>Tus respuestas y repasos guardados. No se envían datos a la inteligencia artificial.</p>
   <AssessmentOverview key={uid} uid={uid} revision={revision} habitId={habitId}/>
   {!available.length?<p className={muted}>Creá un hábito para empezar.</p>:<><label className="block text-sm font-medium">Elegí un hábito<select className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:text-sm dark:border-slate-600 dark:bg-slate-800" value={habitId} onChange={e=>setSelected(e.target.value)}><option value="">Seleccionar hábito</option>{available.map(h=><option key={h.id} value={h.id}>{h.title}</option>)}</select></label>{habitId&&<React.Fragment key={uid+':'+habitId}><ReviewQueue uid={uid} habitId={habitId} revision={revision}/><Evidence uid={uid} habitId={habitId} revision={revision}/></React.Fragment>}</>}
  </section>}
 </div>;
}
