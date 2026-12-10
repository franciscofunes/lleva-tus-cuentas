import React,{useEffect,useState} from 'react';
import {useSelector} from 'react-redux';
import {Link,useLocation} from 'react-router-dom';
import {FaBell,FaMobileAlt,FaCheckCircle,FaSlidersH} from 'react-icons/fa';
import {getLocalPushDevice,pushSupport,enablePush,disablePush,requestPush} from '../services/pushService';
import {readPushPreferences,writePushPreferences,normalizePushPreferences,PUSH_TEST_RECEIVED_EVENT} from '../utils/pushNotifications';
import InfoTooltip from '../components/InfoTooltip';
import {COLLAPSIBLE_SURFACE_STYLES,COLLAPSIBLE_HEADER_STYLES} from '../components/CollapsibleHeading';

const labels={tasks:'Tareas y eventos',habits:'Hábitos',finance:'Vencimientos financieros',quote:'Frase del día'};
const primary='min-h-[44px] rounded-xl bg-purple-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50';
const secondary='min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-600 disabled:opacity-50';
const surface=COLLAPSIBLE_SURFACE_STYLES.root+' p-4 sm:p-5';

function DeviceSettings({uid}){
 const {hash}=useLocation();
 useEffect(()=>{if(hash==='#daily-quote')document.getElementById('daily-quote')?.scrollIntoView?.({block:'start'});},[hash]);
 const [support,setSupport]=useState('checking'),[device,setDevice]=useState(()=>getLocalPushDevice(uid));
 const [preferences,setPreferences]=useState(()=>readPushPreferences(uid)),[saved,setSaved]=useState(()=>readPushPreferences(uid));
 const [status,setStatus]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[loadingDevice,setLoadingDevice]=useState(()=>!!getLocalPushDevice(uid));
 const [testState,setTestState]=useState('idle'),[testError,setTestError]=useState(''),[receipt,setReceipt]=useState(null);
 useEffect(()=>{
  const received=e=>setReceipt({displayed:e.detail?.displayed===true});
  window.addEventListener(PUSH_TEST_RECEIVED_EVENT,received);
  return()=>window.removeEventListener(PUSH_TEST_RECEIVED_EVENT,received);
 },[]);
 const dirty=Object.keys(saved).some(key=>saved[key]!==preferences[key]);
 const change=(key,checked)=>{setStatus('');setError('');setPreferences(old=>normalizePushPreferences({...old,[key]:checked}));};
 useEffect(()=>{
  let active=true;pushSupport().then(value=>{if(active)setSupport(value);});
  const id=getLocalPushDevice(uid);
  if(id)requestPush(uid,{action:'status',deviceId:id}).then(data=>{
   if(active){const next=normalizePushPreferences(data.preferences);setPreferences(next);setSaved(next);writePushPreferences(uid,next);}
  }).catch(e=>{if(active){if(e.status===404)setDevice(null);else setError('No pudimos verificar el dispositivo registrado. Reintentá al guardar o enviar una prueba.');}}).finally(()=>{if(active)setLoadingDevice(false);});
  else setLoadingDevice(false);
  return()=>{active=false;};
 },[uid]);
 const run=async action=>{if(busy)return;setBusy(true);setError('');setStatus('');try{await action();}catch(e){setError(e.message||'No se pudo completar la operación.');}finally{setBusy(false);}};
 const save=()=>run(async()=>{
  const next=normalizePushPreferences(preferences);
  if(device){
   const data=await requestPush(uid,{action:'preferences',deviceId:device,preferences:next});
   const confirmed=normalizePushPreferences(data.preferences);
   writePushPreferences(uid,confirmed);setPreferences(confirmed);setSaved(confirmed);setStatus('Preferencias guardadas en el dispositivo registrado.');
  }else{
   if(!writePushPreferences(uid,next))throw Error('No se pudieron guardar las preferencias en este navegador.');
   setSaved(next);setStatus('Preferencias guardadas en este navegador. Activá las notificaciones para recibir avisos.');
  }
 });
 const enable=()=>run(async()=>{const data=await enablePush(uid,preferences);const next=normalizePushPreferences(data.preferences||preferences);setDevice(data.deviceId);setSaved(next);setPreferences(next);writePushPreferences(uid,next);setStatus('Dispositivo registrado. Probá una notificación.');});
 const revoke=()=>run(async()=>{await disablePush(uid,device);setDevice(null);setTestState('idle');setReceipt(null);setStatus('Notificaciones desactivadas.');});
 const test=()=>run(async()=>{
  setReceipt(null);setTestState('sending');setTestError('');
  try{
   const data=await requestPush(uid,{action:'test',deviceId:device});
   if(data.accepted!==true)throw Error('Lita no confirmó la aceptación del envío.');
   setTestState('accepted');
  }catch(e){
   setTestState('failed');setTestError(e.message||'No se pudo enviar la prueba.');
   if(e.status===410||e.status===404)setDevice(null);
  }
 });
 return <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 text-slate-900 dark:text-white sm:px-6">
  <header><Link className="text-sm font-semibold text-purple-700 dark:text-purple-300" to="/preferencias">← Preferencias</Link><h1 className="mt-2 text-2xl font-extrabold">Notificaciones</h1><p className="text-sm text-slate-600 dark:text-slate-300">Elegí tus avisos y activá su envío en este dispositivo.</p></header>
  <section className={surface}><div className="flex items-center gap-3"><FaBell className="text-purple-600" aria-hidden="true"/><h2 className={COLLAPSIBLE_HEADER_STYLES.title}>Notificaciones push</h2><InfoTooltip compact label="Cómo funcionan las notificaciones" content="Los avisos no muestran títulos, importes ni datos personales. Los recordatorios programados requieren activación del servidor y pueden demorarse." placement="bottom" isInteractive={false}/></div>
   <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60">
    <div className="flex items-center gap-2 text-sm font-semibold">{device?<><FaCheckCircle className="text-emerald-600 dark:text-emerald-400" aria-hidden="true"/>Dispositivo registrado</>:<>Notificaciones sin activar</>}</div>
    {support==='checking'&&<p role="status" className="text-sm">Verificando compatibilidad…</p>}
    {support==='unsupported'&&<p className="text-sm text-slate-600 dark:text-slate-300">Este navegador no admite push aquí. En iPhone/iPad, abrí LTC desde la pantalla de inicio.</p>}
    {support==='unconfigured'&&<p className="text-sm text-slate-600 dark:text-slate-300">Falta configurar la clave web de Firebase. Las notificaciones de la campanita siguen funcionando.</p>}
    {support==='ready'&&!device&&<p className="text-xs text-slate-600 dark:text-slate-300">Activá este dispositivo para recibir avisos aunque LTC esté cerrado.</p>}
    <div className="flex flex-wrap gap-2">{!device&&<button type="button" className={primary} disabled={busy||loadingDevice||support!=='ready'} onClick={enable}>Activar notificaciones</button>}
     {device&&<><button type="button" disabled={busy||loadingDevice||support!=='ready'} className={secondary} onClick={test}>{testState==='sending'?'Enviando…':'Enviar prueba'}</button><button type="button" disabled={busy||loadingDevice} className={secondary} onClick={revoke}>Desactivar dispositivo</button></>}</div>
    {testState!=='idle'&&<div className="space-y-1 rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700" aria-live="polite">
     {testState==='sending'&&<p role="status">Enviando la notificación de prueba a Firebase…</p>}
     {testState==='failed'&&<p role="alert" className="text-red-700 dark:text-red-300">{testError}</p>}
     {testState==='accepted'&&<><p className="font-semibold text-emerald-700 dark:text-emerald-300">Firebase aceptó la prueba.</p>
      {receipt?<p>{receipt.displayed?'El navegador recibió la prueba y solicitó mostrarla.':'El navegador recibió la prueba, pero no pudo solicitar la notificación del sistema.'}</p>:<p>Recepción aún no confirmada en esta pantalla. Revisá las notificaciones del teléfono. Si no aparece, verificá los permisos de Android/Chrome y el modo No molestar.</p>}
     </>}
    </div>}
    {device&&<p className="text-xs text-slate-500 dark:text-slate-300">La suscripción puede seguir activa aunque cierres sesión o bloquees LTC. Desactivala antes de compartir este dispositivo.</p>}
   </div>
   <fieldset disabled={busy||loadingDevice} className="mt-4 min-w-0 space-y-1">
    <legend className="flex items-center gap-2 text-sm font-bold"><FaSlidersH className="text-purple-600" aria-hidden="true"/> Avisos automáticos</legend>
    <p className="text-xs text-slate-600 dark:text-slate-300">Podés guardar qué avisos querés recibir sin activar las notificaciones.</p>
    {Object.entries(labels).map(([key,label])=><label key={key} id={key==='quote'?'daily-quote':undefined} className="scroll-mt-28 flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 shrink-0 accent-purple-600" checked={preferences[key]===true} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}
    {preferences.quote&&<div className="ml-5 border-l border-slate-200 pl-3 dark:border-slate-700"><p className="text-xs text-slate-500 dark:text-slate-400">Todos los días desde las 09:00 (Argentina).</p><label className="flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 shrink-0 accent-purple-600" checked={preferences.quotePersonalize===true} onChange={e=>change('quotePersonalize',e.target.checked)}/>Personalizar con Lita</label><p className="text-xs text-slate-500 dark:text-slate-400">Usa tus frases favoritas para recomendar citas aun con LTC cerrado. No usa tareas, notas, diario ni saldos.</p><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">La frase puede verse en la pantalla bloqueada.</p></div>}
    <div className="space-y-2 pt-3"><button type="button" className={primary+' w-full sm:w-auto'} disabled={busy||loadingDevice} onClick={save}>Guardar preferencias</button>
    {dirty&&<p role="status" className="text-xs text-slate-600 dark:text-slate-300">Tenés cambios sin guardar.</p>}</div>
   </fieldset>
   <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">La frase de Inicio se configura por separado en <Link className="font-semibold text-purple-700 underline dark:text-purple-300" to="/preferencias">Preferencias de Lita</Link>.</p>
   {busy&&<p role="status" className="mt-3 text-sm">Procesando…</p>}{status&&<p role="status" className="mt-3 flex items-start gap-2 text-sm text-emerald-700 dark:text-emerald-300"><FaCheckCircle className="mt-0.5 shrink-0" aria-hidden="true"/>{status}</p>}{error&&<p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
  </section>
  <section className={surface}><div className="flex items-center gap-3"><FaMobileAlt className="text-purple-600" aria-hidden="true"/><h2 className={COLLAPSIBLE_HEADER_STYLES.title}>Instalar LTC</h2></div>
   <details className="mt-2 text-sm"><summary className="min-h-11 cursor-pointer py-3 font-semibold">Cómo instalar</summary><p>Android: menú de Chrome → Instalar aplicación. iPhone/iPad: Safari → Compartir → Agregar a pantalla de inicio.</p></details>
   <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">No guardamos una copia offline de tus finanzas. Se requiere conexión para consultar datos.</p></section>
 </main>;
}
export default function PushSettings(){const uid=useSelector(s=>s.auth.user?.uid);return uid?<DeviceSettings key={uid} uid={uid}/>:null;}
