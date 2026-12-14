import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
export const paths=['portfolioPublishedReturns','portfolioAnalytics','portfolioMovement','portfolioReconciliation','portfolioHistoricalReturns','portfolioScenario'].map(n=>'src/utils/'+n+'.js')
const digest=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')
export function verifyCalculationManifest(manifest,read){
 if(manifest?.version!==1||manifest.repository!=='franciscofunes/lleva-tus-cuentas'||typeof manifest.revision!=='string'||!/^[a-f0-9]{40}$/.test(manifest.revision)||!manifest.files||Object.keys(manifest.files).length!==paths.length||paths.some(p=>typeof manifest.files[p]!=='string'||!/^[a-f0-9]{40}$/.test(manifest.files[p])))throw Error('Invalid Lita calculation manifest')
 return paths.filter(p=>digest(read(p))!==manifest.files[p])
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  if(process.argv.length!==3)throw Error('Usage: node scripts/check-portfolio-calculation-contract.mjs <Lita manifest path>')
  const manifest=JSON.parse(readFileSync(process.argv[2],'utf8'))
  const drift=verifyCalculationManifest(manifest,p=>readFileSync(resolve(process.cwd(),p)))
  if(drift.length){
   console.error('Financial formula drift detected:\n'+drift.join('\n')+'\nSynchronize the reviewed LTC commit in Lita, merge its parity-checked PR, and rerun this check.')
   process.exitCode=1
  }else console.log('All six LTC calculation sources match the reviewed Lita contract.')
 }catch(e){console.error(e.message);process.exitCode=1}
}
