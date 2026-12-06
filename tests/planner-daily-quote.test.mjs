import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quoteCatalog,recommendedQuote,normalizedFavorites,quoteSearchUrl} from '../src/utils/quoteCatalog.js';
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

test('catalogue has stable unique IDs, source attribution and economy priority',()=>{
 assert.equal(new Set(quoteCatalog.map(q=>q.id)).size,quoteCatalog.length);
 assert.ok(quoteCatalog.filter(q=>q.category==='Economía').length>=5);
 for(const q of quoteCatalog){
  assert.ok(q.author&&q.reference&&q.sourceUrl.startsWith('https://'));
  assert.equal(validDailyQuote({day:'2026-12-05',text:q.text,source:'local',pending:false},'2026-12-05'),true);
 }
});
test('likes influence future selection without losing exploration',()=>{
 const liked=['robinson-economics'];
 const days=Array.from({length:28},(_,i)=>new Date(Date.UTC(2027,0,i+1)).toISOString().slice(0,10));
 const picks=days.map(day=>recommendedQuote(day,'qa',liked));
 const baseline=days.map(day=>recommendedQuote(day,'qa',[]));
 assert.ok(picks.filter(q=>q.category==='Economía').length>baseline.filter(q=>q.category==='Economía').length);
 assert.ok(picks.some(q=>q.category!=='Economía'));
 assert.ok(picks.every(q=>q.id!==liked[0]));
 assert.deepEqual(normalizedFavorites(['robinson-economics','robinson-economics','invalid',42]),liked);
 assert.ok(decodeURIComponent(quoteSearchUrl('Texto','Autor')).includes('Texto Autor'));
});
test('favorite rules are owner-scoped and limited to one document',()=>{
 const rules=readFileSync(new URL('../firestore.rules.personalPlanner',import.meta.url),'utf8').split('match /users/{uid}/plannerQuotePreferences/{documentId}')[1];
 assert.ok(rules.includes('request.auth.uid == uid'));
 assert.ok(rules.includes("documentId == 'favorites'"));
 assert.ok(rules.includes('ids.size() <= 100'));
});
