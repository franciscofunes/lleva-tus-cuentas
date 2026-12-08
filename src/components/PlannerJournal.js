import React,{useEffect,useRef,useState} from 'react';
import {FiCheck,FiChevronLeft,FiChevronRight,FiLock,FiChevronDown,FiBookOpen} from 'react-icons/fi';
import {dateFromDay,shiftDay,validPlannerDay} from '../utils/personalPlanner';
import InfoTooltip from './InfoTooltip';
import {isFirestoreQuotaError,quotaMessage} from '../utils/firestoreQuota';
import {savePlannerJournal} from '../services/personalPlannerService';

const normalize=value=>({
 intention:typeof value?.intention==='string'?value.intention:'',
 gratitude:Array.from({length:3},(_,i)=>typeof value?.gratitude?.[i]==='string'?value.gratitude[i]:''),
 entry:typeof value?.entry==='string'?value.entry:'',
});
const equal=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
function saveError(error){
 if(isFirestoreQuotaError(error))return quotaMessage;
 if(error?.code==='permission-denied')return 'Firestore rechazó el guardado. Revisá los permisos del diario.';
 if(error?.code==='unavailable'||error?.code==='deadline-exceeded')return 'No se pudo conectar. Reintentá cuando tengas conexión.';
 return 'No se pudo guardar. Tus cambios siguen en el formulario; reintentá.';
}

// State belongs to the authenticated planner, not a single tab or date.
// Drafts stay in memory only: never store journal content in localStorage.
export function usePlannerJournal(uid,day,remote){
 const [entries,setEntries]=useState({});
 const pending=useRef(new Set());
 const current=entries[day],draft=current?.draft??normalize(remote);
 const status=current?.status??'idle';
 const changed=!equal(draft,current?.baseline??remote);
 const dirty=changed||status==='error';
 const saved=status==='saved'||(!dirty&&!!remote&&status!=='saving');
 // Wait until the listener observes the acknowledged value before handing
 // display back to the live document. This avoids a stale snapshot replacing it.
 useEffect(()=>{
  if(current?.status==='saved'&&current.draft&&remote&&equal(current.draft,remote)){
   setEntries(old=>old[day]===current?{...old,[day]:{status:'saved'}}:old);
  }
 },[day,current,remote]);
 const set=(key,value)=>{
  if(pending.current.has(day))return;
  setEntries(old=>{
   const previous=old[day],source=previous?.draft??normalize(remote);
   return {...old,[day]:{draft:{...source,[key]:value},baseline:previous?.baseline??normalize(remote),status:'idle'}};
  });
 };
 const save=async()=>{
  if(!dirty||pending.current.has(day))return;
  const snapshot=normalize(draft),baseline=current?.baseline??normalize(remote);
  pending.current.add(day);
  setEntries(old=>({...old,[day]:{draft:snapshot,baseline,status:'saving'}}));
  try{
   await savePlannerJournal(uid,day,snapshot);
   setEntries(old=>({...old,[day]:{draft:snapshot,baseline:snapshot,status:'saved'}}));
  }catch(error){
   setEntries(old=>({...old,[day]:{draft:snapshot,baseline,status:'error',error:saveError(error)}}));
  }finally{pending.current.delete(day);}
 };
 return {draft,set,save,dirty,saved,saving:status==='saving',error:current?.error};
}

const dateLabel=day=>dateFromDay(day).toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const dateButton='flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-40 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-900';
const quietButton='inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold text-violet-700 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300 dark:hover:bg-slate-900';
export function JournalDates({day,today,onSelect,surface}){
 const previous=shiftDay(day,-1),next=shiftDay(day,1);
 return <section aria-label="Navegación del diario" className={surface+' mx-auto w-full max-w-3xl'}>
   <div className="flex min-w-0 items-center justify-between gap-2">
    <button type="button" className={dateButton} disabled={!validPlannerDay(previous)} aria-label="Día anterior" onClick={()=>onSelect(previous)}><FiChevronLeft size={22} aria-hidden="true"/></button>
    <div className="min-w-0 flex-1 text-center" aria-live="polite"><p className="text-xs font-medium text-slate-500 dark:text-slate-400">{day===today?'Hoy':day===shiftDay(today,-1)?'Ayer':day===shiftDay(today,1)?'Mañana':'Fecha seleccionada'}</p><time dateTime={day} className="block text-base font-bold capitalize leading-snug sm:text-xl">{dateLabel(day)}</time></div>
    <button type="button" className={dateButton} disabled={!validPlannerDay(next)} aria-label="Día siguiente" onClick={()=>onSelect(next)}><FiChevronRight size={22} aria-hidden="true"/></button>
   </div>
   <div className="mt-3 flex min-w-0 items-end gap-2">
    <label className="min-w-0 flex-1 text-xs font-medium text-slate-600 dark:text-slate-300">Ir a una fecha<input type="date" aria-label="Fecha del diario" value={day} onChange={e=>{if(validPlannerDay(e.target.value))onSelect(e.target.value);}} className="mt-1 block h-[44px] min-w-0 w-full rounded-xl border border-slate-300 bg-slate-50 px-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"/></label>
    <button type="button" className={quietButton+' border border-slate-200 dark:border-slate-600'} onClick={()=>onSelect(today)}>Hoy</button>
   </div>
 </section>;
}
const hasEntry=value=>{const j=normalize(value);return [j.intention,j.entry,...j.gratitude].some(v=>v.trim());};
export default function PlannerJournal({journal,day,days,onSelect,surface,field,primary}){
 const {draft,set,save,dirty,saved,saving,error}=journal;
 const recent=Object.keys(days).filter(d=>d!==day&&validPlannerDay(d)&&hasEntry(days[d]?.journal)).sort().reverse().slice(0,3);
 const gratitudeCount=draft.gratitude.filter(value=>value.trim()).length;
 const words=draft.entry.trim()?draft.entry.trim().split(/\s+/).length:0;
 return <div className="mx-auto w-full max-w-3xl space-y-4" id="planner-journal">
  <section className={surface}>
   <div className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400"><FiLock aria-hidden="true"/> Tu espacio privado</span><InfoTooltip compact label="Privacidad del diario" content="El PIN oculta las entradas en LTC. Los datos de Firebase no están cifrados por el PIN. El diario no se comparte con Lita." placement="bottom" isInteractive={false}/></div>
   <form className="mt-4 space-y-5" onSubmit={e=>{e.preventDefault();save();}}>
    <div>
     <label htmlFor="journal-entry" className="block text-xl font-semibold text-slate-900 dark:text-slate-100">Escribí sobre tu día</label>
     <textarea id="journal-entry" aria-label="Notas del día" rows={8} disabled={saving} maxLength={8000} value={draft.entry} onChange={e=>set('entry',e.target.value)} placeholder="¿Cómo te sentiste? ¿Qué querés recordar?" className="mt-3 block min-h-[256px] w-full min-w-0 resize-y rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-serif text-base leading-[32px] text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:placeholder:text-slate-400" style={{backgroundImage:'repeating-linear-gradient(to bottom, transparent 0px, transparent 31px, rgba(148,163,184,0.18) 31px, rgba(148,163,184,0.18) 32px)',backgroundPosition:'0 12px',backgroundAttachment:'local'}}/>
     <p className="mt-1 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">{words} {words===1?'palabra':'palabras'} · {draft.entry.length}/8000</p>
    </div>
    <div className="border-t border-slate-200 pt-4 dark:border-slate-700">
     <label className="block text-sm font-semibold">Intención<input className={field+' mt-2 min-h-[44px]'} placeholder="¿Qué quiero cultivar hoy?" disabled={saving} maxLength={300} value={draft.intention} onChange={e=>set('intention',e.target.value)}/></label>
    </div>
    <details key={day} className="group border-t border-slate-200 pt-2 dark:border-slate-700">
     <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"><span>Gratitud <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">{gratitudeCount}/3</span></span><FiChevronDown className="shrink-0 transition-transform group-open:rotate-180" aria-hidden="true"/></summary>
     <fieldset className="mt-2 space-y-2"><legend className="sr-only">Tres cosas que agradezco</legend>{[0,1,2].map(i=><label key={i} className="flex items-center gap-3"><span aria-hidden="true" className="text-sm font-semibold tabular-nums text-violet-700 dark:text-violet-300">{i+1}.</span><input className={field+' min-h-[44px]'} aria-label={'Gratitud '+(i+1)} placeholder="Algo que agradezco…" disabled={saving} maxLength={300} value={draft.gratitude[i]} onChange={e=>set('gratitude',draft.gratitude.map((v,j)=>i===j?e.target.value:v))}/></label>)}</fieldset>
    </details>
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
     <div aria-live="polite" className="min-w-0 text-xs text-slate-500 dark:text-slate-400">
      {saved&&!saving&&!dirty?<span role="status" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><FiCheck aria-hidden="true"/> Guardado</span>:dirty&&!saving&&!error?<span role="status">Cambios sin guardar</span>:!saving&&!error?'Sin cambios':null}
     </div>
     <button type="submit" className={primary+' min-h-[44px] px-5'} disabled={!dirty||saving}>{saving?'Guardando…':error?'Reintentar':'Guardar'}</button>
    </div>
    {saving&&<p role="status" className="text-xs text-slate-500 dark:text-slate-400">Esperando confirmación de Firestore. Si no hay conexión, el guardado puede demorarse.</p>}
    {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
   </form>
  </section>
  {recent.length>0&&<section className={surface} aria-labelledby="recent-journal-entries"><h2 id="recent-journal-entries" className="text-sm font-semibold">Otras entradas de este período</h2><div className="mt-2 divide-y divide-slate-200 dark:divide-slate-700">{recent.map(d=><button key={d} type="button" onClick={()=>onSelect(d)} aria-label={'Abrir entrada del '+dateLabel(d)} className="flex min-h-[48px] w-full min-w-0 items-center gap-3 rounded-lg py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 hover:bg-slate-50 dark:hover:bg-slate-900/60"><FiBookOpen className="shrink-0 text-violet-600 dark:text-violet-300" aria-hidden="true"/><span className="min-w-0 flex-1 capitalize">{dateLabel(d)}</span><FiChevronRight className="shrink-0 text-slate-400" aria-hidden="true"/></button>)}</div></section>}
 </div>;
}
