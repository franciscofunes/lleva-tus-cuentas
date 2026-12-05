const quotes=[
 'Un paso pequeño y posible vale más que un plan perfecto.',
 'Hoy podés elegir una prioridad y darle tu atención.',
 'La constancia se construye con decisiones pequeñas.',
 'Descansar también forma parte de avanzar.',
 'Dale espacio a lo importante, sin exigirle todo al día.',
 'Cada intento te ayuda a encontrar tu propio ritmo.',
 'Ordenar una cosa a la vez también es avanzar.',
 'Tu progreso no necesita parecerse al de nadie más.',
 'Empezá por lo que está a tu alcance.',
 'Hay lugar para cambiar de rumbo sin abandonar tus metas.',
 'Un día difícil no borra el camino recorrido.',
 'Elegí un próximo paso que puedas sostener.'
];
export function dailyQuoteDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(type=>parts.find(p=>p.type===type)?.value).join('-');
}
export function localDailyQuote(day,uid=''){
 let hash=0;for(const c of uid)hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;
 const index=Math.floor(Date.parse(day+'T00:00:00Z')/86400000)+hash;
 return quotes[((index%quotes.length)+quotes.length)%quotes.length]||quotes[0];
}
export function validDailyQuote(payload,day){
 return payload?.day===day&&typeof payload.text==='string'&&payload.text.length>=20&&payload.text.length<=180&&!/[\r\n<>{}\x00-\x1f]/.test(payload.text)&&['ai','local'].includes(payload.source)&&typeof payload.pending==='boolean';
}
