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
 return normalize(item.title).includes(normalize(query));
};
export const plannerReminders = (items,today) => items.filter(item=>{
 if(!item.remind || !['task','event','countdown'].includes(item.type) || item.done || !validPlannerDay(item.date)) return false;
 const remaining=dayDistance(today,item.date);
 return remaining>=0 && remaining<=1;
}).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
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
