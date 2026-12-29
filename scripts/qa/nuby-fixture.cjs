// Build only the real Nuby component/service/scene plus synthetic auth and URLs.
// The isolated fixture is not a production route, and serves no auth state.
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const path=require('node:path');
const esbuild=require('esbuild');
const postcss=require('postcss');
const tailwind=require('tailwindcss');
const root=path.resolve(__dirname,'../..');
const fixture=path.join(root,'e2e/nuby-fixture');
async function startNubyFixture({contextualMemory=false}={}){
 const bundle=await esbuild.build({
  absWorkingDir:root,entryPoints:[path.join(fixture,'entry.js')],bundle:true,write:false,
  platform:'browser',format:'iife',loader:{'.js':'jsx'},define:{'process.env.NODE_ENV':'"production"','process.env.REACT_APP_NUBY_CONTEXTUAL_MEMORY_ENABLED':JSON.stringify(String(contextualMemory))},
  plugins:[{name:'synthetic-nuby-boundaries',setup(build){
   build.onResolve({filter:/firebase\/firebase\.config$/},()=>({path:path.join(fixture,'auth.js')}));
   build.onResolve({filter:/constants\/urls\.const$/},()=>({path:path.join(fixture,'urls.js')}));
  }}]
 });
 // Use LTC's actual styles and Tailwind configuration, excluding only remote font imports.
 const config=require(path.join(root,'tailwind.config.js'));
 const css=postcss.parse(await readFile(path.join(root,'src/index.css'),'utf8'));
 css.walkAtRules('import',rule=>rule.remove());
 const compiled=await postcss([tailwind({...config,purge:undefined,content:[
  path.join(root,'src/components/HabitCreature.js'),path.join(root,'src/components/NubyComic.js'),path.join(root,'src/components/NubyMemory.js'),path.join(root,'src/components/NubyMemoryShare.js'),path.join(fixture,'entry.js')
 ]})]).process(css,{from:path.join(root,'src/index.css')});
 const html='<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"><title>Nuby QA sintética</title><body class="bg-white dark:bg-slate-950"><div id="root"></div><script src="/fixture.js" defer></script></body></html>';
 const assets=new Map([['/',[html,'text/html']],['/fixture.js',[bundle.outputFiles[0].text,'text/javascript']],['/fixture.css',[compiled.css,'text/css']]]);
 const server=createServer((req,res)=>{
  const asset=req.method==='GET'&&assets.get(new URL(req.url,'http://localhost').pathname);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'");
  if(!asset){res.writeHead(403);res.end();return;} // No permissive API, even if interception fails.
  res.writeHead(200,{'Content-Type':asset[1]+'; charset=utf-8'});res.end(asset[0]);
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {origin:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
module.exports={startNubyFixture};
