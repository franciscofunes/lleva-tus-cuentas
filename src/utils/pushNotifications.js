export const DEFAULT_PUSH_PREFERENCES={tasks:true,habits:true,finance:true,quote:false,quotePersonalize:false};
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
 quote:{title:'LTC$ · Frase del día',body:'Tu inspiración de hoy está disponible en LTC.',route:'/organizacion'},
 finance:{title:'LTC$ · Vencimientos',body:'Tenés vencimientos próximos. Revisá LTC.',route:'/transacciones'},
};
export function safePushRoute(route){
 return Object.values(noticeTypes).some(item=>item.route===route)?route:'/notificaciones';
}
export function pushNotification(kind,quoteText){
 if(!Object.prototype.hasOwnProperty.call(noticeTypes,kind))return null;
 const {title,body,route}=noticeTypes[kind];
 const safeQuote=kind==='quote'&&typeof quoteText==='string'&&quoteText.length>=20&&quoteText.length<=180&&!/[\r\n<>{}\x00-\x1f]/.test(quoteText)&&!/https?:|www\.|[\d@]|^\s*[-*#]/i.test(quoteText)?quoteText:null;
 return {title,options:{body:safeQuote||body,icon:'/icon-192.png',tag:'ltc-push-'+kind,data:{route}}};
}

export const pushPreferencesKey=uid=>'ltc:push:preferences:'+uid;
export function normalizePushPreferences(value){
 const result={...DEFAULT_PUSH_PREFERENCES};
 for(const key of Object.keys(result))if(typeof value?.[key]==='boolean')result[key]=value[key];
 if(!result.quote)result.quotePersonalize=false;
 return result;
}
export function readPushPreferences(uid){
 try{return normalizePushPreferences(JSON.parse(localStorage.getItem(pushPreferencesKey(uid))||'null'));}
 catch{return {...DEFAULT_PUSH_PREFERENCES};}
}
export function writePushPreferences(uid,value){
 try{localStorage.setItem(pushPreferencesKey(uid),JSON.stringify(normalizePushPreferences(value)));return true;}
 catch{return false;}
}

// Same-origin UI event emitted only by the actual FCM foreground handler.
export const PUSH_TEST_RECEIVED_EVENT='ltc:push:test-received';
