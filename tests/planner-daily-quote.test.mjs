import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dailyQuoteDay,localDailyQuote,validDailyQuote} from '../src/utils/plannerDailyQuote.js';
test('daily quote stays stable for Argentina day, changes at midnight',()=>{
 const day=dailyQuoteDay(new Date('2026-12-06T02:59:59Z'));
 assert.equal(day,'2026-12-05');
 assert.equal(dailyQuoteDay(new Date('2026-12-06T03:00:00Z')),'2026-12-06');
 assert.equal(localDailyQuote(day),localDailyQuote(day));
 assert.notEqual(localDailyQuote(day),localDailyQuote('2026-12-06'));
});
test('reject invalid or stale API responses',()=>{
 const value={day:'2026-12-05',text:'Un día difícil no borra el camino recorrido.',source:'ai',pending:false};
 assert.equal(validDailyQuote(value,value.day),true);
 assert.equal(validDailyQuote(value,'2026-12-06'),false);
 assert.equal(validDailyQuote({...value,text:'<script>'},value.day),false);
});
test('owner-scoped rules protect finalized quotes',()=>{
 const rules=readFileSync(new URL('../firestore.rules.personalPlanner',import.meta.url),'utf8').split('match /users/{uid}/plannerQuotes/{day}')[1];
 assert.ok(rules.includes('request.auth.uid == uid'));
 assert.ok(rules.includes("resource.data.state == 'pending' && request.resource.data.state == 'ready'"));
 assert.ok(rules.includes('allow delete: if false'));
});

test('general quote selection is stable per account and day',()=>{
 const day='2026-12-05';assert.equal(localDailyQuote(day,'qa'),localDailyQuote(day,'qa'));assert.ok(localDailyQuote(day,'qa').length>=20);
});
