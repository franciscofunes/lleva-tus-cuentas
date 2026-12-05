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
