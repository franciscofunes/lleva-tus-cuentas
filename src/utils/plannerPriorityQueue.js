// Optimistic, ordered per-day intents. Server snapshots remain authoritative.
const raw=(record)=>Array.isArray(record?.priorities)?record.priorities:[];
const apply=(ids,op)=>op.desired?(ids.includes(op.id)?ids:[...ids,op.id]):ids.filter(id=>id!==op.id);
export function createPlannerPriorityQueue({write,notify,formatError,slowMs=8000}){
 const days=new Map(),records=new Map();
 const get=day=>{if(!days.has(day))days.set(day,{ops:[],running:false,status:null});return days.get(day);};
 const project=(day,base)=>get(day).ops.reduce(apply,[...raw(base??records.get(day))]);
 const publish=day=>{const state=get(day),pending=state.ops.filter(op=>op.phase!=='ack');notify(day,{pendingIds:[...new Set(pending.map(op=>op.id))],status:pending.length?'saving':state.status?.status,slow:pending.some(op=>op.slow),id:state.status?.status==='error'?state.status.id:pending[0]?.id??state.status?.id,desired:state.status?.desired,message:state.status?.message,error:state.status?.status==='error'?state.status.message:null});};
 const observe=(snapshot,start,end)=>{
  if(start&&end)for(const day of records.keys())if(day>=start&&day<=end&&!Object.hasOwn(snapshot||{},day))records.set(day,{});
  for(const [day,record] of Object.entries(snapshot||{}))records.set(day,record);
  for(const [day,state] of days){
   if(!Object.hasOwn(snapshot||{},day)&&!(start&&end&&day>=start&&day<=end))continue;
   const record=snapshot?.[day]||{};
   records.set(day,record);
   const ids=raw(record);
   let changed=false;
   state.ops=state.ops.filter(op=>{
    // An acknowledged overlay bridges only the gap to the next listener update.
    if(op.phase==='ack'){changed=true;return false;}
    if(op.phase==='running'&&ids.includes(op.id)===op.desired)op.seen=true;
    return true;
   });
   if(changed)publish(day);
  }
 };
 const drain=async day=>{
  const state=get(day);
  if(state.running)return;
  const op=state.ops.find(o=>o.phase==='queued');
  if(!op)return;
  state.running=true;op.phase='running';
  const timer=setTimeout(()=>{op.slow=true;publish(day);},slowMs);
  try{
   // Only confirmed preceding intents are projected for the service's stale-ID
   // cleanup and max-three check. Never pass future queued changes as observed.
   const observed=state.ops.filter(o=>o.phase==='ack').reduce(apply,[...raw(records.get(day))]);
   await write(day,op.id,op.activeIds,op.desired,observed);
   // A raw snapshot can still predate earlier successful writes. In a rapid
   // add/remove sequence, comparing only to it incorrectly drops the removal
   // and lets the earlier acknowledged addition resurrect the star.
   const acknowledged=state.ops.filter(o=>o.phase==='ack').reduce(apply,[...raw(records.get(day))]);
   if(op.seen||acknowledged.includes(op.id)===op.desired)state.ops=state.ops.filter(o=>o!==op);
   else op.phase='ack';
   if(state.status?.status!=='error')state.status={status:'saved',id:op.id,desired:op.desired};
  }catch(error){
   state.ops=state.ops.filter(o=>o!==op);
   state.status={status:'error',id:op.id,desired:op.desired,message:formatError(error)};
  }finally{
   clearTimeout(timer);state.running=false;publish(day);void drain(day);
  }
 };
 const toggle=(day,id,activeIds,base)=>{
  if(!activeIds.includes(id))return false;
  if(!records.has(day))records.set(day,base||{});
  const state=get(day),effective=project(day),selected=effective.includes(id);
  if(!selected&&new Set(effective.filter(value=>activeIds.includes(value))).size>=3)return false;
  state.status=null;
  state.ops.push({id,desired:!selected,activeIds:[...activeIds],phase:'queued',seen:false,slow:false});
  publish(day);void drain(day);return true;
 };
 return {observe,project,toggle};
}
