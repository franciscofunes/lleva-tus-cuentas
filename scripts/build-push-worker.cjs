const path=require('node:path');
const esbuild=require('esbuild');
esbuild.build({entryPoints:[path.join(__dirname,'../src/pushWorker.js')],outfile:path.join(__dirname,'../public/ltc-push-sw.js'),bundle:true,platform:'browser',format:'iife',target:'es2020',minify:true,legalComments:'none',logLevel:'warning'}).catch(error=>{console.error('Push worker build failed:',error.message);process.exitCode=1;});
