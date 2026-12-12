import {auth} from '../shared/config/firebase/firebase.config';
import {LITA_CHAT_LOCALHOST,LITA_CHAT_VERCEL_URL} from '../shared/constants/urls.const';
const base=process.env.NODE_ENV==='development'?LITA_CHAT_LOCALHOST:LITA_CHAT_VERCEL_URL;
export async function portfolioConnectionRequest(action,{signal}={}){
 const user=auth.currentUser;
 if(!user)throw new Error('Iniciá sesión para gestionar conexiones.');
 const token=await user.getIdToken();
 if(auth.currentUser?.uid!==user.uid)throw new Error('La sesión cambió.');
 const response=await fetch(new URL('/api/ltc/mcp-consent',base).toString(),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(action),cache:'no-store',credentials:'omit',redirect:'error',signal});
 if(auth.currentUser?.uid!==user.uid)throw new Error('La sesión cambió.');
 if(response.status===404)return {available:false};
 if(!response.ok)throw new Error(response.status===401?'Tu sesión venció.':response.status===409?'La conexión cambió. Actualizá y reintentá.':'No se pudo gestionar la conexión. Reintentá.');
 return {available:true,...await response.json()};
}
