'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {parseConnectArgs,connectionConfig}=require('./portfolio-connect.cjs');
const fixture={schema:'ltc.portfolio.ai-context',schemaVersion:'2.2.0',generatedAt:'2026-12-12T12:00:00.000Z',privacy:{amountsIncluded:true,namesIncluded:true},coverage:{historySelection:'none'},positions:[{assetId:'asset-001',currency:'USD',category:'Cuenta remunerada',balance:12345678,name:'PRIVATE-PRODUCT',institution:'PRIVATE-BANK'}]};
function withExport(fn){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ltc connect '));
 try{
  const file=path.join(dir,'private file.json');fs.writeFileSync(file,JSON.stringify(fixture),{mode:0o600});
  fn(file);
  assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),fixture);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
test('generates validated Codex TOML and Claude JSON after real stdio handshake; defaults deny all optional scopes',()=>withExport(file=>{
 const args=['--context',file];
 const codex=connectionConfig(parseConnectArgs(['--client','codex',...args]));
 assert.match(codex.config,/^\[mcp_servers\.ltc-portfolio\]/);
 assert.match(codex.config,/command = /);
 assert.deepEqual(codex.privacy,{amounts:false,names:false,history:false,sourceLinks:false});
 const claude=connectionConfig(parseConnectArgs(['--client','claude',...args,'--allow-amounts']));
 const config=JSON.parse(claude.config).mcpServers['ltc-portfolio'];
 assert.equal(config.command,process.execPath);
 assert.deepEqual(config.args,[path.join(__dirname,'portfolio-server.cjs'),'--context',fs.realpathSync(file),'--allow-amounts']);
 assert.equal(claude.privacy.amounts,true);assert.equal(claude.privacy.names,false);
 for(const s of [codex.config,claude.config])assert.doesNotMatch(s,/12345678|PRIVATE-PRODUCT|PRIVATE-BANK/);
}));
test('rejects unavailable scopes, duplicate flags, unsupported client and non-export files',()=>withExport(file=>{
 assert.throws(()=>connectionConfig(parseConnectArgs(['--client','codex','--context',file,'--allow-history'])),/not included/);
 for(const args of [['--client','chatgpt','--context',file],['--client','codex','--context',file,'--allow-names','--allow-names'],['--client','codex','--context','bad\npath']])assert.throws(()=>parseConnectArgs(args));
 assert.throws(()=>connectionConfig(parseConnectArgs(['--client','claude','--context',path.join(__dirname,'portfolio-server.cjs')])),/outside the repository/);
}));
test('CLI stdout is config only and errors never print the private export or path',()=>withExport(file=>{
 const cli=path.join(__dirname,'portfolio-connect.cjs');
 const r=spawnSync(process.execPath,[cli,'--client','claude','--context',file],{encoding:'utf8',timeout:10000});
 assert.equal(r.status,0);assert.ok(JSON.parse(r.stdout).mcpServers['ltc-portfolio']);
 assert.match(r.stderr,/preflight passed/);assert.doesNotMatch(r.stderr,/private file|PRIVATE|12345678/);
 const bad=spawnSync(process.execPath,[cli,'--client','claude','--context',file+'.missing'],{encoding:'utf8',timeout:10000});
 assert.equal(bad.status,1);assert.equal(bad.stdout,'');assert.doesNotMatch(bad.stderr,/private file|PRIVATE/);
}));
