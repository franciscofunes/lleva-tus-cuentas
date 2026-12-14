#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const {loadContext}=require('./portfolio-server.cjs');
const SERVER=path.join(__dirname,'portfolio-server.cjs');
const ROOT=path.resolve(__dirname,'../..');
const SAFE_PATH=v=>typeof v==='string'&&v.length>0&&!/[\x00-\x1f\x7f]/.test(v);
const flags={amounts:'--allow-amounts',names:'--allow-names',history:'--allow-history'};
function parseConnectArgs(args){
 const grants={amounts:false,names:false,history:false};
 let file=null,client=null;
 for(let i=0;i<args.length;i++){
  const arg=args[i];
  if(arg==='--context'&&file===null&&SAFE_PATH(args[i+1])&&!args[i+1].startsWith('--'))file=args[++i];
  else if(arg==='--client'&&client===null&&['codex','claude'].includes(args[i+1]))client=args[++i];
  else{
   const kind=Object.keys(flags).find(k=>flags[k]===arg);
   if(!kind||grants[kind])throw Error('Invalid setup arguments.');
   grants[kind]=true;
  }
 }
 if(!file||!client)throw Error('Choose a client and a local AI Context JSON.');
 return {file,client,grants};
}
function connectionConfig({file,client,grants}){
 const absolute=fs.realpathSync(file);
 const root=fs.realpathSync(ROOT),relative=path.relative(root,absolute);
 if(relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw Error('Keep the private export outside the repository.');
 if(![absolute,process.execPath,SERVER].every(SAFE_PATH))throw Error('Unsupported path.');
 // Reapply both the export consent and explicitly requested command flags.
 const context=loadContext(absolute,grants);
 for(const kind of Object.keys(flags))if(grants[kind]&&!context.privacy[kind])throw Error('Requested permission was not included in the export.');
 const args=[SERVER,'--context',absolute,...Object.keys(flags).filter(k=>context.privacy[k]).map(k=>flags[k])];
 const command=process.execPath;
 const messages=[
  {jsonrpc:'2.0',id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'ltc-local-preflight',version:'1'}}},
  {jsonrpc:'2.0',method:'notifications/initialized'},
  {jsonrpc:'2.0',id:2,method:'tools/list',params:{}},
  {jsonrpc:'2.0',id:3,method:'tools/call',params:{name:'portfolio_summary',arguments:{}}}
 ];
 const p=spawnSync(command,args,{input:messages.map(m=>JSON.stringify(m)).join('\n')+'\n',encoding:'utf8',timeout:8000,maxBuffer:1024*1024,shell:false,windowsHide:true});
 if(p.error||p.status!==0||p.stderr)throw Error('Local MCP preflight failed.');
 const replies=p.stdout.trim().split('\n').map(JSON.parse);
 const tools=replies[1]?.result?.tools;
 const result=replies[2]?.result;
 if(replies.length!==3||replies[0]?.id!==1||replies[0]?.result?.protocolVersion!=='2025-11-25'||replies[1]?.id!==2||replies[2]?.id!==3||!Array.isArray(tools)||tools.length!==5||!tools.every(t=>t.annotations?.readOnlyHint===true)||result?.isError!==false)throw Error('Local MCP preflight failed.');
 const summary=JSON.parse(result.content[0].text);
 if(JSON.stringify(summary.privacy)!==JSON.stringify(context.privacy)||summary.generatedAt!==context.generatedAt||summary.data?.positionCount!==context.positions.length)throw Error('Local MCP preflight failed.');
 // Config contains absolute local paths and flags only; no financial payload.
 // JSON string syntax is compatible with TOML basic strings for checked paths.
 const config=client==='codex'?'[mcp_servers.ltc-portfolio]\ncommand = '+JSON.stringify(command)+'\nargs = '+JSON.stringify(args)+'\n':JSON.stringify({mcpServers:{'ltc-portfolio':{command,args}}},null,2)+'\n';
 return {config,privacy:context.privacy};
}
if(require.main===module){
 try{
  const {config,privacy}=connectionConfig(parseConnectArgs(process.argv.slice(2)));
  process.stderr.write('Local MCP preflight passed. Effective permissions: amounts='+privacy.amounts+', names='+privacy.names+', history='+privacy.history+'. Copy only into your private client configuration.\n');
  process.stdout.write(config);
 }catch{
  process.stderr.write('LTC setup failed. Check client, export version, path outside repository and selected permissions. Usage: node scripts/mcp/portfolio-connect.cjs --client codex|claude --context /absolute/private/export.json [--allow-amounts] [--allow-names] [--allow-history]\n');
  process.exitCode=1;
 }
}
module.exports={parseConnectArgs,connectionConfig};
