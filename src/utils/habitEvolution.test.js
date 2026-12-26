import parityCases from './habitReviewParity.json';
import {assessmentSummary,evolutionProgress,validChallengeAward,evolutionLevels,learningEvidence,buildReviewQueue,localReviewDay} from './habitEvolution';
test('level boundaries, progress and achievements',()=>{
 expect(evolutionProgress({xp:49}).level.name).toBe('Semilla');
 expect(evolutionProgress({xp:50}).level.name).toBe('Exploración');
 expect(evolutionProgress({xp:100,completed:5,weekly:4}).percent).toBe(50);
 expect(evolutionProgress({xp:100,completed:5,weekly:4}).achievements.filter(a=>a.unlocked)).toHaveLength(3);
 expect(evolutionProgress({xp:10000}).next).toBeNull();
 expect(evolutionLevels).toHaveLength(10);
 expect(evolutionProgress({xp:-1}).xp).toBe(0);
});
test('validate server awards',()=>{
 expect(validChallengeAward({xp:20,base:10,bonus:10})).toBe(true);
 expect(validChallengeAward({xp:100,base:10,bonus:90})).toBe(false);
 expect(validChallengeAward(null)).toBe(false);
});

test('learning evidence counts completed quizzes and distinct practice days only',()=>{
 const entry={habitId:'a',mode:'quiz',day:'2026-12-06',question:'Pregunta',answer:'Respuesta',feedback:'Devolución'};
 const rows=[entry,{...entry,frequency:'weekly'},{...entry,day:'2026-12-05'},{...entry,day:'2026-02-30'},{...entry,mode:'reflection'},{...entry,habitId:'b'},{...entry,feedback:''}];
 expect(learningEvidence(rows,'a')).toMatchObject({completed:3,days:2,lastDay:'2026-12-06'});
 expect(learningEvidence(rows,'missing')).toEqual({completed:0,days:0,lastDay:null,recent:[]});
 expect(learningEvidence(null,'a').completed).toBe(0);
});

const observed=(day,concept='Redis',status='demonstrated',patch={})=>{
 const answer=concept+' permite guardar claves en memoria';
 return {habitId:'a',mode:'quiz',day,period:day,frequency:'daily',title:'Programación',question:'Explicá el concepto',answer,feedback:'Devolución',knowledgeDay:day,knowledgeObservation:JSON.stringify({concept,quote:answer,status}),...patch};
};
test('review queue respects calendar intervals and prioritizes due reinforcement before routine recall',()=>{
 const rows=[observed('2026-11-30','Redis'),observed('2026-12-11','Cache','partial'),observed('2026-12-10','TTL'),observed('2026-12-01','Índice'),observed('2026-12-05','Indice')];
 const result=buildReviewQueue(rows,'a','2026-12-12');
 expect(result.map(x=>[x.key,x.dueDay,x.due])).toEqual([['cache','2026-12-12',true],['redis','2026-12-03',true],['indice','2026-12-12',true],['ttl','2026-12-13',false]]);
 expect(result[2].confirmedDays).toBe(2);
 expect(localReviewDay(new Date(2026,11,12,23))).toBe('2026-12-12');
});
test('duplicate days do not inflate intervals; a conflicting or recent error resets the streak',()=>{
 const first=observed('2026-12-01'),last=observed('2026-12-05');
 const weekly=observed('2026-12-05','Redis','misconception',{frequency:'weekly',period:'2026-11-30'});
 expect(buildReviewQueue([first,last,last],'a','2026-12-12')[0]).toMatchObject({confirmedDays:2,intervalDays:7});
 expect(buildReviewQueue([first,last,weekly],'a','2026-12-12')[0]).toMatchObject({confirmedDays:0,reinforce:true,intervalDays:1,dueDay:'2026-12-06'});
});
test('invalid, future, sensitive, unrelated or ungrounded observations are ignored',()=>{
 const row=observed('2026-12-01');
 const rows=[{...row,habitId:'b'},{...row,mode:'reflection'},{...row,feedback:''},{...row,knowledgeDay:'2026-12-02'},{...row,answer:'No coincide'},{...row,knowledgeObservation:'bad json'},observed('2026-12-13'),observed('2026-02-30'),observed('2026-12-01','Medicación'),{...row,knowledgeObservation:JSON.stringify({concept:'Red',quote:row.answer,status:'demonstrated'})}];
 expect(buildReviewQueue(rows,'a','2026-12-12')).toEqual([]);
 expect(buildReviewQueue([row],'a','invalid')).toEqual([]);
 expect(buildReviewQueue([row],'a','2026-12-01')[0].due).toBe(false);
});

test('future reinforcement does not outrank due retrieval; future reviews remain chronological',()=>{
 const rows=[observed('2026-12-01','Redis'),observed('2026-12-12','Cache','partial'),observed('2026-12-11','TTL')];
 expect(buildReviewQueue(rows,'a','2026-12-12').map(x=>x.key)).toEqual(['redis','cache','ttl']);
});

test.each(parityCases)('shared scheduling policy: $name',({today,observations,expected})=>{
 const rows=observations.map(([concept,day,status])=>observed(day,concept,status));
 expect(buildReviewQueue(rows,'a',today).find(item=>item.due)?.concept??null).toBe(expected);
});

test('assessment bonuses stay separated without guessing legacy kinds',()=>{
 const row={habitId:'a',day:'2026-12-06',xp:20,base:10,bonus:10,evaluation:{status:'graded',version:1,rubric:{relevance:2,clarity:2,application:2}}};
 const s=assessmentSummary([{...row,assessmentKind:'knowledge'},{...row,habitId:'b',assessmentKind:'response_quality'},{...row,habitId:'c'}]);
 expect(s).toMatchObject({participation:30,learning:10,quality:10,unclassified:10,graded:3});
});

test('criterion averages never mix knowledge, quality and legacy',()=>{
 const row={habitId:'a',day:'2026-12-06',xp:20,base:10,bonus:10,evaluation:{status:'graded',version:1,rubric:{relevance:2,clarity:2,application:2}}};
 const low={...row,habitId:'b',xp:10,bonus:0,evaluation:{status:'graded',version:1,rubric:{relevance:0,clarity:0,application:0}}};
 const s=assessmentSummary([{...row,assessmentKind:'knowledge'},{...low,assessmentKind:'response_quality'},{...row,habitId:'c'}]);
 expect(s.byKind.knowledge.averages.clarity).toBe(2);
 expect(s.byKind.response_quality.averages.clarity).toBe(0);
 expect(s.byKind.unclassified.count).toBe(1);
});
