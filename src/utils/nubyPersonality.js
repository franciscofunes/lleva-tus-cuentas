// Explicit communication preferences, never an inferred emotional profile.
export const NUBY_DEFAULT_STYLE='balanced';
export const NUBY_STYLES=['gentle','explorer','practical'];
export const NUBY_PERSONALITIES={
 balanced:{label:'Equilibrada',description:'Calidez y curiosidad en equilibrio.',mood:'calm'},
 gentle:{label:'Serena',description:'Reflexiones tranquilas, sin apuro.',mood:'warm',lines:[
  ['Date un momento para reconocer algo que te salió bien. ¿Qué te gustaría valorar de ese momento?','No hace falta que todo salga perfecto. ¿Qué pequeño gesto querés reconocer hoy?'],
  ['Podés ir a tu propio ritmo. ¿Qué dirección te haría bien explorar?','Si hoy solo pudieras dar un paso pequeño, ¿cuál elegirías?'],
  ['A veces entender algo lleva tiempo. ¿Qué aprendizaje te gustaría guardar?','¿Qué idea podrías dejar reposar sin buscar una respuesta inmediata?']
 ]},
 explorer:{label:'Exploradora',description:'Conecta ideas y abre preguntas nuevas.',mood:'curious',lines:[
  ['¿Qué descubriste sobre tu manera de hacer las cosas a partir de un logro reciente?','¿Qué conexión encontrás entre dos pequeños avances?'],
  ['Si pudieras explorar una dirección nueva sin tener que decidir ya, ¿cuál sería?','¿Qué posibilidad todavía no habías considerado para acercarte a tu meta?'],
  ['¿Cómo se conecta algo que aprendiste con una idea que ya conocías?','¿Qué nueva pregunta apareció al aprender algo distinto?']
 ]},
 practical:{label:'Concreta',description:'Ideas breves y pasos pequeños.',mood:'thoughtful',lines:[
  ['¿Qué acción concreta te ayudó a conseguir un logro reciente?','¿Qué parte de ese avance podrías repetir cuando quieras?'],
  ['¿Cuál sería un siguiente paso alcanzable para tu meta?','¿Qué recurso simple podría facilitar ese paso?'],
  ['¿Dónde podrías aplicar un aprendizaje en una situación cotidiana?','¿Qué pequeña práctica te ayudaría a seguir aprendiendo?']
 ]}
};
export const personalityPayload=style=>NUBY_STYLES.includes(style)?{consent:true,style}:undefined;
export const isNubyPersonality=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===2&&Object.prototype.hasOwnProperty.call(value,'consent')&&Object.prototype.hasOwnProperty.call(value,'style')&&value.consent===true&&NUBY_STYLES.includes(value.style);
// The only persisted value is the opt-in enum, with a hashed per-owner key.
// A browser preference is not an authentication or encryption boundary.
export async function nubyPersonalityKey(uid,subtle=typeof window==='undefined'?undefined:window.crypto?.subtle){
 if(!uid||!subtle)return null;
 try{
  const digest=await subtle.digest('SHA-256',new TextEncoder().encode('ltc:nuby-style:v1:'+uid));
  return 'ltc:nuby-style:v1:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 }catch{return null;}
}
export function readNubyPersonality(storage,key){
 if(!key)return NUBY_DEFAULT_STYLE;
 try{const value=storage.getItem(key);return NUBY_STYLES.includes(value)?value:NUBY_DEFAULT_STYLE;}catch{return NUBY_DEFAULT_STYLE;}
}
export function writeNubyPersonality(storage,key,style){
 if(!key||!(NUBY_STYLES.includes(style)||style===NUBY_DEFAULT_STYLE))return false;
 try{if(style===NUBY_DEFAULT_STYLE)storage.removeItem(key);else storage.setItem(key,style);return true;}catch{return false;}
}
