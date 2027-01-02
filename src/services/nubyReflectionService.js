import {auth} from '../shared/config/firebase/firebase.config';
import {isNubyCompanion} from '../utils/nubyCompanion';
import {isNubyPersonality} from '../utils/nubyPersonality';
import {LITA_CHAT_LOCALHOST,LITA_CHAT_VERCEL_URL} from '../shared/constants/urls.const';

export const NUBY_TOPICS=['achievements','goals','learning'];
export const NUBY_MOODS=['calm','curious','warm','thoughtful'];
const count=n=>Number.isSafeInteger(n)&&n>=0;
// Keep Firebase access inside the reflection service, including local preference checks.
export function isCurrentNubyOwner(uid){return Boolean(uid&&auth.currentUser?.uid===uid);}
const current=uid=>{
 if(!isCurrentNubyOwner(uid))throw Error('Sesión inválida.');
 return auth.currentUser;
};
const alive=(uid,signal)=>{
 if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
 return current(uid);
};

// Keep complete recent exchanges only, never split a user/assistant pair.
export function nubyTurns(exchanges,draft,topic,shareProgress,memorySelection,personality,companion){
 const text=draft.trim();
 if(!text||draft.length>1200||!NUBY_TOPICS.includes(topic)||typeof shareProgress!=='boolean')throw Error('Mensaje inválido.');
 const messages=exchanges.slice(-3).flatMap(exchange=>[
  {role:'user',content:exchange.user},{role:'assistant',content:exchange.bubbles.join('\n')}
 ]);
 messages.push({role:'user',content:text});
 const payload={consent:true,shareProgress,topic,messages,...(memorySelection?{memorySelection}: {}),...(personality?{personality}:{}),...(companion?{companion}:{})};
 while(messages.length>1&&(messages.reduce((n,m)=>n+m.content.length,0)>6000||
  new TextEncoder().encode(JSON.stringify(payload)).byteLength>10000))messages.splice(0,2);
 return messages;
}

export function validateNubyReply(data,shareProgress){
 if(!data||data.source!=='ai'||!NUBY_MOODS.includes(data.mood)||
  !Array.isArray(data.bubbles)||data.bubbles.length<1||data.bubbles.length>3||
  !data.bubbles.every(b=>typeof b==='string'&&b.trim()&&b.length<=360))throw Error('Respuesta inválida de Nuby.');
 const context=data.context;
 if(!context||(!shareProgress&&context.status!=='not_shared')||
  (shareProgress&&!['verified','unavailable'].includes(context.status))||
  (context.status==='verified'&&(!count(context.progress?.xp)||!count(context.progress?.completed))))throw Error('Respuesta inválida de Nuby.');
 // Only retain allowlisted display fields; never apply progress to the app.
 return {bubbles:data.bubbles.map(b=>b.trim()),mood:data.mood,contextStatus:context.status};
}

export function watchNubyOwner(uid,onInvalid){
 return auth.onAuthStateChanged(user=>{if(!user||user.uid!==uid)onInvalid();},onInvalid);
}

function memoryError(){
 const error=Error('No se pudieron verificar los recuerdos. Elegilos de nuevo antes de compartirlos.');
 error.code='NUBY_MEMORY_UNAVAILABLE';
 return error;
}
export async function requestNubyReflection(uid,{consent,shareProgress,topic,messages,memorySelection,personality,companion},signal){
 if(consent!==true||typeof shareProgress!=='boolean'||!NUBY_TOPICS.includes(topic))throw Error('Se necesita tu consentimiento.');
 if(memorySelection&&(memorySelection.consent!==true||!Array.isArray(memorySelection.records)||memorySelection.records.length<1||memorySelection.records.length>3||
  !memorySelection.records.every(r=>r&&Object.keys(r).length===2&&typeof r.slot==='string'&&typeof r.revision==='string'&&/^m[0-9]$/.test(r.slot)&&/^[A-Za-z0-9]{20}$/.test(r.revision))||
  new Set(memorySelection.records.map(r=>r.slot)).size!==memorySelection.records.length))throw memoryError();
 if(personality!==undefined&&!isNubyPersonality(personality))throw Error('Estilo de Nuby inválido.');
 if(companion!==undefined&&!isNubyCompanion(companion))throw Error('Acompañamiento inválido.');
 const token=await alive(uid,signal).getIdToken();
 alive(uid,signal);
 const base=process.env.NODE_ENV==='development'?LITA_CHAT_LOCALHOST:LITA_CHAT_VERCEL_URL;
 const response=await fetch(new URL('/api/ltc/nuby-reflection',base).toString(),{
  method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({consent:true,shareProgress,topic,messages,...(memorySelection?{memorySelection:{consent:true,records:memorySelection.records.map(({slot,revision})=>({slot,revision}))}}:{}),...(personality?{personality:{consent:true,style:personality.style}}:{}),...(companion?{companion:{consent:true,focus:companion.focus,...(companion.habitState?{habitState:companion.habitState}:{})}}:{})}),cache:'no-store',signal
 });
 alive(uid,signal);
 if(!response.ok){
  if(memorySelection&&[400,403,409].includes(response.status))throw memoryError();
  if(response.status===429)throw Error('Nuby necesita una pausa. Reintentá en un momento.');
  if(response.status===401||response.status===403)throw Error('No se pudo verificar tu sesión.');
  throw Error('Nuby no pudo responder ahora. Podés reintentar o seguir sin IA.');
 }
 const data=await response.json().catch(()=>{throw Error('Respuesta inválida de Nuby.');});
 alive(uid,signal);
 if(memorySelection&&data?.memoryContext!=='shared')throw memoryError();
 if(!memorySelection&&data?.memoryContext!==undefined)throw Error('Respuesta inválida de Nuby.');
 return validateNubyReply(data,shareProgress);
}
