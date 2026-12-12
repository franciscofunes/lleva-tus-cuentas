import {auth} from '../shared/config/firebase/firebase.config';
import {LITA_CHAT_VERCEL_URL} from '../shared/constants/urls.const';
export async function portfolioOAuthRequest(input,{signal}={}){
 const user=auth.currentUser;
 if(!user)throw Error('Iniciá sesión en LTC.');
 const token=await user.getIdToken();
 if(auth.currentUser?.uid!==user.uid||signal?.aborted)throw Error('La sesión cambió.');
 const r=await fetch(new URL('/api/ltc/mcp-ory',LITA_CHAT_VERCEL_URL).href,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal});
 const data=await r.json().catch(()=>null);
 if(auth.currentUser?.uid!==user.uid||signal?.aborted)throw Error('La sesión cambió.');
 if(!r.ok)throw Error(typeof data?.error==='string'?data.error:r.status===401?'Volvé a iniciar sesión y reiniciá la conexión.':'No se pudo validar la conexión.');
 if(!data||typeof data!=='object')throw Error('Respuesta inválida.');
 return data;
}
