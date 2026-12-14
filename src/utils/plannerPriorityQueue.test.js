import {createPlannerPriorityQueue} from './plannerPriorityQueue';
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const flush=async()=>{await Promise.resolve();await Promise.resolve();};
const day='2026-12-14',eligible=['a','b','c','d'];
function fixture(){
 const writes=[],statuses=[];
 const queue=createPlannerPriorityQueue({write:(...args)=>{const d=deferred();writes.push({args,...d});return d.promise;},notify:(date,status)=>statuses.push({date,...status}),formatError:e=>e.message,slowMs:60000});
 return {queue,writes,statuses};
}
test('rapid taps on several stars and reversals are reflected immediately and sent in order',async()=>{
 const {queue,writes,statuses}=fixture();
 queue.observe({[day]:{priorities:[]}});
 expect(queue.toggle(day,'a',eligible)).toBe(true);
 expect(queue.toggle(day,'b',eligible)).toBe(true);
 expect(queue.toggle(day,'a',eligible)).toBe(true);
 expect(queue.project(day)).toEqual(['b']);
 expect(writes).toHaveLength(1);
 expect(statuses.at(-1).pendingIds).toEqual(['a','b']);
 writes[0].resolve();await flush();
 expect(writes[1].args).toEqual([day,'b',eligible,true,['a']]);
 writes[1].resolve();await flush();
 expect(writes[2].args).toEqual([day,'a',eligible,false,['a','b']]);
 writes[2].resolve();await flush();
 expect(queue.project(day)).toEqual(['b']);
 expect(statuses.at(-1).status).toBe('saved');
 queue.observe({[day]:{priorities:['b','c']}});
 expect(queue.project(day)).toEqual(['b','c']);
});
test('maximum of three is enforced for queued selections while removals remain possible',async()=>{
 const {queue,writes}=fixture();
 queue.observe({[day]:{priorities:['a','b']}});
 expect(queue.toggle(day,'c',eligible)).toBe(true);
 expect(queue.toggle(day,'d',eligible)).toBe(false);
 expect(queue.toggle(day,'b',eligible)).toBe(true);
 expect(queue.toggle(day,'d',eligible)).toBe(true);
 expect(queue.project(day)).toEqual(['a','c','d']);
 writes[0].resolve();await flush();writes[1].resolve();await flush();writes[2].resolve();await flush();
});
test('server rejection rolls back the failed intent, preserves unrelated queued edits and exposes error',async()=>{
 const {queue,writes,statuses}=fixture();
 queue.observe({[day]:{priorities:[]}});
 queue.toggle(day,'a',eligible);queue.toggle(day,'b',eligible);
 writes[0].reject(Error('rechazado'));await flush();
 expect(queue.project(day)).toEqual(['b']);
 expect(statuses.at(-1).error).toBe('rechazado');
 expect(writes[1].args).toEqual([day,'b',eligible,true,[]]);
 writes[1].resolve();await flush();
 expect(queue.project(day)).toEqual(['b']);
 expect(statuses.at(-1).error).toBe('rechazado');
});
test('local listener confirms a change before acknowledgement without hiding later concurrent changes',async()=>{
 const {queue,writes}=fixture();
 queue.observe({[day]:{priorities:[]}});
 queue.toggle(day,'a',eligible);
 queue.observe({[day]:{priorities:['a']}});
 queue.observe({[day]:{priorities:['b']}});
 writes[0].resolve();await flush();
 expect(queue.project(day)).toEqual(['b']);
 queue.observe({},day,day);
 expect(queue.project(day)).toEqual([]);
});
