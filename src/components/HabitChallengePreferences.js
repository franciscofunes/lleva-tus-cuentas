import React,{useEffect,useRef,useState} from 'react';
import {watchPlannerItems} from '../services/personalPlannerService';
import {loadHabitChallengePreference,saveHabitChallengePreference} from '../services/habitChallengeService';
const field='mt-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 min-h-[44px] w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900';
const modes=[['auto','Automático'],['quiz','Conocimientos'],['reflection','Reflexión personal'],['action','Desafío práctico'],['off','Desactivado']];
function HabitPreferenceFields({uid,habitId}){
 const [state,setState]=useState({loading:true}),[retry,setRetry]=useState(0);
 const live=useRef(true),lock=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 useEffect(()=>{let active=true;setState({loading:true});loadHabitChallengePreference(uid,habitId).then(pref=>{if(active)setState({pref});},()=>{if(active)setState({error:'No se pudieron sincronizar las preferencias.'});});return()=>{active=false;};},[uid,habitId,retry]);
 const change=async(key,value)=>{
  if(lock.current||!state.pref)return;
  lock.current=true;setState(s=>({...s,saving:true,error:'',saved:false}));
  try{const pref=await saveHabitChallengePreference(uid,habitId,{...state.pref,[key]:value});if(live.current)setState({pref,saved:true});}
  catch{if(live.current)setState(s=>({...s,saving:false,error:'No se guardó la preferencia. Reintentá.'}));}
  finally{lock.current=false;}
 };
 if(state.loading)return <p role="status" className="text-xs">Cargando preferencias…</p>;
 if(!state.pref)return <div><p role="alert" className="text-sm text-red-700 dark:text-red-300">{state.error}</p><button type="button" className="min-h-11 text-sm font-semibold text-violet-700 dark:text-violet-300" onClick={()=>setRetry(n=>n+1)}>Reintentar</button></div>;
 return <div className="space-y-3">
  <label className="block text-sm font-medium">Tipo<select className={field} value={state.pref.mode} disabled={state.saving} onChange={e=>change('mode',e.target.value)}>{modes.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
  {state.pref.mode==='auto'&&<p className="text-xs text-slate-600 dark:text-slate-300">Automático otorga XP de participación. Elegí Conocimientos para evaluar el aprendizaje de temas educativos.</p>}
  {state.pref.mode==='quiz'&&<p className="text-xs text-slate-600 dark:text-slate-300">En temas educativos no sensibles, podés recibir hasta 10 XP adicionales si la IA devuelve una evaluación válida. No cambia los desafíos guardados.</p>}
  {state.pref.mode!=='off'&&<label className="block text-sm font-medium">Frecuencia<select className={field} value={state.pref.frequency} disabled={state.saving} onChange={e=>change('frequency',e.target.value)}><option value="daily">Diaria</option><option value="weekly">Semanal</option></select></label>}
  {state.error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{state.error}</p>}
  <p role="status" className="text-xs text-slate-600 dark:text-slate-300">{state.saving?'Guardando…':state.saved?'Preferencia guardada.':'Se aplica al próximo desafío nuevo y se sincroniza con tu cuenta.'}</p>
 </div>;
}
export default function HabitChallengePreferences({uid,initialHabitId=''}){
 const [state,setState]=useState({loading:true}),[selected,setSelected]=useState(initialHabitId),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;if(!uid){setState({items:[]});return undefined;}setState({loading:true});let stop;try{stop=watchPlannerItems(uid,rows=>{if(active)setState({items:rows.filter(item=>item.type==='habit').sort((a,b)=>a.title.localeCompare(b.title,'es'))});},()=>{if(active)setState({error:true});});}catch{if(active)setState({error:true});}return()=>{active=false;stop?.();};},[uid,retry]);
 const items=state.items||[],habitId=items.some(item=>item.id===selected)?selected:'';
 return <div className="space-y-3 border-t border-slate-200 px-4 py-3 dark:border-slate-700">
  {state.loading?<p role="status" className="text-sm">Cargando hábitos…</p>:state.error?<div><p role="alert" className="text-sm text-red-700 dark:text-red-300">No se pudieron cargar los hábitos.</p><button type="button" className="min-h-11 text-sm font-semibold text-violet-700 dark:text-violet-300" onClick={()=>setRetry(n=>n+1)}>Reintentar</button></div>:!items.length?<p className="text-sm text-slate-600 dark:text-slate-300">No hay hábitos para configurar.</p>:<>
   <label className="block text-sm font-medium">Hábito<select className={field} value={habitId} onChange={e=>setSelected(e.target.value)}><option value="">Elegí un hábito</option>{items.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
   {habitId&&<HabitPreferenceFields key={uid+':'+habitId} uid={uid} habitId={habitId}/>}
  </>}
 </div>;
}
