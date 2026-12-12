export const localDay = (date = new Date()) => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
export const dateFromDay = day => new Date(day+'T12:00:00');
export const shiftDay = (day,offset) => { const date=dateFromDay(day); date.setDate(date.getDate()+offset); return localDay(date); };
export const monthDays = month => {
 const first=dateFromDay(month+'-01'), size=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
 return Array.from({length:size},(_,i)=>shiftDay(month+'-01',i));
};
export const weekDays = day => { const offset=(dateFromDay(day).getDay()+6)%7; return Array.from({length:7},(_,i)=>shiftDay(day,i-offset)); };
export const dayDistance = (a,b) => Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);
export const habitScheduled = (habit,day) => day>=habit.date && (habit.weekdays || []).includes((dateFromDay(day).getDay()+6)%7+1);
export const habitStats = (habit,days,records,today) => {
 const scheduled=days.filter(day=>day<=today && habitScheduled(habit,day));
 const done=scheduled.filter(day=>(records[day]?.habitIds||[]).includes(habit.id)).length;
 return {scheduled:scheduled.length,done,percent:scheduled.length?Math.round(done/scheduled.length*100):0};
};
export const parseCents = value => {
 const input=String(value).trim().replace(',','.');
 if(!/^\d+(\.\d{1,2})?$/.test(input)) return null;
 const [whole,decimal='']=input.split('.');
 const cents=Number(whole)*100+Number(decimal.padEnd(2,'0'));
 return Number.isSafeInteger(cents)&&cents>0&&cents<=100000000000?cents:null;
};

export const validPlannerDay = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(dateFromDay(value).getTime()) && localDay(dateFromDay(value))===value;
export const validPlannerTime = value => typeof value==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export const matchesPlannerSearch = (item,query) => {
 const normalize = value => String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 return [item.title,item.notes,...(Array.isArray(item.checklist)?item.checklist.map(entry=>entry?.text):[])].some(value=>normalize(value).includes(normalize(query)));
};
export const recurringTaskScheduled = (item,day) => item.type==='recurringTask' && validPlannerDay(day) && validPlannerDay(item.date) && habitScheduled(item,day);
export const taskOccursOn = (item,day) => item.type==='task' ? item.date===day : recurringTaskScheduled(item,day);
export const taskDoneOn = (item,day,records={}) => item.type==='recurringTask' ? (records[day]?.recurringTaskIds||[]).includes(item.id) : !!item.done;
export const tasksForDay = (items,day,records={}) => items.filter(item=>taskOccursOn(item,day)).map(item=>({...item,done:taskDoneOn(item,day,records)})).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
// Priorities reference existing planner items and belong to a specific local day.
export const priorityOccursOn = (item,day) => validPlannerDay(day) && (taskOccursOn(item,day) || (['event','countdown','goal'].includes(item.type)&&item.date===day) || (item.type==='habit'&&validPlannerDay(item.date)&&habitScheduled(item,day)));
export const priorityItemsForDay = (items,day,records={}) => items.filter(item=>priorityOccursOn(item,day)).map(item=>({...item,done:item.type==='habit'?(records[day]?.habitIds||[]).includes(item.id):taskOccursOn(item,day)?taskDoneOn(item,day,records):!!item.done})).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
export const activePriorityIds = (items,day,record={}) => [...new Set(record.priorities||[])].filter(id=>items.some(item=>item.id===id&&priorityOccursOn(item,day))).slice(0,3);
export const localClock = (date=new Date()) => String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0');
// null records means day history is not available: do not announce an already
// completed recurring task or habit based on missing data.
export const plannerReminders = (items,today,records=null,clock='00:00') => {
 if(!validPlannerDay(today))return [];
 const result=[], tomorrow=shiftDay(today,1);
 for(const item of items){
   if(!item.remind||!validPlannerDay(item.date))continue;
   if(item.type==='habit'){
     if(records!==null&&habitScheduled(item,today)&&!(records[today]?.habitIds||[]).includes(item.id)&&(!item.time||clock>=item.time))
       result.push({...item,date:today,noticeId:item.id+':'+today});
   }else if(item.type==='recurringTask'){
     // A task series gets one actionable notice: today's unfinished occurrence,
     // or tomorrow's occurrence if today is not scheduled/already complete.
     if(records===null)continue;
     const date=[today,tomorrow].find(day=>recurringTaskScheduled(item,day)&&!taskDoneOn(item,day,records));
     if(date)result.push({...item,date,noticeId:item.id+':'+date});
   }else if(['task','event','countdown'].includes(item.type)&&!item.done&&dayDistance(today,item.date)>=0&&dayDistance(today,item.date)<=1){
     result.push({...item,noticeId:item.id+':'+item.date});
   }
 }
 return result.sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
};
export const plannerFinancialDue = (notifications,day) => notifications.filter(item=>item.dueDate===day && item.status!=='paid' && item.status!=='dismissed' && (!item.sourceType||item.sourceType==='expense'));
export function goalLedgerChange(goal,operation) {
 if(!goal||goal.type!=='goal'||!Number.isSafeInteger(goal.savedCents)||goal.savedCents<0) throw Error('Meta inválida.');
 const ledger=Array.isArray(goal.ledger)?goal.ledger:[];
 if(operation.kind==='add'){
   const {id,cents,date}=operation;
   if(!id||!Number.isSafeInteger(cents)||cents<=0||!validPlannerDay(date)||ledger.length>=100) throw Error('Aporte inválido o historial completo (100 aportes).');
   if(ledger.some(entry=>entry.id===id)) return {savedCents:goal.savedCents,ledger};
   const savedCents=goal.savedCents+cents;
   if(!Number.isSafeInteger(savedCents)||savedCents>100000000000)throw Error('El aporte supera el máximo.');
   return {savedCents,ledger:[...ledger,{id,cents,date}]};
 }
 if(operation.kind==='undo'){
   const entry=ledger.find(value=>value.id===operation.id);
   if(!entry)throw Error('El aporte ya no existe.');
   if(!Number.isSafeInteger(entry.cents)||entry.cents<=0||entry.cents>goal.savedCents)throw Error('Historial inválido.');
   return {savedCents:goal.savedCents-entry.cents,ledger:ledger.filter(value=>value.id!==operation.id)};
 }
 throw Error('Operación inválida.');
}

export const MAX_TASK_CHECKLIST=20;
export function normalizeTaskChecklist(entries){
 if(!Array.isArray(entries)||entries.length>MAX_TASK_CHECKLIST)throw Error('Máximo 20 elementos en la lista.');
 const ids=new Set();
 return entries.map(entry=>{
   const id=entry?.id,text=typeof entry?.text==='string'?entry.text.trim():'';
   if(typeof id!=='string'||!/^[-a-zA-Z0-9]{1,40}$/.test(id)||ids.has(id)||!text||text.length>120||typeof entry.done!=='boolean')throw Error('Cada elemento de la lista debe tener entre 1 y 120 caracteres.');
   ids.add(id);return {id,text,done:entry.done};
 });
}
// Preserve checks recorded on another device while the task editor is open.
export function mergeTaskChecklist(draft,current){
 const previous=new Map((Array.isArray(current)?current:[]).map(entry=>[entry.id,entry.done]));
 return normalizeTaskChecklist(draft).map(entry=>({...entry,done:previous.has(entry.id)?previous.get(entry.id)===true:false}));
}
export function checkTaskEntry(entries,id,done){
 if(typeof done!=='boolean')throw Error('Estado inválido.');
 const list=normalizeTaskChecklist(entries);
 if(!list.some(entry=>entry.id===id))throw Error('El elemento ya no existe.');
 return list.map(entry=>entry.id===id?{...entry,done}:entry);
}

// Explicit desired state makes retries idempotent; stale deleted/rescheduled
// IDs do not consume one of the three slots.
export function priorityChange(previous,id,activeIds,desired){
 if(typeof desired!=='boolean'||!Array.isArray(activeIds)||!activeIds.includes(id))throw Error('La actividad no está programada para ese día.');
 const old=[...new Set((Array.isArray(previous)?previous:[]).filter(value=>activeIds.includes(value)))];
 if(!desired)return old.filter(value=>value!==id);
 if(old.includes(id))return old;
 if(old.length>=3)throw Error('Elegí hasta tres prioridades.');
 return [...old,id];
}

// Classic reminders reuse one-off tasks with an enabled alert.
export function classicReminderGroups(items,today){
 const result={overdue:[],today:[],upcoming:[],done:[]};
 for(const item of items){
  if(item.type!=='task'||item.remind!==true||!validPlannerDay(item.date))continue;
  result[item.done?'done':item.date<today?'overdue':item.date===today?'today':'upcoming'].push(item);
 }
 for(const group of Object.values(result))group.sort((a,b)=>(a.date+(a.time||'09:00')).localeCompare(b.date+(b.time||'09:00'))||String(a.id).localeCompare(String(b.id)));
 result.done.reverse();return result;
}
