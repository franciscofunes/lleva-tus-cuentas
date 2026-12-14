import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {paths,verifyCalculationManifest} from './check-portfolio-calculation-contract.mjs'
const fixture=Object.fromEntries(paths.map(p=>[p,Buffer.from('synthetic '+p)]))
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')
const manifest={version:1,repository:'franciscofunes/lleva-tus-cuentas',revision:'a'.repeat(40),files:Object.fromEntries(paths.map(p=>[p,hash(fixture[p])]))}
test('matching sources pass; changed formula is named',()=>{
 assert.deepEqual(verifyCalculationManifest(manifest,p=>fixture[p]),[])
 assert.deepEqual(verifyCalculationManifest(manifest,p=>p===paths[2]?Buffer.from('changed'):fixture[p]),[paths[2]])
})
test('missing, extra, invalid and foreign manifest entries fail closed',()=>{
 const { [paths[0]]:removed,...missing}=manifest.files
 for(const patch of [{version:2},{repository:'other/repo'},{revision:'main'},{files:missing},{files:{...manifest.files,extra:'a'.repeat(40)}},{files:{...manifest.files,[paths[0]]:'bad'}}])assert.throws(()=>verifyCalculationManifest({...manifest,...patch},p=>fixture[p]),/Invalid/)
})
