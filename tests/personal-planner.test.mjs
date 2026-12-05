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
