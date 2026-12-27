// Optional local live QA only. Never run on a personal account or in CI.
const {test}=require('@playwright/test');
const {readFixture,requireLiveGate}=require('../scripts/qa/nuby-live.cjs');
const {runNubyJourney}=require('../scripts/qa/nuby-journey.cjs');
test.use({serviceWorkers:'block',trace:'off',screenshot:'off',video:'off',viewport:{width:390,height:844},reducedMotion:'reduce'});
test('N5.3a isolated live Nuby: consent, continuity, verified sharing and unchanged XP/history',async({page,baseURL})=>{
 test.skip(process.env.LTC_QA_NUBY_LIVE!=='yes','Live model QA requires explicit opt-in; skipped is NOT acceptance.');
 test.setTimeout(180000);
 requireLiveGate(process.env,baseURL);
 await runNubyJourney(page,readFixture());
});
