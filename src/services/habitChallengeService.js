import {readHabitChallengePreference,writeHabitChallengePreference} from '../utils/habitChallengePreferences';
import {auth,firestore} from '../shared/config/firebase/firebase.config';
import {LITA_CHAT_LOCALHOST,LITA_CHAT_VERCEL_URL} from '../shared/constants/urls.const';
function current(uid){const user=auth.currentUser;if(!user||user.uid!==uid)throw Error('Sesión inválida.');return user;}
export async function requestHabitChallenge(uid,payload,signal){
 const token=await current(uid).getIdToken();
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const base=process.env.NODE_ENV==='development'?LITA_CHAT_LOCALHOST:LITA_CHAT_VERCEL_URL;
 const response=await fetch(new URL('/api/ltc/habit-challenges',base).toString(),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({...payload,consent:true}),cache:'no-store',signal});
 const data=await response.json().catch(()=>({}));
 current(uid);
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 if(!response.ok||!data.challenge)throw Error(data.error||'Lita no está disponible. Tu hábito sigue completado.');
 return {...data.challenge,evaluation:data.evaluation??data.challenge.evaluation};
}
export async function loadHabitChallengeHistory(uid,habitId){
 current(uid);
 const snapshot=await firestore.collection('users').doc(uid).collection('plannerHabitChallenges').doc(habitId).collection('entries').orderBy('day','desc').limit(12).get({source:'server'});
 current(uid);return snapshot.docs.map(doc=>({...doc.data(),id:doc.id}));
}

const preferenceRef=(uid,habitId)=>{current(uid);return firestore.collection('users').doc(uid).collection('plannerHabitChallengePreferences').doc(habitId);};
const validPreference=p=>p&&['off','auto','quiz','reflection','action'].includes(p.mode)&&['daily','weekly'].includes(p.frequency);
export async function loadHabitChallengePreference(uid,habitId){
 const ref=preferenceRef(uid,habitId),snapshot=await ref.get({source:'server'});current(uid);
 const remote=snapshot.data();
 if(validPreference(remote)){const value={mode:remote.mode,frequency:remote.frequency};writeHabitChallengePreference(uid,habitId,value);return value;}
 const local=readHabitChallengePreference(uid,habitId);
 if(local.mode==='auto'&&local.frequency==='daily')return local;
 const value=await firestore.runTransaction(async tx=>{const latest=(await tx.get(ref)).data();if(validPreference(latest))return {mode:latest.mode,frequency:latest.frequency};tx.set(ref,local);return local;});
 current(uid);writeHabitChallengePreference(uid,habitId,value);return value;
}
export async function saveHabitChallengePreference(uid,habitId,pref){
 if(!validPreference(pref))throw Error('Preferencia inválida.');
 const value={mode:pref.mode,frequency:pref.frequency};
 await preferenceRef(uid,habitId).set(value);current(uid);writeHabitChallengePreference(uid,habitId,value);return value;
}

export function watchHabitProgress(uid,next,fail){
 current(uid);
 return firestore.collection('users').doc(uid).collection('plannerHabitProgress').doc('summary').onSnapshot({includeMetadataChanges:true},snap=>{try{current(uid);if(snap.metadata?.fromCache)return;next(snap.exists?snap.data():{xp:0,completed:0,weekly:0});}catch(error){fail(error);}},fail);
}

export async function loadHabitEvolution(uid,includeHistory=false,signal){
 const token=await current(uid).getIdToken();
 if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
 const base=process.env.NODE_ENV==='development'?LITA_CHAT_LOCALHOST:LITA_CHAT_VERCEL_URL;
 const response=await fetch(new URL('/api/ltc/habit-progress',base).toString(),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({includeHistory}),cache:'no-store',signal});
 const data=await response.json().catch(()=>({}));current(uid);
 if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
 if(!response.ok||!data.progress||!['xp','completed','weekly'].every(k=>Number.isSafeInteger(data.progress[k])&&data.progress[k]>=0)||(includeHistory&&!Array.isArray(data.awards)))throw Error(data.error||'No se pudo consultar tu progreso.');
 return data;
}

/** Owner-only on-demand history read; never contacts the AI provider. */
export async function loadHabitReviewEvidence(uid,habitId,today){
 current(uid);
 if(typeof habitId!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(habitId)||typeof today!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(today))throw Error('Consulta inválida.');
 const snapshot=await firestore.collection('users').doc(uid).collection('plannerHabitChallenges').doc(habitId).collection('entries').where('knowledgeDay','<=',today).orderBy('knowledgeDay','desc').limit(128).get({source:'server'});
 current(uid);return snapshot.docs.map(doc=>({...doc.data(),id:doc.id}));
}
