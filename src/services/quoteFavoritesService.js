import {auth,firestore} from '../shared/config/firebase/firebase.config';
import {normalizedFavorites,quoteById} from '../utils/quoteCatalog';
const refFor=uid=>firestore.collection('users').doc(uid).collection('plannerQuotePreferences').doc('favorites');
export function watchQuoteFavorites(uid,onValue,onError){
 if(!uid||auth.currentUser?.uid!==uid){onError(Error('Sesión inválida.'));return ()=>{};}
 return refFor(uid).onSnapshot(snapshot=>{
  if(auth.currentUser?.uid===uid&&!snapshot.metadata.hasPendingWrites)onValue(normalizedFavorites(snapshot.data()?.ids));
 },onError);
}
export async function setQuoteFavorite(uid,id,liked){
 if(!uid||auth.currentUser?.uid!==uid||!quoteById(id)||typeof liked!=='boolean')throw Error('Favorito inválido.');
 const ref=refFor(uid);
 return firestore.runTransaction(async tx=>{
  if(auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
  const doc=await tx.get(ref);
  const ids=normalizedFavorites(doc.data()?.ids);
  const next=liked?[...new Set([...ids,id])]:ids.filter(value=>value!==id);
  tx.set(ref,{ids:next});
  return next;
 });
}
