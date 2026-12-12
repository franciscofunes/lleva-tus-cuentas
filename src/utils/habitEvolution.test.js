import {evolutionProgress,validChallengeAward,evolutionLevels,learningEvidence} from './habitEvolution';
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
