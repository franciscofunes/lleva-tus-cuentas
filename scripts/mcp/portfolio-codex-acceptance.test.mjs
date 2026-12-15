// Real Codex app-server RPC acceptance, no model turns and no real data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdtemp,writeFile,readFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir,userInfo} from 'node:os';
import {join,resolve,isAbsolute,delimiter,dirname} from 'node:path';
import {once} from 'node:events';

const binary=process.env.LTC_CODEX_BINARY;
const expectedVersion='0.177.4';
const server=resolve('scripts/mcp/portfolio-server.cjs');
const fixture={schema:'ltc.portfolio.ai-context',schemaVersion:'2.2.0',generatedAt:'2026-12-12T12:00:00.000Z',
 privacy:{amountsIncluded:true,namesIncluded:true},coverage:{historySelection:'all'},
 currencyTotals:[{currency:'USD',positionCount:1,knownBalanceCount:1,knownBalanceTotal:1234.56}],
 positions:[{assetId:'asset-001',currency:'USD',category:'Cuenta remunerada',balance:1234.56,annualRatePct:4,rateType:'TNA',name:'SYNTHETIC-NAME',institution:'SYNTHETIC-BANK',notes:'NEVER-RETURN',history:[{capturedAt:'2026-12-01T00:00:00.000Z',currency:'USD',balance:1234.56,changeType:'earning'}]}]};
const toolNames=['portfolio_analytics','portfolio_history','portfolio_position','portfolio_positions','portfolio_summary'];
const delay=ms=>new Promise(r=>{const t=setTimeout(r,ms);t.unref();});
const check=(ok,label)=>{if(!ok)throw Error(label)};
function configFor(file){
 const common=[server,'--context',file];
 const entry=(name,args)=>'[mcp_servers.'+name+']\ncommand = '+JSON.stringify(process.execPath)+'\nargs = '+JSON.stringify(args)+'\nstartup_timeout_sec = 20\ntool_timeout_sec = 10\nrequired = true\n';
 // No real provider credentials or model turns. If a model request were
 // accidentally attempted, its explicitly configured provider is unreachable.
 return 'model = "mock-model"\nmodel_provider = "fixture"\napproval_policy = "never"\nsandbox_mode = "read-only"\nchatgpt_base_url = "http://127.0.0.1:1/backend-api"\ncli_auth_credentials_store = "file"\n[features]\nmcp_2026_07_28 = false\ntool_suggest = false\nrecommended_plugins = false\n[model_providers.fixture]\nname = "Synthetic fixture; no model"\nbase_url = "http://127.0.0.1:1/v1"\nwire_api = "responses"\nenv_key = "LTC_FIXTURE_MODEL_KEY"\nsupports_websockets = false\nrequest_max_retries = 0\nstream_max_retries = 0\n[analytics]\nenabled = false\n'+entry('ltc-masked',common)+entry('ltc-amounts',[...common,'--allow-amounts','--allow-history']);
}
function startRpc(env,cwd,fixtureRoot){
 const child=spawn(binary,['app-server'],{cwd,env,stdio:['pipe','pipe','pipe'],windowsHide:true});
 const pending=new Map();let nextId=0,failed=false,closed=false,stderr='',failure='Codex RPC unavailable';
 // The child has only synthetic input and an allowlisted environment.
 // Capture a bounded tail for startup failures, never for tool-call failures.
 const scrub=value=>String(value).split(fixtureRoot).join('<fixture-dir>').split(server).join('<ltc-server>').replace(/synthetic-loopback-only-not-a-real-key/g,'<fixture-key>').replace(/[\x00-\x1f\x7f]/g,' ').slice(-1200);
 const fail=(reason='Codex RPC process exited or returned invalid data')=>{
  if(failed)return;
  failed=true;failure=reason;
  for(const p of pending.values()){
   clearTimeout(p.timer);
   const startup=['initialize','thread/start'].includes(p.method);
   p.reject(Error(reason+' during '+p.method+(startup&&stderr?' — '+scrub(stderr):'')));
  }
  pending.clear();
 };
 const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
 lines.on('line',line=>{
  if(closed)return;
  let message;
  try{message=JSON.parse(line);}catch{fail();return;}
  if(message.id!==undefined&&pending.has(message.id)){
   const p=pending.get(message.id);pending.delete(message.id);clearTimeout(p.timer);
   if(message.error){
    // Only startup diagnostics, from the credential-free synthetic process.
    // Tool errors and response bodies are deliberately never copied to logs.
    const startup=['initialize','thread/start'].includes(p.method);
    const detail=startup&&typeof message.error.message==='string'
     ? scrub(message.error.message)
     : '';
    p.reject(Error('Codex RPC failed: '+p.method+' (code '+String(message.error.code)+')'+(detail?' — '+detail:'')));
   }
   else p.resolve(message.result);
  }else if(message.method&&message.id!==undefined){
   // No approvals, browser login, elicitation or other server-initiated action.
   child.stdin.write(JSON.stringify({id:message.id,error:{code:-32601,message:'Not supported in fixture'}})+'\n');
  }
 });
 child.stderr.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-4096);});
 child.stdin.on('error',()=>fail('Codex stdin failed'));
 child.on('error',()=>fail('Codex process launch failed'));
 // close follows stdio drain, so CLI argument/config diagnostics are available.
 child.on('close',(code,signal)=>fail('Codex process closed (code '+String(code)+', signal '+String(signal)+')'));
 return {
  request(method,params){
   if(failed||closed)return Promise.reject(Error(failure+(['initialize','thread/start'].includes(method)&&stderr?' — '+scrub(stderr):'')));
   const id=++nextId;
   return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('Codex RPC timed out: '+method+(['initialize','thread/start'].includes(method)&&stderr?' — '+scrub(stderr):'')));},30000);
    pending.set(id,{method,resolve,reject,timer});
    child.stdin.write(JSON.stringify({id,method,params})+'\n');
   });
  },
  notify(method){child.stdin.write(JSON.stringify({method})+'\n');},
  async close(){
   closed=true;lines.close();
   if(child.exitCode===null&&child.signalCode===null){
    const exited=once(child,'exit').catch(()=>{});
    child.stdin.end();
    await Promise.race([exited,delay(1500)]);
    if(child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await Promise.race([exited,delay(1500)]);}
    if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await Promise.race([exited,delay(1500)]);}
   }
   fail();
  }
 };
}
function data(response){
 check(response&&response.isError!==true&&Array.isArray(response.content)&&response.content.length===1&&response.content[0].type==='text','Unexpected tool response');
 check(!/NEVER-RETURN/.test(response.content[0].text),'Private field leaked');
 return JSON.parse(response.content[0].text);
}
test('actual Codex app-server discovers and calls LTC read-only MCP tools without a model turn',{timeout:120000},async()=>{
 check(binary&&isAbsolute(binary),'Set LTC_CODEX_BINARY to an absolute path to pinned Codex CLI '+expectedVersion);
 check(execFileSync(binary,['--version'],{encoding:'utf8',timeout:10000}).trim()==='codex-cli '+expectedVersion,'Unexpected Codex CLI version');
 const dir=await mkdtemp(join(tmpdir(),'ltc-codex-fixture-'));
 let rpc;
 try{
  const home=join(dir,'home'),codexHome=join(home,'.codex'),workspace=join(dir,'workspace'),file=join(dir,'fixture.json');
  await mkdir(codexHome,{recursive:true,mode:0o700});await mkdir(workspace);
  const original=JSON.stringify(fixture);
  await writeFile(file,original,{mode:0o600});
  await writeFile(join(codexHome,'config.toml'),configFor(file),{mode:0o600});
  // Deliberate allowlist: no inherited API keys, auth tokens, proxy variables
  // or existing user Codex home. This harness does not enforce a network sandbox.
  const env={SHELL:'/bin/bash',USER:userInfo().username,LOGNAME:userInfo().username,LTC_FIXTURE_MODEL_KEY:'synthetic-loopback-only-not-a-real-key',PATH:[dirname(process.execPath),dirname(binary),'/usr/local/bin','/usr/bin','/bin'].join(delimiter),HOME:home,USERPROFILE:home,CODEX_HOME:codexHome,TMPDIR:dir,LANG:'C.UTF-8',RUST_LOG:'warn',CODEX_APP_SERVER_DISABLE_MANAGED_CONFIG:'1',XDG_CONFIG_HOME:join(home,'.config'),XDG_CACHE_HOME:join(home,'.cache'),XDG_DATA_HOME:join(home,'.local','share')};
  rpc=startRpc(env,workspace,dir);
  await rpc.request('initialize',{clientInfo:{name:'ltc-codex-acceptance',version:'1.0.0'}});
  rpc.notify('initialized');
  const {thread}=await rpc.request('thread/start',{cwd:workspace,model:'mock-model',modelProvider:'fixture',approvalPolicy:'never',sandbox:'read-only'});
  check(typeof thread?.id==='string','Codex thread creation failed');
  for(const name of ['ltc-masked','ltc-amounts']){
   const response=await rpc.request('mcpServerStatus/list',{threadId:thread.id,serverName:name,detail:'toolsAndAuthOnly'});
   const row=response?.data?.find(r=>r.name===name);
   check(row&&!row.toolsError&&row.serverCapabilities&&row.serverInfo?.name==='ltc-portfolio-local','Codex MCP discovery failed: '+name);
   assert.deepEqual(Object.keys(row.tools).sort(),toolNames);
   check(Object.values(row.tools).every(t=>t.annotations?.readOnlyHint===true),'Non-read-only tool exposed');
  }
  const call=(name,tool,args={})=>rpc.request('mcpServer/tool/call',{threadId:thread.id,server:name,tool,arguments:args});
  const masked=data(await call('ltc-masked','portfolio_summary'));
  assert.deepEqual(masked.privacy,{amounts:false,names:false,history:false,sourceLinks:false});
  assert.equal(masked.generatedAt,fixture.generatedAt);
  assert.equal(masked.data.currencyTotals[0].knownBalanceTotal,null);
  const visible=data(await call('ltc-amounts','portfolio_position',{assetId:'asset-001'}));
  assert.equal(visible.data.balance,1234.56);assert.equal(visible.data.name,undefined);
  assert.equal(visible.data.annualRatePct,4);
  const history=data(await call('ltc-amounts','portfolio_history',{assetId:'asset-001'}));
  assert.equal(history.data.items[0].balance,1234.56);
  const denied=await call('ltc-masked','portfolio_history',{assetId:'asset-001'});
  assert.equal(denied.isError,true);
  const invalid=await call('ltc-amounts','portfolio_position',{assetId:'asset-001',uid:'other'});
  assert.equal(invalid.isError,true);
  assert.equal(await readFile(file,'utf8'),original);
 }finally{
  try{await rpc?.close();}finally{await rm(dir,{recursive:true,force:true});}
 }
});
