// Synthetic QA only; never included in the production entry point.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import HabitChallenge from '../../src/components/HabitChallenge';
import HabitLearningAnalytics from '../../src/components/HabitLearningAnalytics';
import GenericModal from '../../src/components/GenericModal';
import { localReviewDay } from '../../src/utils/habitEvolution';
import { initializeTheme } from '../../src/shared/hooks/useDarkMode';

const field='min-h-11 min-w-0 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:border-slate-600 dark:bg-slate-900 dark:text-white';
const primary='inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl bg-violet-600 px-3 py-2.5 text-sm font-bold text-white transition-colors hover:bg-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50';
const secondary='inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200';

const habits = [
 { id: 'learn', type: 'habit', title: 'Programación y arquitectura de aplicaciones' },
 { id: 'read', type: 'habit', title: 'Lectura y escritura' },
];
function Fixture() {
 const [challenge, setChallenge] = useState(false);
 const [learning, setLearning] = useState(false);
 const [parent, setParent] = useState(false);
 const [child, setChild] = useState(false);
 return <main className="mx-auto min-h-screen max-w-2xl space-y-4 p-4 text-slate-900 dark:text-slate-50">
  <h1 className="text-xl font-bold">Lita · datos de prueba</h1>
  <button className={primary} onClick={() => setChallenge(true)}>Desafío de prueba</button>
  <button className={secondary} onClick={() => setLearning(true)}>Abrir aprendizaje</button>
  <button className={secondary} onClick={() => setParent(true)}>Abrir formulario de prueba</button>
  {challenge && <HabitChallenge uid="synthetic-qa" habit={habits[0]} habits={habits} day={localReviewDay()} completed
    onClose={() => setChallenge(false)} onViewProgress={() => { setChallenge(false); setLearning(true); }}
    field={field} primary={primary} secondary={secondary} />}
  {learning && <GenericModal show dialogLabel="Aprendizaje de prueba" closeModal={() => setLearning(false)}
    component={<HabitLearningAnalytics uid="synthetic-qa" habits={habits} />} />}
  <GenericModal show={parent} dialogLabel="Formulario de prueba" closeModal={() => setParent(false)}
    component={<div className="space-y-3"><h2>Formulario de prueba</h2><label className="block">Respuesta de prueba<textarea className={field} rows={4}/></label>
    <details><summary className="min-h-11">Opciones de prueba</summary><button className={secondary}>Opción oculta</button></details>
    <button className={secondary} onClick={() => setChild(true)}>Abrir categoría</button></div>} />
  <GenericModal show={child} dialogLabel="Categoría de prueba" closeModal={() => setChild(false)}
    component={<div className="space-y-3"><h2>Categoría de prueba</h2><button className={primary}>Confirmar categoría</button></div>} />
 </main>;
}
initializeTheme();
createRoot(document.getElementById('root')).render(<Fixture />);
