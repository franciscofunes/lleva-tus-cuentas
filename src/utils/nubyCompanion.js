// N6a: bounded, non-financial check-in. Only the planner computes the local summary.
export const NUBY_COMPANION_FOCUSES=Object.freeze({
 habits:{label:'Hábitos de hoy',prompt:'¿Qué paso sostenible te gustaría intentar hoy, o qué descanso querés cuidar?'},
 goals:{label:'Metas personales',prompt:'¿Qué meta elegís conversar y cuál sería un paso pequeño, elegido por vos?'},
 learning:{label:'Aprendizajes',prompt:'¿Qué idea te gustaría conectar con algo que ya aprendiste?'}
});
export const NUBY_HABIT_STATES=Object.freeze({
 none:'Sin hábitos programados para hoy',
 pending:'Hay hábitos programados, ninguno marcado como realizado',
 partial:'Hay hábitos realizados y otros pendientes',
 complete:'Los hábitos programados están marcados como realizados'
});
const member=(obj,key)=>typeof key==='string'&&Object.prototype.hasOwnProperty.call(obj,key);
export function nubyHabitSnapshot(day,scheduledIds,completedIds,ready){
 if(!ready||typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Array.isArray(scheduledIds)||!Array.isArray(completedIds)||
    !scheduledIds.every(id=>typeof id==='string'&&id)||!completedIds.every(id=>typeof id==='string'&&id))return null;
 const scheduled=new Set(scheduledIds),done=new Set(completedIds);
 let completed=0;for(const id of scheduled)if(done.has(id))completed++;
 return {day,state:!scheduled.size?'none':!completed?'pending':completed===scheduled.size?'complete':'partial'};
}
// Date is kept locally to invalidate consent across days; it is NEVER sent.
export function nubyHabitSnapshotKey(snapshot){
 return snapshot&&typeof snapshot.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(snapshot.day)&&member(NUBY_HABIT_STATES,snapshot.state)?snapshot.day+':'+snapshot.state:null;
}
export function isNubyCompanion(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||value.consent!==true||!member(NUBY_COMPANION_FOCUSES,value.focus))return false;
 const keys=Object.keys(value);
 if(!keys.includes('consent')||!keys.includes('focus'))return false;
 if(keys.length===2)return true;
 return keys.length===3&&keys.includes('habitState')&&value.focus==='habits'&&member(NUBY_HABIT_STATES,value.habitState);
}
