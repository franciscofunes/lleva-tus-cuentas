import React,{useEffect,useState} from 'react';
import {useSelector} from 'react-redux';
import {Link,useLocation} from 'react-router-dom';
import {FaBell,FaMobileAlt} from 'react-icons/fa';
import {getLocalPushDevice,pushSupport,enablePush,disablePush,requestPush} from '../services/pushService';
import {DEFAULT_PUSH_PREFERENCES} from '../utils/pushNotifications';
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
 const [preferences,setPreferences]=useState(DEFAULT_PUSH_PREFERENCES),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;pushSupport().then(value=>{if(active)setSupport(value);});
  const id=getLocalPushDevice(uid);
  if(id)requestPush(uid,{action:'status',deviceId:id}).then(data=>{if(active){setPreferences({...DEFAULT_PUSH_PREFERENCES,...data.preferences});setStatus('Dispositivo registrado.');}}).catch(e=>{if(active){setError(e.message);if(e.status===404)setDevice(null);}});
  return()=>{active=false;};
 },[uid]);
 const run=async action=>{if(busy)return;setBusy(true);setError('');setStatus('');try{await action();}catch(e){setError(e.message||'No se pudo completar la operación.');}finally{setBusy(false);}};
 const enable=()=>run(async()=>{const data=await enablePush(uid,preferences);setDevice(data.deviceId);setStatus('Dispositivo registrado. Probá una notificación.');});
 const revoke=()=>run(async()=>{await disablePush(uid,device);setDevice(null);setStatus('Notificaciones desactivadas.');});
 const test=()=>run(async()=>{await requestPush(uid,{action:'test',deviceId:device});setStatus('Firebase aceptó la prueba. Verificá que llegue al dispositivo.');});
 return <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 text-slate-900 dark:text-white sm:px-6">
  <header><Link className="text-sm font-semibold text-purple-700 dark:text-purple-300" to="/preferencias">← Preferencias</Link><h1 className="mt-2 text-2xl font-extrabold">Notificaciones</h1><p className="text-sm text-slate-600 dark:text-slate-300">Configuración por dispositivo.</p></header>
  <section className={surface}><div className="flex items-center gap-3"><FaBell className="text-purple-600" aria-hidden="true"/><h2 className={COLLAPSIBLE_HEADER_STYLES.title}>Notificaciones push</h2><InfoTooltip compact label="Cómo funcionan las notificaciones" content="Los avisos no muestran títulos, importes ni datos personales. Los recordatorios programados requieren activación del servidor y pueden demorarse." placement="bottom" isInteractive={false}/></div>
   {support==='checking'&&<p role="status" className="mt-3 text-sm">Verificando compatibilidad…</p>}
   {support==='unsupported'&&<p className="mt-3 text-sm">Este navegador no admite push aquí. En iPhone/iPad, abrí LTC desde la pantalla de inicio.</p>}
   {support==='unconfigured'&&<p className="mt-3 text-sm">Falta configurar la clave web de Firebase. Las notificaciones de la campanita siguen funcionando.</p>}
   <fieldset className="mt-4 space-y-1"><legend className="text-sm font-bold">Avisos automáticos</legend>
   {Object.entries(labels).map(([key,label])=><label key={key} id={key==='quote'?'daily-quote':undefined} className="scroll-mt-28 flex min-h-[48px] items-center gap-3 text-sm"><input type="checkbox" disabled={busy} checked={preferences[key]===true} onChange={e=>{const checked=e.target.checked;setPreferences(old=>({...old,[key]:checked,...(key==='quote'&&!checked?{quotePersonalize:false}:{})}));}}/>{label}</label>)}
   {preferences.quote&&<div className="ml-5 border-l border-slate-200 pl-3 dark:border-slate-700"><p className="text-xs text-slate-500 dark:text-slate-400">Todos los días desde las 09:00 (Argentina).</p><label className="flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" disabled={busy} checked={preferences.quotePersonalize===true} onChange={e=>{const checked=e.target.checked;setPreferences(old=>({...old,quotePersonalize:checked}));}}/>Personalizar con Lita</label><p className="text-xs text-slate-500 dark:text-slate-400">Permite usar conteos de tareas, hábitos y metas para generar frases aun con LTC cerrado. No se envían nombres, notas, diario ni saldos.</p><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">La frase puede verse en la pantalla bloqueada.</p></div>}
   </fieldset>
   <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">La suscripción puede seguir activa aunque cierres sesión o bloquees LTC. Desactivala antes de compartir este dispositivo.</p>
   <div className="mt-4 flex flex-wrap gap-2"><button type="button" className={primary} disabled={busy||support!=='ready'} onClick={enable}>{device?'Guardar preferencias':'Activar notificaciones'}</button>
   {device&&<><button type="button" disabled={busy||support!=='ready'} className={secondary} onClick={test}>Enviar prueba</button><button type="button" disabled={busy} className={secondary} onClick={revoke}>Desactivar dispositivo</button></>}</div>
   {busy&&<p role="status" className="mt-3 text-sm">Procesando…</p>}{status&&<p role="status" className="mt-3 text-sm">{status}</p>}{error&&<p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
  </section>
  <section className={surface}><div className="flex items-center gap-3"><FaMobileAlt className="text-purple-600" aria-hidden="true"/><h2 className={COLLAPSIBLE_HEADER_STYLES.title}>Instalar LTC</h2></div>
   <details className="mt-2 text-sm"><summary className="min-h-11 cursor-pointer py-3 font-semibold">Cómo instalar</summary><p>Android: menú de Chrome → Instalar aplicación. iPhone/iPad: Safari → Compartir → Agregar a pantalla de inicio.</p></details>
   <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">No guardamos una copia offline de tus finanzas. Se requiere conexión para consultar datos.</p></section>
 </main>;
}
export default function PushSettings(){const uid=useSelector(s=>s.auth.user?.uid);return uid?<DeviceSettings key={uid} uid={uid}/>:null;}
