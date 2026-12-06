import firebase from 'firebase/compat/app';
import {auth,firestore} from '../shared/config/firebase/firebase.config';
import {normalizeIdea} from '../utils/plannerIdeas';
const collection=uid=>{
 if(!uid||auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
 return firestore.collection('users').doc(uid).collection('plannerIdeas');
};
export const IDEA_PAGE_SIZE=25;
export async function loadIdeas(uid,cursor=null){
 let query=collection(uid).orderBy('updatedAt','desc').limit(IDEA_PAGE_SIZE);
 if(cursor)query=query.startAfter(cursor);
 const snapshot=await query.get({source:'server'});
 if(auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
 return {ideas:snapshot.docs.map(doc=>({...doc.data(),id:doc.id})),cursor:snapshot.docs[snapshot.docs.length-1]||null,more:snapshot.docs.length===IDEA_PAGE_SIZE};
}
export async function saveIdea(uid,id,input){
 const data=normalizeIdea(input),ref=id?collection(uid).doc(id):collection(uid).doc();
 const stamp=firebase.firestore.FieldValue.serverTimestamp();
 if(id)await ref.update({...data,updatedAt:stamp});
 else await ref.set({...data,createdAt:stamp,updatedAt:stamp});
 return {...data,id:ref.id};
}
export async function removeIdea(uid,id){
 if(!id)throw Error('Idea inválida.');
 await collection(uid).doc(id).delete();
}
