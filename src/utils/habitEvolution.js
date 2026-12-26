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

/** A read-only summary of saved quiz evidence, never an AI mastery estimate. */
export function learningEvidence(rows,habitId){
 const validDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T12:00:00Z'))&&new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day;
 const entries=(Array.isArray(rows)?rows:[]).filter(r=>r&&r.habitId===habitId&&r.mode==='quiz'&&validDay(r.day)&&typeof r.question==='string'&&r.question.trim()&&typeof r.answer==='string'&&r.answer.trim()&&typeof r.feedback==='string'&&r.feedback.trim()).sort((a,b)=>b.day.localeCompare(a.day));
 return {completed:entries.length,days:new Set(entries.map(r=>r.day)).size,lastDay:entries[0]?.day||null,recent:entries.slice(0,5)};
}

const reviewDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day;
const normalizeConcept=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
// Mirrors Lita's educational-only guard. Keep in sync with habitScoring.ts.
const sensitiveReview=/salud|medic|vitamin|peso|dieta|calor[ií]a|ejercicio|gimnas|entren|aliment|ansiedad|depres|terapia|sue[nñ]o|dorm|ayuno|relig|oraci[oó]n|alcohol|adicci|embaraz|dolor|health|weight|workout|diet|sleep|drug|pill|fitness|mental|food|running|correr|caminar/i;
export function localReviewDay(date=new Date()){
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
/** Read-only projection of persisted observations. Never infer from XP or feedback. */
export function buildReviewQueue(rows,habitId,today){
 if(!reviewDay(today)||typeof habitId!=='string'||!habitId)return [];
 const groups=new Map(),seen=new Set();
 const ordered=(Array.isArray(rows)?rows:[]).filter(r=>r&&r.habitId===habitId&&reviewDay(r.day)&&r.day<=today).sort((a,b)=>b.day.localeCompare(a.day)).slice(0,128);
 for(const row of ordered){
  if(row.mode!=='quiz'||row.knowledgeDay!==row.day||typeof row.title!=='string'||typeof row.question!=='string'||!row.question.trim()||typeof row.answer!=='string'||!row.answer.trim()||typeof row.feedback!=='string'||!row.feedback.trim()||typeof row.knowledgeObservation!=='string'||row.knowledgeObservation.length>2000||!['daily','weekly'].includes(row.frequency)||!reviewDay(row.period)||sensitiveReview.test(row.title+' '+row.question+' '+row.answer))continue;
  const id=row.frequency+'-'+row.period;
  if(seen.has(id))continue;
  try{
   const o=JSON.parse(row.knowledgeObservation);
   if(!o||typeof o.concept!=='string'||typeof o.quote!=='string'||!['demonstrated','partial','misconception'].includes(o.status))continue;
   const concept=o.concept.trim(),quote=o.quote.trim(),key=normalizeConcept(concept);
   if(!key||concept.length>80||quote.length<12||quote.length>240||!row.answer.includes(quote)||!(' '+normalizeConcept(quote)+' ').includes(' '+key+' ')||sensitiveReview.test(concept+' '+quote))continue;
   seen.add(id);
   const group=groups.get(key)||{key,concept,days:new Map()};
   const previous=group.days.get(row.day);
   group.days.set(row.day,previous===false?false:o.status==='demonstrated');
   groups.set(key,group);
  }catch{/* Invalid stored observation is not evidence. */}
 }
 return Array.from(groups.values()).map(group=>{
  const dates=Array.from(group.days.entries()).sort((a,b)=>b[0].localeCompare(a[0]));
  const lastDay=dates[0][0],firstNegative=dates.findIndex(([,positive])=>!positive);
  const confirmedDays=firstNegative<0?dates.length:firstNegative;
  const reinforce=confirmedDays===0;
  const intervalDays=reinforce?1:[3,7,15,30][Math.min(confirmedDays-1,3)];
  const date=new Date(lastDay+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+intervalDays);
  const dueDay=date.toISOString().slice(0,10);
  return {key:group.key,concept:group.concept,lastDay,confirmedDays,reinforce,intervalDays,dueDay,due:dueDay<=today};
 }).sort((a,b)=>Number(b.due)-Number(a.due)||(a.due&&b.due?Number(b.reinforce)-Number(a.reinforce):0)||a.dueDay.localeCompare(b.dueDay)||Number(b.reinforce)-Number(a.reinforce)||a.concept.localeCompare(b.concept));
}

export function assessmentSummary(rows){
 const seen=new Set(),keys=['relevance','clarity','application'],groups={knowledge:{count:0,totals:[0,0,0]},response_quality:{count:0,totals:[0,0,0]},unclassified:{count:0,totals:[0,0,0]}};
 const s={count:0,participation:0,learning:0,quality:0,unclassified:0,graded:0,ungraded:0,unknown:0,byKind:{}};
 for(const row of (Array.isArray(rows)?rows:[]).slice(0,20)){
  if(!validChallengeAward(row)||!reviewDay(row.day)||typeof row.habitId!=='string'||!row.habitId)continue;
  const id=JSON.stringify([row.habitId,row.day]);if(seen.has(id))continue;seen.add(id);
  s.count++;s.participation+=row.base;
  const e=row.evaluation,r=e?.rubric;
  if(e?.status==='graded'&&e.version===1&&r&&keys.every(k=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=2)&&Math.floor((r.relevance*4+r.clarity*3+r.application*3)/2)===row.bonus){s.graded++;if(row.assessmentKind==='knowledge')s.learning+=row.bonus;else if(row.assessmentKind==='response_quality')s.quality+=row.bonus;else s.unclassified+=row.bonus;const group=groups[row.assessmentKind==='knowledge'||row.assessmentKind==='response_quality'?row.assessmentKind:'unclassified'];group.count++;keys.forEach((k,i)=>{group.totals[i]+=r[k];});}
  else if(e?.status==='ungraded'&&e.version===1&&row.bonus===0)s.ungraded++;
  else {s.unknown++;s.unclassified+=row.bonus;}
 }
 for(const [kind,g] of Object.entries(groups))if(g.count)s.byKind[kind]={count:g.count,averages:Object.fromEntries(keys.map((k,i)=>[k,g.totals[i]/g.count]))};
 return s;
}

/** Dated observations, not a mastery estimate. Keep the global receipt window. */
export function habitAssessmentTrend(rows,habitId){
 if(typeof habitId!=='string'||!habitId)return [];
 const days=new Map();
 for(const row of (Array.isArray(rows)?rows:[]).slice(0,20)){
  if(row?.habitId!==habitId||!reviewDay(row.day))continue;
  const group=days.get(row.day)||[];group.push(row);days.set(row.day,group);
 }
 return Array.from(days,([day,group])=>({day,...assessmentSummary(group)})).filter(row=>row.count>0).sort((a,b)=>a.day.localeCompare(b.day));
}

/** Owner-scoped, bounded view of answered history, including non-graded modes. */
export function habitPracticeSummary(rows,habitId){
 const counts={auto:0,quiz:0,reflection:0,action:0,unknown:0},seen=new Set();
 const answered=(Array.isArray(rows)?rows:[]).slice(0,12).filter(row=>{
  if(!row||row.habitId!==habitId||!reviewDay(row.day)||typeof row.question!=='string'||!row.question.trim()||typeof row.answer!=='string'||!row.answer.trim()||typeof row.feedback!=='string'||!row.feedback.trim())return false;
  const key=row.id||JSON.stringify([row.day,row.frequency,row.period]);if(seen.has(key))return false;seen.add(key);return true;
 });
 for(const row of answered){const mode=['auto','quiz','reflection','action'].includes(row.mode)?row.mode:'unknown';counts[mode]++;}
 return {answered:answered.length,counts,other:answered.filter(row=>row.mode!=='quiz').sort((a,b)=>b.day.localeCompare(a.day))};
}
