import {initialLockActivity,IDLE_LOCK_MS,idleExpired,lockLoginUrl,readLockReturn,lockReturnPath,readActivity,lockActivityKey,readLockPreference,lockPreferenceKey} from './sessionLock';
test('idle expires at threshold and treats clock rollback conservatively',()=>{
 const now=2000000;expect(idleExpired(now-IDLE_LOCK_MS+1,now)).toBe(false);
 expect(idleExpired(now-IDLE_LOCK_MS,now)).toBe(true);
 expect(idleExpired(now+1,now)).toBe(true);
});
test('lock return only allows known same-origin section routes',()=>{
 expect(lockLoginUrl('/organizacion')).toBe('/ingresar?bloqueado=1&volver=%2Forganizacion');
 expect(readLockReturn('?bloqueado=1&volver=%2Forganizacion')).toBe('/organizacion');
 expect(readLockReturn('?bloqueado=1&volver=https%3A%2F%2Fevil.example')).toBe('/organizacion');
 expect(lockReturnPath('/portfolio/private-id')).toBe('/portfolio');
 expect(readLockReturn('?volver=/bancos')).toBeNull();
});
test('preferences and activity are isolated by UID and storage failures are safe',()=>{
 const storage={getItem:key=>({[lockActivityKey('a')]:'123',[lockPreferenceKey('a')]:'yes'})[key]};
 expect(readActivity(storage,'a')).toBe(123);expect(readActivity(storage,'b')).toBeNull();
 expect(readLockPreference(storage,'a')).toBe(true);expect(readLockPreference(storage,'b')).toBe(false);
 expect(readLockPreference(null,'a')).toBe(false);expect(readActivity(null,'a')).toBeNull();
});

test('fresh login resets expired prior activity, but reloading does not',()=>{
 const now=Date.parse('2026-12-05T20:00:00Z'),old=now-2*IDLE_LOCK_MS;
 expect(idleExpired(initialLockActivity(old,'2026-12-05T19:00:00Z',now),now)).toBe(true);
 expect(idleExpired(initialLockActivity(old,'2026-12-05T20:00:00Z',now),now)).toBe(false);
});

test('preferences can be restored after locking',()=>expect(readLockReturn('?bloqueado=1&volver=%2Fpreferencias')).toBe('/preferencias'));
