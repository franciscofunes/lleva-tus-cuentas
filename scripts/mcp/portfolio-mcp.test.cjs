'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {prepareContext,callTool}=require('./portfolio-context.cjs');
const {createSession,parseArgs}=require('./portfolio-server.cjs');
const fixture=()=>({schema:'ltc.portfolio.ai-context',schemaVersion:'2.2.0',generatedAt:'2026-12-12T12:00:00.000Z',
 privacy:{amountsIncluded:true,namesIncluded:true,sourceLinksIncluded:true},
 coverage:{historySelection:'all'},currencyTotals:[{currency:'USD',knownBalanceTotal:1000,positionCount:1,knownBalanceCount:1}],
 positions:[{assetId:'asset-001',currency:'USD',category:'Cuenta remunerada',name:'Example Account',institution:'Example Bank',balance:1000,annualRatePct:4,rateType:'TNA',cbu:'SECRET-CBU',accountNumber:'SECRET-NUMBER',notes:'SECRET-NOTE',sources:{sourceUrl:'https://example.com/private'},
 reconciliation:{status:'reconciled_recorded_period',periodGain:40,issueCodes:['invalid_observation','SECRET-ISSUE']},
 historicalReturns:{xirr:{status:'available',valuePct:4},twr:{status:'available',valuePct:4}},
 history:[{capturedAt:'2026-12-01T12:00:00Z',currency:'USD',balance:1000,note:'SECRET-HISTORY'}]}],
 analytics:{methodologyVersion:'1.0.0',currencies:[{currency:'USD',annualGrossInterest:40,projectionCoveragePct:100,hhi:10000,concentration:[{institution:'Example Bank',balance:1000,sharePct:100}]}],
 positions:[{assetId:'asset-001',annualGrossInterest:40,annualEquivalentPct:4,issues:['assumed_365_day_basis','SECRET-ISSUE']}]}});
test('default denies amounts, names and history even from an opted-in export',()=>{
 const c=prepareContext(fixture());
 const s=callTool(c,'portfolio_summary');
 assert.equal(s.data.currencyTotals[0].knownBalanceTotal,null);
 const p=callTool(c,'portfolio_position',{assetId:'asset-001'}).data;
 assert.equal(p.balance,null);assert.equal(p.annualRatePct,4);
 assert.equal(p.historicalReturns.xirr.valuePct,null);
 assert.equal(p.reconciliation.periodGain,null);
 assert.equal(p.name,undefined);assert.equal(p.history,undefined);
 const a=callTool(c,'portfolio_analytics',{currency:'USD'}).data;
 assert.equal(a.hhi,null);assert.equal(a.concentration.items[0].sharePct,null);
 assert.throws(()=>callTool(c,'portfolio_history',{assetId:'asset-001'}),/not granted/);
 assert.doesNotMatch(JSON.stringify(c),/SECRET|Example Bank|Example Account|https:/);
});
test('explicit double consent cannot reveal fields omitted by the export',()=>{
 const f=fixture();f.privacy.amountsIncluded=false;f.privacy.namesIncluded=false;f.coverage.historySelection='none';
 const c=prepareContext(f,{amounts:true,names:true,history:true});
 assert.deepEqual(c.privacy,{amounts:false,names:false,history:false,sourceLinks:false});
 assert.equal(c.positions[0].balance,null);
});
test('explicit scope returns only allowlisted fields and never embeds raw history in other tools',()=>{
 const c=prepareContext(fixture(),{amounts:true,names:true,history:true});
 const p=callTool(c,'portfolio_position',{assetId:'asset-001'}).data;
 assert.equal(p.balance,1000);assert.equal(p.name,'Example Account');assert.equal(p.historicalReturns.xirr.valuePct,4);
 assert.equal(p.history,undefined);
 assert.equal(callTool(c,'portfolio_history',{assetId:'asset-001'}).data.items[0].balance,1000);
 assert.doesNotMatch(JSON.stringify(c),/SECRET|https:/);
 assert.deepEqual(p.reconciliation.issueCodes,['invalid_observation']);
});
test('rejects arbitrary selectors, write tools, out-of-range pages and unsupported versions',()=>{
 const c=prepareContext(fixture());
 for(const args of [{assetId:'../private'},{assetId:'asset-001',uid:'another'},{assetId:'asset-001',file:'/tmp/x'}])assert.throws(()=>callTool(c,'portfolio_position',args));
 assert.throws(()=>callTool(c,'portfolio_positions',{limit:21}));
 assert.throws(()=>callTool(c,'portfolio_delete',{}));
 assert.throws(()=>prepareContext({...fixture(),schemaVersion:'2.3.0'}));
 const f=fixture();f.positions.push(f.positions[0]);assert.throws(()=>prepareContext(f),/duplicate/);
 assert.throws(()=>parseArgs(['--context','a','--unknown']));
});
test('session requires initialize and notification, then exposes five read-only tools',()=>{
 const dispatch=createSession(prepareContext(fixture()));
 const rpc=(id,method,params)=>dispatch({jsonrpc:'2.0',id,method,params});
 assert.equal(rpc(1,'tools/list').error.code,-32000);
 assert.equal(rpc(2,'server/discover').error.code,-32601);
 assert.equal(rpc(3,'initialize',{protocolVersion:'2025-11-25'}).result.protocolVersion,'2025-11-25');
 assert.equal(rpc(4,'tools/list').error.code,-32000);
 assert.equal(dispatch({jsonrpc:'2.0',method:'notifications/initialized'}),null);
 const tools=rpc(5,'tools/list').result.tools;
 assert.equal(tools.length,5);assert.ok(tools.every(t=>t.annotations.readOnlyHint));
 assert.equal(rpc(6,'tools/call',{name:'portfolio_summary'}).result.isError,false);
 assert.equal(rpc(7,'tools/call',{name:'portfolio_position',arguments:{assetId:'../../x'}}).result.isError,true);
 assert.equal(rpc(8,'resources/read',{uri:'file:///tmp/private'}).error.code,-32601);
});
test('real stdio subprocess keeps stdout JSON-RPC only and loads one selected file',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ltc-mcp-test-'));
 try{
  const file=path.join(dir,'fixture.json');fs.writeFileSync(file,JSON.stringify(fixture()),{mode:0o600});
  const server=path.join(__dirname,'portfolio-server.cjs');
  const messages=[{jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25'}},{jsonrpc:'2.0',method:'notifications/initialized'},{jsonrpc:'2.0',id:2,method:'tools/call',params:{name:'portfolio_position',arguments:{assetId:'asset-001'}}}];
  const p=spawnSync(process.execPath,[server,'--context',file,'--allow-amounts'],{input:messages.map(v=>JSON.stringify(v)).join('\n')+'\n',encoding:'utf8',timeout:5000});
  assert.equal(p.status,0,p.stderr);assert.equal(p.stderr,'');
  const responses=p.stdout.trim().split('\n').map(JSON.parse);assert.equal(responses.length,2);
  const data=JSON.parse(responses[1].result.content[0].text).data;assert.equal(data.balance,1000);assert.equal(data.name,undefined);
  assert.equal(fs.readFileSync(file,'utf8'),JSON.stringify(fixture()));
  const failed=spawnSync(process.execPath,[server,'--context',path.join(dir,'missing.json')],{encoding:'utf8',timeout:5000});
  assert.equal(failed.status,1);assert.equal(failed.stdout,'');assert.doesNotMatch(failed.stderr,/missing\.json/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('tool discovery accepts standard metadata and null pagination but never accepts selectors or continuation cursors',()=>{
 const dispatch=createSession(prepareContext(fixture()));
 dispatch({jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25'}});
 dispatch({jsonrpc:'2.0',method:'notifications/initialized'});
 const list=params=>dispatch({jsonrpc:'2.0',id:2,method:'tools/list',params});
 const expected=list({}).result;
 for(const params of [undefined,null,{cursor:null},{_meta:null},{_meta:{progressToken:7}},{cursor:null,_meta:{progressToken:'codex-1',uid:'untrusted',path:'/ignored'}}]){
  assert.deepEqual(list(params).result,expected);
 }
 assert.equal(expected.tools.length,5);assert.equal(expected.nextCursor,undefined);
 for(const params of [[],42,{cursor:'unsupported'},{cursor:0},{_meta:'invalid'},{_meta:[]},{uid:'other'},{path:'/tmp/private'},{arguments:{}}])assert.equal(list(params).error.code,-32602);
 const response=dispatch({jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'portfolio_summary',_meta:{uid:'other',allowAmounts:true}}});
 assert.equal(JSON.parse(response.result.content[0].text).privacy.amounts,false);
});
