import {auth} from '../shared/config/firebase/firebase.config';
import {LITA_CHAT_LOCALHOST,LITA_CHAT_VERCEL_URL} from '../shared/constants/urls.const';
import {validDailyQuote} from '../utils/plannerDailyQuote';

export async function requestDailyQuote({uid,day,signal}){
 const current=auth.currentUser;
 if(!current||current.uid!==uid)throw Error('Sesión inválida.');
 const token=await current.getIdToken();
 if(signal.aborted||auth.currentUser?.uid!==uid)throw new DOMException('Cancelado','AbortError');
 const base=process.env.NODE_ENV==='development'?LITA_CHAT_LOCALHOST:LITA_CHAT_VERCEL_URL;
 const response=await fetch(new URL('/api/ltc/daily-quote',base).toString(),{
   method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({personalize:true}),cache:'no-store',signal
 });
 if(!response.ok)throw Error('Frase personalizada no disponible.');
 const payload=await response.json();
 if(signal.aborted||auth.currentUser?.uid!==uid||!validDailyQuote(payload,day))throw Error('Frase inválida.');
 return payload;
}
