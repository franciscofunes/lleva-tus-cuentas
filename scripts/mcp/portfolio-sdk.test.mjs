// Executed in a disposable directory with the official MCP v1 SDK installed.
// No provider credentials, real portfolio files, or model requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
const server=resolve(process.cwd(),'scripts/mcp/portfolio-server.cjs');
const fixture={schema:'ltc.portfolio.ai-context',schemaVersion:'2.2.0',generatedAt:'2026-12-12T12:00:00.000Z',privacy:{amountsIncluded:true,namesIncluded:true},coverage:{historySelection:'all'},currencyTotals:[{currency:'USD',positionCount:1,knownBalanceCount:1,knownBalanceTotal:1000}],positions:[{assetId:'asset-001',currency:'USD',category:'Cuenta remunerada',balance:1000,annualRatePct:4,rateType:'TNA',name:'SYNTHETIC-NAME',institution:'SYNTHETIC-BANK',notes:'NEVER-RETURN',history:[{capturedAt:'2026-12-01T00:00:00.000Z',currency:'USD',balance:1000,changeType:'earning',note:'NEVER-RETURN'}]}]};
async function session(flags,fn){
 const dir=await mkdtemp(join(tmpdir(),'ltc-sdk-'));
 const file=join(dir,'synthetic.json'),original=JSON.stringify(fixture);
 const client=new Client({name:'ltc-sdk-contract',version:'1.0.0'});
 const transport=new StdioClientTransport({command:process.execPath,args:[server,'--context',file,...flags],stderr:'pipe'});
 let stderr='';
 transport.stderr?.on('data',b=>{stderr+=String(b);});
 try{
  await writeFile(file,original,{mode:0o600});
  await client.connect(transport);
  assert.equal(client.getServerVersion()?.name,'ltc-portfolio-local');
  await fn(client);
  assert.equal(await readFile(file,'utf8'),original);
  assert.equal(stderr,'');
 }finally{
  try{await client.close();}finally{await rm(dir,{recursive:true,force:true});}
 }
}
async function call(client,name,args={}){
 const r=await client.callTool({name,arguments:args});
 assert.equal(r.isError,false);
 assert.equal(r.content.length,1);
 assert.equal(r.content[0].type,'text');
 assert.doesNotMatch(r.content[0].text,/NEVER-RETURN/);
 return JSON.parse(r.content[0].text);
}
test('official SDK negotiates stdio, lists read-only tools and enforces default privacy',async()=>{
 await session([],async client=>{
  const {tools}=await client.listTools();
  const withMeta=await client.listTools({_meta:{progressToken:'fixture-discovery'}});
  assert.deepEqual(withMeta.tools,tools);
  assert.deepEqual(tools.map(t=>t.name).sort(),['portfolio_analytics','portfolio_history','portfolio_position','portfolio_positions','portfolio_summary']);
  assert.ok(tools.every(t=>t.annotations?.readOnlyHint===true&&t.inputSchema.additionalProperties===false));
  const s=await call(client,'portfolio_summary');
  assert.equal(s.generatedAt,fixture.generatedAt);
  assert.deepEqual(s.privacy,{amounts:false,names:false,history:false,sourceLinks:false});
  assert.equal(s.data.currencyTotals[0].knownBalanceTotal,null);
  const d=await call(client,'portfolio_position',{assetId:'asset-001'});
  assert.equal(d.data.balance,null);assert.equal(d.data.name,undefined);
  assert.equal(d.data.annualRatePct,4);
  const history=await client.callTool({name:'portfolio_history',arguments:{assetId:'asset-001'}});
  assert.equal(history.isError,true);
 });
});
test('official SDK respects explicit scope, rejects mutation and arbitrary selectors',async()=>{
 await session(['--allow-amounts','--allow-history'],async client=>{
  await client.listTools();
  const p=await call(client,'portfolio_positions',{currency:'USD',limit:1});
  assert.equal(p.data.items[0].balance,1000);
  assert.equal(p.data.items[0].name,undefined);
  assert.equal(p.data.nextOffset,null);
  const h=await call(client,'portfolio_history',{assetId:'asset-001'});
  assert.equal(h.data.items[0].balance,1000);
  for(const [name,args] of [['portfolio_delete',{}],['portfolio_position',{assetId:'asset-001',uid:'other'}],['portfolio_position',{assetId:'../secret'}]]){
   const r=await client.callTool({name,arguments:args});
   assert.equal(r.isError,true);
  }
 });
});
