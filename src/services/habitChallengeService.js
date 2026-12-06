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
 return data.challenge;
}
export async function loadHabitChallengeHistory(uid,habitId){
 current(uid);
 const snapshot=await firestore.collection('users').doc(uid).collection('plannerHabitChallenges').doc(habitId).collection('entries').orderBy('day','desc').limit(12).get({source:'server'});
 current(uid);return snapshot.docs.map(doc=>({...doc.data(),id:doc.id}));
}
