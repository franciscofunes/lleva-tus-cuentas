import React,{useEffect,useRef,useState} from 'react';
import {FiCheck} from 'react-icons/fi';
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

export default function PlannerJournal({journal,surface,heading,field,primary}){
 const {draft,set,save,dirty,saved,saving,error}=journal;
 return <section className={surface}>
  <div className="flex items-center justify-between gap-2"><h2 className={heading}>Diario personal</h2><InfoTooltip compact label="Privacidad del diario" content="Privado en tu cuenta. No se comparte con Lita." placement="bottom" isInteractive={false}/></div>
  <form className="mt-3 space-y-3" onSubmit={e=>{e.preventDefault();save();}}>
   <label className="block text-sm">Intención<input className={field} disabled={saving} maxLength={300} value={draft.intention} onChange={e=>set('intention',e.target.value)}/></label>
   <fieldset className="space-y-2"><legend className="text-sm font-semibold">Gratitud</legend>{[0,1,2].map(i=><input key={i} className={field} aria-label={'Gratitud '+(i+1)} disabled={saving} maxLength={300} value={draft.gratitude[i]} onChange={e=>set('gratitude',draft.gratitude.map((v,j)=>i===j?e.target.value:v))}/>)}</fieldset>
   <label className="block text-sm">Notas del día<textarea rows={7} className={field} disabled={saving} maxLength={8000} value={draft.entry} onChange={e=>set('entry',e.target.value)}/></label>
   <div className="flex flex-wrap items-center gap-3">
    <button type="submit" className={primary} disabled={!dirty||saving}>{saving?'Guardando…':error?'Reintentar': 'Guardar'}</button>
    {saved&&!saving&&!dirty&&<span role="status" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 dark:text-emerald-400"><FiCheck aria-hidden="true"/> Guardado</span>}
    {dirty&&!saving&&!error&&<span role="status" className="text-xs text-slate-500 dark:text-slate-400">Cambios sin guardar</span>}
   </div>
   {saving&&<p role="status" className="text-xs text-slate-500 dark:text-slate-400">Esperando confirmación de Firestore. Si no hay conexión, el guardado puede demorarse.</p>}
   {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  </form>
 </section>;
}
