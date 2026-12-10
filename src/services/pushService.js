import {getApp} from 'firebase/app';
import {getMessaging,getToken,deleteToken,isSupported,onMessage} from 'firebase/messaging';
import config,{auth} from '../shared/config/firebase/firebase.config';
import {LITA_CHAT_LOCALHOST,LITA_CHAT_VERCEL_URL} from '../shared/constants/urls.const';
import {browserPushAvailable,pushWorkerUrl,validVapidKey,validDeviceId,pushDeviceKey,PUSH_OWNER_KEY,storedDevice,pushNotification,PUSH_TEST_RECEIVED_EVENT} from '../utils/pushNotifications';
const vapidKey=(process.env.REACT_APP_FCM_VAPID_KEY||'').trim();
const storage=()=>{try{return localStorage;}catch{return null;}};
export const getLocalPushDevice=uid=>storedDevice(storage(),uid);
export async function pushSupport(){
 if(!browserPushAvailable())return 'unsupported';
 if(!validVapidKey(vapidKey))return 'unconfigured';
 try{return await isSupported()?'ready':'unsupported';}catch{return 'unsupported';}
}
async function worker(){
 const registration=await navigator.serviceWorker.register(pushWorkerUrl(config),{scope:'/'});
 if(registration.active)return registration;
 let timer;
 try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('El service worker no está listo.')),10000);})]);}
 finally{clearTimeout(timer);}
}
export async function requestPush(uid,body){
 const user=auth.currentUser;
 if(!user||user.uid!==uid)throw Error('Sesión inválida.');
 const token=await user.getIdToken();
 if(auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
 const base=process.env.NODE_ENV==='development'?LITA_CHAT_LOCALHOST:LITA_CHAT_VERCEL_URL;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),35000);
 let response,data;
 try{
  response=await fetch(new URL('/api/ltc/push',base).toString(),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:controller.signal});
  data=await response.json().catch(()=>({}));
 }catch{throw Error('No pudimos conectar con Lita. Revisá tu conexión y reintentá.');}
 finally{clearTimeout(timer);}
 if(auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
 if(!response.ok){const error=Error(typeof data.error==='string'?data.error:'Notificaciones no disponibles.');error.status=response.status;throw error;}
 return data;
}
export async function enablePush(uid,preferences){
 if(!browserPushAvailable()||!validVapidKey(vapidKey))throw Error('Este navegador o proyecto no está configurado para push.');
 // Called directly from a click: permission must be requested before async
 // setup loses the user's activation, especially on installed iOS web apps.
 const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
 if(permission!=='granted')throw Error('No se concedió permiso para notificaciones.');
 if(auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
 const registration=await worker(),messaging=getMessaging(getApp()),store=storage();
 if(!store)throw Error('El almacenamiento local no está disponible.');
 const oldOwner=store.getItem(PUSH_OWNER_KEY),oldId=storedDevice(store,uid);
 // Do not reassign a previous account's token; rotate the browser token.
 if(oldOwner&&oldOwner!==uid)await deleteToken(messaging);
 const token=await getToken(messaging,{vapidKey,serviceWorkerRegistration:registration});
 if(!token)throw Error('No se pudo crear la suscripción.');
 if(auth.currentUser?.uid!==uid)throw Error('Sesión inválida.');
 const data=await requestPush(uid,{action:'register',token,preferences});
 if(!validDeviceId(data.deviceId))throw Error('Respuesta inválida.');
 store.setItem(PUSH_OWNER_KEY,uid);store.setItem(pushDeviceKey(uid),data.deviceId);
 if(oldId&&oldId!==data.deviceId){try{await requestPush(uid,{action:'revoke',deviceId:oldId});}catch{/* old FCM token expires */}}
 return data;
}
export async function disablePush(uid,deviceId){
 try{await requestPush(uid,{action:'revoke',deviceId});}catch(error){if(error.status!==404)throw error;}
 const store=storage();
 if(store?.getItem(PUSH_OWNER_KEY)===uid){
   try{await deleteToken(getMessaging(getApp()));}catch{/* server no longer has active registration */}
   store.removeItem(PUSH_OWNER_KEY);
 }
 store?.removeItem(pushDeviceKey(uid));
}
export async function attachForegroundPush(){
 if(await pushSupport()!=='ready')return ()=>{};
 const messaging=getMessaging(getApp());
 return onMessage(messaging,async payload=>{
  const message=pushNotification(payload?.data?.kind,payload?.data?.text);
  if(!message)return;
  let displayed=false;
  try{
   if(Notification.permission==='granted'){
    const registration=await navigator.serviceWorker.getRegistration('/');
    if(registration?.active&&new URL(registration.active.scriptURL).pathname==='/ltc-push-sw.js'){
     await registration.showNotification(message.title,message.options);
     displayed=true;
    }
   }
  }catch{/* do not log tokens or payloads */}
  if(payload?.data?.kind==='test')window.dispatchEvent(new CustomEvent(PUSH_TEST_RECEIVED_EVENT,{detail:{displayed}}));
 });
}
