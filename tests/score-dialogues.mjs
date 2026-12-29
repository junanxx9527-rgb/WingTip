// Run with node tests/score-dialogues.mjs. This measures authored examples only.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {consider} from '../desktop/events.mjs'
import {assess} from '../desktop/drafts.mjs'
import {adapt} from '../desktop/response.mjs'
const suite=process.argv.includes('--codex')?'dialogues-codex':process.argv.includes('--extra')?'dialogues-extra':'dialogues'
const raw=fs.readFileSync(new URL('./'+suite+'.json',import.meta.url),'utf8')
const rows=JSON.parse(raw.replace(/^\ufeff/,''))
console.log('source sha256',createHash('sha256').update(raw).digest('hex'))
function result(card){
 if(!card)return '-'
 const view=adapt(card,[])
 if(!view?.tip||!view.say||!view.reason||!view.check)throw Error('missing usable guidance '+card.id)
 return (card.advanced?'up':'')+card.id
}
const m={wanted:0,correctAdvice:0,wrongTopic:0,missed:0,quiet:0,interrupted:0,correctQuiet:0,disagree:0}
for(const [i,[want,prev,t,reply]] of rows.entries()){
 const context=()=>({log:[],request:reply?prev:'',previous:reply?'':prev})
 const got=result(consider(context(),{role:reply?'assistant':'user',text:t,at:1000},1000))
 if(!reply){
  const draft=result(assess(context(),t,1000))
  if(got!==draft){m.disagree++;console.log('draft differs',i+1,draft,got)}
 }
 if(want==='-'){
  m.quiet++
  if(got==='-')m.correctQuiet++
  else m.interrupted++
 }else{
  m.wanted++
  if(got===want)m.correctAdvice++
  else if(got==='-')m.missed++
  else m.wrongTopic++
 }
 if(want!==got)console.log(i+1,want,got,t)
}
console.log(m)
if(process.argv.includes('--check')&&(m.missed||m.interrupted||m.wrongTopic||m.disagree))process.exitCode=1
