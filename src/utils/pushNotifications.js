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
const noticeTypes={
 test:{title:'LTC$ · Notificación de prueba',body:'Las notificaciones de este dispositivo están disponibles.',route:'/notificaciones'},
 tasks:{title:'LTC$ · Organización',body:'Tenés tareas o eventos por revisar.',route:'/organizacion'},
 habits:{title:'LTC$ · Hábitos',body:'Es momento de revisar tus hábitos de hoy.',route:'/organizacion?tab=habits'},
 finance:{title:'LTC$ · Vencimientos',body:'Tenés vencimientos próximos. Revisá LTC.',route:'/transacciones'},
};
export function safePushRoute(route){
 return Object.values(noticeTypes).some(item=>item.route===route)?route:'/notificaciones';
}
export function pushNotification(kind){
 if(!Object.prototype.hasOwnProperty.call(noticeTypes,kind))return null;
 const {title,body,route}=noticeTypes[kind];
 return {title,options:{body,icon:'/icon-192.png',tag:'ltc-push-'+kind,data:{route}}};
}
