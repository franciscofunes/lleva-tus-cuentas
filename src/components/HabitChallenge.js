import React,{useEffect,useRef,useState} from 'react';
import {FiStar,FiCheckCircle,FiClock,FiAward,FiChevronDown} from 'react-icons/fi';
import GenericModal from './GenericModal';
import HabitLearningObjective from './HabitLearningObjective';
import HabitEvaluation from './HabitEvaluation';
import {readChallengeDraft,writeChallengeDraft} from '../utils/habitChallengeDraft';
import {validChallengeAward} from '../utils/habitEvolution';
import {readHabitChallengePreference} from '../utils/habitChallengePreferences';
import {requestHabitChallenge,loadHabitChallengeHistory,loadHabitChallengePreference} from '../services/habitChallengeService';
export default function HabitChallenge({uid,habit,habits=[],day,completed,onClose,onViewProgress,onReward,onPreferences,field,primary,secondary}){
 const [pref,setPref]=useState(()=>readHabitChallengePreference(uid,habit.id));
 const [challenge,setChallenge]=useState(null),[answer,setAnswer]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [consent,setConsent]=useState(false),[showAnswer,setShowAnswer]=useState(false);
 const feedbackHeading=useRef(null);
 const hasFeedback=!!challenge?.feedback;
 useEffect(()=>{
  if(!hasFeedback||busy)return undefined;
  const heading=feedbackHeading.current;
  heading?.focus();
  // Wait for the modal transition and removal of the submitting control.
  const frame=requestAnimationFrame(()=>{
   if(heading?.isConnected&&document.activeElement!==heading){
    const dialog=heading.closest('[role="dialog"]');
    if(document.activeElement===document.body||document.activeElement===dialog?.querySelector('button[aria-label="Cerrar"]'))heading.focus();
   }
  });
  return()=>cancelAnimationFrame(frame);
 },[hasFeedback,busy]);
 const [connectionHabitId,setConnectionHabitId]=useState('');
 const connectionOptions=habits.filter(item=>item.id!==habit.id&&item.type==='habit'&&typeof item.id==='string'&&typeof item.title==='string');
 const live=useRef(true),controller=useRef(null),lock=useRef(false);
 useEffect(()=>{live.current=true;return()=>{live.current=false;controller.current?.abort();};},[]);
 const [prefBusy,setPrefBusy]=useState(true),[prefError,setPrefError]=useState('');
 useEffect(()=>{let active=true;loadHabitChallengePreference(uid,habit.id).then(value=>{if(active){setPref(value);setPrefBusy(false);}},()=>{if(active){setPrefError('No se pudieron sincronizar las preferencias.');setPrefBusy(false);}});return()=>{active=false;};},[uid,habit.id]);
 const send=async action=>{
  if(lock.current||prefBusy||!consent||!completed||pref.mode==='off')return;
  lock.current=true;setBusy(true);setError('');
  const abort=new AbortController();controller.current=abort;
  const timer=setTimeout(()=>abort.abort(),55000);
  try{
   const result=await requestHabitChallenge(uid,{action,useHistory:true,gamify:true,habitId:habit.id,title:habit.title,day,mode:challenge?.mode||pref.mode,frequency:challenge?.frequency||pref.frequency,...(action==='open'&&pref.mode==='quiz'&&connectionOptions.some(item=>item.id===connectionHabitId)?{connectionHabitId}:{}),...(action==='evaluate'?{answer:answer.trim()}: {})},abort.signal);
   if(live.current){
    setChallenge(result);
    if(result.feedback){writeChallengeDraft(uid,habit.id,day,result,'');setAnswer(result.answer||'');if(action==='evaluate')onReward?.();}
    else setAnswer(result.answer||readChallengeDraft(uid,habit.id,day,result));
   }
  }catch(e){if(live.current)setError(e.name==='AbortError'?'La consulta demoró demasiado. Podés volver a abrirla.':e.message||'No se pudo consultar a Lita.');}
  finally{clearTimeout(timer);lock.current=false;if(live.current)setBusy(false);}
 };
 return <GenericModal show closeModal={onClose} dialogLabel="Desafío de hábito" component={<div className="space-y-3 pb-2">
  <div className="flex items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><FiStar aria-hidden="true"/> Lita · Desafío</div>
  <h2 className="break-words text-xl font-bold">{habit.title}</h2>
  {completed&&<p className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400"><FiCheckCircle aria-hidden="true"/> Hábito completado</p>}
  {!completed&&<p className="text-sm text-slate-600 dark:text-slate-300">Completá el hábito para responder un desafío.</p>}
  {!prefBusy&&pref.mode==='off'&&!challenge&&<><p className="text-sm text-slate-600 dark:text-slate-300">Los desafíos están desactivados para este hábito.</p>{onPreferences&&<button type="button" className={secondary+' w-full'} onClick={onPreferences}>Ir a preferencias</button>}</>}
  {completed&&pref.mode!=='off'&&!challenge&&<>
   <p className="text-sm text-slate-600 dark:text-slate-300">{pref.frequency==='weekly'?'Semanal':'Diario'} · {pref.mode==='quiz'?'Conocimientos · 10–20 XP':pref.mode==='reflection'?'Reflexión · 10 XP':pref.mode==='action'?'Práctico · 10 XP':'Automático · 10 XP'} · Opcional</p>
   <label className="flex min-h-11 items-start gap-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-violet-600" checked={consent} disabled={busy} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked)setConnectionHabitId('');}}/>Acepto compartir con Lita y su proveedor de inteligencia artificial el nombre del hábito, mi respuesta y fragmentos de sus desafíos anteriores. Se guardan desafío y progreso en mi cuenta. No comparto diario ni finanzas.</label>
   {pref.mode==='quiz'&&connectionOptions.length>0&&<details className="space-y-2"><summary className="min-h-11 cursor-pointer py-3 text-sm font-medium text-slate-600 dark:text-slate-300">Conectar otro hábito (opcional)</summary>
    <label className="block text-sm font-medium">Conectar con otro hábito (opcional)<select className={field+' mt-1'} disabled={busy||prefBusy||!consent} value={connectionHabitId} onChange={e=>setConnectionHabitId(e.target.value)}><option value="">Solo este hábito</option>{connectionOptions.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">Solo para esta pregunta: autorizás compartir hasta dos conceptos de los quizzes del hábito elegido con Lita y su proveedor. No sus respuestas ni citas.</p>
   </details>}
   <button type="button" className={primary+' w-full'} disabled={busy||prefBusy||!consent} onClick={()=>send('open')}>{busy?'Preparando desafío…':error?'Reintentar desafío':'Abrir desafío'}</button>
  </>}
  {hasFeedback&&<section aria-label="Resultado del desafío" className="space-y-4">
   <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
    <h3 ref={feedbackHeading} tabIndex={-1} className="text-base font-semibold text-violet-700 focus:outline-none dark:text-violet-300">Devolución de Lita</h3>
    <p className="whitespace-pre-wrap break-words text-base leading-relaxed">{challenge.feedback}</p>
    <p className="text-xs text-slate-600 dark:text-slate-300">Generada por IA; puede equivocarse.</p>
   </div>
   <div className="flex items-start gap-3 rounded-xl border border-violet-200 p-3 dark:border-violet-500/30">
    <FiAward className="mt-0.5 shrink-0 text-xl text-violet-700 dark:text-violet-300" aria-hidden="true"/>
    <div className="min-w-0 flex-1">
     <h4 className="text-sm font-semibold">{validChallengeAward(challenge.award)?(challenge.newlyAwarded===true?'Recompensa obtenida':'Recompensa acreditada'):'Desafío completado'}</h4>
     {validChallengeAward(challenge.award)?<p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{challenge.award.base} XP de participación{challenge.award.bonus>0?' · '+challenge.award.bonus+(challenge.mode==='quiz'?' XP de aprendizaje':' XP de calidad de respuesta'):''}</p>:<p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{challenge.award===null?'Sin recompensa adicional para este desafío.':'No pudimos confirmar los XP de este desafío.'} Consultá tu historial.</p>}
    </div>
    {validChallengeAward(challenge.award)&&<strong className="shrink-0 text-lg tabular-nums text-violet-700 dark:text-violet-300">{challenge.newlyAwarded===true?'+':''}{challenge.award.xp} XP</strong>}
   </div>
   <HabitEvaluation challenge={challenge}/>
   <HabitLearningObjective challenge={challenge}/>
   <div className="border-t border-slate-200 dark:border-slate-700">
    <button type="button" aria-expanded={showAnswer} onClick={()=>setShowAnswer(value=>!value)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg py-2 text-left text-sm font-medium text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-300">Pregunta y respuesta<FiChevronDown aria-hidden="true" className={showAnswer?'rotate-180':''}/></button>
    {showAnswer&&<div className="space-y-2 pb-2"><p className="break-words text-sm font-medium">{challenge.question}</p><p className="text-xs font-medium text-slate-600 dark:text-slate-300">Tu respuesta</p><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{challenge.answer||answer}</p></div>}
   </div>
   {onViewProgress&&<button type="button" className="min-h-11 w-full rounded-lg text-sm font-medium text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300" onClick={onViewProgress}>Ver progreso</button>}
  </section>}
  {challenge&&!hasFeedback&&<div className="space-y-3">
   <HabitLearningObjective challenge={challenge}/>
   <h3 className="text-lg font-semibold leading-relaxed break-words">{challenge.question}</h3>
   <label className="block text-sm font-medium">Tu respuesta<textarea className={field+' mt-1 resize-y'} rows={4} maxLength={2000} value={answer} disabled={busy} onChange={e=>{setAnswer(e.target.value);writeChallengeDraft(uid,habit.id,day,challenge,e.target.value);}} placeholder="Contame con tus propias palabras…"/></label>
   <p className="text-xs text-slate-600 dark:text-slate-300">Tu borrador puede recuperarse en esta pestaña durante 30 minutos. No se envía hasta que pidas la devolución.</p>
   <button type="button" className={primary+' w-full'} disabled={busy||!answer.trim()||!consent} onClick={()=>send('evaluate')}>{busy?'Preparando devolución…':error?'Reintentar devolución':'Recibir devolución'}</button>
  </div>}
  {prefBusy&&<p role="status" className="text-xs text-slate-500">Sincronizando preferencias…</p>}
  {prefError&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{prefError}</p>}
  {busy&&<p role="status" className="text-xs text-slate-600 dark:text-slate-300">{challenge?'Lita está revisando tu respuesta.':'Lita está preparando la pregunta.'}</p>}
  {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
  <button type="button" className={(hasFeedback?primary:secondary)+' w-full'} onClick={onClose}>{hasFeedback?'Listo':'Ahora no'}</button>
 </div>}/>;
}

/** History is a separate read-only task, available from habit tracking. */
export function HabitChallengeHistory({uid,habit,onClose,secondary}){
 const [state,setState]=useState({loading:true}),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setState({loading:true});loadHabitChallengeHistory(uid,habit.id).then(rows=>{if(active)setState({rows});},()=>{if(active)setState({error:true});});return()=>{active=false;};},[uid,habit.id,retry]);
 return <GenericModal show closeModal={onClose} dialogLabel="Historial de desafíos" component={<div className="space-y-3 pb-2">
  <div className="flex items-center gap-2 text-sm font-semibold text-violet-700 dark:text-violet-300"><FiClock aria-hidden="true"/> Historial de desafíos</div>
  <h2 className="break-words text-xl font-bold">{habit.title}</h2>
  {state.loading?<p role="status" className="text-sm">Cargando historial…</p>:state.error?<div><p role="alert" className="text-sm text-red-700 dark:text-red-300">No se pudo cargar el historial.</p><button type="button" className={secondary} onClick={()=>setRetry(n=>n+1)}>Reintentar</button></div>:<>
   {!state.rows.length&&<p className="text-sm">Todavía no hay desafíos guardados.</p>}
   {state.rows.map(entry=><details key={entry.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"><summary className="min-h-11 cursor-pointer text-sm font-semibold">{entry.day} · {entry.feedback?'Respondido':'Pendiente'}</summary><p className="mt-2 break-words text-sm">{entry.question}</p>{entry.answer&&<p className="mt-2 whitespace-pre-wrap break-words text-sm">{entry.answer}</p>}{entry.feedback&&<p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-300">{entry.feedback}</p>}</details>)}
   {state.rows.length>0&&<p className="text-xs text-slate-600 dark:text-slate-300">Últimos 12 desafíos guardados.</p>}
  </>}
  <button type="button" className={secondary+' w-full'} onClick={onClose}>Listo</button>
 </div>}/>;
}
