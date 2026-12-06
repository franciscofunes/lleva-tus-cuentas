import { auth, firestore } from '../shared/config/firebase/firebase.config';
import { mergeCategories } from '../utils/customCategories';
import { buildMonthlyGoalFlow, goalMonth, savingsGoalProgress } from '../utils/savingsGoals';
import { localDay } from '../utils/personalPlanner';

const owner = uid => {
  if (!uid || auth.currentUser?.uid !== uid) throw Error('Sesión inválida.');
  return firestore.collection('users').doc(uid);
};
export async function queryMonthlyGoalFlow(uid,today=localDay()) {
  const user = owner(uid), {from,to}=goalMonth(today);
  const [expenses,shared,custom] = await Promise.all([
    user.collection('expenses').where('selectedDate','>=',from).where('selectedDate','<=',to).orderBy('selectedDate','desc').limit(1201).get(),
    firestore.collection('categories').get(),
    user.collection('customCategories').get(),
  ]);
  owner(uid);
  if(expenses.docs.length>1200) throw Error('Demasiados movimientos para calcular un total completo.');
  const rows = snap=>snap.docs.map(doc=>({id:doc.id,...doc.data()}));
  return buildMonthlyGoalFlow(rows(expenses),mergeCategories(rows(shared),rows(custom)),today);
}
export async function querySavingsGoals(uid,today=localDay()) {
  const snapshot=await owner(uid).collection('plannerItems').where('type','==','goal').limit(301).get();
  owner(uid);
  if(snapshot.docs.length>300) throw Error('Demasiadas metas para mostrar un resultado completo.');
  const goals=snapshot.docs.map(doc=>doc.data());
  let flow=null;
  if(goals.some(goal=>goal.goalMode==='monthlyFlow' && goal.date>=today)){
    try { flow=await queryMonthlyGoalFlow(uid,today); } catch { /* manual goals remain available */ }
  }
  owner(uid);
  return {scope:'savings-goals',month:today.slice(0,7),asOf:today,flowStatus:flow?.status||'unavailable',
    goals:goals.map(goal=>({title:String(goal.title||'').slice(0,120),currency:goal.currency,date:goal.date,...savingsGoalProgress(goal,flow,today)}))};
}
