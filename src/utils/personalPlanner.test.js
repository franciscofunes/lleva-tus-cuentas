import {weekDays,habitStats,parseCents,dayDistance} from './personalPlanner';
test('week starts Monday and monthly progress ignores unscheduled and future days',()=>{
 const week=weekDays('2026-12-05');expect(week[0]).toBe('2026-11-30');expect(week[6]).toBe('2026-12-06');
 expect(habitStats({id:'h',date:'2026-11-30',weekdays:[1,3,7]},week,{'2026-11-30':{habitIds:['h']}},'2026-12-05')).toEqual({scheduled:2,done:1,percent:50});
 expect(dayDistance('2026-12-31','2027-01-01')).toBe(1);
});
test('money is represented in integer cents',()=>{expect(parseCents('100,25')).toBe(10025);expect(parseCents('1.001')).toBeNull();expect(parseCents('-1')).toBeNull();});
