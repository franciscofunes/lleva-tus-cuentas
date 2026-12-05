import React from 'react';
import {useSelector} from 'react-redux';
import {Link} from 'react-router-dom';
import {FiBell,FiChevronRight,FiCreditCard,FiKey,FiMoon,FiSun} from 'react-icons/fi';
import {useSessionLock} from '../components/SessionLockContext';
import useDarkMode from '../shared/hooks/useDarkMode';
import InfoTooltip from '../components/InfoTooltip';
import QuickAccessCard from '../components/QuickAccessCard';
import {COLLAPSIBLE_SURFACE_STYLES,CollapsibleHeading} from '../components/CollapsibleHeading';

const surface=COLLAPSIBLE_SURFACE_STYLES.root+' p-4 sm:p-5';
const row='flex min-h-11 min-w-0 items-center justify-between gap-3 rounded-lg px-2 py-2 text-sm font-semibold hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:hover:bg-slate-900/60';
function SettingLink({to,Icon,children}){return <Link to={to} className={row}><span className="flex min-w-0 items-center gap-3"><Icon className="shrink-0 text-lg text-slate-500 dark:text-slate-400" aria-hidden="true"/>{children}</span><FiChevronRight className="shrink-0 text-slate-500" aria-hidden="true"/></Link>;}
export default function UserPreferences(){
 const user=useSelector(state=>state.auth.user),lock=useSessionLock();
 const [nextTheme,setTheme]=useDarkMode(),theme=nextTheme==='light'?'dark':'light';
 const password=user?.providerData?.some(p=>p?.providerId==='password');
 return <main className="min-h-[calc(100dvh-4.5rem)] bg-slate-50 px-3 py-5 font-sans text-slate-900 dark:bg-gray-900 dark:text-slate-100 sm:px-5 lg:px-8">
 <div className="mx-auto w-full max-w-3xl">
  <QuickAccessCard eyebrow="Mi cuenta" title="Preferencias" actionsClassName="min-w-0"><Link to="/organizacion" className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-3 text-sm font-semibold dark:border-slate-600">Volver al inicio</Link></QuickAccessCard>
  <div className="space-y-4">
   <section className={surface}><CollapsibleHeading title="Apariencia"/><div role="group" aria-label="Tema" className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">{[['light','Claro',FiSun],['dark','Oscuro',FiMoon]].map(([id,label,Icon])=><button key={id} type="button" aria-pressed={theme===id} onClick={()=>setTheme(id)} className={'flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 '+(theme===id?'bg-violet-600 text-white':'text-slate-700 dark:text-slate-200')}><Icon aria-hidden="true"/>{label}</button>)}</div></section>
   <section className={surface}><CollapsibleHeading title="Seguridad"/>{lock&&<div className="mt-2 flex min-w-0 items-center gap-1"><label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 px-2 text-sm font-semibold"><span>Bloqueo automático<span className="block text-xs font-normal text-slate-500 dark:text-slate-400">15 min sin actividad</span></span><input type="checkbox" role="switch" aria-label="Bloqueo automático" checked={lock.enabled} onChange={e=>lock.setAutoLock(e.target.checked)} className="h-5 w-5 shrink-0 accent-violet-600"/></label><InfoTooltip compact label="Cómo funciona el bloqueo" content="Solo en este navegador. Cierra la sesión después de 15 minutos sin actividad; tendrás que volver a ingresar." placement="bottom" isInteractive={false}/></div>}{password&&<SettingLink to="/recupero" Icon={FiKey}>Cambiar contraseña</SettingLink>}</section>
   <section className={surface}><CollapsibleHeading title="Notificaciones"/><div className="mt-2"><SettingLink to="/notificaciones" Icon={FiBell}>Notificaciones e instalación</SettingLink></div></section>
   <section className={surface}><CollapsibleHeading title="Cuenta"/><div className="mt-2"><SettingLink to="/subscripcion" Icon={FiCreditCard}>Plan y suscripción</SettingLink></div></section>
  </div>
 </div></main>;
}
