import {assessmentSummary} from './habitEvolution';
test('participation and learning are separate from validated scores',()=>{
 const row={habitId:'learn',day:'2026-12-09',xp:10,base:10,bonus:0};
 const graded={...row,evaluation:{status:'graded',version:1,rubric:{relevance:0,clarity:0,application:0}}};
 const s=assessmentSummary([graded,graded,{...row,day:'2026-12-10'},{...row,day:'2026-12-11',evaluation:{status:'ungraded',version:1}},{...row,xp:99}]);
 expect(s).toMatchObject({count:3,participation:30,learning:0,graded:1,unknown:1,ungraded:1,averages:{relevance:0,clarity:0,application:0}});
});
test('empty or legacy history never invents averages',()=>expect(assessmentSummary([]).averages).toBeNull());
