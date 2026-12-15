// Real Claude Code connection lifecycle; no model turns or real financial data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir,userInfo} from 'node:os';
import {join,resolve,dirname,delimiter,isAbsolute} from 'node:path';

const binary=process.env.LTC_CLAUDE_BINARY;
const version='2.1.339';
const connect=resolve('scripts/mcp/portfolio-connect.cjs');
const fixture={schema:'ltc.portfolio.ai-context',schemaVersion:'2.2.0',generatedAt:'2026-12-12T12:00:00.000Z',
 privacy:{amountsIncluded:true,namesIncluded:true},coverage:{historySelection:'all'},
 currencyTotals:[{currency:'USD',positionCount:1,knownBalanceCount:1,knownBalanceTotal:1234.56}],
 positions:[{assetId:'asset-001',currency:'USD',category:'Cuenta remunerada',balance:1234.56,annualRatePct:4,rateType:'TNA',name:'SYNTHETIC-NAME',institution:'SYNTHETIC-BANK',notes:'NEVER-RETURN',history:[{capturedAt:'2026-12-01T00:00:00.000Z',currency:'USD',balance:1234.56,changeType:'earning'}]}]};
const ansi=/\u001b\[[0-?]*[ -/]*[@-~]/g;
const check=(ok,message)=>{if(!ok)throw Error(message)};
test('actual Claude Code registers, health-checks, rejects unavailable exports and removes local MCP connections',{timeout:150000},()=>{
 check(binary&&isAbsolute(binary),'Set LTC_CLAUDE_BINARY to the absolute path to Claude Code '+version);
 const dir=mkdtempSync(join(tmpdir(),'ltc-claude-fixture-'));
 const home=join(dir,'home'),config=join(home,'.claude'),file=join(dir,'synthetic.json');
 try{
  mkdirSync(config,{recursive:true,mode:0o700});
  const original=JSON.stringify(fixture);
  writeFileSync(file,original,{mode:0o600});
  // Isolated environment: no user configuration, real keys or inherited proxies.
  // No print/model commands are executed. Loopback is a defense in depth, not
  // an OS network sandbox.
  const env={PATH:[dirname(process.execPath),dirname(binary),'/usr/local/bin','/usr/bin','/bin'].join(delimiter),
   HOME:home,USERPROFILE:home,CLAUDE_CONFIG_DIR:config,TMPDIR:dir,XDG_CONFIG_HOME:join(home,'.config'),
   XDG_CACHE_HOME:join(home,'.cache'),XDG_DATA_HOME:join(home,'.local','share'),
   USER:userInfo().username,LOGNAME:userInfo().username,SHELL:'/bin/bash',LANG:'C.UTF-8',
   CI:'true',NO_COLOR:'1',TERM:'dumb',ANTHROPIC_BASE_URL:'http://127.0.0.1:1',
   CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:'1',DISABLE_AUTOUPDATER:'1',DISABLE_TELEMETRY:'1',DISABLE_ERROR_REPORTING:'1',MCP_TIMEOUT:'10000'};
  // Claude checks user-scoped servers only in trusted directories. The
  // disposable home is its own configuration root; never approve a real repo.
  const run=(command,args,label,{allowNonzero=false}={})=>{
   const p=spawnSync(command,args,{cwd:home,env,encoding:'utf8',timeout:25000,maxBuffer:1024*1024,windowsHide:true,shell:false});
   check(!p.error&&!p.signal,label+' failed to finish');
   // All inputs are synthetic. Never publish raw stdout/stderr or paths.
   const output=(p.stdout+'\n'+p.stderr).replace(ansi,'');
   const safeDiagnostic=output.split(dir).join('<fixture-dir>').split(resolve('scripts/mcp')).join('<ltc-mcp>').replace(/[\x00-\x1f\x7f]/g,' ').slice(-600);
   check(allowNonzero||p.status===0,label+' failed (exit '+p.status+'): '+safeDiagnostic);
   check(!/NEVER-RETURN|SYNTHETIC-NAME|SYNTHETIC-BANK|1234\.56/.test(output),label+' printed fixture values');
   return {stdout:p.stdout,output,status:p.status,safeDiagnostic};
  };
  const cli=(args,label,options)=>run(binary,args,label,options);
  check(cli(['--version'],'Claude version').output.includes(version),'Unexpected Claude CLI version');
  // Use the exact setup helper users will run, not a hand-built registration.
  const make=(flags=[])=>{
   const r=run(process.execPath,[connect,'--client','claude','--context',file,...flags],'LTC connection preflight');
   const entry=JSON.parse(r.stdout).mcpServers['ltc-portfolio'];
   assert.equal(entry.command,process.execPath);
   return {...entry,type:'stdio'};
  };
  const masked=make(),allowed=make(['--allow-amounts','--allow-history']);
  assert.ok(!masked.args.includes('--allow-amounts')&&!masked.args.includes('--allow-history'));
  assert.ok(allowed.args.includes('--allow-amounts')&&allowed.args.includes('--allow-history')&&!allowed.args.includes('--allow-names'));
  for(const [name,entry] of [['ltc-masked',masked],['ltc-amounts',allowed]]){
   cli(['mcp','add-json',name,JSON.stringify(entry),'--scope','user'],'Register '+name);
   const get=cli(['mcp','get',name],'Get '+name);
   check(/\bConnected\b/i.test(get.output)&&!/Failed to connect|Needs authentication/i.test(get.output),'Claude did not connect to '+name+': '+get.safeDiagnostic);
  }
  const listResult=cli(['mcp','list'],'List healthy connections');
  const list=listResult.output;
  for(const name of ['ltc-masked','ltc-amounts']){
   const line=list.split(/\r?\n/).find(line=>line.includes(name)&&/\bConnected\b/i.test(line));
   check(line,'Missing connected status for '+name+': '+listResult.safeDiagnostic);
  }
  assert.equal(readFileSync(file,'utf8'),original);
  // New CLI invocation must actually reconnect; a missing export must not
  // continue to be reported healthy merely because registration exists.
  rmSync(file);
  const broken=cli(['mcp','get','ltc-masked'],'Check missing export',{allowNonzero:true});
  check(/Failed to connect|Connection failed|Disconnected/i.test(broken.output)&&!/\bConnected\b/i.test(broken.output),'Missing export did not fail the connection health check: '+broken.safeDiagnostic);
  writeFileSync(file,original,{mode:0o600});
  const recovered=cli(['mcp','get','ltc-masked'],'Reconnect restored export');
  check(/\bConnected\b/i.test(recovered.output)&&!/Failed to connect/i.test(recovered.output),'Restored export did not reconnect: '+recovered.safeDiagnostic);
  for(const name of ['ltc-masked','ltc-amounts'])cli(['mcp','remove',name,'--scope','user'],'Remove '+name);
  const removed=cli(['mcp','list'],'List after removal').output;
  check(!/ltc-masked|ltc-amounts/.test(removed),'Removed registrations still present');
  assert.equal(readFileSync(file,'utf8'),original);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
