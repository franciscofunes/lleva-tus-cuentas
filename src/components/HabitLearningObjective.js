import React from 'react';
const objectives=new Map([
 ['reinforce','Reforzar un concepto que necesita más práctica.'],
 ['retrieval','Recuperar conocimientos practicados anteriormente.'],
 ['transfer','Aplicar conocimientos previos a un contexto nuevo.'],
 ['explore','Explorar una idea nueva o relacionada.']
]);
export default function HabitLearningObjective({challenge}){
 const description=challenge?.mode==='quiz'?objectives.get(challenge.learningObjective):null;
 if(!description)return null;
 return <section aria-label="Objetivo sugerido" className="space-y-1 rounded-xl border border-violet-200 p-3 dark:border-violet-500/30">
 <h4 className="text-sm font-semibold text-violet-700 dark:text-violet-300">¿Por qué este desafío?</h4>
 <p className="text-sm break-words">{description}</p>
 <p className="text-xs text-slate-600 dark:text-slate-300">Objetivo sugerido al generar la pregunta; no garantiza que la IA lo haya seguido ni mide tu dominio.</p>
 </section>;
}
