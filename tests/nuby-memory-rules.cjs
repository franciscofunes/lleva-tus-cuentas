// Isolated emulator only. No production project, credentials or data.
const {test,before,after}=require('node:test');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,deleteDoc}=require('firebase/firestore');
const projectId='demo-nuby-memory';
let env;
const wrapped='rules_version = \'2\'; service cloud.firestore { match /databases/{database}/documents {\n'+readFileSync(path.join(__dirname,'../firestore.rules.nubyMemory'),'utf8')+'\n}}';
before(async()=>{
 if(!process.env.FIRESTORE_EMULATOR_HOST||!/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST))throw Error('Local emulator required');
 env=await initializeTestEnvironment({projectId,firestore:{rules:wrapped}});
});
after(async()=>{await env?.cleanup();});
const entry={topic:'learning',text:'Synthetic note',revision:'a'.repeat(20)};
const notebook=uid=>doc(env.authenticatedContext(uid).firestore(),'users',uid,'nubyMemory','notebook');
test('owner CRUD only; other accounts, anonymous and list denied',async()=>{
 const owner=notebook('owner-a'),other=doc(env.authenticatedContext('owner-b').firestore(),'users','owner-a','nubyMemory','notebook');
 const guest=doc(env.unauthenticatedContext().firestore(),'users','owner-a','nubyMemory','notebook');
 await assertSucceeds(getDoc(owner));
 await assertSucceeds(setDoc(owner,{records:{m0:entry}}));
 await assertSucceeds(getDoc(owner));
 await assertFails(getDoc(other));await assertFails(setDoc(other,{records:{m0:entry}}));await assertFails(deleteDoc(other));
 await assertFails(getDoc(guest));await assertFails(setDoc(guest,{records:{m0:entry}}));await assertFails(deleteDoc(guest));
 await assertFails(getDocs(collection(env.authenticatedContext('owner-a').firestore(),'users','owner-a','nubyMemory')));
 await assertFails(setDoc(doc(env.authenticatedContext('owner-a').firestore(),'users','owner-a','nubyMemory','other'),{records:{m0:entry}}));
 await assertSucceeds(setDoc(owner,{records:{m0:{...entry,text:'Updated'}}}));
 await assertSucceeds(deleteDoc(owner));
});
test('shape and bounds are enforced by Firestore itself',async()=>{
 const owner=notebook('owner-c');
 const ten=Object.fromEntries(Array.from({length:10},(_,i)=>['m'+i,entry]));
 await assertSucceeds(setDoc(owner,{records:ten}));
 for(const invalid of [{records:{...ten,m10:entry}},{records:{m0:{...entry,xp:10}}},{records:{m0:{...entry,topic:'finance'}}},{records:{m0:{...entry,text:'a'.repeat(361)}}},{records:{m0:{...entry,text:''}}},{records:{m0:{...entry,revision:'wrong'}}},{records:{m0:entry},xp:50},{records:[]},{records:{}},{records:{m0:'wrong'}}]){
  await assertFails(setDoc(owner,invalid));
 }
 await assertSucceeds(deleteDoc(owner));
});
