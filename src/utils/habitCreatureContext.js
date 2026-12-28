// Local presentation only. Never consume titles, IDs, user answers or financial
// data. A visit describes only an explicitly marked planner surface.
export const NUBY_VISIT_LIMIT=3;
export const NUBY_VISIT_DELAY=1800;
export const NUBY_VISIT_INTERVAL=9000;
const gap=12, maxTravel=220;
const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function nubyContextReaction(kind,done,progress){
 if(kind==='habit')return done===true
  ?{mood:'warm',message:'Un paso ya cuenta. Si querés, explorá su desafío a tu ritmo.'}
  :{mood:'curious',message:'¿Qué pequeño paso te acercaría a este hábito hoy?'};
 if(kind==='progress')return {mood:'thoughtful',message:progress.next
  ?'Cada paso cuenta. ¿Qué aprendizaje querés llevarte de este camino?'
  :'El camino no termina en un nivel. ¿Qué te gustaría seguir descubriendo?'};
 return null;
}

// A small, mount-local rotation. Only four allowlisted contexts are retained;
// no habit IDs, text from the planner, storage, timers or model requests.
export function createNubyReactionCycle(){
 const cursor={done:0,pending:0,progress:0,complete:0};
 return (kind,done,progress,stage=0)=>{
  const first=nubyContextReaction(kind,done,progress);
  if(!first)return null;
  const key=kind==='habit'?(done===true?'done':'pending'):(progress.next?'progress':'complete');
  const mature=Number.isInteger(stage)&&stage>=3&&stage<=4;
  const variants={
   done:[first.message,mature?'La constancia también puede ser amable. Date un momento para reconocer lo que hiciste.':'Lo que hiciste hoy merece una pausa. ¿Qué te sorprendió?', 'A veces, avanzar es simplemente volver a intentarlo.'],
   pending:[first.message,mature?'No todo tiene que resolverse hoy. ¿Qué sería suficiente por ahora?':'Podés empezar por algo tan pequeño que casi no cueste.', 'Si hoy necesitás descansar, también está bien.'],
   progress:[first.message,mature?'Mirar el camino recorrido puede enseñar más que mirar el próximo nivel.':'Más allá de los puntos, ¿qué te gustaría comprender mejor?', '¿Qué cambio pequeño notás en tu manera de aprender?'],
   complete:[first.message,mature?'Llegar también es una invitación a volver a mirar con curiosidad.':'No hace falta otro nivel para seguir aprendiendo.', '¿Qué pregunta nueva llevarías con vos?']
  };
  const index=cursor[key];
  cursor[key]=(index+1)%3;
  return {...first,message:variants[key][index]};
 };
}

// A correction followed by a restored counter is not newly earned XP.
// This watermark is ephemeral and never affects the authoritative balance.
export function nubyConfirmedIncrease(high,current){
 return {high:Math.max(high,current),delta:Math.max(0,current-high)};
}

// Select a nearby, fully visible target and a position outside its rectangle.
// If no safe space exists we may still offer a local reflection without moving.
export function chooseNubyVisit({targets,blocked,position,size,viewport,previous,visited,clear=()=>true}){
 const bounds={left:viewport.left+gap,top:viewport.top+gap,right:viewport.left+viewport.width-gap,bottom:viewport.top+viewport.height-88};
 const visible=targets.filter(t=>t.rect.right>t.rect.left&&t.rect.bottom>t.rect.top&&t.rect.left>=bounds.left&&t.rect.right<=bounds.right&&t.rect.top>=bounds.top&&t.rect.bottom<=bounds.bottom);
 const nearby=visible.map(t=>({...t,distance:distance(position,{x:(t.rect.left+t.rect.right)/2-size.width/2,y:(t.rect.top+t.rect.bottom)/2-size.height/2})})).filter(t=>t.distance<=maxTravel+size.height).sort((a,b)=>a.distance-b.distance);
 const ordered=nearby.filter(t=>t.key!==previous&&!visited?.has(t.key));
 for(const t of ordered){
  const r=t.rect,cx=(r.left+r.right-size.width)/2,cy=(r.top+r.bottom-size.height)/2;
  const candidates=[{x:r.left-size.width-gap,y:cy},{x:r.right+gap,y:cy},{x:cx,y:r.top-size.height-gap},{x:cx,y:r.bottom+gap}];
  for(const point of candidates.sort((a,b)=>distance(a,position)-distance(b,position))){
   const box={left:point.x,top:point.y,right:point.x+size.width,bottom:point.y+size.height};
   if(distance(point,position)>maxTravel||distance(point,position)<16||box.left<bounds.left||box.top<bounds.top||box.right>bounds.right||box.bottom>bounds.bottom)continue;
   if([...targets.filter(v=>v.rect.right>v.rect.left&&v.rect.bottom>v.rect.top).map(v=>v.rect),...blocked].some(rect=>overlaps(box,rect))||!clear(box))continue;
   return {target:t,position:point};
  }
 }
 return ordered.length?{target:ordered[0],position:null}:null;
}
