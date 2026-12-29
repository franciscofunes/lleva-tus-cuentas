import {auth,firestore} from '../shared/config/firebase/firebase.config';

// An owner-local notebook, never a source of AI context or XP.
import {NUBY_MEMORY_LIMIT,NUBY_MEMORY_LENGTH,NUBY_MEMORY_TOPICS} from '../utils/nubyMemoryLimits';
const slots=Array.from({length:NUBY_MEMORY_LIMIT},(_,i)=>'m'+i);
const revisionValid=value=>typeof value==='string'&&/^[A-Za-z0-9]{20}$/.test(value);
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(value,k));
function assertSession(uid,session){
 if(!uid||auth.currentUser?.uid!==uid||session?.consent!==true||session.signal?.aborted!==false)throw Error('Sesión inválida.');
}
function notebook(uid,session){
 assertSession(uid,session);
 return firestore.collection('users').doc(uid).collection('nubyMemory').doc('notebook');
}
function content(topic,text){
 if(!NUBY_MEMORY_TOPICS.includes(topic)||typeof text!=='string'||text.length>NUBY_MEMORY_LENGTH||!text.trim())throw Error('Recuerdo inválido.');
 return {topic,text:text.trim()};
}
function recordsFrom(snapshot){
 if(!snapshot.exists)return {};
 const data=snapshot.data();
 if(!exact(data,['records'])||!data.records||typeof data.records!=='object'||Array.isArray(data.records))throw Error('Recuerdos inválidos.');
 const records={};
 for(const [slot,entry] of Object.entries(data.records)){
  if(!slots.includes(slot)||!exact(entry,['topic','text','revision'])||!revisionValid(entry.revision))throw Error('Recuerdos inválidos.');
  records[slot]={...content(entry.topic,entry.text),revision:entry.revision};
 }
 return records;
}
const view=records=>slots.filter(slot=>records[slot]).map(slot=>({slot,...records[slot]}));

export async function loadNubyMemories(uid,session){
 const ref=notebook(uid,session);
 const snapshot=await ref.get({source:'server'});
 assertSession(uid,session);
 return view(recordsFrom(snapshot));
}

// Transactions make the 10-slot bound and stale edit/delete protection safe
// across tabs/devices. No queued offline writes or merge with unseen records.
export async function changeNubyMemory(uid,session,change){
 const ref=notebook(uid,session);
 const kind=change?.kind;
 if(!['create','update','delete','erase'].includes(kind))throw Error('Cambio inválido.');
 const value=kind==='create'||kind==='update'?content(change.topic,change.text):null;
 const revision=value?ref.parent.doc().id:null;
 if(value&&!revisionValid(revision))throw Error('Recuerdo inválido.');
 if((kind==='update'||kind==='delete')&&(!slots.includes(change.slot)||!revisionValid(change.revision)))throw Error('Cambio inválido.');
 if(kind==='erase'&&(!Array.isArray(change.expected)||change.expected.length>NUBY_MEMORY_LIMIT||
  !change.expected.every(entry=>slots.includes(entry?.slot)&&revisionValid(entry.revision))||
  new Set(change.expected.map(entry=>entry.slot)).size!==change.expected.length))throw Error('Cambio inválido.');
 const result=await firestore.runTransaction(async tx=>{
  assertSession(uid,session);
  const snapshot=await tx.get(ref);
  assertSession(uid,session);
  const records=recordsFrom(snapshot);
  if(kind==='create'){
   const slot=slots.find(key=>!records[key]);
   if(!slot)throw Error('Cuaderno lleno.');
   records[slot]={...value,revision};
  }else if(kind==='erase'){
   const current=view(records);
   if(current.length!==change.expected.length||!current.every(entry=>change.expected.some(expected=>expected.slot===entry.slot&&expected.revision===entry.revision)))throw Error('El cuaderno cambió.');
   assertSession(uid,session);
   if(snapshot.exists)tx.delete(ref);
   return [];
  }else{
   if(records[change.slot]?.revision!==change.revision)throw Error('El recuerdo cambió.');
   if(kind==='delete')delete records[change.slot];
   else records[change.slot]={...value,revision};
  }
  assertSession(uid,session);
  if(Object.keys(records).length)tx.set(ref,{records});
  else tx.delete(ref);
  return view(records);
 });
 assertSession(uid,session);
 return result;
}
