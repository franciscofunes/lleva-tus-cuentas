import React from 'react';
import {FiBell,FiCheckCircle} from 'react-icons/fi';
import {Link} from 'react-router-dom';
import {classicReminderGroups,dateFromDay} from '../utils/personalPlanner';
import {FINANCIAL_RECORD_DISCLOSURE_STYLES as quiet} from './CollapsibleHeading';
const formatDate=(day,today)=>day===today?'Hoy':dateFromDay(day).toLocaleDateString('es-AR',{weekday:'short',day:'numeric',month:'short',year:day.slice(0,4)!==today.slice(0,4)?'numeric':undefined});
export default function PlannerReminders({items,today,surface,busy,onToggle,actions,details}){
 const groups=classicReminderGroups(items,today);
 const pending=groups.overdue.length+groups.today.length+groups.upcoming.length;
 const rows=values=>values.map(item=><div key={item.id} className="min-w-0 space-y-2 border-b border-slate-200 py-3 last:border-b-0 dark:border-slate-700">
  <div className="flex min-w-0 flex-wrap items-center gap-2">
   <label className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3"><input type="checkbox" className="h-4 w-4 shrink-0 accent-emerald-600" checked={!!item.done} disabled={busy} onChange={()=>onToggle(item)}/><span className="min-w-0"><span className={'block break-words text-sm font-semibold '+(item.done?'line-through text-slate-500 dark:text-slate-400':'')}>{item.title}</span><span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">{formatDate(item.date,today)} · {item.time||'09:00'}</span></span></label>
   {actions(item)}
  </div>{details(item)}
 </div>);
 return <section className={surface+' space-y-4'} aria-label="Mis recordatorios">
  <div className="flex min-w-0 flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-bold">Mis recordatorios</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{pending} {pending===1?'pendiente':'pendientes'}</p></div><Link className={quiet} to="/notificaciones"><FiBell aria-hidden="true"/> Configurar avisos</Link></div>
  {!pending&&<div className="flex flex-col items-center gap-2 py-6 text-center"><FiCheckCircle className="text-violet-600 dark:text-violet-300" size={26} aria-hidden="true"/><p className="text-sm font-semibold">Todo al día</p><p className="text-xs text-slate-500 dark:text-slate-400">Creá un recordatorio para una llamada, un trámite o cualquier acción que quieras recordar.</p></div>}
  {[['overdue','Vencidos'],['today','Hoy'],['upcoming','Próximos']].filter(([key])=>groups[key].length).map(([key,label])=><div key={key}><h3 className={'text-sm font-bold '+(key==='overdue'?'text-amber-700 dark:text-amber-300':'text-slate-700 dark:text-slate-200')}>{label} <span className="font-normal">· {groups[key].length}</span></h3>{rows(groups[key])}</div>)}
  {!!groups.done.length&&<details className="border-t border-slate-200 pt-2 dark:border-slate-700"><summary className="min-h-[44px] cursor-pointer py-3 text-sm font-semibold">Completados · {groups.done.length}</summary>{rows(groups.done)}</details>}
 </section>;
}
