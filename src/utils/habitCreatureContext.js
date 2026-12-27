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

// A correction followed by a restored counter is not newly earned XP.
// This watermark is ephemeral and never affects the authoritative balance.
export function nubyConfirmedIncrease(high,current){
 return {high:Math.max(high,current),delta:Math.max(0,current-high)};
}

// Select a nearby, fully visible target and a position outside its rectangle.
// If no safe space exists we may still offer a local reflection without moving.
export function chooseNubyVisit({targets,blocked,position,size,viewport,previous,clear=()=>true}){
 const bounds={left:viewport.left+gap,top:viewport.top+gap,right:viewport.left+viewport.width-gap,bottom:viewport.top+viewport.height-88};
 const visible=targets.filter(t=>t.rect.right>t.rect.left&&t.rect.bottom>t.rect.top&&t.rect.left>=bounds.left&&t.rect.right<=bounds.right&&t.rect.top>=bounds.top&&t.rect.bottom<=bounds.bottom);
 const nearby=visible.map(t=>({...t,distance:distance(position,{x:(t.rect.left+t.rect.right)/2-size.width/2,y:(t.rect.top+t.rect.bottom)/2-size.height/2})})).filter(t=>t.distance<=maxTravel+size.height).sort((a,b)=>a.distance-b.distance);
 const ordered=nearby.filter(t=>t.key!==previous);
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
