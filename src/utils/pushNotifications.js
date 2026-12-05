export const DEFAULT_PUSH_PREFERENCES={tasks:true,habits:true,finance:true,quote:false};
export const PUSH_OWNER_KEY='ltc:push:owner';
export const pushDeviceKey=uid=>'ltc:push:device:'+uid;
export const validDeviceId=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const validVapidKey=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{87}$/.test(value);
export const browserPushAvailable=()=>typeof window!=='undefined'&&window.isSecureContext&&'Notification' in window&&'PushManager' in window&&'serviceWorker' in navigator;
export function pushWorkerUrl(config){
 const keys=['apiKey','projectId','appId','messagingSenderId','authDomain'];
 const params=new URLSearchParams();
 for(const key of keys){
  const value=config[key];
  if(typeof value!=='string'||!value||value==='undefined'||value==='null')throw Error('Configuración de Firebase incompleta.');
  params.set(key,value);
 }
 return '/ltc-push-sw.js?'+params.toString();
}
export function storedDevice(storage,uid){
 try{const value=storage.getItem(pushDeviceKey(uid));return validDeviceId(value)?value:null;}catch{return null;}
}
export function pushNotification(kind){
 if(kind!=='test')return null;
 return {title:'LTC$ · Notificación de prueba',options:{body:'Las notificaciones de este dispositivo están disponibles.',icon:'/icon-192.png',tag:'ltc-push-test',data:{route:'/notificaciones'}}};
}
