import React from 'react';
import '@testing-library/jest-dom';
import {act,render,screen,fireEvent,within,waitFor} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import PersonalPlanner from './PersonalPlanner';
import {createPlannerItem,watchPlannerItems,watchPlannerDays,setTaskChecklistEntry,savePlannerJournal,setPlannerPriority,updatePlannerItem,toggleHabit} from '../services/personalPlannerService';
import {queryMonthlyGoalFlow} from '../services/savingsGoalsService';
import {subscribeNotifications} from '../services/notificationService';
import {loadHabitChallengePreference,saveHabitChallengePreference,watchHabitProgress,loadHabitEvolution} from '../services/habitChallengeService';
import {loadJournalPin,verifyJournalPin,createJournalPin} from '../services/journalPinService';
// The planner UI suite isolates remote services; Nuby's own suite exercises its Firebase boundary.
jest.mock('../services/nubyReflectionService',()=>({NUBY_TOPICS:['achievements','goals','learning'],nubyTurns:jest.fn(),requestNubyReflection:jest.fn(),isCurrentNubyOwner:jest.fn(()=>false),watchNubyOwner:jest.fn(()=>()=>{})}));
jest.mock('../services/journalPinService',()=>({loadJournalPin:jest.fn(),verifyJournalPin:jest.fn(),createJournalPin:jest.fn()}));
jest.mock('react-redux',()=>({useSelector:fn=>fn({auth:{user:{uid:'qa'}}})}));
jest.mock('../services/habitChallengeService',()=>({requestHabitChallenge:jest.fn(),watchHabitProgress:jest.fn(),loadHabitEvolution:jest.fn(),loadHabitChallengeHistory:jest.fn(),loadHabitChallengePreference:jest.fn(async()=>({mode:'auto',frequency:'daily'})),saveHabitChallengePreference:jest.fn(async(uid,id,pref)=>pref)}));
jest.mock('../components/PlannerIdeas',()=>()=> <section aria-label="Mis ideas"/>);
jest.mock('../components/PlannerDailyQuote',()=>()=> <section><h2>Frase del día</h2></section>);
jest.mock('../services/savingsGoalsService',()=>({queryMonthlyGoalFlow:jest.fn()}));
jest.mock('../services/notificationService',()=>({subscribeNotifications:jest.fn((uid,next)=>{next([]);return ()=>{};})}));
jest.mock('../services/personalPlannerService',()=>({watchPlannerItems:jest.fn((uid,next)=>{next([]);return ()=>{};}),watchPlannerDays:jest.fn((uid,start,end,next)=>{next({});return ()=>{};}),createPlannerItem:jest.fn(),setTaskChecklistEntry:jest.fn(),savePlannerJournal:jest.fn(),setPlannerPriority:jest.fn(),updatePlannerItem:jest.fn(),toggleHabit:jest.fn()}));
beforeEach(()=>{
 queryMonthlyGoalFlow.mockReset();
 watchHabitProgress.mockImplementation((uid,next)=>{next({xp:65,completed:5,weekly:0});return ()=>{};});
 loadJournalPin.mockResolvedValue({version:1,salt:'a'.repeat(32),verifier:'b'.repeat(64)});
 verifyJournalPin.mockImplementation(async(uid,pin)=>pin==='123456');
 createJournalPin.mockResolvedValue({version:1,salt:'a'.repeat(32),verifier:'b'.repeat(64)});
 loadHabitChallengePreference.mockResolvedValue({mode:'auto',frequency:'daily'});
 saveHabitChallengePreference.mockImplementation(async(uid,id,pref)=>pref);
 localStorage.clear();
 subscribeNotifications.mockImplementation((uid,next)=>{next([]);return ()=>{};});
 watchPlannerItems.mockImplementation((uid,next)=>{next([]);return ()=>{};});
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{next({});return ()=>{};});
 toggleHabit.mockResolvedValue(undefined);updatePlannerItem.mockResolvedValue(undefined);createPlannerItem.mockResolvedValue(undefined);setTaskChecklistEntry.mockResolvedValue(undefined);savePlannerJournal.mockResolvedValue(undefined);setPlannerPriority.mockReset();setPlannerPriority.mockResolvedValue(undefined);
});
beforeAll(()=>{window.matchMedia=window.matchMedia||(()=>({matches:false,addListener:jest.fn(),removeListener:jest.fn()}));});
test('shared hero and primary action replace the always-visible form; creation uses modal',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 expect(screen.getByRole('heading',{name:'Tu día'})).toBeInTheDocument();
 expect(screen.queryByLabelText('Título')).not.toBeInTheDocument();
 openQuickAction('Nueva tarea');
 const dialog=await screen.findByRole('dialog',{name:'Nueva tarea'});
 fireEvent.change(within(dialog).getByLabelText('Título'),{target:{value:'Leer'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Agregar tarea'}));
 await waitFor(()=>expect(createPlannerItem).toHaveBeenCalledWith('qa',expect.objectContaining({type:'task',title:'Leer',done:false})));
});
test('goals and habits open the appropriate form without changing navigation',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openPlannerSection('Metas');
 expect(screen.getByRole('heading',{name:'Metas de ahorro'})).toBeInTheDocument();
 openQuickAction('Nueva meta');
 const dialog=await screen.findByRole('dialog',{name:'Nueva meta'});
 expect(within(dialog).getByLabelText('Tipo')).toHaveValue('goal');
 expect(within(dialog).getByLabelText('Monto objetivo')).toBeInTheDocument();
});

test('closing the modal preserves the draft across section navigation',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openQuickAction('Nueva tarea');
 let dialog=await screen.findByRole('dialog',{name:'Nueva tarea'});
 fireEvent.change(within(dialog).getByLabelText('Título'),{target:{value:'Borrador'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Cerrar',exact:true}));
 await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
 openPlannerSection('Hábitos');
 openQuickAction('Continuar borrador');
 dialog=await screen.findByRole('dialog',{name:'Nueva tarea'});
 expect(within(dialog).getByLabelText('Título')).toHaveValue('Borrador');
 expect(within(dialog).getByLabelText('Tipo')).toHaveValue('task');
 fireEvent.click(within(dialog).getByRole('button',{name:'Descartar borrador'}));
 await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
 openQuickAction('Nuevo hábito');
 dialog=await screen.findByRole('dialog',{name:'Nuevo hábito'});
 expect(within(dialog).getByLabelText('Tipo')).toHaveValue('habit');
 expect(within(dialog).getByLabelText('Título')).toHaveValue('');
});

test('shopping task saves optional notes and all checklist items including unsubmitted last entry',async()=>{
 createPlannerItem.mockClear();
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openQuickAction('Nueva tarea');
 const dialog=await screen.findByRole('dialog',{name:'Nueva tarea'});
 fireEvent.change(within(dialog).getByLabelText('Título'),{target:{value:'Hacer compras'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Más opciones'}));
 fireEvent.click(within(dialog).getByRole('button',{name:'Agregar notas'}));
 fireEvent.click(within(dialog).getByRole('button',{name:'Agregar lista'}));
 fireEvent.change(within(dialog).getByLabelText(/Descripción \/ notas/),{target:{value:'Pasar por el supermercado'}});
 const input=within(dialog).getByLabelText('Nuevo elemento de lista');
 fireEvent.change(input,{target:{value:'Leche'}});fireEvent.click(within(dialog).getByRole('button',{name:'Agregar',exact:true}));
 fireEvent.change(input,{target:{value:'Pan'}});fireEvent.click(within(dialog).getByRole('button',{name:'Agregar tarea'}));
 await waitFor(()=>expect(createPlannerItem).toHaveBeenCalledWith('qa',expect.objectContaining({title:'Hacer compras',notes:'Pasar por el supermercado',checklist:[expect.objectContaining({text:'Leche',done:false}),expect.objectContaining({text:'Pan',done:false})]})));
});

test('individual checklist entry can be checked from task details',async()=>{
 const today=new Date(),day=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'shop',type:'task',date:day,title:'Compras',done:false,notes:'Supermercado',checklist:[{id:'milk',text:'Leche',done:false},{id:'bread',text:'Pan',done:true}]}]);return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const summary=await screen.findByText('Lista · 1/2');
 summary.closest('details').open=true;
 fireEvent.click(screen.getByLabelText('Leche'));
 await waitFor(()=>expect(setTaskChecklistEntry).toHaveBeenCalledWith('qa','shop','milk',true));
});

test('today shows compact filters; date picker is available in agenda and today resets date',()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 expect(screen.getByRole('searchbox',{name:'Buscar en tu agenda'})).toBeInTheDocument();
 expect(screen.queryByLabelText('Fecha seleccionada')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Agenda'}));
 fireEvent.change(screen.getByLabelText('Fecha seleccionada'),{target:{value:'2027-01-01'}});
 fireEvent.click(screen.getByRole('button',{name:'Mi día'}));
 expect(screen.queryByLabelText('Fecha seleccionada')).not.toBeInTheDocument();
 expect(screen.queryByLabelText('Cómo elegir prioridades')).not.toBeInTheDocument();
 const priorities=screen.getByRole('button',{name:/Prioridades/});
 expect(priorities).toHaveAttribute('aria-expanded','true');
 fireEvent.click(priorities);
 expect(priorities).toHaveAttribute('aria-expanded','false');
 fireEvent.click(priorities);
 expect(priorities).toHaveAttribute('aria-expanded','true');
});

test('journal saves all fields and acknowledges only a successful write',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openPlannerSection('Diario');
 await unlockJournal();
 expect(screen.getByRole('button',{name:'Guardar',exact:true})).toBeDisabled();
 fireEvent.change(screen.getByLabelText('Intención'),{target:{value:'Leer'}});
 fireEvent.click(screen.getByText('Gratitud',{exact:false}).closest('summary'));
 fireEvent.change(screen.getByLabelText('Gratitud 1'),{target:{value:'Salud'}});
 fireEvent.change(screen.getByLabelText('Notas del día'),{target:{value:'Una nota privada'}});
 const save=screen.getByRole('button',{name:'Guardar',exact:true});
 expect(save).toBeEnabled();
 fireEvent.click(save);
 await screen.findByText('Guardado',{exact:true});
 expect(savePlannerJournal).toHaveBeenCalledWith('qa',expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),{intention:'Leer',gratitude:['Salud','',''],entry:'Una nota privada'});
 expect(screen.getByLabelText('Notas del día')).toHaveValue('Una nota privada');
});
test('journal write failure is visible beside the save button and draft survives switching tabs',async()=>{
 savePlannerJournal.mockRejectedValueOnce({code:'permission-denied'});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openPlannerSection('Diario');
 await unlockJournal();
 fireEvent.change(screen.getByLabelText('Notas del día'),{target:{value:'No perder'}});
 fireEvent.click(screen.getByRole('button',{name:'Guardar',exact:true}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Firestore rechazó');
 expect(screen.getByLabelText('Notas del día')).toHaveValue('No perder');
 fireEvent.click(screen.getByRole('button',{name:'Agenda'}));
 openPlannerSection('Diario');
 await unlockJournal();
 expect(screen.getByLabelText('Notas del día')).toHaveValue('No perder');
 fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
 await screen.findByText('Guardado',{exact:true});
});
test('pending journal shows confirmation wait, blocks duplicate writes, and does not block planner tabs',async()=>{
 let complete;
 savePlannerJournal.mockImplementationOnce(()=>new Promise(resolve=>{complete=resolve;}));
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openPlannerSection('Diario');
 await unlockJournal();
 fireEvent.change(screen.getByLabelText('Intención'),{target:{value:'Caminar'}});
 fireEvent.click(screen.getByRole('button',{name:'Guardar',exact:true}));
 expect(screen.getByRole('button',{name:'Guardando…'})).toBeDisabled();
 expect(screen.getByText(/Esperando confirmación de Firestore/)).toBeInTheDocument();
 expect(screen.queryByText('Guardado',{exact:true})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Agenda'}));
 openPlannerSection('Diario');
 await unlockJournal();
 expect(screen.getByRole('button',{name:'Guardando…'})).toBeDisabled();
 expect(savePlannerJournal).toHaveBeenCalledTimes(1);
 complete();await screen.findByText('Guardado',{exact:true});
});

function priorityFixture(){
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'recurring',type:'recurringTask',date:day,title:'Ser feliz',weekdays:[1,2,3,4,5,6,7]}]);return ()=>{};});
 return day;
}
test('recurring task priority follows the live day listener after acknowledged writes',async()=>{
 const day=priorityFixture();let publish;
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{publish=next;next({});return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Priorizar',exact:true}));
 expect(await screen.findByText('Prioridad guardada.')).toBeInTheDocument();
 expect(setPlannerPriority).toHaveBeenCalledWith('qa',day,'recurring',['recurring'],true,[]);
 act(()=>publish({[day]:{priorities:['recurring'],habitIds:['h']}}));
 expect(screen.getByText('1 de 3 actividades priorizadas')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Quitar prioridad'}));
 await screen.findByText('Prioridad quitada.');
 expect(setPlannerPriority).toHaveBeenLastCalledWith('qa',day,'recurring',['recurring'],false,['recurring']);
 act(()=>publish({[day]:{priorities:[],habitIds:['h']}}));
 expect(screen.getByText('0 de 3 actividades priorizadas')).toBeInTheDocument();
});
test('pending or failed priority does not disable Add and provides inline recovery',async()=>{
 priorityFixture();let reject;
 setPlannerPriority.mockImplementationOnce(()=>new Promise((resolve,r)=>{reject=r;}));
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Priorizar',exact:true}));
 expect(screen.getByRole('button',{name:'Quitar prioridad'})).toBeEnabled();
 expect(screen.getByRole('button',{name:'Quitar prioridad'})).toHaveAttribute('aria-busy','true');
 expect(screen.getByRole('button',{name:'Abrir acciones rápidas'})).toBeEnabled();
 reject({code:'permission-denied'});
 expect(await screen.findByRole('alert')).toHaveTextContent('Firestore rechazó');
 expect(screen.getByRole('button',{name:'Priorizar',exact:true})).toBeEnabled();
 fireEvent.click(screen.getByRole('button',{name:'Priorizar',exact:true}));
 await screen.findByText('Prioridad guardada.');
});

test('daily inspiration comes before planner tabs and priorities, without duplicating it',()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const quote=screen.getByRole('heading',{name:'Frase del día'});
 const tabs=screen.getByRole('navigation',{name:'Secciones de tu agenda'});
 const priorities=screen.getByRole('heading',{name:/Prioridades/});
 expect(quote.compareDocumentPosition(tabs)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(quote.compareDocumentPosition(priorities)&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 expect(screen.getAllByRole('heading',{name:'Frase del día'})).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:'Agenda'}));
 expect(screen.queryByRole('heading',{name:'Frase del día'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Mi día'}));
 expect(screen.getByRole('heading',{name:'Frase del día'})).toBeInTheDocument();
});


test('automatic savings goals load month-to-date progress from the service, not the contribution ledger',async()=>{
 const today=new Date(),day=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'monthly',type:'goal',title:'Ahorro mensual',date:'2099-01-01',currency:'USD',goalMode:'monthlyFlow',targetCents:400000,savedCents:0}]);return ()=>{};});
 queryMonthlyGoalFlow.mockResolvedValue({month:day.slice(0,7),status:'ready',byCurrency:{USD:280000,ARS:null}});
 render(<MemoryRouter initialEntries={['/organizacion?tab=goals']}><PersonalPlanner/></MemoryRouter>);
 const progress=await screen.findByRole('progressbar',{name:'Progreso de Ahorro mensual'});
 expect(progress).toHaveAttribute('aria-valuenow','70');
 expect(queryMonthlyGoalFlow).toHaveBeenCalledWith('qa',day);
 expect(screen.queryByRole('button',{name:'Registrar aporte'})).not.toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Ver movimientos'})).toHaveAttribute('href','/transacciones');
 fireEvent.click(screen.getByRole('button',{name:'Ocultar importes'}));
 expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});
test('manual savings goal preserves the contribution form without querying transactions',async()=>{
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'manual',type:'goal',title:'Vacaciones',date:'2099-01-01',currency:'USD',targetCents:100000,savedCents:25000}]);return ()=>{};});
 render(<MemoryRouter initialEntries={['/organizacion?tab=goals']}><PersonalPlanner/></MemoryRouter>);
 expect(await screen.findByRole('progressbar',{name:'Progreso de Vacaciones'})).toHaveAttribute('aria-valuenow','25');
 expect(screen.getByRole('button',{name:'Registrar aporte'})).toBeInTheDocument();
 expect(queryMonthlyGoalFlow).not.toHaveBeenCalled();
});

test('month calendar uses one accessible icon per activity category and preserves selected-day details',()=>{
 const day='2026-12-12';
 watchPlannerItems.mockImplementation((uid,next)=>{next([
  {id:'task',type:'task',date:day,title:'Comprar pan',done:true},
  {id:'rec',type:'recurringTask',date:day,title:'Caminar',weekdays:[6]},
  {id:'event',type:'event',date:day,title:'Reunión'},
  {id:'count',type:'countdown',date:day,title:'Vacaciones'},
  {id:'habit',type:'habit',date:'2026-12-13',title:'Leer',weekdays:[7]},
 ]);return ()=>{};});
 subscribeNotifications.mockImplementation((uid,next)=>{next([
  {id:'due',sourceType:'expense',dueDate:day,title:'Pagar internet',status:'pending'},
  {id:'paid',sourceType:'expense',dueDate:day,title:'Pagado',status:'paid'},
  {id:'dismissed',sourceType:'expense',dueDate:'2026-12-13',status:'dismissed'},
  {id:'due-only',sourceType:'expense',dueDate:'2026-12-14',title:'Pagar luz',status:'pending'},
 ]);return ()=>{};});
 render(<MemoryRouter initialEntries={['/organizacion?day='+day]}><PersonalPlanner/></MemoryRouter>);
 const legend=screen.getByRole('group',{name:'Referencias del calendario'});
 expect(within(legend).getByText('Tareas')).toBeInTheDocument();
 expect(within(legend).getByText('Eventos y fechas')).toBeInTheDocument();
 expect(within(legend).getByText('Vencimientos')).toBeInTheDocument();
 const busyDay=screen.getByRole('button',{name:/12 de diciembre de 2026: 2 tareas, 1 evento, 1 fecha importante, 1 vencimiento financiero/});
 expect(busyDay).toHaveAttribute('aria-pressed','true');
 expect(busyDay).toHaveTextContent(/^12$/);
 expect(busyDay.querySelectorAll('svg')).toHaveLength(3);
 Array.from(busyDay.querySelectorAll('svg')).forEach(icon=>expect(icon).toHaveClass('text-white'));
 expect(screen.getByText('Comprar pan')).toBeInTheDocument();
 expect(within(screen.getByRole('region',{name:'Eventos',exact:true})).getByText('Reunión')).toBeInTheDocument();
 expect(screen.getByRole('link',{name:'Pagar internet'})).toBeInTheDocument();
 const emptyDay=screen.getByRole('button',{name:/13 de diciembre de 2026: Sin tareas, eventos ni vencimientos/});
 expect(emptyDay).toHaveTextContent(/^13$/);
 expect(emptyDay.querySelectorAll('svg')).toHaveLength(0);
 fireEvent.click(emptyDay);
 expect(emptyDay).toHaveAttribute('aria-pressed','true');
 expect(busyDay).toHaveAttribute('aria-pressed','false');
 expect(busyDay.querySelector('svg.text-sky-700')).toHaveClass('dark:text-sky-300');
 expect(busyDay.querySelector('svg.text-violet-700')).toHaveClass('dark:text-violet-300');
 expect(busyDay.querySelector('svg.text-amber-700')).toHaveClass('dark:text-amber-300');
 const recurringDay=screen.getByRole('button',{name:/19 de diciembre de 2026: 1 tarea$/});
 expect(recurringDay.querySelectorAll('svg')).toHaveLength(1);
 const dueDay=screen.getByRole('button',{name:/14 de diciembre de 2026: 1 vencimiento financiero$/});
 fireEvent.click(dueDay);
 expect(screen.getByRole('link',{name:'Pagar luz'})).toBeInTheDocument();
 expect(screen.queryByText('No hay tareas ni eventos para este día.')).not.toBeInTheDocument();
 fireEvent.change(screen.getByRole('searchbox',{name:'Buscar en tu agenda'}),{target:{value:'Reunión'}});
 expect(screen.getByRole('button',{name:/12 de diciembre de 2026: 1 evento, 1 vencimiento financiero$/}).querySelectorAll('svg')).toHaveLength(2);
 expect(screen.getByRole('button',{name:/19 de diciembre de 2026: Sin tareas, eventos ni vencimientos/}).querySelectorAll('svg')).toHaveLength(0);
});

test('quota failure is distinct from a rule denial and does not claim a priority was saved',async()=>{
 priorityFixture();setPlannerPriority.mockRejectedValueOnce({code:'resource-exhausted'});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Priorizar',exact:true}));
 expect(await screen.findByRole('alert')).toHaveTextContent('429');
 expect(screen.getByText('0 de 3 actividades priorizadas')).toBeInTheDocument();
 expect(screen.queryByText('Prioridad guardada.')).not.toBeInTheDocument();
});

test('journal navigation crosses months, shows saved entries and retains separate drafts without writes',async()=>{
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{next({
  ...(start<='2026-11-30'&&end>='2026-11-30'?{'2026-11-30':{journal:{intention:'',gratitude:['','',''],entry:'Noviembre'}}}:{}),
  ...(start<='2026-12-02'&&end>='2026-12-02'?{'2026-12-02':{journal:{intention:'',gratitude:['','',''],entry:'Diciembre'}}}:{})
 });return ()=>{};});
 render(<MemoryRouter initialEntries={['/organizacion?tab=journal&day=2026-12-01']}><PersonalPlanner/></MemoryRouter>);
 expect(screen.getByRole('heading',{name:'Mi diario'})).toBeInTheDocument();
 expect(screen.queryByRole('searchbox',{name:'Buscar en tu agenda'})).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Nueva tarea'})).not.toBeInTheDocument();
 const picker=screen.getByLabelText('Fecha del diario');
 expect(picker).toHaveValue('2026-12-01');
 await unlockJournal();
 fireEvent.change(screen.getByLabelText('Notas del día'),{target:{value:'Mi borrador'}});
 fireEvent.click(screen.getByRole('button',{name:'Día anterior'}));
 expect(picker).toHaveValue('2026-11-30');
 await unlockJournal();
 expect(screen.getByLabelText('Notas del día')).toHaveValue('Noviembre');
 fireEvent.click(screen.getByRole('button',{name:'Día siguiente'}));
 await unlockJournal();
 expect(screen.getByLabelText('Notas del día')).toHaveValue('Mi borrador');
 fireEvent.click(screen.getByRole('button',{name:/Abrir entrada del .*2 de diciembre de 2026/}));
 expect(picker).toHaveValue('2026-12-02');
 await unlockJournal();
 expect(screen.getByLabelText('Notas del día')).toHaveValue('Diciembre');
 fireEvent.change(picker,{target:{value:'2026-12-01'}});
 await unlockJournal();
 expect(screen.getByLabelText('Notas del día')).toHaveValue('Mi borrador');
 expect(savePlannerJournal).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Guardar',exact:true}));
 await screen.findByText('Guardado',{exact:true});
 expect(savePlannerJournal).toHaveBeenCalledWith('qa','2026-12-01',expect.objectContaining({entry:'Mi borrador'}));
 fireEvent.click(screen.getByRole('button',{name:'Hoy',exact:true}));
 const now=new Date(),today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 expect(picker).toHaveValue(today);
});

test('Ideas has its own view without date or task controls',()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openPlannerSection('Ideas');
 expect(screen.getByRole('region',{name:'Mis ideas'})).toBeVisible();
 expect(screen.queryByRole('button',{name:'Nueva tarea'})).not.toBeInTheDocument();
 expect(screen.queryByLabelText('Buscar en tu agenda')).not.toBeInTheDocument();
});

test('classic reminder saves as a normal task with alert enabled and selected time',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Recordatorios',exact:true}));
 expect(screen.getByRole('region',{name:'Mis recordatorios'})).toBeInTheDocument();
 openQuickAction('Nuevo recordatorio');
 const dialog=await screen.findByRole('dialog',{name:'Nuevo recordatorio'});
 expect(within(dialog).queryByLabelText('Tipo')).not.toBeInTheDocument();
 fireEvent.change(within(dialog).getByLabelText('Título'),{target:{value:'Llamar al mecánico'}});
 fireEvent.change(within(dialog).getByLabelText('Fecha'),{target:{value:'2027-01-12'}});
 fireEvent.change(within(dialog).getByLabelText('Hora del aviso'),{target:{value:'10:30'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Guardar recordatorio'}));
 await waitFor(()=>expect(createPlannerItem).toHaveBeenCalledWith('qa',expect.objectContaining({type:'task',title:'Llamar al mecánico',date:'2027-01-12',time:'10:30',remind:true,done:false})));
});
test('reminder view supports deep links and completes an existing task without a second collection',async()=>{
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'call',type:'task',title:'Llamar',date:'2020-01-01',time:'09:00',remind:true,done:false},{id:'ordinary',type:'task',title:'Sin aviso',date:'2020-01-01',done:false}]);return ()=>{};});
 render(<MemoryRouter initialEntries={['/organizacion?tab=reminders&day=2020-01-01']}><PersonalPlanner/></MemoryRouter>);
 expect(screen.getByRole('heading',{name:/Vencidos/})).toBeInTheDocument();
 expect(screen.queryByText('Sin aviso')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('checkbox',{name:/Llamar/}));
 await waitFor(()=>expect(updatePlannerItem).toHaveBeenCalledWith('qa','call',{done:true},'task'));
 expect(screen.getByRole('link',{name:'Configurar avisos'})).toHaveAttribute('href','/notificaciones');
});

function openQuickAction(name){
 fireEvent.click(screen.getByRole('button',{name:'Abrir acciones rápidas'}));
 fireEvent.click(within(document.getElementById('ltc-floating-actions')).getByText(name,{exact:true}).closest('button'));
}
function openPlannerSection(name){
 const direct=screen.queryByRole('button',{name,exact:true});
 if(!direct)fireEvent.click(screen.getByRole('button',{name:/Más secciones/}));
 fireEvent.click(screen.getByRole('button',{name,exact:true}));
}

test('habit completion saves before offering an optional challenge',async()=>{
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'learn',type:'habit',title:'Aprender algo nuevo',date:'2020-01-01',weekdays:[1,2,3,4,5,6,7]}]);return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('checkbox',{name:'Aprender algo nuevo'}));
 const dialog=await screen.findByRole('dialog',{name:'Desafío de hábito'});
 expect(toggleHabit).toHaveBeenCalledWith('qa',expect.any(String),'learn',false);
 expect(within(dialog).getByText('Hábito completado')).toBeInTheDocument();
 expect(within(dialog).getByRole('button',{name:'Abrir desafío'})).toBeDisabled();
 fireEvent.click(within(dialog).getByRole('button',{name:'Ahora no'}));
 await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Desafío de hábito'})).not.toBeInTheDocument());
});

test('important date is a direct creation action and its panel collapses independently',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const toggle=screen.getByRole('button',{name:/Fechas importantes/});
 expect(toggle).toHaveAttribute('aria-expanded','true');
 fireEvent.click(toggle);
 expect(toggle).toHaveAttribute('aria-expanded','false');
 expect(screen.queryByRole('button',{name:'Agregar fecha importante'})).not.toBeInTheDocument();
 expect(screen.getByRole('heading',{name:'Tareas y eventos'})).toBeInTheDocument();
 fireEvent.click(toggle);
 fireEvent.click(screen.getByRole('button',{name:'Agregar fecha importante'}));
 const dialog=await screen.findByRole('dialog',{name:'Nueva fecha importante'});
 expect(within(dialog).getByLabelText('Tipo')).toHaveValue('countdown');
 fireEvent.change(within(dialog).getByLabelText('Título'),{target:{value:'Vacaciones'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Agregar fecha importante'}));
 await waitFor(()=>expect(createPlannerItem).toHaveBeenCalledWith('qa',expect.objectContaining({type:'countdown',title:'Vacaciones'})));
});
test('an existing event can be marked important without creating a duplicate',async()=>{
 const today=new Date(),day=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'trip',type:'event',date:day,title:'Viaje'}]);return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Marcar importante'}));
 await waitFor(()=>expect(updatePlannerItem).toHaveBeenCalledWith('qa','trip',{type:'countdown'},'event'));
});

async function unlockJournal(){
 const input=await screen.findByLabelText('PIN del diario');
 fireEvent.change(input,{target:{value:'123456'}});
 fireEvent.click(screen.getByRole('button',{name:'Desbloquear entrada'}));
 await screen.findByLabelText('Notas del día');
}
test('journal requires PIN before rendering saved content, wrong PIN does not unlock, and manual lock hides it',async()=>{
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{next({'2026-12-01':{journal:{intention:'Secreto',gratitude:['','',''],entry:'Entrada privada'}}});return ()=>{};});
 render(<MemoryRouter initialEntries={['/organizacion?tab=journal&day=2026-12-01']}><PersonalPlanner/></MemoryRouter>);
 const input=await screen.findByLabelText('PIN del diario');
 expect(screen.queryByLabelText('Notas del día')).not.toBeInTheDocument();
 expect(screen.queryByDisplayValue('Entrada privada')).not.toBeInTheDocument();
 fireEvent.change(input,{target:{value:'000000'}});
 fireEvent.click(screen.getByRole('button',{name:'Desbloquear entrada'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('PIN incorrecto');
 expect(screen.queryByLabelText('Notas del día')).not.toBeInTheDocument();
 await unlockJournal();
 expect(screen.getByLabelText('Notas del día')).toHaveValue('Entrada privada');
 fireEvent.click(screen.getByRole('button',{name:'Bloquear diario'}));
 expect(screen.queryByLabelText('Notas del día')).not.toBeInTheDocument();
});
test('first journal visit requires confirmed PIN and successful save',async()=>{
 loadJournalPin.mockResolvedValueOnce(null);
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openPlannerSection('Diario');
 fireEvent.change(await screen.findByLabelText('Nuevo PIN'),{target:{value:'123456'}});
 fireEvent.change(screen.getByLabelText('Confirmar PIN'),{target:{value:'654321'}});
 fireEvent.click(screen.getByRole('button',{name:'Crear PIN'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Los PIN no coinciden');
 expect(createJournalPin).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('Confirmar PIN'),{target:{value:'123456'}});
 fireEvent.click(screen.getByRole('button',{name:'Crear PIN'}));
 await screen.findByLabelText('Notas del día');
 expect(createJournalPin).toHaveBeenCalledWith('qa','123456');
});
test('journal protection read failure does not reveal existing entries',async()=>{
 loadJournalPin.mockRejectedValueOnce(Error('permission-denied'));
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openPlannerSection('Diario');
 expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos verificar');
 expect(screen.queryByLabelText('Notas del día')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));
 await unlockJournal();
});

test('habit evolution is visible with synced XP and an optional achievement disclosure',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const panel=await screen.findByRole('region',{name:'Lita · Evolución'});
 expect(within(panel).getByText('65 XP')).toBeInTheDocument();
 expect(within(panel).getByText('Nivel 2 · Exploración')).toBeInTheDocument();
 expect(within(panel).queryByRole('button',{name:/Logros/})).not.toBeInTheDocument();
 fireEvent.click(within(panel).getByRole('button',{name:'Ver progreso'}));
 fireEvent.click(within(panel).getByRole('button',{name:/Logros/}));
 expect(within(panel).getByText('Primer paso')).toBeInTheDocument();
 fireEvent.click(within(panel).getByRole('button',{name:'Mi aprendizaje'}));
 expect(within(panel).queryByText('Primer paso')).not.toBeInTheDocument();
 expect(within(panel).getByRole('button',{name:/Logros/})).toHaveAttribute('aria-expanded','false');
 expect(within(panel).getByRole('button',{name:'Mi aprendizaje'})).toHaveAttribute('aria-expanded','true');
 fireEvent.click(within(panel).getByRole('button',{name:'Ocultar progreso'}));
 expect(within(panel).queryByRole('button',{name:'Mi aprendizaje'})).not.toBeInTheDocument();
 expect(within(panel).getByText('65 XP')).toBeInTheDocument();
});

test('progress recovers via authenticated Lita endpoint and shows confirmed receipt history',async()=>{
 watchHabitProgress.mockImplementation((uid,next,fail)=>{fail({code:'permission-denied'});return ()=>{};});
 const progress={xp:20,completed:2,weekly:0};
 loadHabitEvolution.mockImplementation(async(uid,history)=>history?{progress,awards:[{habitId:'learn',day:'2026-12-09',frequency:'daily',xp:10,base:10,bonus:0}]}:{progress});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const panel=await screen.findByRole('region',{name:'Lita · Evolución'});
 await within(panel).findByText('20 XP');
 fireEvent.click(within(panel).getByRole('button',{name:'Ver progreso'}));
 fireEvent.click(within(panel).getByRole('button',{name:'Ver mis puntos'}));
 expect(await within(panel).findByText('+10 XP')).toBeInTheDocument();
 expect(loadHabitEvolution).toHaveBeenCalledWith('qa',true,expect.anything());
});

test('priority panel selects an existing task and supports the empty state',async()=>{
 const day=priorityFixture();
 let publish;
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{publish=next;next({});return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 expect(screen.queryByRole('button',{name:'Nueva tarea'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Elegir prioridades'}));
 const option=screen.getByRole('button',{name:'Priorizar: Ser feliz'});
 expect(option).toHaveAttribute('aria-pressed','false');
 fireEvent.click(option);
 await screen.findByText('Prioridad guardada.');
 expect(setPlannerPriority).toHaveBeenCalledWith('qa',day,'recurring',['recurring'],true,[]);
 act(()=>publish({[day]:{priorities:['recurring']}}));
 expect(screen.getByRole('button',{name:'Quitar prioridad: Ser feliz'})).toHaveAttribute('aria-pressed','true');
});
test('empty priorities provide direct task creation',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Crear tarea'}));
 expect(await screen.findByRole('dialog',{name:'Nueva tarea'})).toBeInTheDocument();
});
test('floating menu opens event, reminder and important date forms directly',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 for(const [label,type] of [['Nuevo evento','event'],['Nuevo recordatorio',null],['Nueva fecha importante','countdown']]){
  openQuickAction(label);
  const dialog=await screen.findByRole('dialog',{name:label});
  if(type)expect(within(dialog).getByLabelText('Tipo')).toHaveValue(type);
  else expect(within(dialog).getByLabelText('Hora del aviso')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button',{name:'Descartar borrador'}));
  await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
 }
});
test('past important dates remain available in a collapsed history',()=>{
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'old',type:'countdown',title:'Viaje anterior',date:'2000-01-01'},{id:'future',type:'countdown',title:'Viaje futuro',date:'2099-01-01'}]);return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 expect(screen.getByText('Viaje futuro')).toBeInTheDocument();
 expect(screen.queryByText('Viaje anterior')).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:/Ver historial/}));
 expect(screen.getByText('Viaje anterior')).toBeInTheDocument();
});

test('task form starts compact and optional values survive closing their sections',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openQuickAction('Nueva tarea');
 const dialog=await screen.findByRole('dialog',{name:'Nueva tarea'});
 // The dialog is mounted before its Framer Motion entrance finishes.
 await waitFor(()=>expect(within(dialog).getByLabelText('Título')).toBeVisible(),{timeout:3000});
 expect(within(dialog).getByLabelText('Descripción / notas')).not.toBeVisible();
 expect(within(dialog).getByLabelText('Nuevo elemento de lista')).not.toBeVisible();
 fireEvent.click(within(dialog).getByRole('button',{name:'Más opciones'}));
 fireEvent.click(within(dialog).getByRole('button',{name:'Agregar notas'}));
 expect(within(dialog).getByLabelText('Descripción / notas')).toBeVisible();
 fireEvent.change(within(dialog).getByLabelText('Descripción / notas'),{target:{value:'Detalles'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Ocultar notas'}));
 fireEvent.change(within(dialog).getByLabelText('Título'),{target:{value:'Comprar'}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Agregar tarea'}));
 await waitFor(()=>expect(createPlannerItem).toHaveBeenCalledWith('qa',expect.objectContaining({title:'Comprar',notes:'Detalles'})));
});
test('same activity groups appear in Today and Agenda with reminders distinguished from tasks',()=>{
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'task',type:'task',date:day,title:'Comprar pan'},{id:'reminder',type:'task',date:day,title:'Llamar',remind:true,time:'09:00'},{id:'event',type:'event',date:day,title:'Reunión'},{id:'count',type:'countdown',date:day,title:'Viaje'}]);return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const verify=()=>{
  expect(within(screen.getByRole('region',{name:'Tareas',exact:true})).getByText('Comprar pan')).toBeVisible();
  expect(within(screen.getByRole('region',{name:'Recordatorios',exact:true})).getByText('Llamar')).toBeVisible();
  expect(within(screen.getByRole('region',{name:'Eventos',exact:true})).getByText('Reunión')).toBeVisible();
 };
 verify();fireEvent.click(screen.getByRole('button',{name:'Agenda'}));verify();
});
test('recurring task is a direct floating menu action',async()=>{
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 openQuickAction('Nueva tarea recurrente');
 const dialog=await screen.findByRole('dialog',{name:'Nueva tarea recurrente'});
 await waitFor(()=>expect(within(dialog).getByText('Días programados')).toBeVisible(),{timeout:3000});
});

test('important date titles and actions occupy separate full-width rows, including history',async()=>{
 watchPlannerItems.mockImplementation((uid,next)=>{next([
  {id:'upcoming-layout',type:'countdown',date:'2099-12-18',title:'Pagar aguinaldo de diciembre',notes:'Revisar importe'},
  {id:'past-layout',type:'countdown',date:'2000-12-11',title:'Servicio de mantenimiento anterior',notes:'Conservar comprobante'},
 ]);return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const panel=within(document.getElementById('planner-important'));
 function assertDateLayout(title,date){
  const label=panel.getByText(title,{exact:true});
  const header=label.parentElement.parentElement;
  const row=header.parentElement;
  const actions=header.nextElementSibling;
  expect(row).toHaveClass('grid','grid-cols-1','min-w-0');
  expect(header).toHaveClass('flex','min-w-0');
  expect(label.parentElement).toHaveClass('flex-1','min-w-0');
  expect(label).toHaveClass('break-words');
  expect(header.querySelector('time')).toHaveAttribute('datetime',date);
  expect(actions).toHaveClass('flex-wrap','min-w-0');
  expect(within(actions).getByRole('button',{name:'Volver a evento'})).toBeEnabled();
  expect(within(actions).getByRole('button',{name:'Editar'})).toBeEnabled();
  expect(within(actions).getByRole('button',{name:'Eliminar'})).toBeEnabled();
  expect(actions.nextElementSibling.tagName).toBe('DETAILS');
  expect(within(actions.nextElementSibling).getByText('Ver notas')).toHaveClass('min-h-[44px]');
  return actions;
 }
 const actions=assertDateLayout('Pagar aguinaldo de diciembre','2099-12-18');
 fireEvent.click(panel.getByRole('button',{name:/Ver historial/}));
 assertDateLayout('Servicio de mantenimiento anterior','2000-12-11');
 fireEvent.click(within(actions).getByRole('button',{name:'Volver a evento'}));
 await waitFor(()=>expect(updatePlannerItem).toHaveBeenCalledWith('qa','upcoming-layout',{type:'event'},'countdown'));
});

test('task and event actions cannot squeeze the title in Today or Agenda',()=>{
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'layout-task',type:'task',date:day,title:'Preparar documentación de diciembre'},{id:'layout-event',type:'event',date:day,title:'Reunión de planificación anual'}]);return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const verify=()=>{
  const task=within(screen.getByRole('region',{name:'Tareas',exact:true})).getByText('Preparar documentación de diciembre');
  const event=within(screen.getByRole('region',{name:'Eventos',exact:true})).getByText('Reunión de planificación anual');
  for(const header of [task.closest('label'),event.parentElement]){
   expect(header.parentElement).toHaveClass('grid','grid-cols-1','min-w-0');
   expect(header.nextElementSibling).toHaveClass('flex-wrap','min-w-0');
   expect(within(header.nextElementSibling).getByRole('button',{name:'Editar'})).toBeEnabled();
  }
 };
 verify();fireEvent.click(screen.getByRole('button',{name:'Agenda'}));verify();
});

test('a day with an event and no tasks can be prioritized without creating a task',async()=>{
 createPlannerItem.mockClear();updatePlannerItem.mockClear();
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'event-priority',type:'event',title:'Turno médico',date:day,time:'10:00'},{id:'date-priority',type:'countdown',title:'Fecha especial',date:day},{id:'habit-priority',type:'habit',title:'Leer',date:day,weekdays:[1,2,3,4,5,6,7]},{id:'goal-priority',type:'goal',title:'Meta del día',date:day}]);return ()=>{};});
 let publish;
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{publish=next;next({});return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const panel=within(document.getElementById('planner-priorities'));
 expect(panel.queryByRole('button',{name:'Crear tarea'})).not.toBeInTheDocument();
 fireEvent.click(panel.getByRole('button',{name:'Elegir prioridades'}));
 for(const title of ['Turno médico','Fecha especial','Leer','Meta del día'])expect(panel.getByRole('button',{name:'Priorizar: '+title})).toBeEnabled();
 const eventGroup=within(screen.getByRole('region',{name:'Eventos',exact:true}));
 fireEvent.click(eventGroup.getByRole('button',{name:'Priorizar actividad: Turno médico'}));
 // Calling the service does not mean the asynchronous save has settled.
 expect(await screen.findByText('Prioridad guardada.')).toBeInTheDocument();
 expect(setPlannerPriority).toHaveBeenCalledWith('qa',day,'event-priority',expect.arrayContaining(['event-priority','date-priority','habit-priority','goal-priority']),true,[]);
 act(()=>publish({[day]:{priorities:['event-priority','date-priority','habit-priority']}}));
 expect(panel.getByRole('button',{name:'Quitar prioridad: Turno médico'})).toHaveAttribute('aria-pressed','true');
 expect(panel.getByRole('button',{name:'Priorizar: Meta del día'})).toBeDisabled();
 await waitFor(()=>expect(eventGroup.getByRole('button',{name:'Quitar prioridad actividad: Turno médico'})).toBeEnabled());
 expect(createPlannerItem).not.toHaveBeenCalled();
 expect(updatePlannerItem).not.toHaveBeenCalled();
});

test('daily habit priority and challenge remain distinct direct actions in a stable compact row',async()=>{
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([
  {id:'learn',type:'habit',title:'Aprender algo nuevo',date:day,weekdays:[1,2,3,4,5,6,7]},
  {id:'exercise',type:'habit',title:'Hacer ejercicio',date:day,weekdays:[1,2,3,4,5,6,7]}
 ]);return ()=>{};});
 let publish;
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{publish=next;next({[day]:{habitIds:['learn']}});return ()=>{};});
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const panel=within(document.getElementById('planner-habits'));
 const checkbox=panel.getByRole('checkbox',{name:'Aprender algo nuevo'});
 const row=checkbox.closest('label').parentElement;
 const rowControls=within(row);
 expect(row).toHaveClass('grid','grid-cols-[minmax(0,1fr)_44px_64px]');
 const star=rowControls.getByRole('button',{name:'Priorizar actividad: Aprender algo nuevo'});
 expect(star).toHaveClass('w-11','h-11','shrink-0');
 expect(star).toHaveAttribute('aria-pressed','false');
 expect(star).not.toHaveTextContent('Priorizar');
 const challenge=rowControls.getByRole('button',{name:'Desafío de Aprender algo nuevo'});
 expect(challenge).toHaveTextContent('Desafío');
 expect(challenge).toHaveClass('min-h-11','w-16');
 expect(panel.queryByRole('button',{name:'Desafío de Hacer ejercicio'})).not.toBeInTheDocument();
 fireEvent.click(star);
 await screen.findByText('Prioridad guardada.');
 expect(setPlannerPriority).toHaveBeenCalledWith('qa',day,'learn',expect.arrayContaining(['learn','exercise']),true,[]);
 expect(screen.queryByRole('dialog',{name:'Desafío de hábito'})).not.toBeInTheDocument();
 act(()=>publish({[day]:{habitIds:['learn'],priorities:['learn']}}));
 const selected=rowControls.getByRole('button',{name:'Quitar prioridad actividad: Aprender algo nuevo'});
 expect(selected).toHaveAttribute('aria-pressed','true');
 expect(selected).toHaveClass('w-11','h-11','shrink-0');
 expect(selected).not.toHaveTextContent('Quitar prioridad');
 expect(checkbox).toBeChecked();
 fireEvent.click(challenge);
 expect(await screen.findByRole('dialog',{name:'Desafío de hábito'})).toBeInTheDocument();
 expect(setPlannerPriority).toHaveBeenCalledTimes(1);
});

test('habit stars respond immediately to consecutive taps without waiting for Firestore',async()=>{
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([
  {id:'learn',type:'habit',title:'Aprender',date:day,weekdays:[1,2,3,4,5,6,7]},
  {id:'exercise',type:'habit',title:'Ejercicio',date:day,weekdays:[1,2,3,4,5,6,7]}
 ]);return ()=>{};});
 let publish,finish;
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{publish=next;next({[day]:{habitIds:['learn']}});return ()=>{};});
 setPlannerPriority.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const panel=within(document.getElementById('planner-habits'));
 fireEvent.click(panel.getByRole('button',{name:'Priorizar actividad: Aprender'}));
 expect(panel.getByRole('button',{name:'Quitar prioridad actividad: Aprender'})).toHaveAttribute('aria-pressed','true');
 expect(panel.getByRole('button',{name:'Quitar prioridad actividad: Aprender'})).toHaveAttribute('aria-busy','true');
 fireEvent.click(panel.getByRole('button',{name:'Priorizar actividad: Ejercicio'}));
 fireEvent.click(panel.getByRole('button',{name:'Quitar prioridad actividad: Aprender'}));
 expect(panel.getByRole('button',{name:'Priorizar actividad: Aprender'})).toHaveAttribute('aria-pressed','false');
 expect(panel.getByRole('button',{name:'Quitar prioridad actividad: Ejercicio'})).toHaveAttribute('aria-pressed','true');
 expect(setPlannerPriority).toHaveBeenCalledTimes(1);
 expect(panel.getByRole('checkbox',{name:'Aprender'})).toBeChecked();
 await act(async()=>finish());
 await waitFor(()=>expect(setPlannerPriority).toHaveBeenCalledTimes(3));
 expect(setPlannerPriority).toHaveBeenNthCalledWith(2,'qa',day,'exercise',expect.arrayContaining(['learn','exercise']),true,['learn']);
 expect(setPlannerPriority).toHaveBeenNthCalledWith(3,'qa',day,'learn',expect.arrayContaining(['learn','exercise']),false,['learn','exercise']);
 act(()=>publish({[day]:{habitIds:['learn'],priorities:['exercise']}}));
 expect(panel.getByRole('button',{name:'Quitar prioridad actividad: Ejercicio'})).toHaveAttribute('aria-busy','false');
 expect(panel.getByRole('button',{name:'Priorizar actividad: Aprender'})).toBeEnabled();
});

test('habits show the shared priority limit and allow releasing an otherwise hidden task',async()=>{
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([
  {id:'learn',type:'habit',title:'Aprender',date:day,weekdays:[1,2,3,4,5,6,7]},
  {id:'exercise',type:'habit',title:'Ejercicio',date:day,weekdays:[1,2,3,4,5,6,7]},
  {id:'vitamins',type:'habit',title:'Vitaminas',date:day,weekdays:[1,2,3,4,5,6,7]},
  {id:'task',type:'task',title:'Pagar factura',date:day,done:false}
 ]);return ()=>{};});
 watchPlannerDays.mockImplementation((uid,start,end,next)=>{next({[day]:{habitIds:['vitamins'],priorities:['task','exercise','vitamins']}});return ()=>{};});
 let finish;
 setPlannerPriority.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 const panel=within(document.getElementById('planner-habits'));
 expect(panel.getByText('3 de 3 prioridades del día')).toBeInTheDocument();
 expect(panel.getByText('Pagar factura')).toBeInTheDocument();
 expect(panel.getByRole('button',{name:'Priorizar actividad: Aprender'})).toBeDisabled();
 fireEvent.click(panel.getByRole('button',{name:'Liberar prioridad: Pagar factura'}));
 expect(panel.getByRole('button',{name:'Priorizar actividad: Aprender'})).toBeEnabled();
 fireEvent.click(panel.getByRole('button',{name:'Priorizar actividad: Aprender'}));
 expect(panel.getByRole('button',{name:'Quitar prioridad actividad: Aprender'})).toHaveAttribute('aria-pressed','true');
 expect(panel.queryByRole('button',{name:'Liberar prioridad: Pagar factura'})).not.toBeInTheDocument();
 expect(panel.getByRole('checkbox',{name:'Vitaminas'})).toBeChecked();
 expect(setPlannerPriority).toHaveBeenCalledTimes(1);
 await act(async()=>finish());
 await waitFor(()=>expect(setPlannerPriority).toHaveBeenCalledTimes(2));
 expect(setPlannerPriority).toHaveBeenNthCalledWith(1,'qa',day,'task',expect.arrayContaining(['learn','exercise','vitamins','task']),false,['task','exercise','vitamins']);
 expect(setPlannerPriority).toHaveBeenNthCalledWith(2,'qa',day,'learn',expect.arrayContaining(['learn','exercise','vitamins','task']),true,['exercise','vitamins']);
});

test.each([
 ['Nueva tarea','Agregar tarea','Agregando…',false],
 ['Nuevo recordatorio','Guardar recordatorio','Guardando recordatorio…',true]
])('planner %s shows the pending spinner until the write resolves',async(action,idle,pending,reminder)=>{
 createPlannerItem.mockClear();
 let resolveSave;
 createPlannerItem.mockImplementationOnce(()=>new Promise(resolve=>{resolveSave=resolve;}));
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 if(reminder)openPlannerSection('Recordatorios');
 openQuickAction(action);
 const dialog=await screen.findByRole('dialog',{name:action});
 const title=within(dialog).getByLabelText('Título');
 fireEvent.change(title,{target:{value:'Prueba de guardado'}});
 const button=within(dialog).getByRole('button',{name:idle});
 expect(button).toBeEnabled();
 expect(button.querySelector('[aria-hidden="true"]')).toBeNull();
 fireEvent.click(button);
 expect(within(dialog).getByRole('button',{name:pending})).toBe(button);
 expect(button).toBeDisabled();
 expect(button).toHaveAttribute('aria-busy','true');
 expect(button.querySelector('span[aria-hidden="true"]')).toHaveClass('motion-safe:animate-spin','border-t-white','shrink-0');
 expect(within(dialog).getByRole('status')).toHaveTextContent('Guardando');
 expect(title).toBeDisabled();
 expect(within(dialog).getByRole('button',{name:'Descartar borrador'})).toBeDisabled();
 expect(within(dialog).getByRole('button',{name:'Cerrar',exact:true})).toBeDisabled();
 fireEvent.click(button);
 fireEvent.submit(button.closest('form'));
 expect(createPlannerItem).toHaveBeenCalledTimes(1);
 await act(async()=>resolveSave());
 await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('editing stays busy until confirmation, retains the draft on failure and permits a single retry',async()=>{
 updatePlannerItem.mockClear();
 const now=new Date(),day=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 watchPlannerItems.mockImplementation((uid,next)=>{next([{id:'test-task',type:'task',date:day,title:'Tarea existente',done:false}]);return ()=>{};});
 let rejectSave,resolveSave;
 updatePlannerItem.mockImplementationOnce(()=>new Promise((resolve,reject)=>{rejectSave=reject;}));
 updatePlannerItem.mockImplementationOnce(()=>new Promise(resolve=>{resolveSave=resolve;}));
 render(<MemoryRouter><PersonalPlanner/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'Editar',exact:true}));
 const dialog=await screen.findByRole('dialog',{name:'Editar tarea'});
 const title=within(dialog).getByLabelText('Título');
 fireEvent.change(title,{target:{value:'Título cambiado'}});
 const submit=within(dialog).getByRole('button',{name:'Guardar cambios'});
 // Two submit events within the same batch must not start two writes.
 act(()=>{fireEvent.submit(submit.closest('form'));fireEvent.submit(submit.closest('form'));});
 expect(updatePlannerItem).toHaveBeenCalledTimes(1);
 expect(submit).toHaveTextContent('Guardando cambios…');
 expect(submit).toBeDisabled();
 expect(submit).toHaveAttribute('aria-busy','true');
 expect(title).toBeDisabled();
 await act(async()=>rejectSave({code:'permission-denied'}));
 expect(within(dialog).getByRole('alert')).toHaveTextContent('No se pudo guardar.');
 expect(title).toHaveValue('Título cambiado');
 expect(title).toBeEnabled();
 expect(submit).toBeEnabled();
 expect(submit).toHaveTextContent('Guardar cambios');
 expect(submit).toHaveAttribute('aria-busy','false');
 expect(submit.querySelector('[aria-hidden="true"]')).toBeNull();
 fireEvent.click(submit);
 expect(updatePlannerItem).toHaveBeenCalledTimes(2);
 expect(updatePlannerItem).toHaveBeenLastCalledWith('qa','test-task',expect.objectContaining({title:'Título cambiado'}),'task');
 expect(submit).toHaveTextContent('Guardando cambios…');
 await act(async()=>resolveSave());
 await waitFor(()=>expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
