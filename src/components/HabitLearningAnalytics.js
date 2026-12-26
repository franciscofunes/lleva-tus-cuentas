import React,{useEffect,useState} from 'react';
import {FiBookOpen,FiChevronDown,FiRefreshCw,FiCalendar} from 'react-icons/fi';
import {loadHabitChallengeHistory,loadHabitReviewEvidence,loadHabitEvolution} from '../services/habitChallengeService';
import {learningEvidence,buildReviewQueue,localReviewDay,assessmentSummary,habitAssessmentTrend,habitPracticeSummary} from '../utils/habitEvolution';
const action='flex min-h-11 items-center gap-2 text-sm font-semibold text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300';
const muted='text-xs text-slate-600 dark:text-slate-300';
const dateLabel=day=>new Date(day+'T12:00:00').toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
const modeLabels={auto:'Automático',quiz:'Conocimientos',reflection:'Reflexión',action:'Práctico',unknown:'Tipo no disponible'};
function Evidence({uid,habitId,revision,onPreferences}){
 const [state,setState]=useState({loading:true}),[retry,setRetry]=useState(0),[otherOpen,setOtherOpen]=useState(false);
 useEffect(()=>{
  let active=true;
  setState({loading:true});
  loadHabitChallengeHistory(uid,habitId).then(rows=>{if(active)setState({summary:learningEvidence(rows,habitId),practice:habitPracticeSummary(rows,habitId)});},()=>{if(active)setState({error:true});});
  return()=>{active=false;};
 },[uid,habitId,revision,retry]);
 if(state.loading)return <p role="status" className={muted}>Cargando aprendizajes…</p>;
 if(state.error)return <div role="status"><p className={muted}>No se pudo cargar tu historial de aprendizaje.</p><button type="button" className={action} onClick={()=>setRetry(n=>n+1)}><FiRefreshCw aria-hidden="true"/> Reintentar</button></div>;
 const summary=state.summary,practice=state.practice;
 return <div className="space-y-3">
  <section aria-label="Desafíos respondidos" className="rounded-xl border border-slate-200 bg-white p-3 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50">
   <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">Desafíos respondidos</h4><strong className="text-xl tabular-nums">{practice.answered}</strong></div>
   <p className={muted}>Últimos 12 desafíos guardados de este hábito.</p>
   {practice.answered>0&&<dl className="mt-2 grid grid-cols-2 gap-2">{Object.entries(practice.counts).filter(([,n])=>n>0).map(([mode,n])=><div key={mode}><dt className={muted}>{modeLabels[mode]}</dt><dd className="font-semibold tabular-nums">{n}</dd></div>)}</dl>}
   {!summary.completed&&<p className={'mt-2 '+muted}>{practice.answered?'Tus respuestas sí están guardadas. Las observaciones de conocimientos se muestran por separado de la calidad de respuesta.':'No hay quizzes de conocimientos respondidos en los últimos 12 desafíos.'}</p>}
   {onPreferences&&<button type="button" className={action+' mt-1'} onClick={()=>onPreferences(habitId)}>Configurar desafíos de este hábito</button>}
  </section>
  {practice.other.length>0&&<div className="rounded-lg border border-slate-200 px-3 dark:border-slate-700"><button type="button" className={action+' w-full justify-between text-left'} aria-expanded={otherOpen} onClick={()=>setOtherOpen(v=>!v)}>Otros desafíos respondidos ({practice.other.length})<FiChevronDown className={otherOpen?'rotate-180':''} aria-hidden="true"/></button>{otherOpen&&<ul className="divide-y divide-slate-200 dark:divide-slate-700">{practice.other.map((entry,i)=><li key={entry.id||entry.day+':'+i} className="space-y-1 py-3"><p className={muted}>{dateLabel(entry.day)} · {modeLabels[entry.mode]||modeLabels.unknown}</p><p className="break-words text-sm font-medium">{entry.question}</p><p className="whitespace-pre-wrap break-words text-sm">{entry.answer}</p><p className={'whitespace-pre-wrap break-words '+muted}>{entry.feedback}</p></li>)}</ul>}</div>}
  {summary.completed>0&&<>
  <dl className="grid grid-cols-2 gap-2">
   <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><dt className={muted}>Quizzes respondidos</dt><dd className="text-xl font-bold tabular-nums">{summary.completed}</dd></div>
   <div className="min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><dt className={muted}>Días de práctica</dt><dd className="text-xl font-bold tabular-nums">{summary.days}</dd></div>
  </dl>
  <p className={muted}>Última práctica: {dateLabel(summary.lastDay)} · Últimos 12 desafíos</p>
  <h4 className="text-sm font-semibold">Qué practicaste</h4>
  {summary.recent.map((entry,i)=><details key={entry.id||entry.day+':'+i} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"><summary className="min-h-11 cursor-pointer break-words text-sm font-medium leading-relaxed"><span className="block text-xs text-slate-600 dark:text-slate-300">{dateLabel(entry.day)}</span>{entry.question}</summary><p className="mt-2 text-xs font-semibold">Tu respuesta</p><p className="whitespace-pre-wrap break-words text-sm">{entry.answer}</p><p className="mt-3 text-xs font-semibold">Devolución guardada de Lita</p><p className="whitespace-pre-wrap break-words text-sm">{entry.feedback}</p></details>)}
  <p className={muted}>Las devoluciones de inteligencia artificial pueden contener errores. La práctica no mide dominio ni retención.</p></>}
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
function AssessmentGroups({summary}){
 const groups=[['knowledge','Conocimientos',['Relevancia','Claridad conceptual','Aplicación práctica']],['response_quality','Calidad de respuesta',['Pertinencia','Claridad','Desarrollo y aplicación']],['unclassified','Evaluaciones sin clasificar',null]];
 return <div className="space-y-3">{groups.map(([kind,label,labels])=>{const g=summary.byKind[kind];if(!g)return null;return <section key={kind} aria-label={label} className="space-y-1"><h5 className="text-sm font-semibold">{label} · {g.count}</h5>{labels?['relevance','clarity','application'].map((key,i)=><div key={key} className="flex justify-between gap-2 text-sm"><span>{labels[i]}</span><strong>{g.averages[key].toFixed(1)}/2</strong></div>):<p className={muted}>Calificaciones históricas sin categoría verificable.</p>}</section>;})}</div>;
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
 <dl className="grid grid-cols-2 gap-3">{[['XP de participación',s.participation],['XP de aprendizaje',s.learning],['XP de calidad de respuesta',s.quality],['XP adicionales sin clasificar',s.unclassified],['Evaluaciones válidas',s.graded],['Sin calificación',s.ungraded],['Sin datos verificables',s.unknown]].map(([label,value])=><div key={label} className="min-w-0"><dt className={muted}>{label}</dt><dd className="text-lg font-bold tabular-nums">{value}</dd></div>)}</dl>
 {s.graded?<AssessmentGroups summary={s}/>:<p className={muted}>Todavía no hay evaluaciones verificables en esta muestra.</p>}
 {s.ungraded>0&&<p className={muted}>Sin calificación no significa sin responder: Cualquier modo puede quedar sin calificación si no hay una evaluación válida o elegible. No se modifican recompensas anteriores.</p>}
 {habitId&&<section aria-label="Evolución por hábito" className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-700">
 <h5 className="text-sm font-semibold">Evolución del hábito seleccionado</h5>
 <p className={muted}>Dentro de las últimas 20 recompensas de todos tus hábitos. {trend.filter(t=>t.graded).length} días con evaluación válida.</p>
 {!trend.length?<p className={muted}>No hay recompensas de este hábito en la muestra.</p>:<div className="space-y-2">{trend.map(t=><div key={t.day} className="rounded-lg border border-slate-200 p-2 dark:border-slate-700"><p className="text-sm font-medium">{dateLabel(t.day)}</p>{t.graded?<AssessmentGroups summary={t}/>:<p className={muted}>{t.ungraded?'Sin calificación':'Sin datos verificables'}</p>}</div>)}</div>}
 <p className={muted}>Las preguntas pueden tener distinta dificultad; los cambios no prueban dominio ni retención.</p></section>}
 <p className={muted}>Muestra reciente, no total histórico ni medida de dominio.</p></section>;
}
export default function HabitLearningAnalytics({uid,habits=[],revision=0,open:controlledOpen,onToggle,onPreferences}){
 const [localOpen,setLocalOpen]=useState(false),[selected,setSelected]=useState('');
 const open=controlledOpen??localOpen;
 const toggle=()=>onToggle?onToggle():setLocalOpen(v=>!v);
 const available=habits.filter(h=>h&&typeof h.id==='string');
 const habitId=available.some(h=>h.id===selected)?selected:'';
 return <div className="border-t border-slate-200 pt-1 dark:border-slate-700">
  <button type="button" aria-expanded={open} onClick={toggle} className={action+' w-full justify-between text-left'}><span className="flex items-center gap-2"><FiBookOpen className="shrink-0" aria-hidden="true"/> Mi aprendizaje</span><FiChevronDown className={open?'rotate-180':''} aria-hidden="true"/></button>
  {open&&<section aria-label="Mi aprendizaje" className="space-y-3 pb-2">
   <p className={muted}>Tus respuestas y repasos guardados. No se envían datos a la inteligencia artificial.</p>
   {!available.length?<p className={muted}>Creá un hábito para empezar.</p>:<><label className="block text-sm font-medium">Elegí un hábito<select className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 sm:text-sm dark:border-slate-600 dark:bg-slate-800" value={habitId} onChange={e=>setSelected(e.target.value)}><option value="">Seleccionar hábito</option>{available.map(h=><option key={h.id} value={h.id}>{h.title}</option>)}</select></label></>}
   {habitId&&<Evidence key={'evidence:'+uid+':'+habitId} uid={uid} habitId={habitId} revision={revision} onPreferences={onPreferences}/>}
   <AssessmentOverview key={uid} uid={uid} revision={revision} habitId={habitId}/>
   {habitId&&<ReviewQueue key={'review:'+uid+':'+habitId} uid={uid} habitId={habitId} revision={revision}/>}
  </section>}
 </div>;
}
