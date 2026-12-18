// Test-only replacement for the habit service: no credentials, network or database.
import { localReviewDay } from '../../src/utils/habitEvolution';
const question = '¿Cómo se organiza la información de una aplicación?';
const feedback = ('Buen ejemplo. Una estructura clara permite separar responsabilidades y revisar cambios. ' +
 'Contrastá cada decisión con los requisitos y explicá por qué elegiste ese enfoque. ').repeat(14);
const calls = [];
window.__fixtureCalls = calls;
export async function loadHabitChallengePreference() { return { mode: 'quiz', frequency: 'daily' }; }
export async function requestHabitChallenge(uid, payload) {
 if (uid !== 'synthetic-qa') throw new Error('Unexpected fixture identity');
 calls.push(payload.action);
 const base = { question, mode: 'quiz', frequency: 'daily', answer: '', feedback: '' };
 if (payload.action === 'open') return base;
 if (payload.action !== 'evaluate') throw new Error('Unknown fixture action');
 return { ...base, answer: payload.answer, feedback, award: { xp: 15, base: 10, bonus: 5 }, newlyAwarded: true };
}
function evidence(concept, day, status) {
 const answer = concept + ' permite organizar información de manera estructurada.';
 return { id: concept, habitId: 'learn', title: 'Programación', mode: 'quiz', frequency: 'daily',
  day, knowledgeDay: day, period: day, question: 'Explicá ' + concept, answer, feedback: 'Ejemplo de prueba.',
  knowledgeObservation: JSON.stringify({ concept, quote: answer, status }) };
}
export async function loadHabitChallengeHistory(uid, habitId) {
 calls.push('history');
 return habitId === 'learn' ? [evidence('Redis', '2020-01-01', 'partial')] : [];
}
export async function loadHabitReviewEvidence(uid, habitId) {
 calls.push('reviews');
 return habitId === 'learn' ? [evidence('Redis', '2020-01-01', 'partial'), evidence('SQL', localReviewDay(), 'demonstrated')] : [];
}
