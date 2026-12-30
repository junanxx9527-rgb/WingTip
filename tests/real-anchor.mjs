// Explicit, one-shot replay. No personal settings, screenshots, fixture messages or raw text output.
import {DatabaseSync} from 'node:sqlite'
import {spawn,execFileSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {setTimeout as sleep} from 'node:timers/promises'
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {event,location} from '../desktop/events.mjs'
import {cleanMessage,evidenceFor,decodeReview} from '../desktop/review.mjs'
import {infer} from '../desktop/infer.mjs'
import {adapt} from '../desktop/response.mjs'
import {overlayPacket,encodeLine} from '../desktop/overlay.mjs'
import {createReadStream} from 'node:fs'

const root=fileURLToPath(new URL('../',import.meta.url))
const [id,index,consent]=process.argv.slice(2)
assert.match(id,/^[a-f0-9-]{36}$/)
assert.match(index,/^[1-9]\d*$/)
assert(['--allow-model','--local-review'].includes(consent))
const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex')
const db=new DatabaseSync(path.join(home,'state_5.sqlite'),{readOnly:true})
const row=db.prepare('select id,cwd,originator,thread_source,archived,rollout_path from threads where id=?').get(id)
db.close()
const file=location(home,row,{project:path.dirname(root.replace(/[\\/]$/,''))})
assert(file,'Only a real, non-archived user thread from this project')
const turns=[]
for await(const line of createInterface({input:createReadStream(file)})){
 const e=event(line,0)
 if(e&&!e.unconfirmed)turns.push(e)
}
assert(turns.length>=Number(index))
const guard=turns.findLast(x=>x.role==='user'&&x.text.length>16)?.text.slice(-14)
turns.length=Number(index)
const history=turns.slice(-4).map(cleanMessage)
assert(history.every(Boolean),'filtered turn')
console.log('real thread',id.slice(-6),'through',index,history.map(x=>x.role+'('+x.text.length+')'))
// A previously selected excerpt can also be checked locally, without another model request.
const local=consent==='--local-review'
const {card,ms,tokens}=local?{card:decodeReview((await import('node:fs')).readFileSync(0,'utf8'),history)}:await infer(history)
if(!card){console.log('QUIET',ms,tokens);process.exit(2)}
const quote=evidenceFor(card)
console.log(local?'local replay':'model',card.id,'ms',ms,'tokens',tokens,'anchor length',quote.length,'decision',card.advanced?'discover':'guide')
assert(quote)
console.log("Evidence offset",history.at(-1).text.indexOf(quote))
assert(history.some(x=>x.text.includes(quote)))
const packet=overlayPacket(adapt(card,[]),{modelCard:card})
assert.equal(packet[13],quote)
assert.equal(packet[14],'evidence')
const exe=path.join(root,'desktop',process.env.WINGTIP_STAGING?'Wingtip.next.exe':'Wingtip.exe')
const source=history.findLast(x=>x.text.includes(quote)).text
const control=source.split(quote).flatMap(x=>x.split(/[\n*<>\[\]#]/)).map(s=>s.trim()).filter(s=>s.length>=8).sort((a,b)=>b.length-a.length)[0]?.slice(0,14)||history.findLast(x=>x.role==='user'&&!x.text.includes(quote))?.text.slice(0,12)
assert(control)
let panelId,normal
const view=restore=>JSON.parse(execFileSync('pwsh.exe',['-NoProfile','-NonInteractive','-File',path.join(root,'tests','ConversationView.ps1')],{input:JSON.stringify({target:quote,control,guard,restore,panelId,normal})+'\n',encoding:'utf8',windowsHide:true,timeout:22000}))
let previous
const ui=spawn(exe,['--isolated'],{windowsHide:true,env:{...process.env,WINGTIP_DATA:'isolated-native-test'}})
const done=once(ui,'exit')
const lines=[]
createInterface({input:ui.stdout}).on('line',line=>{lines.push(line);console.log(line)})
try{
 const bring=()=>execFileSync('pwsh.exe',['-NoProfile','-NonInteractive','-Command',"Start-Process -FilePath 'codex://threads/"+id+"'"],{windowsHide:true,timeout:6000})
 bring();await sleep(1700)
 const hit=view()
 normal=hit.normal;panelId=hit.panelId;previous=hit.restore
 console.log('UIA on original text',hit)
 assert(hit.same&&hit.unique)
 await sleep(160)
 ui.stdin.write(encodeLine(packet))
 await sleep(3400)
 assert(lines.includes('shown')&&lines.includes('placed|message')&&lines.includes('focus-ok'),'No confirmed placement')
 const [,a,b,tip,dpi]=lines.find(l=>l.startsWith('match|')).split('|')
 const [x,y,w,h]=a.split(',').map(Number),[left,top,width,height]=b.split(',').map(Number)
 assert(+tip>=x&&+tip<x+w)
 assert(top+height<=y||top>=y+h)
 assert(Math.min(Math.abs(top+height-y),Math.abs(top-y-h))<=+dpi*.18)
 assert(!lines.includes('target-lost'),'target moved before readback')
 assert(hit.rects.some(r=>{const [l,t,rw,rh]=r.split(',').map(Number);return +tip>=l&&+tip<l+rw&&Math.abs(top<y?t-y:t+rh-y-h)<=2}),'tip must align with the adjacent line')
 const restored=view(previous);assert(Math.abs(restored.restored-previous)<1.5,'scroll restoration');previous=undefined
 console.log('scroll',restored);await sleep(1100)
 assert(lines.includes('target-lost'),'expected dismissal after scroll')
 console.log('PASS',local?'local replay':'model decision','→ visible transcript → measured native sticker')
}finally{if(previous!==undefined)try{console.log(view(previous))}catch{console.error('view restore failed')}ui.stdin.end();const t=setTimeout(()=>ui.kill(),3000);await done;clearTimeout(t)}
