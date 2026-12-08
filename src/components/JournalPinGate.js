import React,{useEffect,useRef,useState} from 'react';
import {FiLock,FiUnlock} from 'react-icons/fi';
import {createJournalPin,loadJournalPin,verifyJournalPin} from '../services/journalPinService';
import {validJournalPin,readPinAttempts,failedPinAttempt,clearPinAttempts} from '../utils/journalPin';

export default function JournalPinGate({uid,surface,field,primary,children}){
 const [record,setRecord]=useState(null),[ready,setReady]=useState(false),[retry,setRetry]=useState(0);
 const [unlocked,setUnlocked]=useState(false),[pin,setPin]=useState(''),[confirm,setConfirm]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[loadError,setLoadError]=useState('');
 const [until,setUntil]=useState(()=>readPinAttempts(uid).until),[now,setNow]=useState(Date.now);
 const mounted=useRef(false),generation=useRef(0),pending=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
 useEffect(()=>{
  let active=true;setReady(false);setLoadError('');
  loadJournalPin(uid).then(value=>{if(active){setRecord(value);setReady(true);}},()=>{if(active)setLoadError('No pudimos verificar el bloqueo del diario. Revisá tu conexión y los permisos de Firebase.');});
  return()=>{active=false;};
 },[uid,retry]);
 const lock=()=>{
  generation.current++;pending.current=false;setUnlocked(false);setPin('');setConfirm('');setBusy(false);setError('');
 };
 useEffect(()=>{
  const hide=()=>{if(document.visibilityState==='hidden')lock();};
  document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',lock);
  return()=>{document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',lock);};
 },[]);
 useEffect(()=>{
  if(!until)return undefined;
  const tick=()=>{const time=Date.now();setNow(time);if(time>=until)setUntil(0);};
  tick();const timer=setInterval(tick,1000);return()=>clearInterval(timer);
 },[until]);
 const remaining=Math.max(0,Math.ceil((until-now)/1000));
 const submit=async event=>{
  event.preventDefault();
  if(!ready||pending.current||!validJournalPin(pin))return;
  const wait=readPinAttempts(uid).until;
  if(wait>Date.now()){setNow(Date.now());setUntil(wait);return;}
  if(!record&&pin!==confirm){setError('Los PIN no coinciden.');return;}
  const current=++generation.current;
  const active=()=>mounted.current&&generation.current===current;
  pending.current=true;setBusy(true);setError('');
  try{
   let ok;
   if(!record){
    const saved=await createJournalPin(uid,pin);
    if(mounted.current)setRecord(saved);
    ok=true;
   }else ok=await verifyJournalPin(uid,pin,record);
   if(!active())return;
   if(!ok){
    const attempt=failedPinAttempt(uid);setNow(Date.now());setUntil(attempt.until);
    setError('PIN incorrecto. Volvé a intentar.');setPin('');return;
   }
   clearPinAttempts(uid);setUntil(0);setPin('');setConfirm('');setUnlocked(true);
  }catch{
   if(active())setError('No se pudo verificar o guardar el PIN. Reintentá; si ya lo creaste en otro dispositivo, volvé a cargar.');
  }finally{if(active()){pending.current=false;setBusy(false);}}
 };
 const pinField=(label,value,setValue)=>(
  <label className="block text-left text-sm font-semibold">{label}
   <input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete={record?'off':'new-password'} className={field+' mt-2 text-center text-xl tracking-[0.35em] tabular-nums'} value={value} onChange={e=>setValue(e.target.value.replace(/\D/g,'').slice(0,6))} disabled={busy||remaining>0} required/>
  </label>
 );
 if(unlocked)return <div className="mx-auto w-full max-w-3xl space-y-3">
  <div className="flex items-center justify-between gap-2 text-sm"><span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300"><FiUnlock aria-hidden="true"/> Entrada desbloqueada</span><button type="button" onClick={lock} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 font-semibold text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300"><FiLock aria-hidden="true"/> Bloquear diario</button></div>
  {children}
 </div>;
 return <section className={surface+' mx-auto w-full max-w-3xl text-center'} aria-labelledby="journal-pin-heading">
  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300"><FiLock size={24} aria-hidden="true"/></div>
  <h2 id="journal-pin-heading" className="text-xl font-bold">{ready&&!record?'Protegé tu diario':'Diario bloqueado'}</h2>
  {loadError?<div className="mt-3 space-y-3"><p role="alert" className="text-sm text-red-700 dark:text-red-300">{loadError}</p><button type="button" className={primary} onClick={()=>setRetry(v=>v+1)}>Reintentar</button></div>:!ready?<p role="status" className="mt-3 text-sm text-slate-500 dark:text-slate-400">Comprobando protección…</p>:<form onSubmit={submit} className="mx-auto mt-3 max-w-xs space-y-4">
   <p className="text-sm text-slate-600 dark:text-slate-300">{record?'Ingresá tu PIN de seis dígitos para ver esta entrada.':'Creá un PIN de seis dígitos para abrir las entradas desde tus dispositivos. No uses tu clave bancaria.'}</p>
   {pinField(record?'PIN del diario':'Nuevo PIN',pin,setPin)}
   {!record&&pinField('Confirmar PIN',confirm,setConfirm)}
   {!record&&<p className="text-xs text-slate-500 dark:text-slate-400">Recordá tu PIN: todavía no hay recuperación desde la app. Este bloqueo oculta las entradas en LTC; no cifra los datos de Firebase.</p>}
   {error&&<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
   {remaining>0&&<p role="status" className="text-sm text-slate-600 dark:text-slate-300">Demasiados intentos. Reintentá en {remaining} s.</p>}
   <button className={primary+' w-full min-h-11'} type="submit" disabled={busy||remaining>0||!validJournalPin(pin)||(!record&&!validJournalPin(confirm))}>{busy?'Verificando…':record?'Desbloquear entrada':'Crear PIN'}</button>
  </form>}
 </section>;
}
