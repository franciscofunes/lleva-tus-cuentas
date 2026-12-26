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
