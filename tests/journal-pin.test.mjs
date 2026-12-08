import test from 'node:test';
import assert from 'node:assert/strict';
import {validJournalPin,makePinRecord,checkJournalPin,validPinRecord,failedPinAttempt,readPinAttempts,clearPinAttempts} from '../src/utils/journalPin.js';
test('six digits including leading zero; reject other input',()=>{
 for(const pin of ['123456','000001'])assert.equal(validJournalPin(pin),true);
 for(const pin of ['12345','1234567','abcdef','１２３４５６',123456,null])assert.equal(validJournalPin(pin),false);
});
test('random salt and derived verifier, correct and wrong PIN',async()=>{
 const a=await makePinRecord('012345'),b=await makePinRecord('012345');
 assert.ok(validPinRecord(a));assert.notEqual(a.salt,b.salt);assert.notEqual(a.verifier,b.verifier);
 assert.equal(await checkJournalPin('012345',a),true);assert.equal(await checkJournalPin('123456',a),false);
 assert.equal(await checkJournalPin('012345',{...a,salt:'invalid'}),false);
});
test('local throttle blocks after five failures, expires and isolates users',()=>{
 clearPinAttempts('a');clearPinAttempts('b');
 for(let i=0;i<5;i++)failedPinAttempt('a',1000);
 assert.equal(readPinAttempts('a',1000).until,61000);
 assert.equal(readPinAttempts('b',1000).until,0);
 assert.equal(readPinAttempts('a',61000).count,0);
 clearPinAttempts('a');
});
