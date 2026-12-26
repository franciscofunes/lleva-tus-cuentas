import React from 'react';
import {validChallengeAward} from '../utils/habitEvolution';
const knowledgeCriteria=[['relevance','Relevancia',4],['clarity','Claridad conceptual',3],['application','Aplicación práctica',3]];
export default function HabitEvaluation({challenge}){
 const knowledge=challenge.mode==='quiz'||!challenge.mode;
 const heading=knowledge?'Evaluación de conocimientos':'Calidad de la respuesta';
 const criteria=knowledge?knowledgeCriteria:[['relevance','Pertinencia',4],['clarity','Claridad',3],['application','Desarrollo y aplicación',3]];
 const e=challenge.evaluation,r=e?.rubric,a=challenge.award;
 const graded=e?.status==='graded'&&e.version===1&&validChallengeAward(a)&&r&&criteria.every(([k])=>Number.isInteger(r[k])&&r[k]>=0&&r[k]<=2)&&Math.floor(criteria.reduce((sum,[k,,w])=>sum+r[k]*w,0)/2)===a.bonus;
 const ungraded=e?.status==='ungraded'&&e.version===1&&validChallengeAward(a)&&a.bonus===0;
 return <section aria-label={heading} className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-50">
 <h4 className="text-sm font-semibold">{heading}</h4>
 {graded?<><p className="text-xs text-slate-600 dark:text-slate-300">0: no demostrado · 1: parcial · 2: demostrado</p>
 {criteria.map(([k,label,w])=>{const quote=e.evidence?.[k];const validQuote=r[k]>0&&typeof quote==='string'&&quote.length>=3&&quote.length<=160&&typeof challenge.answer==='string'&&challenge.answer.includes(quote);return <div key={k} className="space-y-1">
 <div className="flex items-start justify-between gap-2 text-sm"><span className="break-words">{label} <span className="text-xs text-slate-600 dark:text-slate-300">({w*10}%)</span></span><strong className="shrink-0 tabular-nums">{r[k]}/2</strong></div>
 <div aria-hidden="true" className="h-2 rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-2 rounded-full bg-violet-600 dark:bg-violet-400" style={{width:r[k]*50+'%'}}/></div>
 {validQuote&&<blockquote className="break-words border-l-2 border-violet-400 pl-2 text-xs text-slate-700 dark:text-slate-200">“{quote}”</blockquote>}
 </div>;})}
 <p className="text-xs text-slate-600 dark:text-slate-300">Evaluación orientativa de IA. Las citas no garantizan que la interpretación sea correcta.</p></>:<p className="text-sm text-slate-600 dark:text-slate-300">{ungraded?'Participación registrada, sin calificación.':'No hay una evaluación verificable para este desafío.'}</p>}
 </section>;
}
