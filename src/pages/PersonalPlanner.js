import { monthlyGoal, savingsGoalProgress, goalMoney } from '../utils/savingsGoals';
import { queryMonthlyGoalFlow } from '../services/savingsGoalsService';
import PlannerDailyQuote from '../components/PlannerDailyQuote';
import PlannerIdeas from '../components/PlannerIdeas';
import PlannerReminders from '../components/PlannerReminders';
import PlannerNavigation from '../components/PlannerNavigation';
import HabitChallenge,{HabitChallengeHistory} from '../components/HabitChallenge';
import HabitEvolution from '../components/HabitEvolution';
import {nubyHabitSnapshot} from '../utils/nubyCompanion';
import CollapsibleSection from '../components/CollapsibleSection';
import {loadHabitChallengePreference} from '../services/habitChallengeService';
import {readHabitChallengePreference} from '../utils/habitChallengePreferences';
import {FiStar,FiRepeat,FiCalendar,FiBell,FiFlag,FiCheckSquare,FiCreditCard,FiClock,FiSettings} from 'react-icons/fi';
import FloatingMenu from '../components/FloatingMenu';
import GenericModal from '../components/GenericModal';
import PageDataSkeleton from '../components/PageDataSkeleton';
import InfoTooltip from '../components/InfoTooltip';
import PlannerJournal,{JournalDates,usePlannerJournal} from '../components/PlannerJournal';
import JournalPinGate from '../components/JournalPinGate';
import {createPlannerPriorityQueue} from '../utils/plannerPriorityQueue';
import {plannerErrorMessage,isFirestoreQuotaError} from '../utils/firestoreQuota';
import {COLLAPSIBLE_SURFACE_STYLES,COLLAPSIBLE_HEADER_STYLES,CollapsibleHeading,FINANCIAL_RECORD_DISCLOSURE_STYLES} from '../components/CollapsibleHeading';
import React, {useEffect,useRef,useState} from 'react';
import {useSelector} from 'react-redux';
import {useSearchParams,Link,useNavigate} from 'react-router-dom';
import {subscribeNotifications} from '../services/notificationService';
import {FaCalendarAlt,FaCheckCircle,FaPiggyBank,FaBook,FaStar,FaChevronLeft,FaChevronRight,FaCheck,FaRegCircle,FaListUl,FaWallet,FaRegLightbulb,FaRegBell,FaTrophy} from 'react-icons/fa';
import {localDay,localClock,shiftDay,validPlannerTime,dateFromDay,monthDays,weekDays,dayDistance,habitScheduled,habitStats,parseCents,validPlannerDay,matchesPlannerSearch,plannerFinancialDue,tasksForDay,taskOccursOn,activePriorityIds,priorityItemsForDay,normalizeTaskChecklist,MAX_TASK_CHECKLIST} from '../utils/personalPlanner';
import {watchPlannerItems,watchPlannerDays,createPlannerItem,updatePlannerItem,deletePlannerItem,toggleHabit,setPlannerPriority,toggleRecurringTask,addGoalContribution,undoGoalContribution,setTaskChecklistEntry} from '../services/personalPlannerService';

const surface=COLLAPSIBLE_SURFACE_STYLES.root+' p-4 sm:p-5';
const heading=COLLAPSIBLE_HEADER_STYLES.title;
const muted=COLLAPSIBLE_HEADER_STYLES.description;
const field='min-h-11 min-w-0 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white';
const primary='inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-violet-600 px-3 py-2.5 text-sm font-bold text-white transition-colors hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50';
const secondary='inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200';
const dayControl='flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 text-xs font-semibold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-30';
const selectedDay='bg-violet-600 text-white';
const availableDay='border border-slate-200 bg-slate-50 text-slate-700 hover:border-violet-400 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-200';
const tabs=[['today','Mi día',FaStar],['calendar','Agenda',FaCalendarAlt],['habits','Hábitos',FaCheckCircle],['journal','Diario',FaBook],['goals','Metas',FaPiggyBank],['ideas','Ideas',FaRegLightbulb],['reminders','Recordatorios',FaRegBell]];
const weekdays=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
// A fixed marker per category, not per record, keeps busy days as compact as empty ones.
const calendarMarkers=[
 {key:'tasks',label:'Tareas',Icon:FaListUl,color:'text-sky-700 dark:text-sky-300'},
 {key:'events',label:'Eventos y fechas',Icon:FaCalendarAlt,color:'text-violet-700 dark:text-violet-300'},
 {key:'due',label:'Vencimientos',Icon:FaWallet,color:'text-amber-700 dark:text-amber-300'},
];
const calendarQuantity=(count,singular,plural)=>count?count+' '+(count===1?singular:plural):'';
function CalendarDay({date,selected,today,items,finance,onSelect}){
 const tasks=items.filter(item=>taskOccursOn(item,date)).length;
 const events=items.filter(item=>item.date===date&&item.type==='event').length;
 const countdowns=items.filter(item=>item.date===date&&item.type==='countdown').length;
 const due=plannerFinancialDue(finance,date).length;
 const present={tasks,events:events+countdowns,due};
 const summary=[
   calendarQuantity(tasks,'tarea','tareas'),
   calendarQuantity(events,'evento','eventos'),
   calendarQuantity(countdowns,'fecha importante','fechas importantes'),
   calendarQuantity(due,'vencimiento financiero','vencimientos financieros'),
 ].filter(Boolean).join(', ')||'Sin tareas, eventos ni vencimientos';
 const label=dateFromDay(date).toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+': '+summary;
 return <button type="button" aria-label={label} title={label} aria-pressed={selected} aria-current={date===today?'date':undefined} className={dayControl+' '+(selected?selectedDay:availableDay)} onClick={()=>onSelect(date)}>
   <span aria-hidden="true">{Number(date.slice(-2))}</span>
   <span aria-hidden="true" className="flex h-3 min-w-0 items-center justify-center gap-px sm:gap-0.5">
     {calendarMarkers.filter(marker=>present[marker.key]>0).map(({key,Icon,color})=><Icon key={key} className={'h-2.5 w-2.5 shrink-0 sm:h-3 sm:w-3 '+(selected?'text-white':color)}/>)}
   </span>
 </button>;
}
function CalendarLegend(){
 return <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300" role="group" aria-label="Referencias del calendario">
   {calendarMarkers.map(({key,label,Icon,color})=><span key={key} className="inline-flex items-center gap-1"><Icon aria-hidden="true" className={'h-3 w-3 shrink-0 '+color}/>{label}</span>)}
 </div>;
}
const kinds={task:'Tarea',recurringTask:'Tarea recurrente',event:'Evento',countdown:'Fecha importante',habit:'Hábito',goal:'Meta de ahorro'};
const recordTypes={
 task:{label:'Tarea',Icon:FiCheckSquare,color:'text-sky-700 dark:text-sky-300'},
 recurringTask:{label:'Tarea recurrente',Icon:FiRepeat,color:'text-sky-700 dark:text-sky-300'},
 reminder:{label:'Recordatorio',Icon:FiBell,color:'text-amber-700 dark:text-amber-300'},
 event:{label:'Evento',Icon:FiCalendar,color:'text-violet-700 dark:text-violet-300'},
 countdown:{label:'Fecha importante',Icon:FiFlag,color:'text-violet-700 dark:text-violet-300'},
 habit:{label:'Hábito',Icon:FaCheckCircle,color:'text-emerald-700 dark:text-emerald-300'},
 goal:{label:'Meta de ahorro',Icon:FaPiggyBank,color:'text-emerald-700 dark:text-emerald-300'},
 due:{label:'Vencimiento financiero',Icon:FiCreditCard,color:'text-amber-700 dark:text-amber-300'},
};
const recordType=item=>item.type==='task'&&item.remind===true?'reminder':item.type;
function RecordMeta({type,time,remind}){
 const {Icon,label,color}=recordTypes[type]||recordTypes.task;
 return <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400"><span className={'inline-flex items-center gap-1 font-medium '+color}><Icon className="shrink-0" aria-hidden="true"/>{label}</span>{time&&<span className="tabular-nums">{time}</span>}{remind&&type!=='reminder'&&<span className="inline-flex items-center gap-1"><FiBell aria-hidden="true"/> Con aviso</span>}</span>;
}
const currencyText=(cents,currency)=>new Intl.NumberFormat('es-AR',{style:'currency',currency}).format(cents/100);
const creationLabels={task:'Nueva tarea',recurringTask:'Nueva tarea recurrente',event:'Nuevo evento',countdown:'Nueva fecha importante',habit:'Nuevo hábito',goal:'Nueva meta'};
function Planner({uid,firstName}) {
 const [today,setToday]=useState(localDay);
 useEffect(()=>{const timer=setInterval(()=>setToday(localDay()),60000);return ()=>clearInterval(timer);},[]);
 const [params]=useSearchParams();
 const requestedDay=params.get('day'),requestedTab=params.get('tab');
 const initialDay=validPlannerDay(requestedDay)?requestedDay:today;
 const [day,setDay]=useState(initialDay),[month,setMonth]=useState(initialDay.slice(0,7)),[tab,setTab]=useState(['habits','goals','journal','ideas','reminders'].includes(requestedTab)?requestedTab:'today');
 const [ideasVisited,setIdeasVisited]=useState(requestedTab==='ideas');
 useEffect(()=>{if(tab==='ideas')setIdeasVisited(true);},[tab]);
 const [items,setItems]=useState([]),[days,setDays]=useState({}),[ready,setReady]=useState(false),[daysReady,setDaysReady]=useState(false),[daysScope,setDaysScope]=useState('');
 const [error,setError]=useState(''),[pendingAction,setPendingAction]=useState(null),[kind,setKind]=useState('task'),[title,setTitle]=useState(''),[date,setDate]=useState(today),[target,setTarget]=useState(''),[currency,setCurrency]=useState('ARS'),[scheduled,setScheduled]=useState([1,2,3,4,5,6,7]),[confirmDelete,setConfirmDelete]=useState(''),[contributions,setContributions]=useState({});
 const pendingActionRef=useRef(null);
 const busy=pendingAction!==null,saving=pendingAction==='save';
 const [goalMode,setGoalMode]=useState('manual'),[goalFlow,setGoalFlow]=useState(null),[goalFlowStatus,setGoalFlowStatus]=useState('idle'),[flowRefresh,setFlowRefresh]=useState(0);
 const [hideGoalValues,setHideGoalValues]=useState(()=>{try{return JSON.parse(localStorage.getItem('ltc:transactions:view:'+uid)||'{}').isDataVisible===false;}catch{return true;}});
 const hasMonthlyGoal=items.some(i=>i.type==='goal'&&monthlyGoal(i)&&i.date>=today);
 useEffect(()=>{if(tab!=='goals'||!hasMonthlyGoal||hideGoalValues)return;let active=true;setGoalFlow(null);setGoalFlowStatus('loading');queryMonthlyGoalFlow(uid,today).then(flow=>{if(active){setGoalFlow(flow);setGoalFlowStatus('ready');}},()=>{if(active)setGoalFlowStatus('error');});return()=>{active=false;};},[uid,today,tab,hasMonthlyGoal,flowRefresh,hideGoalValues]);
 const journal=usePlannerJournal(uid,day,days[day]?.journal);
 const [priorityOps,setPriorityOps]=useState({});
 const [choosingPriorities,setChoosingPriorities]=useState(false);
 const [showPastDates,setShowPastDates]=useState(false);
 const [formExtras,setFormExtras]=useState({options:false,notes:false,list:false,type:false});
 const priorityQueue=useRef(null);
 if(!priorityQueue.current)priorityQueue.current=createPlannerPriorityQueue({
  write:(date,id,eligible,desired,observed)=>setPlannerPriority(uid,date,id,eligible,desired,observed),
  notify:(date,status)=>setPriorityOps(old=>({...old,[date]:status})),
  formatError:e=>isFirestoreQuotaError(e)?plannerErrorMessage(e):e?.code==='permission-denied'?'Firestore rechazó el cambio de prioridad. Puede haber tres prioridades guardadas o una regla incompatible. Revisá el listado y los permisos.':e?.code==='unavailable'||e?.code==='deadline-exceeded'?'No se pudo conectar. Reintentá cuando tengas conexión.':e?.message||'No se pudo guardar la prioridad.'
 });
 const [challenge,setChallenge]=useState(null);
 const [challengeHistory,setChallengeHistory]=useState(null);
 const navigate=useNavigate();
 const [evolutionRevision,setEvolutionRevision]=useState(0),[showEvolutionHistory,setShowEvolutionHistory]=useState(false);
 const [collapsed,setCollapsed]=useState({});
 const sectionProps=(id,Icon,title,description)=>({id:'planner-'+id,title:<span className="flex min-w-0 items-center gap-2"><Icon className="shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true"/><span className="min-w-0 break-words">{title}</span></span>,description,collapsed:!!collapsed[id],onToggle:()=>setCollapsed(old=>({...old,[id]:!old[id]}))});
 const [showForm,setShowForm]=useState(false),[draftActive,setDraftActive]=useState(false);
 const [reminderForm,setReminderForm]=useState(false);
 const [notes,setNotes]=useState(''),[checklist,setChecklist]=useState([]),[checkText,setCheckText]=useState('');
 const [editing,setEditing]=useState(null),[time,setTime]=useState(''),[remind,setRemind]=useState(false),[query,setQuery]=useState(''),[finance,setFinance]=useState([]),[financeError,setFinanceError]=useState(false),[confirmUndo,setConfirmUndo]=useState('');
 useEffect(()=>{if(validPlannerDay(requestedDay)){setDay(requestedDay);setMonth(requestedDay.slice(0,7));setTab(['habits','journal','ideas','reminders'].includes(requestedTab)?requestedTab:'calendar');}else if(['habits','goals','journal','ideas','reminders'].includes(requestedTab))setTab(requestedTab);},[requestedDay,requestedTab]);
 useEffect(()=>subscribeNotifications(uid,value=>{setFinance(value);setFinanceError(false);},()=>{setFinance([]);setFinanceError(true);}),[uid]);
 const calendar=monthDays(month),week=weekDays(day),start=[calendar[0],week[0],day].sort()[0],end=[calendar[calendar.length-1],week[6],day].sort().pop();
 useEffect(()=>watchPlannerItems(uid,value=>{setItems(value);setReady(true);},e=>{setError(isFirestoreQuotaError(e)?plannerErrorMessage(e):'No se pudo cargar la agenda. Revisá las reglas de Firestore.');setReady(false);}),[uid]);
 useEffect(()=>{setDaysReady(false);return watchPlannerDays(uid,start,end,value=>{priorityQueue.current.observe(value,start,end);setDays(value);setDaysScope(start+':'+end);setDaysReady(true);},e=>{setDaysReady(false);setError(isFirestoreQuotaError(e)?plannerErrorMessage(e):'No se pudo cargar el historial de la agenda.');});},[uid,start,end]);
 const run=async(action,operation='other')=>{if(pendingActionRef.current)return;pendingActionRef.current=operation;setPendingAction(operation);setError('');try{await action();}catch(e){setError(plannerErrorMessage(e));}finally{pendingActionRef.current=null;setPendingAction(null);}};
 const completeHabit=(item,date,done)=>run(async()=>{await toggleHabit(uid,date,item.id,done);if(!done&&date===today){let pref=readHabitChallengePreference(uid,item.id);try{pref=await Promise.race([loadHabitChallengePreference(uid,item.id),new Promise(resolve=>setTimeout(()=>resolve(pref),2500))])||pref;}catch{}if(pref.mode!=='off')setChallenge({item,day:date,completed:true});}});
 const selectDay=value=>{if(!validPlannerDay(value))return;setDay(value);setMonth(value.slice(0,7));if(!draftActive)setDate(value);};
 const changeMonth=offset=>{const d=dateFromDay(month+'-01');d.setMonth(d.getMonth()+offset);selectDay(localDay(d));};
 const resetForm=()=>{setFormExtras({options:false,notes:false,list:false,type:false});setReminderForm(false);setError('');setShowForm(false);setDraftActive(false);setEditing(null);setTitle('');setNotes('');setChecklist([]);setCheckText('');setTarget('');setGoalMode('manual');setTime('');setRemind(false);setDate(day);setScheduled([1,2,3,4,5,6,7]);};
 const editItem=item=>{
   if(draftActive){setShowForm(true);if(editing!==item.id)setError('Terminá o descartá el borrador antes de editar otro elemento.');return false;}
   const isReminder=tab==='reminders'&&item.type==='task'&&item.remind===true;
   setFormExtras({options:!!item.notes||!!item.checklist?.length,notes:!!item.notes,list:!!item.checklist?.length,type:false});setReminderForm(isReminder);setError('');setDraftActive(true);setShowForm(true);setEditing(item.id);setKind(item.type);setTitle(item.title);setNotes(item.notes||'');setChecklist(Array.isArray(item.checklist)?item.checklist:[]);setCheckText('');setDate(item.date);setTime(item.time||(isReminder?'09:00':''));setRemind(!!item.remind);setScheduled(item.weekdays||[1,2,3,4,5,6,7]);setCurrency(item.currency||'ARS');setGoalMode(monthlyGoal(item)?'monthlyFlow':'manual');setTarget(item.targetCents?String(item.targetCents/100):'');setTab(isReminder?'reminders':item.type==='goal'?'goals':item.type==='habit'?'habits':'calendar');return true;
 };
 const openForm=(requested)=>{if(!draftActive){setFormExtras({options:false,notes:false,list:false,type:false});const classic=requested==='reminder';setReminderForm(classic);setKind(classic?'task':requested||'task');setDate(classic?(localClock()<'09:00'?today:shiftDay(today,1)):day);if(classic){setTime('09:00');setRemind(true);}setError('');setDraftActive(true);}setShowForm(true);};
 const openImportant=()=>openForm('countdown');
 const closeForm=()=>{if(!pendingActionRef.current)setShowForm(false);};
 const newCheckEntry=text=>({id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,14),text,done:false});
 const appendCheck=()=>{const text=checkText.trim();if(!text)return;if(checklist.length>=MAX_TASK_CHECKLIST){setError('Máximo 20 elementos en la lista.');return;}setChecklist(old=>[...old,newCheckEntry(text)]);setCheckText('');};
 const add=e=>{e.preventDefault();run(async()=>{
   const clean=title.trim();if(!clean||!validPlannerDay(date)||(!editing&&items.length>=300))throw Error('Ingresá un título y una fecha; máximo 300 elementos.');
   if(reminderForm&&!validPlannerTime(time))throw Error('Elegí una hora válida para el recordatorio.');
   const item={type:kind,title:clean,date};
   const original=editing?items.find(i=>i.id===editing):null;
   const detail=notes.trim();if(detail.length>2000)throw Error('Las notas admiten hasta 2000 caracteres.');
   if(detail||typeof original?.notes==='string')item.notes=detail;
   if(kind==='task'){
     const entries=checkText.trim()?[...checklist,newCheckEntry(checkText.trim())]:checklist;
     if(entries.length||Array.isArray(original?.checklist))item.checklist=normalizeTaskChecklist(entries);
   }else if(checklist.length||checkText.trim())throw Error('Las listas se guardan en tareas individuales. Cambiá el tipo o quitá los elementos.');
   if(kind==='task'&&!editing)item.done=false;
   if(['task','recurringTask','event','countdown','habit'].includes(kind)){if(time||editing)item.time=time;if(remind||editing||reminderForm)item.remind=reminderForm?true:remind;}
   if(kind==='habit'||kind==='recurringTask'){if(!scheduled.length)throw Error('Elegí al menos un día.');item.weekdays=scheduled;}
   if(kind==='goal'){const cents=parseCents(target);if(!cents)throw Error('Ingresá un objetivo válido.');if(goalMode==='monthlyFlow'&&(original?.savedCents>0||original?.ledger?.length))throw Error('Revertí los aportes antes de cambiar a seguimiento automático.');Object.assign(item,editing?{targetCents:cents,...(goalMode==='monthlyFlow'||original?.goalMode?{goalMode}: {})}:{currency,targetCents:cents,savedCents:0,...(goalMode==='monthlyFlow'?{goalMode}: {})});}
   if(editing){delete item.type;await updatePlannerItem(uid,editing,item,original?.type);}else await createPlannerItem(uid,item);resetForm();
 },'save');};
 const formTitle=reminderForm?(editing?'Editar recordatorio':'Nuevo recordatorio'):editing?'Editar '+kinds[kind].toLowerCase():creationLabels[kind];
 const pageTitle=tab==='journal'?'Mi diario':tab==='today'?(firstName?'Hola, '+firstName:'Tu día'):tabs.find(([id])=>id===tab)?.[1]||'Tu día';
 const createDisabled=!ready||(tab!=='reminders'&&!daysReady)||busy;
 const creationActions=[
  {key:'task',label:'Nueva tarea',description:'Algo por hacer',Icon:FaListUl},
  {key:'recurringTask',label:'Nueva tarea recurrente',description:'Algo que se repite',Icon:FiRepeat},
  {key:'event',label:'Nuevo evento',description:'Una actividad programada',Icon:FaCalendarAlt},
  {key:'reminder',label:'Nuevo recordatorio',description:'Un aviso programado',Icon:FaRegBell},
  {key:'countdown',label:'Nueva fecha importante',description:'Una fecha especial',Icon:FaStar},
  {key:'habit',label:'Nuevo hábito',description:'Una rutina a seguir',Icon:FaCheckCircle},
  {key:'goal',label:'Nueva meta',description:'Un objetivo de ahorro',Icon:FaPiggyBank},
 ];
 const preferred=tab==='habits'?'habit':tab==='goals'?'goal':tab==='reminders'?'reminder':'task';
 const quickActions=draftActive?[{label:'Continuar borrador',description:'Retomá lo que estabas creando',onClick:()=>openForm(),disabled:busy}]:[...creationActions.filter(a=>a.key===preferred),...creationActions.filter(a=>a.key!==preferred)].map(a=>({...a,onClick:()=>openForm(a.key),disabled:createDisabled}));
 const record=days[day]||{},priorities=activePriorityIds(items,day,{...record,priorities:priorityQueue.current.project(day,record)});
 const allActivities=priorityItemsForDay(items,day,days),activeIds=allActivities.map(item=>item.id);
 const otherPriorities=allActivities.filter(item=>item.type!=='habit'&&priorities.includes(item.id));
 const priorityOp=priorityOps[day],priorityPending=priorityOp?.status==='saving';
 const changePriority=item=>{if(daysReady)priorityQueue.current.toggle(day,item.id,activeIds,record);};
 const priorityIsPending=id=>priorityOp?.pendingIds?.includes(id)||false;
 const priorityStatusInHabits=items.some(i=>i.id===priorityOp?.id&&i.type==='habit');
 const visible=items.filter(i=>matchesPlannerSearch(i,query));
 const due=plannerFinancialDue(finance,day);
 const tasks=tasksForDay(visible,day,days);
 const reminders=tasks.filter(i=>recordType(i)==='reminder');
 const ordinaryTasks=tasks.filter(i=>recordType(i)!=='reminder');
 const events=visible.filter(i=>['event','countdown'].includes(i.type)&&i.date===day).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
 const habits=visible.filter(i=>i.type==='habit');
 // Only an aggregate enum of the unfiltered, already-loaded scheduled habits reaches Nuby.
 const habitSnapshot=nubyHabitSnapshot(today,items.filter(i=>i.type==='habit'&&habitScheduled(i,today)).map(i=>i.id),days[today]?.habitIds||[],ready&&daysReady&&daysScope===start+':'+end&&today>=start&&today<=end);
 const counts=visible.filter(i=>i.type==='countdown').sort((a,b)=>Number(a.date<today)-Number(b.date<today)||(a.date<today?b.date.localeCompare(a.date):a.date.localeCompare(b.date)));
 const ordinaryEvents=events.filter(i=>i.type==='event'),importantEvents=events.filter(i=>i.type==='countdown');
 const goals=visible.filter(i=>i.type==='goal');
 const upcomingCounts=counts.filter(i=>i.date>=today),pastCounts=counts.filter(i=>i.date<today);
 const deleteControl=item=><span className="inline-flex max-w-full flex-wrap items-center gap-1"><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES} disabled={busy} onClick={()=>editItem(item)}>Editar</button><button type="button" className="min-h-[44px] rounded-xl px-2 text-sm font-semibold text-red-600 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-300 dark:hover:bg-red-950/30" disabled={busy} onClick={()=>{if(confirmDelete===item.id){run(async()=>{await deletePlannerItem(uid,item.id,item.type==='task'?item.date:null);setConfirmDelete('');if(editing===item.id)resetForm();});}else setConfirmDelete(item.id);}}>{confirmDelete===item.id?'Confirmar eliminar':'Eliminar'}</button></span>;
 const details=item=>{
   const entries=Array.isArray(item.checklist)?item.checklist:[];
   if(!item.notes&&!entries.length)return null;
   const completed=entries.filter(entry=>entry.done).length;
   return <details className={COLLAPSIBLE_SURFACE_STYLES.nested+' w-full basis-full'}><summary className="flex min-h-[44px] cursor-pointer items-center gap-2 px-3 text-sm font-semibold text-violet-700 dark:text-violet-300">{entries.length?'Lista · '+completed+'/'+entries.length:'Ver notas'}</summary><div className="min-w-0 space-y-2 border-t border-slate-200 px-3 pb-3 pt-2 dark:border-slate-700">{item.notes&&<p className="whitespace-pre-wrap break-words text-sm text-slate-700 dark:text-slate-200">{item.notes}</p>}{entries.map(entry=><label key={entry.id} className="flex min-h-11 min-w-0 items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 shrink-0 accent-emerald-600" checked={entry.done} disabled={busy} onChange={e=>run(()=>setTaskChecklistEntry(uid,item.id,entry.id,e.target.checked))}/><span className={'min-w-0 break-words '+(entry.done?'line-through text-slate-500 dark:text-slate-400':'')}>{entry.text}</span></label>)}</div></details>;
 };
 const importantControl=item=><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES} aria-pressed={item.type==='countdown'} disabled={busy} onClick={()=>run(()=>updatePlannerItem(uid,item.id,{type:item.type==='countdown'?'event':'countdown'},item.type))}><FiFlag aria-hidden="true"/>{item.type==='countdown'?'Volver a evento':'Marcar importante'}</button>;
 const priorityStatus=<> {priorityPending&&<p role="status" className="mt-2 text-xs text-slate-500 dark:text-slate-300">{priorityOp.slow?'Prioridades pendientes de sincronización. Podés seguir editando.':'Guardando prioridad…'}</p>}
 {priorityOp?.error&&<p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-300">{priorityOp.error}</p>}
 {priorityOp?.status==='saved'&&<p role="status" className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">{priorityOp.desired?'Prioridad guardada.':'Prioridad quitada.'}</p>}</>;
 // Keep actions on their own row even in narrow desktop columns; they must never squeeze the date title.
 const renderDates=list=>list.map(i=><div key={i.id} className="grid min-w-0 grid-cols-1 gap-2 border-b border-slate-200 py-3 last:border-b-0 dark:border-slate-700"><div className="flex min-w-0 items-start gap-3"><div className="flex w-12 shrink-0 flex-col items-center rounded-lg bg-slate-100 py-1.5 dark:bg-slate-900"><span className="text-lg font-bold text-violet-700 dark:text-violet-300">{Number(i.date.slice(-2))}</span><span className="text-xs uppercase">{dateFromDay(i.date).toLocaleDateString('es-AR',{month:'short'})}</span></div><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold leading-snug">{i.title}</p><p className="mt-1 break-words text-xs">{dayDistance(today,i.date)===0?'Hoy':dayDistance(today,i.date)===1?'Mañana':dayDistance(today,i.date)>1?'En '+dayDistance(today,i.date)+' días':'Fecha pasada'} · <time dateTime={i.date}>{dateFromDay(i.date).toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'})}</time></p></div></div><div className="flex min-w-0 max-w-full flex-wrap items-center gap-1">{i.date===day&&priorityControl(i,true)}{importantControl(i)}{deleteControl(i)}</div>{details(i)}</div>);
 const priorityControl=(item,named=false,compact=false)=><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' relative min-w-11 justify-center touch-manipulation'+(compact?' h-11 w-11 shrink-0 px-0':'')} title={priorityIsPending(item.id)?'Cambio pendiente de sincronización':!priorities.includes(item.id)&&priorities.length>=3?'Máximo de tres prioridades por día':priorities.includes(item.id)?'Quitar prioridad':'Marcar como prioridad'} aria-label={(priorities.includes(item.id)?'Quitar prioridad':'Priorizar')+(named?' actividad: '+item.title:'')} aria-pressed={priorities.includes(item.id)} aria-busy={priorityIsPending(item.id)} disabled={!daysReady||(!priorities.includes(item.id)&&priorities.length>=3)} onClick={()=>changePriority(item)}>{priorities.includes(item.id)?<FaStar className="text-amber-600 dark:text-amber-400" aria-hidden="true"/>:<FiStar aria-hidden="true"/>}{!compact&&<span>{priorities.includes(item.id)?'Quitar prioridad':'Priorizar'}</span>}{priorityIsPending(item.id)&&<span aria-hidden="true" className="absolute right-1 top-1 h-2 w-2 rounded-full bg-violet-500 motion-safe:animate-pulse"/>}</button>;
 const taskRow=item=><div key={item.id} className="grid min-w-0 grid-cols-1 gap-2 border-b border-slate-200 py-2 last:border-b-0 dark:border-slate-700">
 <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-sm"><input type="checkbox" className="h-4 w-4 shrink-0 accent-emerald-600" checked={item.done} disabled={busy||(item.type==='recurringTask'&&day>today)} onChange={()=>run(()=>item.type==='recurringTask'?toggleRecurringTask(uid,day,item.id):updatePlannerItem(uid,item.id,{done:!item.done}))}/><span className="min-w-0"><span className={'block break-words font-semibold '+(item.done?'line-through text-slate-500 dark:text-slate-400':'')}>{item.title}</span><RecordMeta type={recordType(item)} time={item.time} remind={item.remind}/></span></label>
 <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1">{priorityControl(item)}{deleteControl(item)}</div>{details(item)}</div>;
 const eventRow=item=><div key={item.id} className="grid min-w-0 grid-cols-1 gap-2 border-b border-slate-200 py-2 last:border-b-0 dark:border-slate-700"><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{item.title}</p><RecordMeta type={item.type} time={item.time} remind={item.remind}/></div><div className="flex min-w-0 max-w-full flex-wrap items-center gap-1">{priorityControl(item,true)}{importantControl(item)}{deleteControl(item)}</div>{details(item)}</div>;
 const group=(label,values,render)=>(values.length>0&&<section key={label} aria-label={label} className="min-w-0 pt-2"><h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400">{label} · {values.length}</h3>{values.map(render)}</section>);
 const activitySummary=[calendarQuantity(ordinaryTasks.length,'tarea','tareas'),calendarQuantity(ordinaryEvents.length,'evento','eventos'),calendarQuantity(reminders.length,'recordatorio','recordatorios'),calendarQuantity(importantEvents.length,'fecha importante','fechas importantes'),calendarQuantity(due.length,'vencimiento','vencimientos')].filter(Boolean).join(' · ')||'Sin actividades';
 const taskList=<CollapsibleSection {...sectionProps('tasks',FaListUl,'Tareas y eventos',activitySummary)}>
 {!choosingPriorities&&!priorityStatusInHabits&&priorityStatus}
 {!tasks.length&&!events.length&&!due.length&&<p className={muted}>{query?'No hay actividades que coincidan con tu búsqueda.':'No hay tareas ni eventos para este día.'}</p>}
 {group('Tareas',ordinaryTasks,taskRow)}
 {group('Eventos',ordinaryEvents,eventRow)}
 {group('Recordatorios',reminders,taskRow)}
 {group('Fechas importantes',importantEvents,eventRow)}
 {financeError&&<p className="text-xs text-amber-600">No se pudieron cargar los vencimientos financieros.</p>}
 {group('Vencimientos',due,item=><div key={item.id} className="border-b border-slate-200 py-2 last:border-b-0 dark:border-slate-700"><Link className="break-words text-sm font-semibold text-purple-700 dark:text-purple-300" to="/transacciones" state={{transactionId:item.sourceId||item.id,openEditor:true}}>{item.title||'Vencimiento'}</Link><RecordMeta type="due"/><p className="text-xs text-slate-500 dark:text-slate-400">Solo lectura</p></div>)}</CollapsibleSection>;
 return <main id="personal-planner" className="relative min-h-screen max-w-full bg-slate-50 px-3 pt-5 pb-24 font-sans text-slate-900 dark:bg-gray-900 dark:text-slate-100 sm:px-5 lg:px-8">
 <div className="mx-auto w-full max-w-7xl">
 <header className="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-3 px-1">
   <div className="min-w-0 flex-1">
     {!['journal','ideas','reminders'].includes(tab)&&<time dateTime={today} className="block text-xs font-medium capitalize text-slate-500 dark:text-slate-400">{dateFromDay(today).toLocaleDateString('es-AR',{weekday:'long',day:'numeric',month:'long'})}</time>}
     <h1 className="mt-1 break-words text-2xl font-extrabold leading-tight sm:text-3xl">{pageTitle}</h1>
   </div>

 </header>
 <div className="space-y-4 sm:space-y-5">
 {tab==='today'&&<PlannerDailyQuote uid={uid} className={COLLAPSIBLE_SURFACE_STYLES.root+' px-4 py-3 sm:px-5'}/>}

 <PlannerNavigation destinations={tabs} active={tab} onSelect={id=>{setChoosingPriorities(false);setTab(id);if(id==='today')selectDay(today);}}/>
 {['ideas','reminders'].includes(tab)?null:tab==='journal'?<JournalDates day={day} today={today} onSelect={selectDay} surface={surface}/>:<section aria-label="Filtros de agenda" className="flex min-w-0 flex-wrap items-center gap-2">
 <input aria-label="Buscar en tu agenda" type="search" className={field+' flex-1'} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar…"/>
 {tab!=='today'&&tab!=='goals'&&<div className="flex min-w-0 flex-wrap items-center gap-2"><input aria-label="Fecha seleccionada" type="date" className={field+' w-auto flex-1'} value={day} onChange={e=>selectDay(e.target.value)}/><button type="button" className={secondary} onClick={()=>selectDay(today)}>Hoy</button></div>}
 </section>}
 {!['journal','ideas','reminders'].includes(tab)&&query&&<section className={surface}><h2 className="font-bold">Resultados · {visible.length}</h2>{visible.slice(0,30).map(item=><button key={item.id} type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' w-full break-words text-left'} onClick={()=>{if(editItem(item)){setQuery('');selectDay(item.date);setDate(item.date);}}}>{item.title} · {kinds[item.type]} · {item.date}</button>)}</section>}
 {error&&<p role="alert" className="rounded-lg border border-red-300 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}

 {(ideasVisited||tab==='ideas')&&<div hidden={tab!=='ideas'}><PlannerIdeas uid={uid} surface={surface} field={field} primary={primary}/></div>}
 {['habits','goals','reminders'].includes(tab)&&priorityStatus}
 {tab==='reminders'&&ready&&<PlannerReminders items={items} today={today} surface={surface} busy={busy} onToggle={item=>run(()=>updatePlannerItem(uid,item.id,{done:!item.done},'task'))} actions={item=><div className="flex w-full min-w-0 flex-wrap gap-1">{activeIds.includes(item.id)&&priorityControl(item,true)}{deleteControl(item)}</div>} details={details}/>}
 {tab==='ideas'||(tab==='reminders'&&ready)?null:!ready||!daysReady?<PageDataSkeleton variant="organization"/>:<>
 {tab==='today'&&<div className="grid min-w-0 items-start gap-5 lg:grid-cols-3">
 <div className="min-w-0 space-y-5 lg:col-span-2">
 <CollapsibleSection {...sectionProps("priorities",FaCheckCircle,day===today?"Prioridades de hoy":"Prioridades del día",`${priorities.length} de 3 actividades priorizadas`)}>
 {allActivities.length>0&&<div className="flex gap-1.5" aria-hidden="true">{[0,1,2].map(index=><span key={index} className={'h-1.5 flex-1 rounded-full '+(index<priorities.length?'bg-violet-600 dark:bg-violet-400':'bg-slate-200 dark:bg-slate-700')}/>)}</div>}
 {!priorities.length&&allActivities.length>0&&<p className={muted+' mt-3'}>Elegí hasta 3 actividades del día para enfocarte.</p>}
 {priorities.map(id=>allActivities.find(i=>i.id===id)).filter(Boolean).map(i=><p className="mt-2 flex min-w-0 items-center gap-2 break-words text-sm" key={i.id}>{i.done?<FaCheck className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true"/>:<FaStar className="shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true"/>}<span className="min-w-0 break-words">{i.title}<RecordMeta type={recordType(i)} time={i.time}/></span></p>)}
 {allActivities.length?<button type="button" className={secondary+' mt-3'} aria-expanded={choosingPriorities} aria-controls="planner-priority-picker" onClick={()=>setChoosingPriorities(v=>!v)}><FiStar aria-hidden="true"/> {choosingPriorities?'Cerrar selección':priorities.length?'Editar prioridades':'Elegir prioridades'}</button>:<><p className={muted+' mt-2'}>Todavía no tenés actividades para este día.</p><button type="button" className={secondary+' mt-2'} disabled={createDisabled} onClick={()=>openForm('task')}>Crear tarea</button></>}
 {choosingPriorities&&<div id="planner-priority-picker" className="mt-3 space-y-1 border-t border-slate-200 pt-2 dark:border-slate-700">{priorityStatus}{allActivities.map(item=>{const selected=priorities.includes(item.id);return <button key={item.id} type="button" aria-label={(selected?'Quitar prioridad: ':'Priorizar: ')+item.title} aria-pressed={selected} aria-busy={priorityIsPending(item.id)} disabled={!daysReady||(!selected&&priorities.length>=3)} onClick={()=>changePriority(item)} className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 dark:hover:bg-slate-700">{selected?<FaStar className="shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true"/>:<FiStar className="shrink-0" aria-hidden="true"/>}<span className="min-w-0 flex-1 break-words">{item.title}<RecordMeta type={recordType(item)} time={item.time}/></span>{selected&&<FaCheck className="shrink-0" aria-hidden="true"/>}</button>;})}{priorities.length>=3&&<p className={muted}>Máximo de 3 prioridades. Quitá una para elegir otra.</p>}</div>}
 </CollapsibleSection>
 {taskList}</div>
 <div className="min-w-0 space-y-5">
 <CollapsibleSection {...sectionProps("important",FaCalendarAlt,"Fechas importantes",`${upcomingCounts.length} próximas`)}><p className={muted}>Fechas especiales con cuenta regresiva.</p>{!upcomingCounts.length&&<p className={muted+' mt-2'}>No hay fechas próximas.</p>}{renderDates(upcomingCounts)}<button type="button" className={secondary+' mt-3'} disabled={busy} onClick={openImportant}><FaCalendarAlt aria-hidden="true"/> Agregar fecha importante</button>{pastCounts.length>0&&<div className="mt-3 border-t border-slate-200 pt-2 dark:border-slate-700"><button type="button" aria-expanded={showPastDates} className={FINANCIAL_RECORD_DISCLOSURE_STYLES} onClick={()=>setShowPastDates(v=>!v)}>{showPastDates?'Ocultar historial':'Ver historial'} ({pastCounts.length})</button>{showPastDates&&renderDates(pastCounts)}</div>}</CollapsibleSection>
 <CollapsibleSection {...sectionProps("habits",FaBook,"Hábitos de hoy",`${habits.filter(i=>habitScheduled(i,today)&&(days[today]?.habitIds||[]).includes(i.id)).length}/${habits.filter(i=>habitScheduled(i,today)).length} completados`)}><HabitEvolution key={uid} uid={uid} habits={habits} habitSnapshot={habitSnapshot} revision={evolutionRevision} onPreferences={habitId=>navigate('/preferencias?habitChallenge='+encodeURIComponent(habitId)+'#habit-challenge-preferences')}/>{!choosingPriorities&&priorityStatusInHabits&&priorityStatus}{day===today&&priorities.length>=3&&<div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"><p className="text-sm font-medium">3 de 3 prioridades del día</p><p className={muted}>El límite se comparte entre hábitos, tareas, fechas y metas. Quitá una para elegir otra.</p>{otherPriorities.length>0&&<div className="space-y-1"><p className={muted}>También ocupan un lugar:</p>{otherPriorities.map(item=><div key={item.id} className="flex min-w-0 items-center gap-2"><span className="min-w-0 flex-1 break-words text-sm">{item.title}<RecordMeta type={recordType(item)} time={item.time}/></span><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' min-h-11 shrink-0'} aria-label={'Liberar prioridad: '+item.title} aria-busy={priorityIsPending(item.id)} disabled={!daysReady} onClick={()=>changePriority(item)}><FaStar className="text-amber-600 dark:text-amber-400" aria-hidden="true"/> Quitar</button></div>)}</div>}</div>}{!habits.some(i=>habitScheduled(i,today))&&<p className={muted}>No hay hábitos programados para hoy.</p>}{habits.filter(i=>habitScheduled(i,today)).map(i=>{const done=(days[today]?.habitIds||[]).includes(i.id);return <div key={i.id} data-nuby-target="habit" data-nuby-done={done} className="grid min-w-0 grid-cols-[minmax(0,1fr)_44px_64px] items-center gap-1 border-b border-slate-200 py-1 last:border-b-0 dark:border-slate-700"><label className="flex min-h-11 min-w-0 items-center gap-2 py-2 text-sm"><input type="checkbox" className="h-4 w-4 shrink-0 accent-violet-600" checked={done} disabled={busy||day!==today} onChange={()=>completeHabit(i,today,done)}/><span className="min-w-0 break-words">{i.title}</span></label><div className="min-w-0">{day===today&&priorityControl(i,true,true)}</div><div className="min-w-0">{done&&<button type="button" className="flex min-h-11 w-16 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1 text-xs font-medium text-violet-700 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-200 dark:hover:bg-slate-900/70" aria-label={'Desafío de '+i.title} onClick={()=>setChallenge({item:i,day:today,completed:true})}><FaTrophy className="h-4 w-4" aria-hidden="true"/> Desafío</button>}</div></div>;})}{day!==today&&<button className={secondary} onClick={()=>selectDay(today)}>Volver a hoy</button>}</CollapsibleSection>
 </div></div>}
 {tab==='calendar'&&<div className="grid min-w-0 items-start gap-5 lg:grid-cols-2"><section className={surface}><div className="flex items-center justify-between"><button type="button" className={secondary+' w-11 shrink-0'} aria-label="Mes anterior" onClick={()=>changeMonth(-1)}><FaChevronLeft aria-hidden="true"/></button><h2 className={heading+' capitalize'}>{dateFromDay(month+'-01').toLocaleDateString('es-AR',{month:'long',year:'numeric'})}</h2><button type="button" className={secondary+' w-11 shrink-0'} aria-label="Mes siguiente" onClick={()=>changeMonth(1)}><FaChevronRight aria-hidden="true"/></button></div>
 <div className="mt-3 grid grid-cols-7 gap-1">{weekdays.map(w=><span key={w} className="text-center text-xs">{w}</span>)}{Array.from({length:(dateFromDay(calendar[0]).getDay()+6)%7},(_,i)=><span key={'empty'+i}/>)}{calendar.map(d=><CalendarDay key={d} date={d} selected={d===day} today={today} items={visible} finance={finance} onSelect={selectDay}/>)}</div><CalendarLegend/></section>{taskList}</div>}
 {tab==='habits'&&<section className={surface}><HabitEvolution key={uid} uid={uid} habits={habits} habitSnapshot={habitSnapshot} revision={evolutionRevision} onPreferences={habitId=>navigate('/preferencias?habitChallenge='+encodeURIComponent(habitId)+'#habit-challenge-preferences')} initialHistoryOpen={showEvolutionHistory}/><div className="flex flex-wrap items-center justify-between gap-2"><h2 className={heading}>Seguimiento de hábitos</h2><Link to="/preferencias#habit-challenge-preferences" className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-violet-700 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-300"><FiSettings aria-hidden="true"/> Preferencias</Link><InfoTooltip compact label="Cómo se calcula el progreso" content="Los porcentajes cuentan solo días programados hasta hoy." placement="bottom" isInteractive={false}/></div>
 {!habits.length&&<p className="mt-3 text-sm">Creá tu primer hábito.</p>}{habits.map(i=>{const stats=habitStats(i,calendar,days,today);return <div key={i.id} data-nuby-target="habit" data-nuby-done={(days[today]?.habitIds||[]).includes(i.id)} className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-700"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="w-full min-w-0 break-words">{i.title}</strong><div className="flex w-full min-w-0 flex-wrap gap-1">{activeIds.includes(i.id)&&priorityControl(i,true)}{deleteControl(i)}</div></div><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' min-h-11'} aria-label={'Desafíos de '+i.title} onClick={()=>setChallenge({item:i,day:today,completed:(days[today]?.habitIds||[]).includes(i.id)})}><FaTrophy aria-hidden="true"/> Desafío</button><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES+' min-h-11 ml-2'} aria-label={'Historial de '+i.title} onClick={()=>setChallengeHistory(i)}><FiClock aria-hidden="true"/> Historial</button>{details(i)}<div className="my-2 grid grid-cols-7 gap-1">{week.map((d,j)=>{const active=habitScheduled(i,d)&&d<=today,done=(days[d]?.habitIds||[]).includes(i.id);return <button key={d} type="button" disabled={!active||busy} aria-label={i.title+' '+d} aria-pressed={done} onClick={()=>completeHabit(i,d,done)} className={dayControl+' '+(done?'bg-emerald-600 text-white':availableDay)}>{weekdays[j]}{done?<FaCheck aria-hidden="true"/>:<FaRegCircle aria-hidden="true"/>}</button>;})}</div><p className="text-xs">{habitStats(i,week,days,today).done}/{habitStats(i,week,days,today).scheduled} esta semana · {stats.done}/{stats.scheduled} este mes · {stats.percent}%</p><progress className="w-full accent-violet-600" value={stats.percent} max={100}/><div className="grid grid-cols-7 gap-1 mt-2">{calendar.map(d=><span key={d} title={d} className={'rounded p-1 text-center text-xs '+((days[d]?.habitIds||[]).includes(i.id)?'bg-emerald-600 text-white':habitScheduled(i,d)&&d<=today?'border border-slate-400':'opacity-30')}>{Number(d.slice(-2))}</span>)}</div></div>;})}</section>}
 {tab==='journal'&&<JournalPinGate key={uid+':'+day} uid={uid} surface={surface} field={field} primary={primary}><PlannerJournal journal={journal} day={day} days={days} onSelect={selectDay} surface={surface} field={field} primary={primary}/></JournalPinGate>}
 {tab==='goals'&&<section className={surface}><div className="flex items-center justify-between gap-2"><h2 className={heading}>Metas de ahorro</h2><InfoTooltip compact label="Cómo funcionan los aportes" content="Las metas mensuales usan el flujo registrado del mes. Los aportes manuales son independientes. Ninguna meta modifica saldos ni crea transacciones." placement="bottom" isInteractive={false}/></div><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><Link to="/transacciones" className={secondary}>Ver transacciones</Link><button type="button" className={secondary} onClick={()=>setHideGoalValues(v=>!v)}>{hideGoalValues?'Mostrar importes':'Ocultar importes'}</button></div>{!goals.length&&<p className={muted}>Creá una meta mensual o registrá aportes para un objetivo.</p>}
 {goals.map(i=>{const progress=savingsGoalProgress(i,goalFlow,today);const automatic=progress.automatic;const amount=progress.currentCents;const visibleAmount=hideGoalValues?'••••••':amount===null?(automatic&&goalFlowStatus==='loading'&&!progress.expired?'Cargando…':'Sin datos'):goalMoney(amount,i.currency);return <article key={i.id} className={COLLAPSIBLE_SURFACE_STYLES.nested+' mt-3 min-w-0 space-y-3 p-3 sm:p-4'}><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><p className="break-words text-sm font-bold">{i.title}</p><p className={muted}>{automatic?'Automática · '+dateFromDay(today).toLocaleDateString('es-AR',{month:'long',year:'numeric'}):'Aportes manuales'}</p></div><div className="flex w-full min-w-0 flex-wrap gap-1">{activeIds.includes(i.id)&&priorityControl(i,true)}{deleteControl(i)}</div></div>
 <div><p className="break-words text-2xl font-extrabold tabular-nums">{visibleAmount}</p><p className={muted}>de {hideGoalValues?'••••••':currencyText(i.targetCents,i.currency)}{automatic?' por mes':''}</p></div>
 {(!hideGoalValues&&progress.percent!==null)&&<><div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" role="progressbar" aria-label={'Progreso de '+i.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,progress.percent)} aria-valuetext={progress.percent+' por ciento'}><div className="h-full rounded-full bg-violet-600 dark:bg-violet-400" style={{width:Math.min(100,progress.percent)+'%'}}/></div><div className="flex flex-wrap justify-between gap-2 text-xs"><span>{progress.percent}%</span><span>{progress.remainingCents===0?'Meta alcanzada':'Faltan '+goalMoney(progress.remainingCents,i.currency)}</span></div></>}
 {automatic?<div className="space-y-2"><p className={muted}>{progress.expired?'Meta finalizada.':hideGoalValues?'Importes ocultos.':goalFlowStatus==='loading'?'Consultando movimientos…':goalFlowStatus==='error'?'No se pudo consultar Transacciones.':amount===null?'Sin movimientos suficientes o con datos incompletos.':'Flujo registrado hasta hoy · no es saldo bancario.'}</p><div className="flex flex-wrap gap-2"><Link className={secondary} to="/transacciones">Ver movimientos</Link>{!progress.expired&&!hideGoalValues&&<button type="button" className={secondary} disabled={goalFlowStatus==='loading'} onClick={()=>setFlowRefresh(v=>v+1)}>Actualizar</button>}</div></div>:!hideGoalValues&&<><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();run(async()=>{const cents=parseCents(contributions[i.id]||'');if(!cents)throw Error('Ingresá un aporte válido.');await addGoalContribution(uid,i.id,cents);setContributions(old=>({...old,[i.id]:''}));});}}><input className={field+' sm:w-auto'} aria-label={'Aporte a '+i.title} inputMode="decimal" placeholder="Monto del aporte" value={contributions[i.id]||''} onChange={e=>setContributions(old=>({...old,[i.id]:e.target.value}))}/><button className={primary} disabled={busy}>Registrar aporte</button></form>{(i.ledger||[]).length>0&&<details className="mt-3 space-y-2"><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Historial de aportes ({i.ledger.length})</summary>{[...i.ledger].reverse().map(entry=><div key={entry.id} className="flex items-center justify-between gap-2 text-sm"><span>{entry.date} · {currencyText(entry.cents,i.currency)}</span><button type="button" disabled={busy} className="min-h-11 rounded-xl px-2 text-sm font-semibold text-red-600 dark:text-red-300" onClick={()=>{if(confirmUndo!==entry.id){setConfirmUndo(entry.id);return;}run(async()=>{await undoGoalContribution(uid,i.id,entry.id);setConfirmUndo('');});}}>{confirmUndo===entry.id?'Confirmar reversión':'Revertir'}</button></div>)}</details>}</>}
 <p className={muted}>{automatic?'Vigente hasta':'Fecha objetivo'} · {i.date.split('-').reverse().join('/')}</p>{details(i)}</article>;})}</section>}
 </>}
 </div>
 </div>
 {challengeHistory&&<HabitChallengeHistory key={challengeHistory.id} uid={uid} habit={challengeHistory} onClose={()=>setChallengeHistory(null)} secondary={secondary}/>}
 {challenge&&<HabitChallenge key={challenge.item.id+':'+challenge.day} uid={uid} habit={challenge.item} habits={habits} day={challenge.day} completed={challenge.completed} onClose={()=>setChallenge(null)} onPreferences={()=>{setChallenge(null);navigate('/preferencias?habitChallenge='+encodeURIComponent(challenge.item.id)+'#habit-challenge-preferences');}} onReward={()=>setEvolutionRevision(n=>n+1)} onViewProgress={()=>{setChallenge(null);setShowEvolutionHistory(true);setTab('habits');setEvolutionRevision(n=>n+1);}} field={field} primary={primary} secondary={secondary}/>}
 {(!['journal','ideas'].includes(tab)||draftActive)&&ready&&<FloatingMenu actions={quickActions} isModalOpen={showForm||!!challenge}/>}
 <GenericModal show={showForm} closeModal={closeForm} closeDisabled={busy} dialogLabel={formTitle} component={<div className="pb-2 text-slate-900 dark:text-white">
 <CollapsibleHeading title={formTitle} />
 {error&&<p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
  <form onSubmit={add}>
  <fieldset disabled={saving} className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
 <label className="min-w-0 space-y-1 text-sm font-semibold">Título<input required maxLength={120} className={field} value={title} onChange={e=>setTitle(e.target.value)}/></label>
 <label className="min-w-0 space-y-1 text-sm font-semibold">{(kind==='habit'||kind==='recurringTask')?'Fecha de inicio':kind==='goal'?(goalMode==='monthlyFlow'?'Vigente hasta':'Fecha objetivo'):'Fecha'}<input required type="date" className={field} value={date} onChange={e=>setDate(e.target.value)}/></label>
 {['task','recurringTask','event','countdown','habit'].includes(kind)&&<><label className="min-w-0 space-y-1 text-sm font-semibold">{reminderForm?'Hora del aviso':'Hora (opcional)'}<input required={reminderForm} type="time" className={field} value={time} onChange={e=>setTime(e.target.value)}/></label>{reminderForm?<div className="flex min-h-11 items-center gap-2 text-sm text-slate-600 dark:text-slate-300 sm:col-span-2"><FaRegBell aria-hidden="true"/> Aviso activado <InfoTooltip compact label="Cuándo se envía el recordatorio" content="Aparece en la campanita el día anterior y el mismo día. El push depende de la configuración del dispositivo y del despacho del servidor; puede demorarse." placement="top" isInteractive={false}/></div>:<div className="flex items-center gap-2 sm:col-span-2"><label className="flex min-h-11 flex-1 items-center gap-2 text-sm"><input type="checkbox" checked={remind} onChange={e=>setRemind(e.target.checked)}/>Activar aviso</label><InfoTooltip compact label="Cuándo se envía el recordatorio" content={kind==='habit'?'Aviso en LTC los días programados, a partir de la hora elegida.':'Aviso en LTC el día anterior y el mismo día.'} placement="top" isInteractive={false}/></div>}</>}
 {(kind==='habit'||kind==='recurringTask')&&<fieldset className="min-w-0 sm:col-span-2"><legend className="min-w-0 space-y-1 text-sm font-semibold">Días programados</legend>{editing&&<InfoTooltip compact label="Editar programación" content="Cambiar los días recalcula el calendario sin borrar las marcas anteriores." placement="top" isInteractive={false}/>}<div className="flex flex-wrap gap-2">{weekdays.map((label,i)=><button key={label} type="button" aria-pressed={scheduled.includes(i+1)} className={dayControl+' min-w-11 '+(scheduled.includes(i+1)?selectedDay:availableDay)} onClick={()=>setScheduled(old=>old.includes(i+1)?old.filter(v=>v!==i+1):[...old,i+1])}>{label}</button>)}</div></fieldset>}
 {kind==='goal'&&<><label className="min-w-0 space-y-1 text-sm font-semibold sm:col-span-2">Seguimiento<select className={field} value={goalMode} disabled={!!editing&&items.some(i=>i.id===editing&&(i.savedCents>0||i.ledger?.length))} onChange={e=>setGoalMode(e.target.value)}><option value="manual">Aportes manuales</option><option value="monthlyFlow">Automático desde Transacciones (mensual)</option></select><span className="block text-xs font-normal text-slate-600 dark:text-slate-300">{goalMode==='monthlyFlow'?'Usa el flujo de la moneda elegida desde el inicio del mes. No mueve dinero ni crea aportes.':'Registrá aportes para un objetivo puntual.'}</span></label><label className="min-w-0 space-y-1 text-sm font-semibold">Moneda<select disabled={!!editing} className={field} value={currency} onChange={e=>setCurrency(e.target.value)}><option>ARS</option><option>USD</option></select></label><label className="min-w-0 space-y-1 text-sm font-semibold">Monto objetivo<input required inputMode="decimal" className={field} value={target} onChange={e=>setTarget(e.target.value)}/></label></>}
 <div className="min-w-0 border-t border-slate-200 pt-2 dark:border-slate-700 sm:col-span-2"><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES+" w-full justify-start"} aria-expanded={formExtras.options} aria-controls="planner-form-options" onClick={()=>setFormExtras(v=>({...v,options:!v.options}))}>{formExtras.options?"Ocultar opciones":"Más opciones"}</button><div id="planner-form-options" hidden={!formExtras.options} className="space-y-2">
 <div className="min-w-0 sm:col-span-2"><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES} aria-expanded={formExtras.notes} aria-controls="planner-form-notes" onClick={()=>setFormExtras(v=>({...v,notes:!v.notes}))}>{formExtras.notes?'Ocultar notas':notes.trim()?'Ver notas':'Agregar notas'}</button><div id="planner-form-notes" hidden={!formExtras.notes}><label className="block text-sm font-semibold">Descripción / notas<textarea rows={3} maxLength={2000} className={field+' resize-y'} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Detalles opcionales…"/></label></div></div>
 {kind==='task'&&(!reminderForm||checklist.length>0)&&<div className="min-w-0 sm:col-span-2"><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES} aria-expanded={formExtras.list} aria-controls="planner-form-list" onClick={()=>setFormExtras(v=>({...v,list:!v.list}))}>{formExtras.list?'Ocultar lista':checklist.length?'Ver lista ('+checklist.length+')':'Agregar lista'}</button><div id="planner-form-list" hidden={!formExtras.list}><fieldset className="min-w-0 space-y-2 sm:col-span-2"><legend className="text-sm font-bold">Lista <span className="font-normal text-slate-500 dark:text-slate-400">{checklist.length}/{MAX_TASK_CHECKLIST}</span></legend>{checklist.map((entry,index)=><div key={entry.id} className="flex min-w-0 items-center gap-2"><input className={field+' flex-1'} aria-label={'Elemento '+(index+1)} maxLength={120} value={entry.text} onChange={e=>setChecklist(old=>old.map(value=>value.id===entry.id?{...value,text:e.target.value}:value))}/><button type="button" aria-label={'Quitar elemento '+(index+1)} className={secondary+' shrink-0'} onClick={()=>setChecklist(old=>old.filter(value=>value.id!==entry.id))}>Quitar</button></div>)}{checklist.length<MAX_TASK_CHECKLIST&&<div className="flex min-w-0 gap-2"><input className={field+' flex-1'} aria-label="Nuevo elemento de lista" placeholder="Ej. Leche" maxLength={120} value={checkText} onChange={e=>setCheckText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();appendCheck();}}}/><button type="button" className={secondary+' shrink-0'} disabled={!checkText.trim()} onClick={appendCheck}>Agregar</button></div>}</fieldset></div></div>}
 {!reminderForm&&<div className="sm:col-span-2"><button type="button" className={FINANCIAL_RECORD_DISCLOSURE_STYLES} aria-expanded={formExtras.type} aria-controls="planner-form-type" onClick={()=>setFormExtras(v=>({...v,type:!v.type}))}>{formExtras.type?'Ocultar tipo':'Cambiar tipo'}</button><div id="planner-form-type" hidden={!formExtras.type}><label className="min-w-0 space-y-1 text-sm font-semibold">Tipo<select disabled={!!editing} className={field} value={kind} onChange={e=>{if(e.target.value!=='task'&&(checklist.length||checkText.trim())){setError('Quitá los elementos de la lista antes de cambiar el tipo.');return;}setError('');setKind(e.target.value);}}>{Object.entries(kinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div></div>}
 </div></div>
 <div className="flex flex-wrap justify-end gap-2 sm:col-span-2"><button type="button" disabled={busy} className={secondary} onClick={resetForm}>Descartar borrador</button><button type="submit" className={primary+' disabled:cursor-wait'} disabled={busy} aria-busy={saving}>{saving&&<span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin"/>}{saving?(editing?'Guardando cambios…':reminderForm?'Guardando recordatorio…':'Agregando…'):(editing?'Guardar cambios':reminderForm?'Guardar recordatorio':'Agregar '+kinds[kind].toLowerCase())}</button></div>
 </fieldset>
 <span role="status" className="sr-only">{saving?'Guardando, esperá la confirmación.':''}</span>
 </form>
 </div>}/>
 </main>;
}
export default function PersonalPlanner(){const user=useSelector(s=>s.auth.user);const uid=user?.uid;const firstName=(user?.displayName||user?.providerData?.find(p=>p?.displayName)?.displayName||'').trim().split(/\s+/)[0];return uid?<Planner key={uid} uid={uid} firstName={firstName}/>:null;}


