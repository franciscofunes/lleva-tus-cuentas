export const IDLE_LOCK_MS=15*60*1000;
export const lockPreferenceKey=uid=>'ltc:session-lock:enabled:'+uid;
export const lockActivityKey=uid=>'ltc:session-lock:activity:'+uid;
const sections=new Set(['/transacciones','/portfolio','/bancos','/organizacion','/subscripcion','/notificaciones','/preferencias']);
export function lockReturnPath(path){
 if(typeof path!=='string')return '/organizacion';
 if(sections.has(path))return path;
 if(/^\/portfolio\/[^/?#]+$/.test(path))return '/portfolio';
 return '/organizacion';
}
export function lockLoginUrl(path){
 return '/ingresar?bloqueado=1&volver='+encodeURIComponent(lockReturnPath(path));
}
export function readLockReturn(search){
 const params=new URLSearchParams(search);
 return params.get('bloqueado')==='1'?lockReturnPath(params.get('volver')):null;
}
export function idleExpired(last,now=Date.now()){
 return Number.isFinite(last)&&last>0&&(now-last>=IDLE_LOCK_MS||now<last);
}
export function readActivity(storage,uid){
 try{const n=Number(storage.getItem(lockActivityKey(uid)));return Number.isFinite(n)&&n>0?n:null;}catch{return null;}
}
export function readLockPreference(storage,uid){
 try{return !!uid&&storage.getItem(lockPreferenceKey(uid))==='yes';}catch{return false;}
}

// A new successful Firebase login starts a fresh idle period. Reloading an
// existing session must not reset an expired idle clock.
export function initialLockActivity(stored,lastSignIn,now=Date.now()){
 const signedIn=Date.parse(lastSignIn||'');
 const validSignIn=Number.isFinite(signedIn)&&signedIn>0&&signedIn<=now?signedIn:null;
 if(stored===null)return validSignIn??now;
 return Math.max(stored,validSignIn??0);
}
