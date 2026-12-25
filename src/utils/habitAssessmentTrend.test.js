import {habitAssessmentTrend} from './habitEvolution';
const row=(day,habitId='learn')=>({day,habitId,xp:10,base:10,bonus:0});
test('keeps dated zero grades distinct from missing grades',()=>{
 const graded={...row('2026-12-09'),evaluation:{status:'graded',version:1,rubric:{relevance:0,clarity:0,application:0}}};
 const result=habitAssessmentTrend([row('2026-12-10'),graded,graded,row('2026-12-08','other'),row('2026-02-30')],'learn');
 expect(result.map(r=>r.day)).toEqual(['2026-12-09','2026-12-10']);
 expect(result[0]).toMatchObject({count:1,graded:1,averages:{relevance:0,clarity:0,application:0}});
 expect(result[1]).toMatchObject({unknown:1,averages:null});
});
test('does not expand the global sample',()=>expect(habitAssessmentTrend([...Array(20).fill(row('2026-12-10','other')),row('2026-12-09')],'learn')).toEqual([]));
