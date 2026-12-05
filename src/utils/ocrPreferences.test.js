import {defaultOcrSettings,readOcrPreference,writeOcrPreference} from './ocrPreferences';
beforeEach(()=>localStorage.clear());
test('automatic defaults preserve existing mobile and desktop scanner behavior',()=>{
 expect(defaultOcrSettings(true)).toEqual({engine:'compatible',model:'tiny'});
 expect(defaultOcrSettings(false)).toEqual({engine:'advanced',model:'small'});
});
test('valid selections change actual reader defaults; invalid storage falls back',()=>{
 expect(writeOcrPreference('engine','advanced')).toBe(true);
 expect(writeOcrPreference('model','tiny')).toBe(true);
 expect(defaultOcrSettings(true)).toEqual({engine:'advanced',model:'tiny'});
 expect(writeOcrPreference('engine','unknown')).toBe(false);
 localStorage.setItem('ltc:ocr:engine','corrupt');expect(readOcrPreference('engine')).toBe('auto');
});
