import {evolutionProgress,validChallengeAward,evolutionLevels} from './habitEvolution';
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
