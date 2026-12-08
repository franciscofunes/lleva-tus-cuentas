import {auth,firestore} from '../shared/config/firebase/firebase.config';
import {makePinRecord,checkJournalPin,validPinRecord} from '../utils/journalPin';
const refFor=uid=>{
 if(!uid||auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
 return firestore.collection('users').doc(uid).collection('plannerJournalSecurity').doc('pin');
};
export async function loadJournalPin(uid){
 const snap=await refFor(uid).get({source:'server'});
 refFor(uid);
 if(!snap.exists)return null;
 const record=snap.data();
 if(!validPinRecord(record))throw Error('Configuración del diario inválida.');
 return record;
}
export async function createJournalPin(uid,pin){
 const ref=refFor(uid),record=await makePinRecord(pin);
 await firestore.runTransaction(async tx=>{
  refFor(uid);
  const snap=await tx.get(ref);
  if(snap.exists)throw Error('El diario ya tiene un PIN. Volvé a cargar.');
  tx.set(ref,record);
 });
 refFor(uid);return record;
}
export async function verifyJournalPin(uid,pin,record){
 refFor(uid);
 const valid=await checkJournalPin(pin,record);
 refFor(uid);return valid;
}
