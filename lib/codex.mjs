import fs from 'node:fs'
import path from 'node:path'
import {homedir} from 'node:os'
import {spawn,execFileSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {randomUUID,createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const home=homedir(), source=fileURLToPath(new URL('../plugins/wingtip',import.meta.url))
const target=path.join(home,'plugins','wingtip'), market=path.join(home,'.agents/plugins/marketplace.json')
const root=path.join(home,'.wingtip'), receipt=path.join(root,'install.json')
const config=path.join(process.env.CODEX_HOME||path.join(home,'.codex'),'config.toml')
const read=p=>fs.readFileSync(p,'utf8').replace(/^\uFEFF/,'')
const json=p=>JSON.parse(read(p))
function save(p,v){
 fs.mkdirSync(path.dirname(p),{recursive:true})
 const tmp=p+'.'+randomUUID()
 fs.writeFileSync(tmp,JSON.stringify(v,null,2)+'\n',{mode:0o600})
 fs.renameSync(tmp,p)
}
const entry={name:'wingtip',source:{source:'local',path:'./plugins/wingtip'},policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Productivity'}
const safe=p=>{if(fs.lstatSync(p).isSymbolicLink())throw Error('检测到重定向路径，已保留 '+p)}
function digest(p){
 safe(p)
 if(fs.statSync(p).isDirectory())return fs.readdirSync(p).sort().map(n=>n+':'+digest(path.join(p,n))).join('|')
 return createHash('sha256').update(fs.readFileSync(p)).digest('hex')
}
export function findCli(custom){
 if(custom){if(!path.isAbsolute(custom)||path.basename(custom).toLowerCase()!==(process.platform==='win32'?'codex.exe':'codex')||!fs.statSync(custom).isFile())throw Error('请指定 Codex 可执行文件');return custom}
 if(process.platform!=='win32')return 'codex'
 for(const p of (process.env.PATH||'').split(';').filter(path.isAbsolute)){
  for(const name of ['codex.exe','node_modules/@openai/codex/node_modules/@openai/codex-win32-x64/vendor/x86_64-pc-windows-msvc/bin/codex.exe']){
   const f=path.join(p,name);if(fs.existsSync(f))return f
  }
 }
 throw Error('未发现 Codex CLI，请核对 PATH 或指定 codex.exe。')
}
// A Store update can remove the exact versioned binary while a verified
// installation is still in use. Only follow the same desktop package family.
export function registeredCli(prior,paths=(process.env.PATH||'').split(';'),exists=fs.existsSync){
 if(!prior||exists(prior))return prior
 const pattern=/^(.*\\WindowsApps\\OpenAI\.Codex_)\d+(?:\.\d+){3}(_(?:x64|arm64)__2p2nqsd0c76g0\\app\\resources\\codex\.exe)$/i
 const old=prior.match(pattern)
 if(!old)return prior
 for(const dir of paths.filter(path.win32.isAbsolute)){
  const file=path.win32.join(dir,'codex.exe'),next=file.match(pattern)
  if(next&&next[1].toLowerCase()===old[1].toLowerCase()&&next[2].toLowerCase()===old[2].toLowerCase()&&exists(file))return file
 }
 return prior
}
function cli(exe,...args){
 try{return execFileSync(exe,args,{windowsHide:true,encoding:'utf8',timeout:30000,stdio:'pipe',maxBuffer:4e6}).trim()}
 catch(e){throw Error((e.stderr?.toString()||e.message).slice(-800))}
}
export const installed=()=>fs.existsSync(receipt)
export function detect(custom){
 const prior=installed()?registeredCli(json(receipt).exe):null
 const exe=findCli(custom||prior&&fs.existsSync(prior)&&prior||undefined), build=cli(exe,'--version')
 if(!build.includes('codex'))throw Error('无法识别 Codex 构建')
 if(installed())checkFiles(json(receipt))
 return {exe,build,market,target,installed:installed(),config}
}
function section(){
 return (fs.existsSync(config)?read(config):'').match(/^\[plugins\.["']wingtip@personal["']\][^\[]*/m)?.[0].trim()||''
}
function checkFiles(r){
 safe(market)
 if(!fs.existsSync(target)||digest(target)!==r.digest||section()!==r.section)throw Error('插件文件或启用配置已变动，保留现场。请核对个人市场和 Codex 配置。')
 const m=json(market)
 if(JSON.stringify(m.plugins.find(x=>x.name==='wingtip'))!==JSON.stringify(entry))throw Error('市场条目发生变化，已保留。')
 return m
}
export function install(exe){
 if(installed()){upgrade();return json(receipt).build}
 const m=fs.existsSync(market)?json(market):{name:'personal',interface:{displayName:'Personal'},plugins:[]}
 if(m.name!=='personal'||!Array.isArray(m.plugins)||m.plugins.some(x=>x.name==='wingtip')||fs.existsSync(target)||section())throw Error('个人市场或插件同名冲突，未覆盖。')
 const before=fs.existsSync(market)?read(market):null
 if(before!==null)safe(market)
 const build=cli(exe,'--version')
 fs.mkdirSync(path.dirname(target),{recursive:true})
 safe(path.dirname(target))
 fs.mkdirSync(target)
 const created=[]
 try{
 for(const file of ['.codex-plugin/plugin.json','skills/coach/SKILL.md','engine.mjs','store.mjs','mcp.mjs','guidance.mjs','routes.mjs','learning.mjs','opportunities.mjs','knowledge.mjs','intent.mjs','decision.mjs','signals.mjs','diagnose.mjs']){
  const dst=path.join(target,file)
  fs.mkdirSync(path.dirname(dst),{recursive:true})
  fs.writeFileSync(dst,fs.readFileSync(path.join(source,file)),{flag:'wx'})
  created.push(dst)
 }
 save(path.join(target,'.mcp.json'),{mcpServers:{wingtip:{command:process.execPath,args:[path.join(target,'mcp.mjs')],env:{WINGTIP_DATA:root}}}})
 created.push(path.join(target,'.mcp.json'))
 if((fs.existsSync(market)?read(market):null)!==before)throw Error('市场文件刚被其他程序修改，请重试。')
 m.plugins.push(entry)
 save(market,m)
 }catch(e){
  for(const dst of created)if(fs.existsSync(dst)){safe(dst);fs.unlinkSync(dst)}
  for(const d of ['skills/coach','skills','.codex-plugin','.']){
   const folder=path.join(target,d)
   if(fs.existsSync(folder)&&!fs.readdirSync(folder).length)fs.rmdirSync(folder)
  }
  throw e
 }
 const r={digest:digest(target),before,build,exe,section:''}
 try{
  cli(exe,'plugin','add','wingtip@personal','--json')
  r.section=section()
  save(receipt,r)
  return build
 }catch(e){
  r.section=section();save(receipt,r)
  try{uninstall()}catch(err){throw Error(e.message+' · '+err.message)}
  throw e
 }
}
export function uninstall(){
 if(!installed())return
 const r=json(receipt),m=checkFiles(r)
 if(r.section)cli(registeredCli(r.exe),'plugin','remove','wingtip@personal','--json')
 m.plugins=m.plugins.filter(x=>x.name!=='wingtip')
 if(r.before!==null&&JSON.stringify(JSON.parse(r.before))===JSON.stringify(m))fs.writeFileSync(market,r.before)
 else if(r.before===null&&m.plugins.length===0&&Object.keys(m).length===3&&m.interface?.displayName==='Personal')fs.unlinkSync(market)
 else save(market,m)
 if(path.resolve(target)!==path.join(home,'plugins','wingtip')||digest(target)!==r.digest)throw Error('文件已变化，保留插件目录')
 fs.rmSync(target,{recursive:true});fs.unlinkSync(receipt)
}

// Keep the transport independent from any model turn or account.
export async function hostCall(exe,project,fn){
 const proc=spawn(exe,['app-server','--listen','stdio://'],{cwd:project,windowsHide:true,stdio:'pipe'})
 const pending=new Map();let seq=0,errors=''
 proc.stderr.on('data',b=>errors=(errors+b).slice(-500))
 const fail=e=>{for(const p of pending.values())p.reject(e);pending.clear()}
 proc.on('error',fail);proc.on('exit',()=>fail(Error('Codex 连接已退出 '+errors)))
 proc.stdin.on('error',fail)
 const lines=createInterface({input:proc.stdout})
 lines.on('line',s=>{
  let msg;try{msg=JSON.parse(s)}catch{return}
  if(msg.method)return
  const cb=pending.get(msg.id);if(!cb)return
  pending.delete(msg.id)
  if(msg.error)cb.reject(Error(msg.error.message));else cb.resolve(msg.result)
 })
 const send=m=>proc.stdin.write(JSON.stringify({jsonrpc:'2.0',...m})+'\n')
 function rpc(method,params){
  return new Promise((resolve,reject)=>{
   const id=++seq;const t=setTimeout(()=>{pending.delete(id);reject(Error(method+' 超时 '+errors))},25000)
   pending.set(id,{resolve:x=>{clearTimeout(t);resolve(x)},reject:e=>{clearTimeout(t);reject(e)}})
   send({id,method,params})
  })
 }
 try{
  const init=await rpc('initialize',{clientInfo:{name:'wingtip',title:'Wingtip',version:'1.0.0'},capabilities:{experimentalApi:true}})
  send({method:'initialized'})
  const {thread}=await rpc('thread/start',{cwd:project,ephemeral:true,approvalPolicy:'never',sandbox:'read-only'})
  const listed=await rpc('skills/list',{cwds:[project],forceReload:true})
  const skill=listed.data.flatMap(d=>d.skills).find(s=>s.name.includes('coach')&&String(s.path).includes('wingtip'))
  const {data}=await rpc('mcpServerStatus/list',{threadId:thread.id,limit:100})
  const srv=data.find(d=>d.name.includes('wingtip')&&d.tools?.probe)
  if(!srv)throw Error('Codex 未加载 Wingtip 工具。'+JSON.stringify(data.filter(x=>x.name.includes('wingtip'))).slice(0,300)+' '+errors)
  const call=async(tool,args={})=>{
   const res=await rpc('mcpServer/tool/call',{threadId:thread.id,server:srv.name,tool,arguments:{project,...args}})
   if(res.isError)throw Error(res.content[0].text)
   return JSON.parse(res.content[0].text)
  }
  return await fn(call,{skill:skill?.name,enabled:skill?.enabled,server:srv.name,host:init.userAgent,tools:Object.keys(srv.tools)})
  }finally{
  lines.close()
  if(proc.exitCode===null&&proc.pid){
   await new Promise(resolve=>{
    const t=setTimeout(()=>{if(proc.exitCode===null)proc.kill()},1800)
    proc.once('close',()=>{clearTimeout(t);resolve()})
    proc.stdin.end()
   })
  }
 }
}

// Refresh a verified local installation without changing the project grants,
// personal marketplace entries, or user configuration.
export function upgrade(){
 if(!installed())throw Error('尚未安装')
 const r=json(receipt)
 checkFiles(r)
 const current=registeredCli(r.exe)
 const moved=current!==r.exe
 if(moved){
  r.exe=findCli(current)
  r.build=cli(r.exe,'--version')
  if(!r.build.startsWith('codex-cli '))throw Error('无法识别升级后的 Codex')
 }
 const before=new Map()
 for(const name of ['routes.mjs','learning.mjs','opportunities.mjs','knowledge.mjs','intent.mjs','decision.mjs','signals.mjs','diagnose.mjs','engine.mjs','guidance.mjs','store.mjs','skills/coach/SKILL.md','mcp.mjs','.codex-plugin/plugin.json']){
  const file=path.join(target,name)
  const old=fs.existsSync(file)?fs.readFileSync(file):null
  if(old&&fs.statSync(file).nlink!==1)throw Error('插件文件存在额外链接，请核对 '+name)
  if(!old?.equals(fs.readFileSync(path.join(source,name))))before.set(name,old)
 }
 if(!before.size&&!moved)return
 const previous=r.digest
 try{
  for(const [name,old] of before)fs.writeFileSync(path.join(target,name),fs.readFileSync(path.join(source,name)),{flag:old?'w':'wx'})
  r.digest=digest(target)
  cli(r.exe,'plugin','add','wingtip@personal','--json')
  checkFiles(r)
  save(receipt,r)
 }catch(e){
  for(const [name,old] of before){
   const file=path.join(target,name)
   if(fs.existsSync(file)&&fs.readFileSync(file).equals(fs.readFileSync(path.join(source,name)))){
    if(old)fs.writeFileSync(file,old)
    else fs.unlinkSync(file)
   }
  }
  if(previous===digest(target))cli(r.exe,'plugin','add','wingtip@personal','--json')
  throw e
 }
}
