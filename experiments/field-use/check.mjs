// New independent inputs written after development. No model calls, user data or file operations on the inputs.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=path.dirname(fileURLToPath(import.meta.url)),source=path.resolve(dir,'../..')
const hash=value=>createHash('sha256').update(value).digest('hex')
const read=p=>fs.readFileSync(path.join(dir,p),'utf8')
const raw=read('holdout.json'),supplement=read('../codex-lift/field-frozen.json')
assert.equal(hash(raw),'023627cbd139edd656f4002dec71df688d44df2eea7a0ad6248982842a50347f')
const cases=JSON.parse(raw),prior=JSON.parse(supplement).cases.flatMap(c=>[c.base,c.base+c.preference])
async function run(folder,old=false){
 const names=['desktop/events.mjs','desktop/drafts.mjs','desktop/targets.mjs','desktop/advanced.mjs','desktop/brief.mjs','desktop/response.mjs',...fs.readdirSync(path.join(folder,'plugins/wingtip')).filter(s=>s.endsWith('.mjs')&&!['store.mjs','mcp.mjs'].includes(s)).map(x=>'plugins/wingtip/'+x)]
 const digest=hash(names.map(f=>fs.readFileSync(path.join(folder,f))).join(''))
 if(old)assert.equal(digest,'dcad013d7a21c14bdacd0aebe720aa04bd4e4841bf7d98dc38e5bdbb318e170a')
 const load=p=>import(pathToFileURL(path.join(folder,'desktop',p+'.mjs')))
 const {consider}=await load('events'),{assess}=await load('drafts'),{adapt}=await load('response')
 const now=3000000
 function predict(text,opts={},draft=false){
  const {previous='',request='',muted=false,disabled=[],age=0,log=[]}=opts
  const c={previous,request,muted,log:log.map(([id,t])=>({id,at:now-t}))}
  const card=draft?assess(c,text,now,disabled):consider(c,{role:request?'assistant':'user',text,at:now-age},now,disabled)
  if(!card)return '-'
  const view=adapt(card,[])
  assert(view.tip&&view.reason&&view.say&&view.check)
  return (card.advanced?'up':'')+card.id
 }
 const scores={expected:0,correct:0,miss:0,wrong:0,quiet:0,interrupt:0,draftDisagreement:0}
 const rows=cases.map(([expected,text,opts={}],i)=>{
  const predicted=predict(text,opts)
  const draft=opts.request||opts.age?null:predict(text,opts,true)
  if(draft&&draft!==predicted)scores.draftDisagreement++
  if(expected==='-'){scores.quiet++;if(predicted!=='-')scores.interrupt++}
  else{scores.expected++;scores[predicted===expected?'correct':predicted==='-'?'miss':'wrong']++}
  return {n:i+1,expected,predicted,draft}
 })
 const priorPredictions=prior.map(t=>predict(t))
 return {digest,scores,rows,priorPredictions,priorInterruptions:priorPredictions.filter(x=>x!=='-').length}
}
const previous=process.argv[2]&&!process.argv[2].startsWith('--')?await run(path.resolve(process.argv[2]),true):undefined
const current=await run(source)
const report={holdout:hash(raw),supplement:hash(supplement),previous,current}
if(previous)fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(report,null,1)+'\n',{flag:'wx'})
for(const r of [previous,current].filter(Boolean))console.log(r.digest,r.scores,'prior interruptions',r.priorInterruptions,'mismatches',r.rows.filter(x=>x.expected!==x.predicted).map(x=>x.n))
if(!previous){
 // After unblinding, the same inputs are regression tests only.
 const saved=JSON.parse(read('results.json'))
 assert.equal(saved.supplement,report.supplement);assert.equal(saved.holdout,report.holdout)
 const replay=path.join(dir,'regression.json')
 if(process.argv.includes('--save-regression'))fs.writeFileSync(replay,JSON.stringify(report,null,1)+'\n',{flag:'wx'})
 const {digest:original,...expected}=JSON.parse(fs.readFileSync(replay,'utf8')).current
 const {digest,...observed}=current
 assert.deepEqual(observed,expected)
 if(original!==digest)console.log('Source has changed since the saved regression. Frozen source digest:',original)
 console.log('Current predictions match saved results.')
}
