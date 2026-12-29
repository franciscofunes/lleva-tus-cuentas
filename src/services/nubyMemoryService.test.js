import {auth,firestore} from '../shared/config/firebase/firebase.config';
import {loadNubyMemories,changeNubyMemory} from './nubyMemoryService';

jest.mock('../shared/config/firebase/firebase.config',()=>({auth:{currentUser:null},firestore:{collection:jest.fn(),runTransaction:jest.fn()}}));
let data,serial,ref,tx,access;
const create=(text='Un logro')=>({kind:'create',topic:'learning',text});
beforeEach(()=>{
 data=undefined;serial=0;auth.currentUser={uid:'owner-a'};access={consent:true,signal:new AbortController().signal};
 const snapshot=()=>({exists:data!==undefined,data:()=>data});
 ref={get:jest.fn(async()=>snapshot()),parent:{doc:()=>({id:String(++serial).padStart(20,'0')})}};
 const notebook=jest.fn(id=>{expect(id).toBe('notebook');return ref;});
 firestore.collection.mockImplementation(name=>{expect(name).toBe('users');return {doc:uid=>{expect(uid).toBe('owner-a');return {collection:name=>{expect(name).toBe('nubyMemory');return {doc:notebook};}};}};});
 tx={get:jest.fn(async()=>snapshot()),set:jest.fn((_,value)=>{data=value;}),delete:jest.fn(()=>{data=undefined;})};
 firestore.runTransaction.mockImplementation(fn=>fn(tx));
});
test('consent and authenticated owner required before any storage access',async()=>{
 for(const [uid,session] of [['owner-b',access],['owner-a',{...access,consent:false}],['owner-a',{consent:true}]]){
  await expect(loadNubyMemories(uid,session)).rejects.toThrow();
  await expect(changeNubyMemory(uid,session,create())).rejects.toThrow();
 }
 auth.currentUser=null;
 await expect(loadNubyMemories('owner-a',access)).rejects.toThrow();
 expect(firestore.collection).not.toHaveBeenCalled();
 expect(firestore.runTransaction).not.toHaveBeenCalled();
});
test('server-only read; owner switch or abort while read is pending discards result',async()=>{
 let finish;
 ref.get.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
 const request=loadNubyMemories('owner-a',access);
 expect(ref.get).toHaveBeenCalledWith({source:'server'});
 auth.currentUser={uid:'owner-b'};finish({exists:false});
 await expect(request).rejects.toThrow();
});
test('explicit create/edit/delete uses only fixed notebook fields and stale changes fail',async()=>{
 expect(await loadNubyMemories('owner-a',access)).toEqual([]);
 const [first]=await changeNubyMemory('owner-a',access,{...create('  Mi recuerdo  '),xp:999});
 expect(first).toMatchObject({slot:'m0',text:'Mi recuerdo',topic:'learning'});
 expect(data).toEqual({records:{m0:{topic:'learning',text:'Mi recuerdo',revision:first.revision}}});
 const [next]=await changeNubyMemory('owner-a',access,{kind:'update',slot:first.slot,revision:first.revision,topic:'goals',text:'Nueva meta',xp:999});
 expect(next.revision).not.toBe(first.revision);
 await expect(changeNubyMemory('owner-a',access,{kind:'delete',slot:first.slot,revision:first.revision})).rejects.toThrow();
 expect(await changeNubyMemory('owner-a',access,{kind:'delete',slot:next.slot,revision:next.revision})).toEqual([]);
 expect(tx.delete).toHaveBeenCalledWith(ref);
 expect(data).toBeUndefined();
});
test('ten slots, invalid content and stale erase-all are bounded without writes',async()=>{
 const initial=await changeNubyMemory('owner-a',access,create());
 for(let i=1;i<10;i++)await changeNubyMemory('owner-a',access,create('Recuerdo '+i));
 const all=await loadNubyMemories('owner-a',access);
 expect(all).toHaveLength(10);
 const writes=tx.set.mock.calls.length;
 for(const op of [create(),create(' '),create('a'.repeat(361)),{...create(),topic:'finance'},{kind:'erase',expected:initial}]){
  await expect(changeNubyMemory('owner-a',access,op)).rejects.toThrow();
 }
 expect(tx.set).toHaveBeenCalledTimes(writes);expect(tx.delete).not.toHaveBeenCalled();
 expect(await changeNubyMemory('owner-a',access,{kind:'erase',expected:all})).toEqual([]);
 expect(data).toBeUndefined();
});
test('transaction abort or owner switch cannot enqueue a mutation after its read',async()=>{
 let finish;
 tx.get.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
 const controller=new AbortController();
 const request=changeNubyMemory('owner-a',{consent:true,signal:controller.signal},create());
 controller.abort();finish({exists:false});
 await expect(request).rejects.toThrow();
 expect(tx.set).not.toHaveBeenCalled();
 auth.currentUser={uid:'owner-a'};
 const second=changeNubyMemory('owner-a',access,create());
 auth.currentUser={uid:'owner-b'};finish({exists:false});
 await expect(second).rejects.toThrow();
 expect(tx.set).not.toHaveBeenCalled();
});
test('malformed stored schema fails closed instead of exposing unexpected data',async()=>{
 data={records:{m0:{topic:'learning',text:'test',revision:'a'.repeat(20),xp:10}}};
 await expect(loadNubyMemories('owner-a',access)).rejects.toThrow();
 await expect(changeNubyMemory('owner-a',access,create())).rejects.toThrow();
 expect(tx.set).not.toHaveBeenCalled();
});
