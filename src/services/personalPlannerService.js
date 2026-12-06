import firebase from 'firebase/compat/app';
import { goalLedgerChange, localDay, validPlannerDay, taskOccursOn, mergeTaskChecklist, checkTaskEntry, priorityChange } from '../utils/personalPlanner';
import { auth, firestore } from '../shared/config/firebase/firebase.config';

const userRef = uid => {
 if (!uid || auth.currentUser?.uid!==uid) throw Error('Sesión inválida.');
 return firestore.collection('users').doc(uid);
};
const items = uid => userRef(uid).collection('plannerItems');
const days = uid => userRef(uid).collection('plannerDays');
export const watchPlannerItems = (uid,next,fail) => items(uid).orderBy('createdAt','desc').limit(300).onSnapshot(s=>next(s.docs.map(d=>({...d.data(),id:d.id}))),fail);
export const watchPlannerDays = (uid,start,end,next,fail) => days(uid).where(firebase.firestore.FieldPath.documentId(),'>=',start).where(firebase.firestore.FieldPath.documentId(),'<=',end).onSnapshot(s=>next(Object.fromEntries(s.docs.map(d=>[d.id,d.data()]))),fail);
export const createPlannerItem = (uid,item) => items(uid).add({...item,createdAt:firebase.firestore.FieldValue.serverTimestamp()});
export const updatePlannerItem = (uid,id,patch,knownType) => {
 const ref=items(uid).doc(id);
 const hasDate=Object.prototype.hasOwnProperty.call(patch,'date'),hasChecklist=Object.prototype.hasOwnProperty.call(patch,'checklist');
 if(!hasDate&&!hasChecklist)return ref.update(patch);
 if(hasDate&&!validPlannerDay(patch.date))throw Error('Fecha inválida.');
 // Non-task item types are immutable under planner rules; they have no
 // single-occurrence priority cleanup or checklist to merge.
 if(!hasChecklist&&['habit','recurringTask','event','countdown','goal'].includes(knownType))return ref.update(patch);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref), item=snapshot.data();
   if(!item)throw Error('El elemento ya no existe.');
   if(hasDate&&item.type==='task'&&item.date!==patch.date){
     const oldDay=days(uid).doc(item.date),old=await tx.get(oldDay);
     const priorities=old.data()?.priorities||[];
     if(priorities.includes(id))tx.set(oldDay,{priorities:priorities.filter(value=>value!==id)},{merge:true});
   }
   if(hasChecklist&&item.type!=='task')throw Error('La lista corresponde a una tarea individual.');
   tx.update(ref,hasChecklist?{...patch,checklist:mergeTaskChecklist(patch.checklist,item.checklist)}:patch);
 });
};
export const setTaskChecklistEntry = (uid,id,entryId,done) => {
 const ref=items(uid).doc(id);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref),item=snapshot.data();
   if(!item||item.type!=='task')throw Error('La tarea ya no existe.');
   tx.update(ref,{checklist:checkTaskEntry(item.checklist,entryId,done)});
 });
};
export const deletePlannerItem = (uid,id,taskDay) => {
 const item=items(uid).doc(id);
 if(!taskDay)return item.delete();
 return firestore.runTransaction(async tx=>{
   const itemSnapshot=await tx.get(item);
   if(!itemSnapshot.exists)return;
   const currentDay=days(uid).doc(itemSnapshot.data().date);
   const snapshot=await tx.get(currentDay);
   const priorities=snapshot.data()?.priorities||[];
   if(priorities.includes(id))tx.set(currentDay,{priorities:priorities.filter(value=>value!==id)},{merge:true});
   tx.delete(item);
 });
};
export const savePlannerJournal = (uid,day,journal) => days(uid).doc(day).set({journal},{merge:true});
export const toggleHabit = (uid,day,id,done) => days(uid).doc(day).set({habitIds:done?firebase.firestore.FieldValue.arrayRemove(id):firebase.firestore.FieldValue.arrayUnion(id)},{merge:true});
export const toggleRecurringTask = (uid,day,id) => {
 if(!validPlannerDay(day)||day>localDay())throw Error('La tarea solo puede marcarse hasta hoy.');
 const ref=days(uid).doc(day),itemRef=items(uid).doc(id);
 return firestore.runTransaction(async tx=>{
   const [itemSnapshot,snapshot]=await Promise.all([tx.get(itemRef),tx.get(ref)]);
   const item=itemSnapshot.data();
   if(!item||item.type!=='recurringTask'||!taskOccursOn(item,day))throw Error('La tarea no está programada para ese día.');
   const previous=snapshot.data()?.recurringTaskIds||[];
   tx.set(ref,{recurringTaskIds:previous.includes(id)?previous.filter(value=>value!==id):[...previous,id]},{merge:true});
 });
};
export const setPlannerPriority = (uid,day,id,activeIds,desired) => {
 if(!validPlannerDay(day))throw Error('Fecha inválida.');
 const ref=days(uid).doc(day),itemRef=items(uid).doc(id);
 return firestore.runTransaction(async tx=>{
   const [snapshot,itemSnapshot]=await Promise.all([tx.get(ref),tx.get(itemRef)]);
   const item=itemSnapshot.data();
   if(desired&&(!item||!taskOccursOn(item,day)))throw Error('La tarea no está programada para ese día.');
   const before=snapshot.data()?.priorities||[];
   const next=priorityChange(before,id,activeIds,desired);
   if(JSON.stringify(before)!==JSON.stringify(next))tx.set(ref,{priorities:next},{merge:true});
   return next;
 });
};
const mutateLedger = (uid,id,operation) => {
 const ref=items(uid).doc(id);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref);
   if(snapshot.data()?.goalMode==='monthlyFlow')throw Error('Esta meta se calcula desde Transacciones.');
   tx.update(ref,goalLedgerChange(snapshot.data(),operation));
 });
};
export const addGoalContribution = (uid,id,cents) => mutateLedger(uid,id,{kind:'add',id:items(uid).doc().id,cents,date:localDay()});
export const undoGoalContribution = (uid,id,entryId) => mutateLedger(uid,id,{kind:'undo',id:entryId});
