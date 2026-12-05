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
