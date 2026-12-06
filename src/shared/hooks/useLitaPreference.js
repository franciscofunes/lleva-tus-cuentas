import {useCallback,useSyncExternalStore} from 'react';
const prefixes={suggestions:'ltc:lita:suggestions:',quote:'ltc:quote-personalize:'};
const eventName='ltc:lita-preference-change';
const sessionFallback=new Map();
function keyFor(uid,feature){return uid&&Object.prototype.hasOwnProperty.call(prefixes,feature)?prefixes[feature]+uid:null;}
export function readLitaPreference(uid,feature){
 const key=keyFor(uid,feature);if(!key)return false;
 if(sessionFallback.has(key))return sessionFallback.get(key);
 try{const saved=localStorage.getItem(key);return saved===null?feature==='quote':saved==='yes';}catch{return feature==='quote';}
}
export function writeLitaPreference(uid,feature,value){
 const key=keyFor(uid,feature);if(!key)return false;
 let persisted=true;
 try{localStorage.setItem(key,value?'yes':'no');sessionFallback.delete(key);}
 catch{sessionFallback.set(key,!!value);persisted=false;}
 window.dispatchEvent(new CustomEvent(eventName,{detail:key}));
 return persisted;
}
export default function useLitaPreference(uid,feature){
 const key=keyFor(uid,feature);
 const subscribe=useCallback(listener=>{
  const local=e=>{if(e.detail===key)listener();};
  const storage=e=>{if(e.key===key||e.key===null){sessionFallback.delete(key);listener();}};
  window.addEventListener(eventName,local);window.addEventListener('storage',storage);
  return()=>{window.removeEventListener(eventName,local);window.removeEventListener('storage',storage);};
 },[key]);
 const read=useCallback(()=>readLitaPreference(uid,feature),[uid,feature]);
 return [useSyncExternalStore(subscribe,read,()=>false),value=>writeLitaPreference(uid,feature,value)];
}
