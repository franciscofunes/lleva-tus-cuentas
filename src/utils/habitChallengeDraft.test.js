import {readChallengeDraft,writeChallengeDraft} from './habitChallengeDraft';
const c={frequency:'daily',period:'2026-12-25',question:'Pregunta'};
beforeEach(()=>sessionStorage.clear());
test('isolates account, habit, period and question',()=>{
 writeChallengeDraft('a','h',c.period,c,'Respuesta');
 expect(readChallengeDraft('b','h',c.period,c)).toBe('');
 expect(readChallengeDraft('a','other',c.period,c)).toBe('');
 expect(readChallengeDraft('a','h',c.period,{...c,period:'2026-12-26'})).toBe('');
 expect(readChallengeDraft('a','h',c.period,c)).toBe('Respuesta');
 expect(readChallengeDraft('a','h',c.period,{...c,question:'Otra'})).toBe('');
});
test('expires and clears drafts',()=>{
 const clock=jest.spyOn(Date,'now').mockReturnValue(1000);
 try{writeChallengeDraft('a','h',c.period,c,'Respuesta');clock.mockReturnValue(1801001);expect(readChallengeDraft('a','h',c.period,c)).toBe('');writeChallengeDraft('a','h',c.period,c,'Respuesta');writeChallengeDraft('a','h',c.period,c,'');expect(readChallengeDraft('a','h',c.period,c)).toBe('');}finally{clock.mockRestore();}
});
