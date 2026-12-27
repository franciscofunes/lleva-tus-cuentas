// No raw Playwright errors, HTML, credentials, provider replies or DOM dumps.
const STAGES=new Set(['GATE_PASSED','LOGIN_STARTED','ACCOUNT_AUTHENTICATED','SYNTHETIC_MARKER_CHECK','MARKER_NOT_READY','MARKER_NOT_ISOLATED','SEED_REQUIRED','PREFLIGHT_PASSED','LIVE_JOURNEY_STARTED','LIVE_JOURNEY_PASSED']);
class Reporter{
 onStdOut(chunk){
  for(const line of String(chunk).split(/\r?\n/)){
   const match=/^NUBY_QA_STAGE:([A-Z_]+)$/.exec(line);
   if(match&&STAGES.has(match[1]))console.log(line);
  }
 }
 onStdErr(){}
 onEnd(result){console.log('NUBY_QA_RESULT:'+(result.status==='passed'?'PASSED':'FAILED'));}
}
module.exports=Reporter;
