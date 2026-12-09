// Personal progression, not a measure of health or moral worth.
export const evolutionLevels=[
 {name:'Semilla',xp:0},{name:'Exploración',xp:50},{name:'Conciencia',xp:150},
 {name:'Constancia',xp:300},{name:'Equilibrio',xp:500},{name:'Propósito',xp:800},
 {name:'Disciplina',xp:1200},{name:'Sabiduría práctica',xp:1800},
 {name:'Plenitud',xp:2600},{name:'Eudaimonía',xp:3600}
];
export function evolutionProgress(data={}){
 const count=value=>Number.isSafeInteger(value)&&value>=0?value:0;
 const xp=count(data.xp),completed=count(data.completed),weekly=count(data.weekly);
 const index=evolutionLevels.reduce((i,level,j)=>xp>=level.xp?j:i,0),level=evolutionLevels[index],next=evolutionLevels[index+1]||null;
 const achievements=[{name:'Primer paso',unlocked:completed>=1,description:'1 desafío'},{name:'Ritmo propio',unlocked:completed>=5,description:'5 desafíos'},{name:'Constancia consciente',unlocked:completed>=25,description:'25 desafíos'},{name:'Cien aprendizajes',unlocked:completed>=100,description:'100 desafíos'},{name:'Mirada semanal',unlocked:weekly>=4,description:'4 reflexiones semanales'}];
 return {xp,completed,weekly,index,level,next,percent:next?Math.floor((xp-level.xp)*100/(next.xp-level.xp)):100,achievements};
}
export function validChallengeAward(award){return !!award&&award.base===10&&Number.isInteger(award.bonus)&&award.bonus>=0&&award.bonus<=10&&award.xp===award.base+award.bonus;}
