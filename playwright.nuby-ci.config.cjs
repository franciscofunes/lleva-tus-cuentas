const {defineConfig}=require('@playwright/test');
const path=require('node:path');
module.exports=defineConfig({
 testDir:'./e2e',
 testMatch:'nuby.ci.spec.cjs',
 timeout:240000,
 retries:0,
 workers:1,
 reporter:[[path.resolve(__dirname,'scripts/qa/nuby-ci-reporter.cjs')]],
 outputDir:path.join(process.env.RUNNER_TEMP||'.qa-artifacts','nuby-ci-output'),
 use:{baseURL:'https://llevatuscuentas.vercel.app',browserName:'chromium',headless:true,viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block',trace:'off',screenshot:'off',video:'off',locale:'es-AR',timezoneId:'America/Argentina/Buenos_Aires'}
});
