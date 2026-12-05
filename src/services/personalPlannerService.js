import firebase from 'firebase/compat/app';
import { goalLedgerChange, localDay, validPlannerDay } from '../utils/personalPlanner';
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
export const updatePlannerItem = (uid,id,patch) => {
 const ref=items(uid).doc(id);
 if(!Object.prototype.hasOwnProperty.call(patch,'date'))return ref.update(patch);
 if(!validPlannerDay(patch.date))throw Error('Fecha inválida.');
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref), item=snapshot.data();
   if(!item)throw Error('El elemento ya no existe.');
   if(item.type==='task'&&item.date!==patch.date){
     const oldDay=days(uid).doc(item.date),old=await tx.get(oldDay);
     const priorities=old.data()?.priorities||[];
     if(priorities.includes(id))tx.set(oldDay,{priorities:priorities.filter(value=>value!==id)},{merge:true});
   }
   tx.update(ref,patch);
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
export const togglePriority = (uid,day,id) => {
 const ref=days(uid).doc(day);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref);
   const old=snapshot.data()?.priorities||[];
   if(!old.includes(id)&&old.length>=3) throw Error('Elegí hasta tres prioridades.');
   tx.set(ref,{priorities:old.includes(id)?old.filter(v=>v!==id):[...old,id]},{merge:true});
 });
};
const mutateLedger = (uid,id,operation) => {
 const ref=items(uid).doc(id);
 return firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref);
   tx.update(ref,goalLedgerChange(snapshot.data(),operation));
 });
};
export const addGoalContribution = (uid,id,cents) => mutateLedger(uid,id,{kind:'add',id:items(uid).doc().id,cents,date:localDay()});
export const undoGoalContribution = (uid,id,entryId) => mutateLedger(uid,id,{kind:'undo',id:entryId});
