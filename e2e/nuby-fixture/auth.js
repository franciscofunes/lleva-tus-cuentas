// Test-only auth adapter. Never included in the normal application bundle.
const listeners=new Set();
const user=uid=>uid?{uid,getIdToken:async()=> 'synthetic-nuby-token'}:null;
export const auth={
 currentUser:user('synthetic-owner-a'),
 onAuthStateChanged(fn){
  listeners.add(fn);queueMicrotask(()=>{if(listeners.has(fn))fn(auth.currentUser);});
  return ()=>listeners.delete(fn);
 }
};
export function changeOwner(uid){
 auth.currentUser=user(uid);listeners.forEach(fn=>fn(auth.currentUser));
}

// Minimal in-memory Firestore double; never contacts Firebase or browser storage.
const docs=new Map();let number=0;
const refFor=path=>({
 path,
 collection:name=>refFor(path+'/'+name),
 doc:id=>refFor(path+'/'+(id||String(++number).padStart(20,'0'))),
 get parent(){return refFor(path.slice(0,path.lastIndexOf('/')));},
 get id(){return path.split('/').pop();},
 async get(options){
  if(options?.source!=='server')throw Error('Unexpected cache read');
  return snapshot(this);
 }
});
function snapshot(ref){
 if(ref.path!=='users/'+auth.currentUser?.uid+'/nubyMemory/notebook')throw Error('Unexpected owner/path');
 const value=docs.get(ref.path);
 return {exists:value!==undefined,data:()=>value===undefined?undefined:JSON.parse(JSON.stringify(value))};
}
export const firestore={
 collection:name=>refFor(name),
 async runTransaction(operation){
  const changes=[];
  const result=await operation({get:async ref=>snapshot(ref),set:(ref,value)=>{snapshot(ref);changes.push([ref.path,value]);},delete:ref=>{snapshot(ref);changes.push([ref.path,undefined]);}});
  for(const [path,value] of changes)value===undefined?docs.delete(path):docs.set(path,JSON.parse(JSON.stringify(value)));
  return result;
 }
};
