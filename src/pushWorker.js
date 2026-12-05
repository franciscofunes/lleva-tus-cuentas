/* global self */
import {initializeApp} from 'firebase/app';
import {getMessaging,onBackgroundMessage} from 'firebase/messaging/sw';
import {pushNotification,safePushRoute} from './utils/pushNotifications';

// No cache, fetch handler or offline financial data. Notification URLs are
// hardcoded, not provided by remote payloads.
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 event.waitUntil((async()=>{
  const target=new URL(safePushRoute(event.notification.data?.route),self.location.origin).href;
  const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const client of clients){
   if(new URL(client.url).origin===self.location.origin&&'focus' in client){
    try{await client.navigate(target);await client.focus();return;}catch{}
   }
  }
  await self.clients.openWindow(target);
 })());
});
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
const params=new URL(self.location.href).searchParams;
const config=Object.fromEntries(['apiKey','projectId','appId','messagingSenderId','authDomain'].map(key=>[key,params.get(key)]));
if(config.apiKey&&config.projectId&&config.appId&&config.messagingSenderId){
 try{
  const messaging=getMessaging(initializeApp(config));
  onBackgroundMessage(messaging,payload=>{
   const message=pushNotification(payload?.data?.kind,payload?.data?.text);
   if(message)return self.registration.showNotification(message.title,message.options);
  });
 }catch{/* unsupported browsers retain ordinary PWA navigation */}
}
