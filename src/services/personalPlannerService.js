import firebase from 'firebase/compat/app';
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
export const updatePlannerItem = (uid,id,patch) => items(uid).doc(id).update(patch);
export const deletePlannerItem = (uid,id,taskDay) => {
 const item=items(uid).doc(id);
 if(!taskDay)return item.delete();
 const day=days(uid).doc(taskDay);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(day);
   const priorities=snapshot.data()?.priorities||[];
   if(priorities.includes(id))tx.set(day,{priorities:priorities.filter(value=>value!==id)},{merge:true});
   tx.delete(item);
 });
};
export const savePlannerJournal = (uid,day,journal) => days(uid).doc(day).set({journal},{merge:true});
export const toggleHabit = (uid,day,id,done) => days(uid).doc(day).set({habitIds:done?firebase.firestore.FieldValue.arrayRemove(id):firebase.firestore.FieldValue.arrayUnion(id)},{merge:true});
export const togglePriority = (uid,day,id) => {
 const ref=days(uid).doc(day);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref);
   const old=snapshot.data()?.priorities||[];
   if(!old.includes(id)&&old.length>=3) throw Error('Elegí hasta tres prioridades.');
   tx.set(ref,{priorities:old.includes(id)?old.filter(v=>v!==id):[...old,id]},{merge:true});
 });
};
export const addGoalContribution = (uid,id,cents) => {
 const ref=items(uid).doc(id);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref),goal=snapshot.data();
   if(!goal||goal.type!=='goal'||!Number.isSafeInteger(cents)||cents<=0) throw Error('Aporte inválido.');
   const savedCents=goal.savedCents+cents;
   if(!Number.isSafeInteger(savedCents)||savedCents>100000000000) throw Error('El aporte supera el máximo.');
   tx.update(ref,{savedCents});
 });
};
