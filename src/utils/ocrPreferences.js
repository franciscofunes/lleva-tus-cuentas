const keys={engine:'ltc:ocr:engine',model:'ltc:ocr:model'};
const choices={engine:['auto','compatible','advanced'],model:['auto','tiny','small']};
export function readOcrPreference(field){
 if(!Object.prototype.hasOwnProperty.call(keys,field))return 'auto';
 try{const value=localStorage.getItem(keys[field]);return choices[field].includes(value)?value:'auto';}catch{return 'auto';}
}
export function writeOcrPreference(field,value){
 if(!Object.prototype.hasOwnProperty.call(keys,field)||!choices[field].includes(value))return false;
 try{localStorage.setItem(keys[field],value);return true;}catch{return false;}
}
export function defaultOcrSettings(mobile){
 const engine=readOcrPreference('engine'),model=readOcrPreference('model');
 return {engine:engine==='auto'?(mobile?'compatible':'advanced'):engine,model:model==='auto'?(mobile?'tiny':'small'):model};
}
