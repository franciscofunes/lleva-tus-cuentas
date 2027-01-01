import {NUBY_DEFAULT_STYLE,nubyPersonalityKey,readNubyPersonality,writeNubyPersonality,isNubyPersonality} from './nubyPersonality';
import {createHash} from 'crypto';
import {TextEncoder} from 'util';
test('device preferences use hashed owner keys and store only an explicit enum; reset removes the preference',async()=>{
 const previous=global.TextEncoder;global.TextEncoder=TextEncoder;
 try{
  const subtle={digest:async(algorithm,bytes)=>createHash('sha256').update(bytes).digest()};
  const first=await nubyPersonalityKey('synthetic-owner-a',subtle),second=await nubyPersonalityKey('synthetic-owner-b',subtle);
  expect(first).not.toEqual(second);expect(first).not.toContain('synthetic-owner');
  const entries=new Map(),storage={getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
  expect(readNubyPersonality(storage,first)).toBe(NUBY_DEFAULT_STYLE);
  expect(entries.size).toBe(0);
  expect(writeNubyPersonality(storage,first,'explorer')).toBe(true);
  expect(entries.size).toBe(1);expect(entries.get(first)).toBe('explorer');
  expect(readNubyPersonality(storage,second)).toBe(NUBY_DEFAULT_STYLE);
  expect(writeNubyPersonality(storage,first,'private text')).toBe(false);
  expect(writeNubyPersonality(storage,first,NUBY_DEFAULT_STYLE)).toBe(true);
  expect(entries.size).toBe(0);
 }finally{global.TextEncoder=previous;}
});
test('invalid, corrupt or unavailable device preferences fail to balanced style',()=>{
 expect(isNubyPersonality({consent:true,style:'gentle'})).toBe(true);
 expect(isNubyPersonality({consent:false,style:'gentle'})).toBe(false);
 expect(isNubyPersonality({consent:true,style:'gentle',xp:7})).toBe(false);
 expect(readNubyPersonality({getItem:()=>{throw Error();}},'key')).toBe(NUBY_DEFAULT_STYLE);
 expect(readNubyPersonality({getItem:()=>'unknown'},'key')).toBe(NUBY_DEFAULT_STYLE);
 expect(writeNubyPersonality({setItem:()=>{throw Error();}},'key','gentle')).toBe(false);
});

test('browser without a usable SubtleCrypto API gracefully disables persistence',async()=>{
 expect(await nubyPersonalityKey('synthetic-owner',null)).toBeNull();
 expect(await nubyPersonalityKey('',{digest:jest.fn()})).toBeNull();
 expect(await nubyPersonalityKey('synthetic-owner',{digest:async()=>{throw Error('unavailable');}})).toBeNull();
});
