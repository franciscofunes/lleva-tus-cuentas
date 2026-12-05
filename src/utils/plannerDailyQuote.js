const quotes=['Un pequeño paso también es progreso.','Elegí lo importante y empezá por ahí.','La constancia vale más que la perfección.','Cada día es una oportunidad de ordenar tus prioridades.','Descansar también forma parte de avanzar.','Ordenar una cosa a la vez también es avanzar.','Un día difícil no borra el camino recorrido.','Empezá por lo que está a tu alcance.'];
export function dailyQuoteDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(type=>parts.find(p=>p.type===type)?.value).join('-');
}
export function localDailyQuote(day){
 const index=Math.floor(Date.parse(day+'T00:00:00Z')/86400000);
 return quotes[((index%quotes.length)+quotes.length)%quotes.length]||quotes[0];
}
export function validDailyQuote(payload,day){
 return payload?.day===day&&typeof payload.text==='string'&&payload.text.length>=20&&payload.text.length<=180&&!/[\r\n<>{}\x00-\x1f]/.test(payload.text)&&['ai','local'].includes(payload.source)&&typeof payload.pending==='boolean';
}
