// UI privacy PIN: deliberately independent of Firebase credentials.
export const PIN_ITERATIONS=600000;
export const PIN_COOLDOWN_MS=60000;
export const validJournalPin=pin=>typeof pin==='string'&&/^\d{6}$/.test(pin);
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const bytes=value=>Uint8Array.from(value.match(/../g),v=>parseInt(v,16));
export function validPinRecord(record){
 return record?.version===1&&typeof record.salt==='string'&&/^[a-f0-9]{32}$/.test(record.salt)&&typeof record.verifier==='string'&&/^[a-f0-9]{64}$/.test(record.verifier);
}
function webCrypto(){
 // Web Crypto is a browser global and is also available in Node 24 tests.
 if(typeof crypto==='undefined'||!crypto.subtle||typeof crypto.getRandomValues!=='function')throw Error('El navegador no admite la protección del diario.');
 return crypto;
}
async function derive(pin,salt){
 if(!validJournalPin(pin))throw Error('PIN inválido');
 const provider=webCrypto();
 const key=await provider.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
 return new Uint8Array(await provider.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:PIN_ITERATIONS},key,256));
}
export async function makePinRecord(pin){
 if(!validJournalPin(pin))throw Error('PIN inválido');
 const salt=hex(webCrypto().getRandomValues(new Uint8Array(16)));
 return {version:1,salt,verifier:hex(await derive(pin,salt))};
}
export async function checkJournalPin(pin,record){
 if(!validJournalPin(pin)||!validPinRecord(record))return false;
 const actual=await derive(pin,record.salt),expected=bytes(record.verifier);
 let diff=0;for(let i=0;i<expected.length;i++)diff|=actual[i]^expected[i];
 return diff===0;
}
// Local UI throttling, not server-side enforcement. Keep across entry changes/reloads.
const memory=new Map();
const key=uid=>'ltc:journal-pin-attempts:'+uid;
export function readPinAttempts(uid,now=Date.now()){
 let value=memory.get(uid);
 try{const raw=localStorage.getItem(key(uid));if(raw)value=JSON.parse(raw);}catch{}
 if(!value||!Number.isInteger(value.count)||value.count<0||value.count>5||!Number.isFinite(value.until)||value.until<0||value.until>now+PIN_COOLDOWN_MS||value.until&&value.until<=now)return {count:0,until:0};
 return value;
}
function store(uid,value){
 memory.set(uid,value);
 try{localStorage.setItem(key(uid),JSON.stringify(value));}catch{}
 return value;
}
export function failedPinAttempt(uid,now=Date.now()){
 const previous=readPinAttempts(uid,now);
 if(previous.until>now)return previous;
 const count=previous.count+1;
 return store(uid,{count,until:count>=5?now+PIN_COOLDOWN_MS:0});
}
export function clearPinAttempts(uid){memory.delete(uid);try{localStorage.removeItem(key(uid));}catch{}}
