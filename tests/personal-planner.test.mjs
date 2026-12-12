import test from 'node:test';
import assert from 'node:assert/strict';
import {weekDays,monthDays,habitStats,parseCents,dayDistance} from '../src/utils/personalPlanner.js';
test('week starts Monday and monthly progress ignores future and unscheduled dates',()=>{
 const week=weekDays('2026-12-05');
 assert.equal(week[0],'2026-11-30');assert.equal(week[6],'2026-12-06');
 assert.deepEqual(habitStats({id:'h',date:'2026-11-30',weekdays:[1,3,7]},week,{'2026-11-30':{habitIds:['h']}},'2026-12-05'),{scheduled:2,done:1,percent:50});
 assert.equal(monthDays('2028-02').length,29);
 assert.equal(dayDistance('2026-12-31','2027-01-01'),1);
});
test('integer cents prevent currency rounding errors',()=>{
 assert.equal(parseCents('100,25'),10025);assert.equal(parseCents('1.001'),null);assert.equal(parseCents('-1'),null);
});

import {validPlannerDay,validPlannerTime,matchesPlannerSearch,plannerReminders,plannerFinancialDue,goalLedgerChange} from '../src/utils/personalPlanner.js';
test('search, valid dates, upcoming reminders and financial isolation',()=>{
 assert.equal(validPlannerDay('2026-02-30'),false);
 assert.equal(validPlannerTime('25:00'),false);
 assert.equal(matchesPlannerSearch({title:'Próximo pago'},'proximo'),true);
 const rows=[{id:'a',type:'task',date:'2026-12-05',remind:true},{id:'b',type:'task',date:'2026-12-06',remind:true,done:true},{id:'c',type:'event',date:'2026-12-07',remind:true}];
 assert.deepEqual(plannerReminders(rows,'2026-12-05').map(i=>i.id),['a']);
 assert.deepEqual(plannerFinancialDue([{id:'a',dueDate:'2026-12-05',status:'active'},{id:'b',dueDate:'2026-12-05',status:'paid'}],'2026-12-05').map(i=>i.id),['a']);
});
test('ledger preserves legacy totals, supports undo and rejects repeated undo',()=>{
 const goal={type:'goal',savedCents:500};
 const add=goalLedgerChange(goal,{kind:'add',id:'one',cents:123,date:'2026-12-05'});
 assert.equal(add.savedCents,623);
 assert.deepEqual(goalLedgerChange({...goal,...add},{kind:'add',id:'one',cents:123,date:'2026-12-05'}),add);
 const undo=goalLedgerChange({...goal,...add},{kind:'undo',id:'one'});
 assert.deepEqual(undo,{savedCents:500,ledger:[]});
 assert.throws(()=>goalLedgerChange({...goal,...undo},{kind:'undo',id:'one'}));
});

import {readFileSync} from 'node:fs';
test('planner rule snippet contains exactly one match per collection and intact time validation',()=>{
 const rules=readFileSync(new URL('../firestore.rules.personalPlanner',import.meta.url),'utf8');
 assert.equal((rules.match(/match \/users\/\{uid\}\/plannerItems/g)||[]).length,1);
 assert.equal((rules.match(/match \/users\/\{uid\}\/plannerDays/g)||[]).length,1);
 assert.ok(rules.includes("d.time.matches('^([01][0-9]|2[0-3]):[0-5][0-9]$')"));
 assert.ok(rules.includes('request.auth.uid == uid'));
});

import {tasksForDay,taskDoneOn,activePriorityIds,recurringTaskScheduled} from '../src/utils/personalPlanner.js';
test('weekly recurring tasks are scheduled by local weekdays with independent completions',()=>{
 const series={id:'weekly',type:'recurringTask',date:'2026-12-01',weekdays:[2,4],remind:true,time:'08:00'};
 const records={'2026-12-03':{recurringTaskIds:['weekly']}};
 assert.equal(recurringTaskScheduled(series,'2026-11-26'),false);
 assert.equal(recurringTaskScheduled(series,'2026-12-04'),false);
 assert.equal(tasksForDay([series],'2026-12-03',records)[0].done,true);
 assert.equal(taskDoneOn(series,'2026-12-08',records),false);
 assert.deepEqual(activePriorityIds([series],'2026-12-03',{priorities:['deleted','weekly']}),['weekly']);
 assert.deepEqual(activePriorityIds([series],'2026-12-04',{priorities:['weekly']}),[]);
});
test('recurring reminders do not repeat completed tasks or habits and respect habit time',()=>{
 const series={id:'r',type:'recurringTask',date:'2026-12-01',weekdays:[6,7],remind:true};
 const habit={id:'h',type:'habit',date:'2026-12-01',weekdays:[6],remind:true,time:'09:00'};
 const day='2026-12-05',records={[day]:{recurringTaskIds:['r']}};
 assert.deepEqual(plannerReminders([series,habit],day,null,'10:00'),[]);
 assert.deepEqual(plannerReminders([series,habit],day,records,'08:59').map(i=>i.noticeId),['r:2026-12-06']);
 assert.deepEqual(plannerReminders([series,habit],day,records,'09:00').map(i=>i.noticeId),['h:2026-12-05','r:2026-12-06']);
 records[day].habitIds=['h'];
 assert.deepEqual(plannerReminders([series,habit],day,records,'10:00').map(i=>i.noticeId),['r:2026-12-06']);
});

import {normalizeTaskChecklist,mergeTaskChecklist,checkTaskEntry} from '../src/utils/personalPlanner.js';
test('checklist validates entries, preserves cross-device check state and searches notes',()=>{
 const a={id:'a',text:' Leche ',done:false},b={id:'b',text:'Pan',done:false};
 assert.deepEqual(normalizeTaskChecklist([a,b]),[{...a,text:'Leche'},b]);
 assert.throws(()=>normalizeTaskChecklist([a,a]));
 assert.throws(()=>normalizeTaskChecklist([{...a,text:' '}]));
 assert.throws(()=>normalizeTaskChecklist(Array.from({length:21},(_,i)=>({...a,id:String(i)}))));
 assert.deepEqual(mergeTaskChecklist([a,b],[{...a,done:true}]),[{...a,text:'Leche',done:true},b]);
 assert.equal(checkTaskEntry([a,b],'a',true)[0].done,true);
 assert.equal(checkTaskEntry([a,b],'a',true)[1].done,false);
 assert.equal(matchesPlannerSearch({title:'Compras',notes:'Supermercado',checklist:[a]},'leche'),true);
 assert.equal(matchesPlannerSearch({title:'Compras',notes:'Supermercado'},'supermercado'),true);
});

import {priorityChange} from '../src/utils/personalPlanner.js';
test('priority desired state supports idempotent retry, stale cleanup and three-slot cap',()=>{
 assert.deepEqual(priorityChange(['old'],'r',['r','a','b','c'],true),['r']);
 assert.deepEqual(priorityChange(['r'],'r',['r','a','b','c'],true),['r']);
 assert.deepEqual(priorityChange(['r'],'r',['r','a'],false),[]);
 assert.deepEqual(priorityChange([],'r',['r'],false),[]);
 assert.throws(()=>priorityChange(['a','b','c'],'r',['r','a','b','c'],true));
 assert.throws(()=>priorityChange([],'r',['a'],true));
});

import {classicReminderGroups} from '../src/utils/personalPlanner.js';
test('classic reminder groups distinguish overdue, today, future and completed without duplicating ordinary tasks',()=>{
 const task=(id,date,done=false)=>({id,type:'task',date,done,remind:true});
 const groups=classicReminderGroups([task('a','2026-12-05'),task('b','2026-12-06'),task('c','2026-12-07'),task('d','2026-12-05',true),{...task('e','2026-12-06'),remind:false},{...task('f','2026-12-06'),type:'habit'}],'2026-12-06');
 assert.deepEqual(Object.values(groups).map(group=>group.map(item=>item.id)),[['a'],['b'],['c'],['d']]);
});

import {priorityItemsForDay} from '../src/utils/personalPlanner.js';
test('daily priorities include scheduled events, dates, reminders, habits and goals, and exclude other dates',()=>{
 const day='2026-12-11',items=[
 {id:'task',type:'task',date:day,done:false},
 {id:'reminder',type:'task',date:day,remind:true},
 {id:'event',type:'event',date:day},
 {id:'date',type:'countdown',date:day},
 {id:'habit',type:'habit',date:'2026-12-01',weekdays:[5]},
 {id:'goal',type:'goal',date:day},
 {id:'future',type:'event',date:'2026-12-12'},
 {id:'off',type:'habit',date:'2026-12-01',weekdays:[6]},
 ];
 const records={[day]:{habitIds:['habit'],priorities:['event','date','habit','goal']}};
 assert.deepEqual(priorityItemsForDay(items,day,records).map(i=>i.id),['task','reminder','event','date','habit','goal']);
 assert.equal(priorityItemsForDay(items,day,records).find(i=>i.id==='habit').done,true);
 assert.deepEqual(activePriorityIds(items,day,records[day]),['event','date','habit']);
 assert.deepEqual(activePriorityIds(items,day,{priorities:['future','off','deleted','event','event','goal']}),['event','goal']);
});
