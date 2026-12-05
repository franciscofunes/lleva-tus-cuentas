import React,{useEffect,useState} from 'react';
import {useSelector} from 'react-redux';
import {Link} from 'react-router-dom';
import {FaBell,FaMobileAlt} from 'react-icons/fa';
import {getLocalPushDevice,pushSupport,enablePush,disablePush,requestPush} from '../services/pushService';
import {DEFAULT_PUSH_PREFERENCES} from '../utils/pushNotifications';

const labels={tasks:'Tareas y eventos',habits:'Hábitos',finance:'Vencimientos financieros',quote:'Frase del día'};
const primary='min-h-[44px] rounded-xl bg-purple-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50';
const secondary='min-h-[44px] rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-600 disabled:opacity-50';
const surface='rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-6';

function DeviceSettings({uid}){
 const [support,setSupport]=useState('checking'),[device,setDevice]=useState(()=>getLocalPushDevice(uid));
 const [preferences,setPreferences]=useState(DEFAULT_PUSH_PREFERENCES),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  let active=true;pushSupport().then(value=>{if(active)setSupport(value);});
  const id=getLocalPushDevice(uid);
  if(id)requestPush(uid,{action:'status',deviceId:id}).then(data=>{if(active){setPreferences(data.preferences);setStatus('Dispositivo registrado.');}}).catch(e=>{if(active){setError(e.message);if(e.status===404)setDevice(null);}});
  return()=>{active=false;};
 },[uid]);
 const run=async action=>{if(busy)return;setBusy(true);setError('');setStatus('');try{await action();}catch(e){setError(e.message||'No se pudo completar la operación.');}finally{setBusy(false);}};
 const enable=()=>run(async()=>{const data=await enablePush(uid,preferences);setDevice(data.deviceId);setStatus('Dispositivo registrado. Probá una notificación.');});
 const revoke=()=>run(async()=>{await disablePush(uid,device);setDevice(null);setStatus('Notificaciones desactivadas.');});
 const test=()=>run(async()=>{await requestPush(uid,{action:'test',deviceId:device});setStatus('Firebase aceptó la prueba. Verificá que llegue al dispositivo.');});
 return <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6 text-slate-900 dark:text-white sm:px-6">
  <header><Link className="text-sm font-semibold text-purple-700 dark:text-purple-300" to="/organizacion">← Mi organización</Link><h1 className="mt-2 text-2xl font-extrabold">Notificaciones</h1><p className="text-sm text-slate-600 dark:text-slate-300">Configuración por dispositivo.</p></header>
  <section className={surface}><div className="flex items-center gap-3"><FaBell className="text-purple-600" aria-hidden="true"/><h2 className="text-lg font-bold">Notificaciones push</h2></div>
   <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Activá el permiso y probá la entrega con Firebase. Los avisos de prueba no contienen datos financieros ni personales. La programación automática se habilitará en una etapa posterior.</p>
   {support==='checking'&&<p role="status" className="mt-3 text-sm">Verificando compatibilidad…</p>}
   {support==='unsupported'&&<p className="mt-3 text-sm">Este navegador no admite push aquí. En iPhone/iPad, abrí LTC desde la pantalla de inicio.</p>}
   {support==='unconfigured'&&<p className="mt-3 text-sm">Falta configurar la clave web de Firebase. Las notificaciones de la campanita siguen funcionando.</p>}
   <fieldset className="mt-4 space-y-1"><legend className="text-sm font-bold">Preferencias para próximos avisos automáticos</legend>
   {Object.entries(labels).map(([key,label])=><label key={key} className="flex min-h-[44px] items-center gap-3 text-sm"><input type="checkbox" disabled={busy} checked={preferences[key]===true} onChange={e=>setPreferences(old=>({...old,[key]:e.target.checked}))}/>{label}</label>)}
   </fieldset>
   <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">La suscripción puede seguir activa aunque cierres sesión o bloquees LTC. Desactivala antes de compartir este dispositivo.</p>
   <div className="mt-4 flex flex-wrap gap-2"><button type="button" className={primary} disabled={busy||support!=='ready'} onClick={enable}>{device?'Actualizar preferencias / suscripción':'Activar notificaciones'}</button>
   {device&&<><button type="button" disabled={busy||support!=='ready'} className={secondary} onClick={test}>Enviar prueba</button><button type="button" disabled={busy} className={secondary} onClick={revoke}>Desactivar dispositivo</button></>}</div>
   {busy&&<p role="status" className="mt-3 text-sm">Procesando…</p>}{status&&<p role="status" className="mt-3 text-sm">{status}</p>}{error&&<p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
  </section>
  <section className={surface}><div className="flex items-center gap-3"><FaMobileAlt className="text-purple-600" aria-hidden="true"/><h2 className="text-lg font-bold">Instalar LTC</h2></div>
   <p className="mt-2 text-sm">En Android/Chrome, abrí el menú del navegador y elegí Instalar aplicación o Agregar a pantalla de inicio. En iPhone/iPad, desde Safari elegí Compartir → Agregar a pantalla de inicio y abrí LTC desde ese icono.</p>
   <p className="mt-2 text-xs text-slate-500 dark:text-slate-300">No guardamos una copia offline de tus finanzas. Se requiere conexión para consultar datos.</p></section>
 </main>;
}
export default function PushSettings(){const uid=useSelector(s=>s.auth.user?.uid);return uid?<DeviceSettings key={uid} uid={uid}/>:null;}
