import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {registeredCli} from '../lib/codex.mjs'
import {model,effort,promptFor,decodeReview} from './review.mjs'

const schema=fileURLToPath(new URL('./review.schema.json',import.meta.url))
const disabledFeatures=['plugins','apps','memories','shell_tool','hooks','computer_use','browser_use','image_generation','code_mode_host','goals']
function invocation(cwd){
 const home=os.homedir(),config=path.join(process.env.CODEX_HOME||path.join(home,'.codex'),'config.toml')
 const receipt=JSON.parse(fs.readFileSync(path.join(home,'.wingtip','install.json'),'utf8').replace(/^\uFEFF/,''))
 receipt.exe=registeredCli(receipt.exe)
 if(!fs.existsSync(receipt.exe)||!path.isAbsolute(receipt.exe)||path.basename(receipt.exe).toLowerCase()!=='codex.exe'||!fs.statSync(receipt.exe).isFile())throw Error('cli')
 const features=disabledFeatures.flatMap(x=>['--disable',x])
 const servers=new Set(['rea','node_repl','agent-browser','openaiDeveloperDocs'])
 for(const line of fs.readFileSync(config,'utf8').split(/\r?\n/)){
  const match=line.match(/^\s*\[\s*mcp_servers\.["']?([\w-]+)["']?(?:\.|\s*\])/)
  if(match)servers.add(match[1])
 }
 const args=['exec','--ephemeral','--skip-git-repo-check','--no-read-memories','--no-subagents','--web-search','disabled','--sandbox','read-only',...features,
  '-c','project_doc_max_bytes=0','-c','history.persistence="none"',...[...servers].flatMap(n=>['-c','mcp_servers.'+n+'.enabled=false']),
  '--model',model,'--effort',effort,'--output-schema',schema,'--json','-C',cwd,'-']
 return {exe:receipt.exe,args}
}
// Private stdin, one ephemeral turn, no CLI output persisted by Wingtip.
export async function infer(history,disabled=[],signal,timeout=35000){
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'wingtip-infer-'))
 try{
  const {exe,args}=invocation(cwd)
  const start=Date.now()
  const answer=await new Promise((resolve,reject)=>{
   if(signal?.aborted)return reject(Error('cancelled'))
   const child=spawn(exe,args,{cwd,windowsHide:true,stdio:['pipe','pipe','pipe']})
   let final='',completed=false,failure='',bytes=0,tokens=0
   const stop=code=>{failure=code;if(child.exitCode===null)child.kill()}
   const cancel=()=>stop('cancelled')
   signal?.addEventListener('abort',cancel,{once:true})
   const timer=setTimeout(()=>stop('timeout'),timeout)
   child.on('error',()=>{failure='cli'})
   child.stdin.on('error',()=>{if(!failure)failure='transport'})
   const classify=t=>{
    if(failure||/WARN codex_core::shell_snapshot/.test(t))return
    if(/rate limit|quota|usage limit|\b429\b/i.test(t))failure='quota'
    else if(/unauthorized|not logged in|authentication failed|\b401\b/i.test(t))failure='auth'
    else if(/unknown feature|unexpected argument|invalid value|model .{1,50}not supported|error loading config/i.test(t))failure='config'
   }
   child.stderr.on('data',b=>classify(b.toString()))
   const lines=createInterface({input:child.stdout})
   lines.on('line',line=>{
    if((bytes+=line.length)>512000)return stop('invalid')
    let m;try{m=JSON.parse(line)}catch{return}
    if(m.type==='turn.completed'){completed=true;tokens=(m.usage?.input_tokens||0)+(m.usage?.output_tokens||0)}
    if(m.type==='turn.failed'||m.type==='error')classify(line)
    const item=m.item
    if(!item||!['item.started','item.completed'].includes(m.type))return
    if(!['agent_message','reasoning','todo_list','plan','error'].includes(item.type))return stop('tool')
    if(m.type==='item.completed'&&item.type==='agent_message'&&(!item.phase||item.phase==='final_answer'))final=item.text
   })
   child.once('close',code=>{
    clearTimeout(timer);signal?.removeEventListener('abort',cancel);lines.close()
    if(['tool','timeout','invalid','cancelled'].includes(failure)||code!==0||!completed||!final)return reject(Error(failure||'transport'))
    resolve({final,tokens})
   })
   child.stdin.end(promptFor(history,disabled))
  })
  let card
  try{card=decodeReview(answer.final,history,disabled)}catch(e){throw Error(['evidence','boundary'].includes(e.message)?e.message:'invalid')}
  return {card,ms:Date.now()-start,tokens:answer.tokens}
 }finally{
  // The directory is intentionally empty. Never recursively delete files produced by a provider.
  try{fs.rmdirSync(cwd)}catch{}
 }
}
