import React, {useEffect,useState} from 'react';
import {useSelector} from 'react-redux';
import {FaCalendarAlt,FaCheckCircle,FaPiggyBank,FaBook,FaStar} from 'react-icons/fa';
import {localDay,dateFromDay,shiftDay,monthDays,weekDays,dayDistance,habitScheduled,habitStats,parseCents} from '../utils/personalPlanner';
import {watchPlannerItems,watchPlannerDays,createPlannerItem,updatePlannerItem,deletePlannerItem,savePlannerJournal,toggleHabit,togglePriority,addGoalContribution} from '../services/personalPlannerService';

const surface='min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800';
const field='min-w-0 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white';
const primary='rounded-lg bg-purple-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';
const secondary='rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold dark:border-slate-600';
const tabs=[['today','Mi día',FaStar],['calendar','Agenda',FaCalendarAlt],['habits','Hábitos',FaCheckCircle],['journal','Diario',FaBook],['goals','Metas',FaPiggyBank]];
const weekdays=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const kinds={task:'Tarea',event:'Evento',countdown:'Cuenta regresiva',habit:'Hábito',goal:'Meta de ahorro'};
const quotes=['Un pequeño paso también es progreso.','Elegí lo importante y empezá por ahí.','La constancia vale más que la perfección.','Cada día es una oportunidad de ordenar tus prioridades.'];
const currencyText=(cents,currency)=>new Intl.NumberFormat('es-AR',{style:'currency',currency}).format(cents/100);
const emptyJournal=()=>({intention:'',gratitude:['','',''],entry:''});
function Journal({uid,day,record,run,busy}) {
 const [draft,setDraft]=useState(()=>({...emptyJournal(),...record?.journal}));
 const [dirty,setDirty]=useState(false);
 useEffect(()=>{if(!dirty)setDraft({...emptyJournal(),...record?.journal});},[record,dirty]);
 const set=(key,value)=>{setDirty(true);setDraft(d=>({...d,[key]:value}));};
 return <section className={surface}><h2 className="text-lg font-bold">Diario personal · {day}</h2>
 <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">Privado en tu cuenta. No se comparte con Lita.</p>
 <form className="mt-3 space-y-3" onSubmit={e=>{e.preventDefault();run(async()=>{await savePlannerJournal(uid,day,draft);setDirty(false);});}}>
 <label className="block text-sm">Mi intención de hoy<input className={field} disabled={busy} maxLength={300} value={draft.intention} onChange={e=>set('intention',e.target.value)}/></label>
 <fieldset className="space-y-2"><legend className="text-sm font-semibold">Tres cosas que agradezco</legend>{[0,1,2].map(i=><input key={i} className={field} aria-label={'Gratitud '+(i+1)} disabled={busy} maxLength={300} value={draft.gratitude[i]||''} onChange={e=>set('gratitude',draft.gratitude.map((v,j)=>i===j?e.target.value:v))}/>)}</fieldset>
 <label className="block text-sm">Escribí libremente<textarea rows={7} className={field} disabled={busy} maxLength={8000} value={draft.entry} onChange={e=>set('entry',e.target.value)}/></label>
 <button className={primary} disabled={!dirty||busy}>Guardar diario</button></form></section>;
}
function Planner({uid}) {
 const today=localDay();
 const [day,setDay]=useState(today),[month,setMonth]=useState(today.slice(0,7)),[tab,setTab]=useState('today');
 const [items,setItems]=useState([]),[days,setDays]=useState({}),[ready,setReady]=useState(false),[daysReady,setDaysReady]=useState(false);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[kind,setKind]=useState('task'),[title,setTitle]=useState(''),[date,setDate]=useState(today),[target,setTarget]=useState(''),[currency,setCurrency]=useState('ARS'),[scheduled,setScheduled]=useState([1,2,3,4,5,6,7]),[confirmDelete,setConfirmDelete]=useState(''),[contributions,setContributions]=useState({});
 const calendar=monthDays(month),week=weekDays(day),start=[calendar[0],week[0],day].sort()[0],end=[calendar[calendar.length-1],week[6],day].sort().pop();
 useEffect(()=>watchPlannerItems(uid,value=>{setItems(value);setReady(true);},()=>{setError('No se pudo cargar la agenda. Revisá las reglas de Firestore.');setReady(false);}),[uid]);
 useEffect(()=>{setDaysReady(false);return watchPlannerDays(uid,start,end,value=>{setDays(value);setDaysReady(true);},()=>{setDaysReady(false);setError('No se pudo cargar el historial de la agenda.');});},[uid,start,end]);
 const run=async action=>{if(busy)return;setBusy(true);setError('');try{await action();}catch(e){setError(e?.message||'No se pudo guardar.');}finally{setBusy(false);}};
 const selectDay=value=>{if(!value)return;setDay(value);setMonth(value.slice(0,7));setDate(value);};
 const changeMonth=offset=>{const d=dateFromDay(month+'-01');d.setMonth(d.getMonth()+offset);selectDay(localDay(d));};
 const add=e=>{e.preventDefault();run(async()=>{
   const clean=title.trim();if(!clean||!date||items.length>=300)throw Error('Ingresá un título y una fecha; máximo 300 elementos.');
   const item={type:kind,title:clean,date};
   if(kind==='task')item.done=false;
   if(kind==='habit'){if(!scheduled.length)throw Error('Elegí al menos un día.');item.weekdays=scheduled;}
   if(kind==='goal'){const cents=parseCents(target);if(!cents)throw Error('Ingresá un objetivo válido.');Object.assign(item,{currency,targetCents:cents,savedCents:0});}
   await createPlannerItem(uid,item);setTitle('');setTarget('');
 });};
 const record=days[day]||{},priorities=record.priorities||[];
 const tasks=items.filter(i=>i.type==='task'&&i.date===day);
 const events=items.filter(i=>i.type==='event'&&i.date===day);
 const habits=items.filter(i=>i.type==='habit');
 const counts=items.filter(i=>i.type==='countdown').sort((a,b)=>a.date.localeCompare(b.date));
 const goals=items.filter(i=>i.type==='goal');
 const deleteControl=item=><button type="button" className="text-xs text-red-600 dark:text-red-300" disabled={busy} onClick={()=>{if(confirmDelete===item.id){run(async()=>{await deletePlannerItem(uid,item.id,item.type==='task'?item.date:null);setConfirmDelete('');});}else setConfirmDelete(item.id);}}>{confirmDelete===item.id?'Confirmar eliminar':'Eliminar'}</button>;
 const taskList=<section className={surface}><h2 className="font-bold text-lg">Tareas y eventos</h2>
 {!tasks.length&&!events.length&&<p className="text-sm text-slate-500 dark:text-slate-300">No hay tareas ni eventos para este día.</p>}
 {tasks.map(item=><div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 py-3 dark:border-slate-700">
 <label className="flex min-w-0 items-center gap-2 text-sm"><input type="checkbox" checked={item.done} disabled={busy} onChange={()=>run(()=>updatePlannerItem(uid,item.id,{done:!item.done}))}/><span className={item.done?'line-through break-words':'break-words'}>{item.title}</span></label>
 <div className="flex gap-2"><button type="button" className={secondary} disabled={busy||!daysReady||(!priorities.includes(item.id)&&priorities.length>=3)} onClick={()=>run(()=>togglePriority(uid,day,item.id))}>{priorities.includes(item.id)?'Quitar prioridad':'Priorizar'}</button>{deleteControl(item)}</div></div>)}
 {events.map(item=><div key={item.id} className="flex items-center justify-between gap-2 py-3 text-sm"><span className="break-words">{item.title} · Evento</span>{deleteControl(item)}</div>)}</section>;
 return <main className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6 text-slate-900 dark:text-white sm:px-6">
 <header><p className="text-xs font-semibold uppercase tracking-wide text-purple-600 dark:text-purple-300">Organización personal</p><h1 className="text-2xl font-extrabold">Mi organización</h1><p className="text-sm text-slate-600 dark:text-slate-300">Tu día, agenda, hábitos y objetivos en un mismo lugar.</p></header>
 <nav aria-label="Secciones de organización" className="flex flex-wrap gap-2">{tabs.map(([id,label,Icon])=><button key={id} type="button" aria-pressed={tab===id} className={(tab===id?primary:secondary)+' inline-flex items-center gap-2'} onClick={()=>setTab(id)}><Icon aria-hidden="true"/>{label}</button>)}</nav>
 {error&&<p role="alert" className="rounded-lg border border-red-300 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
 <label className="flex flex-wrap items-center gap-2 text-sm font-semibold">Fecha seleccionada<input type="date" className={field+' sm:w-auto'} value={day} onChange={e=>selectDay(e.target.value)}/><button type="button" className={secondary} onClick={()=>selectDay(today)}>Hoy</button></label>
 {!ready||!daysReady?<p role="status" className="text-sm">Cargando tu organización…</p>:<>
 {(tab==='today'||tab==='calendar'||tab==='habits'||tab==='goals')&&<section className={surface}><h2 className="font-bold">Agregar</h2>
 <form onSubmit={add} className="mt-3 grid gap-2 sm:grid-cols-2">
 <label className="text-sm">Tipo<select className={field} value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(kinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 <label className="text-sm">Título<input required maxLength={120} className={field} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label className="text-sm">{kind==='habit'?'Fecha de inicio':kind==='goal'?'Fecha objetivo':'Fecha'}<input required type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label>
 {kind==='habit'&&<fieldset><legend className="text-sm">Días programados</legend><div className="flex flex-wrap gap-2">{weekdays.map((label,i)=><button key={label} type="button" aria-pressed={scheduled.includes(i+1)} className={scheduled.includes(i+1)?primary:secondary} onClick={()=>setScheduled(old=>old.includes(i+1)?old.filter(v=>v!==i+1):[...old,i+1])}>{label}</button>)}</div></fieldset>}
 {kind==='goal'&&<><label className="text-sm">Moneda<select className={field} value={currency} onChange={e=>setCurrency(e.target.value)}><option>ARS</option><option>USD</option></select></label><label className="text-sm">Monto objetivo<input required inputMode="decimal" className={field} value={target} onChange={e=>setTarget(e.target.value)}/></label></>}
 <button className={primary+' self-end'} disabled={busy}>Agregar {kinds[kind].toLowerCase()}</button>
 </form></section>}
 {tab==='today'&&<div className="grid gap-4 lg:grid-cols-2">
 <section className={surface}><p className="text-xs font-semibold uppercase text-purple-600 dark:text-purple-300">Frase del día</p><p className="mt-2 text-lg">{quotes[Math.abs(dayDistance('2026-01-01',day))%quotes.length]}</p></section>
 <section className={surface}><h2 className="text-lg font-bold">Mis tres prioridades</h2><p className="text-xs text-slate-500 dark:text-slate-300">{priorities.length}/3 · Elegilas en tareas.</p>{priorities.map(id=>items.find(i=>i.id===id)).filter(Boolean).map(i=><p className="mt-2 text-sm" key={i.id}>{i.done?'✓ ': '○ '}{i.title}</p>)}</section>
 <section className={surface}><h2 className="text-lg font-bold">Cuentas regresivas</h2>{!counts.length&&<p className="text-sm">Sin fechas importantes.</p>}{counts.map(i=><div key={i.id} className="flex justify-between gap-2 py-2"><div><p className="text-sm font-semibold">{i.title}</p><p className="text-xs">{dayDistance(today,i.date)>=0?dayDistance(today,i.date)+' días':'Fecha pasada'} · {i.date}</p></div>{deleteControl(i)}</div>)}</section>
 <section className={surface}><h2 className="font-bold text-lg">Hábitos de hoy</h2>{habits.filter(i=>habitScheduled(i,today)).map(i=><label key={i.id} className="flex gap-2 py-2 text-sm"><input type="checkbox" checked={(days[today]?.habitIds||[]).includes(i.id)} disabled={busy||day!==today} onChange={()=>run(()=>toggleHabit(uid,today,i.id,(days[today]?.habitIds||[]).includes(i.id)))}/>{i.title}</label>)}{day!==today&&<button className={secondary} onClick={()=>selectDay(today)}>Volver a hoy</button>}</section>
 {taskList}</div>}
 {tab==='calendar'&&<><section className={surface}><div className="flex items-center justify-between"><button type="button" className={secondary} aria-label="Mes anterior" onClick={()=>changeMonth(-1)}>‹</button><h2 className="font-bold capitalize">{dateFromDay(month+'-01').toLocaleDateString('es-AR',{month:'long',year:'numeric'})}</h2><button type="button" className={secondary} aria-label="Mes siguiente" onClick={()=>changeMonth(1)}>›</button></div>
 <div className="mt-3 grid grid-cols-7 gap-1">{weekdays.map(w=><span key={w} className="text-center text-xs">{w}</span>)}{Array.from({length:(dateFromDay(calendar[0]).getDay()+6)%7},(_,i)=><span key={'empty'+i}/>)}{calendar.map(d=><button key={d} type="button" aria-pressed={d===day} className={(d===day?primary:secondary)+' min-h-[42px] !px-1'} onClick={()=>selectDay(d)}>{Number(d.slice(-2))}<span className="block text-xs">{items.filter(i=>i.date===d&&['task','event','countdown'].includes(i.type)).length||'·'}</span></button>)}</div></section>{taskList}</>}
 {tab==='habits'&&<section className={surface}><h2 className="font-bold text-lg">Seguimiento semanal y mensual</h2><p className="text-xs text-slate-500 dark:text-slate-300">Los porcentajes cuentan solo días programados hasta hoy.</p>
 {!habits.length&&<p className="mt-3 text-sm">Creá tu primer hábito.</p>}{habits.map(i=>{const stats=habitStats(i,calendar,days,today);return <div key={i.id} className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700"><div className="flex justify-between gap-2"><strong>{i.title}</strong>{deleteControl(i)}</div><div className="my-2 grid grid-cols-7 gap-1">{week.map((d,j)=>{const active=habitScheduled(i,d)&&d<=today,done=(days[d]?.habitIds||[]).includes(i.id);return <button key={d} type="button" disabled={!active||busy} aria-label={i.title+' '+d} aria-pressed={done} onClick={()=>run(()=>toggleHabit(uid,d,i.id,done))} className={(done?primary:secondary)+' !px-1 disabled:opacity-30'}>{weekdays[j]}<span className="block">{done?'✓':'○'}</span></button>;})}</div><p className="text-xs">{habitStats(i,week,days,today).done}/{habitStats(i,week,days,today).scheduled} esta semana · {stats.done}/{stats.scheduled} este mes · {stats.percent}%</p><progress className="w-full accent-purple-600" value={stats.percent} max={100}/><div className="grid grid-cols-7 gap-1 mt-2">{calendar.map(d=><span key={d} title={d} className={'rounded p-1 text-center text-xs '+((days[d]?.habitIds||[]).includes(i.id)?'bg-purple-600 text-white':habitScheduled(i,d)&&d<=today?'border border-slate-400':'opacity-30')}>{Number(d.slice(-2))}</span>)}</div></div>;})}</section>}
 {tab==='journal'&&<Journal key={day} uid={uid} day={day} record={days[day]} run={run} busy={busy}/>}
 {tab==='goals'&&<section className={surface}><h2 className="font-bold text-lg">Metas de ahorro</h2><p className="text-xs text-slate-500 dark:text-slate-300">Los aportes son un registro de progreso; no modifican saldos ni crean transacciones.</p>
 {goals.map(i=><div key={i.id} className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-700"><div className="flex justify-between gap-2"><strong>{i.title}</strong>{deleteControl(i)}</div><p className="text-sm">{currencyText(i.savedCents,i.currency)} de {currencyText(i.targetCents,i.currency)} · {i.date}</p><progress className="w-full accent-purple-600" max={i.targetCents} value={Math.min(i.targetCents,i.savedCents)}/><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();run(async()=>{const cents=parseCents(contributions[i.id]||'');if(!cents)throw Error('Ingresá un aporte válido.');await addGoalContribution(uid,i.id,cents);setContributions(old=>({...old,[i.id]:''}));});}}><input className={field+' sm:w-auto'} aria-label={'Aporte a '+i.title} inputMode="decimal" value={contributions[i.id]||''} onChange={e=>setContributions(old=>({...old,[i.id]:e.target.value}))}/><button className={primary} disabled={busy}>Registrar aporte</button></form></div>)}</section>}
 </>}
 </main>;
}
export default function PersonalPlanner(){const uid=useSelector(s=>s.auth.user?.uid);return uid?<Planner key={uid} uid={uid}/>:null;}
