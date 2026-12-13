import React,{useState} from 'react';
import {useSelector} from 'react-redux';
import {Link,useLocation} from 'react-router-dom';
import {FiArrowLeft,FiBell,FiChevronRight,FiCreditCard,FiKey,FiMoon,FiSun,FiLock,FiZap,FiEdit3,FiMessageCircle,FiCamera,FiStar} from 'react-icons/fi';
import {useSessionLock} from '../components/SessionLockContext';
import useDarkMode from '../shared/hooks/useDarkMode';
import useLitaPreference from '../shared/hooks/useLitaPreference';
import HabitChallengePreferences from '../components/HabitChallengePreferences';
import InfoTooltip from '../components/InfoTooltip';
import {readOcrPreference,writeOcrPreference} from '../utils/ocrPreferences';
import {COLLAPSIBLE_SURFACE_STYLES} from '../components/CollapsibleHeading';

const surface=COLLAPSIBLE_SURFACE_STYLES.root;
const row='flex min-h-[56px] w-full min-w-0 items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-900 dark:text-slate-100';
const action=' transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 dark:hover:bg-slate-900/40';
const muted='mt-1 block text-xs font-normal leading-relaxed text-slate-500 dark:text-slate-400';
function Group({title,children,id}){
 return <section id={id} className="min-w-0 space-y-2"><h2 className="px-1 text-sm font-semibold text-slate-600 dark:text-slate-300">{title}</h2><div className={surface+' divide-y divide-slate-200 dark:divide-slate-700'}>{children}</div></section>;
}
function Glyph({Icon}){return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-900/70 dark:text-slate-300"><Icon aria-hidden="true" className="text-lg"/></span>;}
function SettingLink({to,Icon,children,detail}){
 return <Link to={to} className={row+action}><Glyph Icon={Icon}/><span className="min-w-0 flex-1">{children}{detail&&<span className={muted}>{detail}</span>}</span><FiChevronRight className="shrink-0 text-slate-400" aria-hidden="true"/></Link>;
}
function SwitchRow({Icon,label,detail,checked,onChange,disabled=false}){
 return <label className={row+' relative '+(disabled?'opacity-60':'cursor-pointer'+action)}>
  <Glyph Icon={Icon}/><span className="min-w-0 flex-1">{label}<span className={muted}>{detail}</span></span>
  <span className="relative inline-flex h-8 w-12 shrink-0 items-center">
   <input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={e=>onChange(e.target.checked)} className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"/>
   <span aria-hidden="true" className={'pointer-events-none relative h-7 w-12 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500 peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-offset-slate-800 '+(checked?'bg-violet-600':'bg-slate-400 dark:bg-slate-600')}><span className={'absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-transform '+(checked?'translate-x-6':'translate-x-1')}/></span>
  </span>
 </label>;
}
export default function UserPreferences(){
 const user=useSelector(state=>state.auth.user),lock=useSessionLock(),uid=user?.uid;
 const [nextTheme,setTheme]=useDarkMode(),theme=nextTheme==='light'?'dark':'light';
 const [suggestions,setSuggestions]=useLitaPreference(uid,'suggestions'),[quotes,setQuotes]=useLitaPreference(uid,'quote');
 const location=useLocation();
 const selectedHabit=new URLSearchParams(location.search).get('habitChallenge')||'';
 const [notice,setNotice]=useState(''),[challengeSettings,setChallengeSettings]=useState(()=>location.hash==='#habit-challenge-preferences');
 const [ocrEngine,setOcrEngine]=useState(()=>readOcrPreference('engine')),[ocrModel,setOcrModel]=useState(()=>readOcrPreference('model'));
 const updateOcr=(field,value,setter)=>{if(writeOcrPreference(field,value)){setter(value);setNotice('');}else setNotice('No se pudo guardar el modo de lectura en este navegador.');};
 const password=user?.providerData?.some(p=>p?.providerId==='password');
 const update=setter=>value=>setNotice(setter(value)?'':'El navegador no pudo guardar esta preferencia. Se aplica solo durante esta sesión.');
 return <main id="user-preferences" className="min-h-[calc(100dvh-4.5rem)] bg-slate-50 px-4 pb-8 pt-5 font-sans text-slate-900 dark:bg-gray-900 dark:text-slate-100 sm:px-6 lg:px-8">
  <div className="mx-auto w-full max-w-4xl">
   <header className="mb-6"><Link to="/organizacion" aria-label="Volver al inicio" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg text-sm font-semibold text-slate-600 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-300"><FiArrowLeft aria-hidden="true"/> Inicio</Link><h1 className="text-2xl font-extrabold sm:text-3xl">Preferencias</h1></header>
   <div className="grid min-w-0 items-start gap-6 lg:grid-cols-2">
    <div className="min-w-0 space-y-6">
     <Group title="Apariencia"><div className={row}><Glyph Icon={theme==='dark'?FiMoon:FiSun}/><div className="min-w-0 flex-1">Tema<div role="group" aria-label="Tema" className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">{[['light','Claro',FiSun],['dark','Oscuro',FiMoon]].map(([id,label,Icon])=><button key={id} type="button" aria-pressed={theme===id} onClick={()=>setTheme(id)} className={'flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-violet-500 '+(theme===id?'bg-white text-violet-700 shadow-sm dark:bg-slate-700 dark:text-violet-200':'text-slate-600 dark:text-slate-300')}><Icon aria-hidden="true"/>{label}</button>)}</div></div></div></Group>
     <Group title="Lita · Inteligencia artificial" id="lita-preferences">
      <SwitchRow Icon={FiEdit3} label="Sugerencias de movimientos" detail="Envía valores resumidos de tu historial a la IA." checked={suggestions} disabled={!uid} onChange={update(setSuggestions)}/>
      <SwitchRow Icon={FiZap} label="Frase personalizada" detail="Recomienda citas según tus me gusta." checked={quotes} disabled={!uid} onChange={update(setQuotes)}/>
      <SettingLink to="/notificaciones#daily-quote" Icon={FiBell} detail="Envío y personalización en segundo plano">Frase por notificación</SettingLink>
      <div className={row}><Glyph Icon={FiMessageCircle}/><span className="min-w-0 flex-1">Chat y análisis<span className={muted}>Se ejecutan cuando los solicitás.</span></span><InfoTooltip compact label="Privacidad del chat" content="Lita utiliza el contexto del módulo y las consultas que le enviás. El modo de privacidad limita el contexto compartido." placement="top" isInteractive={false}/></div>
      <div id="habit-challenge-preferences"><button type="button" aria-expanded={challengeSettings} onClick={()=>setChallengeSettings(v=>!v)} className={row+' text-left'+action}><Glyph Icon={FiStar}/><span className="min-w-0 flex-1">Desafíos de hábitos<span className={muted}>Tipo y frecuencia por hábito</span></span><FiChevronRight aria-hidden="true" className={'shrink-0 text-slate-400 transition-transform '+(challengeSettings?'rotate-90':'')}/></button>{challengeSettings&&<HabitChallengePreferences key={uid} uid={uid} initialHabitId={selectedHabit}/>}</div>
      <details className="group"><summary className={row+' cursor-pointer list-none'+action}><Glyph Icon={FiCamera}/><span className="min-w-0 flex-1">Escaneo de tickets<span className={muted}>{ocrEngine==='auto'?'Automático':ocrEngine==='compatible'?'Compatible':'Avanzado'} · procesamiento local</span></span><FiChevronRight aria-hidden="true" className="shrink-0 text-slate-400 transition-transform group-open:rotate-90"/></summary>
       <div className="space-y-3 border-t border-slate-200 px-4 py-3 dark:border-slate-700"><label className="block text-sm font-medium">Modo predeterminado<select value={ocrEngine} onChange={e=>updateOcr('engine',e.target.value,setOcrEngine)} className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-900"><option value="auto">Automático</option><option value="compatible">Compatible</option><option value="advanced">Avanzado (experimental)</option></select></label>
       {ocrEngine!=='compatible'&&<label className="block text-sm font-medium">Modelo avanzado<select value={ocrModel} onChange={e=>updateOcr('model',e.target.value,setOcrModel)} className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 dark:border-slate-600 dark:bg-slate-900"><option value="auto">Automático</option><option value="tiny">Liviano · 6 MB</option><option value="small">Mayor precisión · 31 MB</option></select></label>}
       <p className={muted}>Se aplica al próximo lector abierto en este navegador. Podés cambiarlo al escanear. Las imágenes no se envían a Lita.</p></div></details>
     </Group>
     <p className="px-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">Las opciones de IA automática se guardan en este navegador, por cuenta. Desactivarlas no elimina favoritos ni conversaciones guardadas. Las frases no usan tu diario ni saldos.</p>
     {notice&&<p role="status" className="text-sm text-amber-700 dark:text-amber-300">{notice}</p>}
    </div>
    <div className="min-w-0 space-y-6">
     <Group title="Seguridad">{lock&&<SwitchRow Icon={FiLock} label="Bloqueo automático" detail="15 min sin actividad · este navegador" checked={lock.enabled} onChange={lock.setAutoLock}/>} {password&&<SettingLink to="/recupero" Icon={FiKey}>Cambiar contraseña</SettingLink>}</Group>
     <Group title="Notificaciones"><SettingLink to="/notificaciones" Icon={FiBell} detail="Avisos, dispositivos e instalación">Notificaciones e instalación</SettingLink></Group>
     <Group title="Cuenta"><SettingLink to="/subscripcion" Icon={FiCreditCard}>Plan y suscripción</SettingLink></Group>
    </div>
   </div>
  </div>
 </main>;
}
