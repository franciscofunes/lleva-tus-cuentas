import {DEFAULT_PUSH_PREFERENCES,pushNotification,validDeviceId,validVapidKey,pushWorkerUrl,storedDevice,pushDeviceKey} from './pushNotifications';
test('worker only accepts fixed generic notification and fixed route',()=>{
 expect(pushNotification('arbitrary')).toBeNull();
 expect(pushNotification('test').options.data.route).toBe('/notificaciones');
 expect(DEFAULT_PUSH_PREFERENCES.quote).toBe(false);
});
test('public worker configuration and account-scoped device id',()=>{
 const config={apiKey:'key',projectId:'project',appId:'app',messagingSenderId:'123',authDomain:'project.firebaseapp.com',private_key:'secret'};
 const url=new URL(pushWorkerUrl(config),'https://example.com');
 expect(url.pathname).toBe('/ltc-push-sw.js');expect(url.searchParams.has('private_key')).toBe(false);
 expect(()=>pushWorkerUrl({...config,appId:'undefined'})).toThrow();
 const id='a'.repeat(64);expect(validDeviceId(id)).toBe(true);
 expect(storedDevice({getItem:key=>key===pushDeviceKey('a')?id:null},'b')).toBeNull();
 expect(validVapidKey('a'.repeat(87))).toBe(true);
});
