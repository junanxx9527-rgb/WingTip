import {project,cleanup,browserEnv} from './isolate.mjs'
import {randomUUID} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
const {recent}=await import('../desktop/recent.mjs')
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import path from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||path.join(browserEnv.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
const {manage,close,root}=await import('../plugins/wingtip/store.mjs')
assert.equal(root,process.env.WINGTIP_DATA)
assert.equal(path.dirname(root),path.dirname(project))
const {scope,setting,report,status,closeControl}=await import('../desktop/control.mjs')
let server,chrome,url,page,beat
try{
 const p=manage('authorize',{project,build:'lab'});manage('verify',p)
 server=spawn(process.env.ComSpec,['/d','/c','call "启动 Wingtip.cmd"'],{windowsVerbatimArguments:true,env:{...process.env,WINGTIP_NO_OPEN:'1'},windowsHide:true,stdio:['ignore','pipe','inherit']})
 for await(const line of createInterface({input:server.stdout})){if(line.startsWith('http')){url=line;break}}
 assert(url)
 chrome=await chromium.launch({channel:'chrome',headless:true,env:browserEnv})
 page=await chrome.newPage({viewport:{width:1440,height:960},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('dialog',d=>d.accept())
 page.setDefaultTimeout(4200)
 const q=s=>page.locator(s),click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const see=name=>page.getByText(name).first().waitFor()
 const shot=async name=>{
  await page.evaluate(()=>document.fonts.ready)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await page.screenshot({path:path.join(process.env.WINGTIP_UPDATE_DOCS==='1'?'docs':process.env.TEMP,name+'.png'),fullPage:true})
 }

 // Exercise the real manager with a synthetic heartbeat. No second tray process.
 setting('on',project)
 let edits=0
 const pulse=()=>report({running:true,generation:scope().generation,threads:1,draftChanges:edits,draftState:'等待 Codex 保存草稿'})
 pulse();beat=setInterval(pulse,900)
 await page.goto(url)
 await see('今天想把哪件事做得更好')
 if(process.env.SMART_ONLY){
  await click('桌面提醒 · 仅发送后')
  await click('开启智能提醒');await see('请先确认模型使用范围及额度')
  assert(!status().smart.on)
  await q('#smartConsent').check();await click('开启智能提醒')
  await see('关闭智能提醒');assert(status().smart.on)
  await see('gpt-6.3-astra');await see('草稿仅在本机判断')
  await page.setViewportSize({width:390,height:820})
  assert(await q('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
  await click('关闭智能提醒');await see('开启智能提醒')
  assert(!status().smart.on);assert.equal(status().smart.today,0)
  assert.deepEqual(errors,[])
  console.log('PASS 智能提醒范围确认、模型显示、窄屏和关闭')
 }else if(process.env.ADVANCED_ONLY){
  const {upgrades}=await import('../plugins/wingtip/opportunities.mjs')
  for(const id of ['M02','M05','M07','M08','M09']){
   await page.goto('about:blank')
   await page.goto(url+'.up'+id)
   await page.getByText(upgrades[id][1],{exact:true}).waitFor()
   await see('下方是通用情境')
   await see('什么时候不值得')
   assert.ok((await q('#s-draft').inputValue()).includes(upgrades[id][3]))
   await click('记录实际结果')
   await see('后来发生了什么')
   await see(upgrades[id][4])
   console.log('PASS',id,upgrades[id][1])
  }
  assert.deepEqual(errors,[])
 }else if(process.env.RECEIPT_ONLY){
  setting('drafts',project)
  await click('桌面提醒 · 仅发送后')
  await see('本次已收到 0 次输入变化')
  clearInterval(beat)
  report({running:true,generation:scope().generation,threads:1,draftChanges:3,draftShown:1,draftState:'发送前提醒已显示'})
  await see('本次已收到 3 次输入变化，发送前弹出 1 次')
  assert(await q('[data-id=test]').isVisible())
  await click('关闭')
  await see('桌面提醒 · 发送前已提示')
  assert.deepEqual(errors,[])
  console.log('PASS: 自动刷新显示实际输入变化与发送前提示次数')
 }else if(process.env.COUNTS_ONLY){
  await click('桌面提醒 · 仅发送后')
  await click('开启本次提醒统计')
  await see('关闭并清空统计')
  assert.equal(status().observing,true)
  report({running:true,generation:scope().generation,threads:1,observing:scope().observing,counts:{cards:4,replies:3,signals:1,known:1,skip:1,useful:2}})
  clearInterval(beat)
  await click('刷新状态')
  await see('提示 4 次。其中 3 次在三分钟内有下一句，1 次出现相关表达')
  await see('2 次有帮助、1 次我会了、1 次本对话略过')
  await click('关闭并清空统计')
  await see('开启本次提醒统计')
  assert.equal(status().observing,false)
  assert.equal(status().counts,null)
  console.log('PASS: 默认关闭、开启、读取汇总、关闭清空')
 }else{
 await shot('协作导师')
 const home=process.env.CODEX_HOME,src=new DatabaseSync(path.join(home,'state_5.sqlite'))
 src.exec('create table threads(id text,cwd text,rollout_path text,originator text,thread_source text,archived integer)')
 const ids=[randomUUID(),randomUUID()]
 fs.mkdirSync(path.join(home,'sessions'))
 for(const id of ids){
  const file=path.join(home,'sessions','rollout-'+id+'.jsonl')
  src.prepare('insert into threads values(?,?,?,?,?,0)').run(id,id===ids[0]?project:home,file,'Codex Desktop','user')
  const entry=text=>JSON.stringify({timestamp:new Date().toISOString(),type:'response_item',payload:{type:'message',role:'user',content:[{type:'input_text',text}]}})
  fs.writeFileSync(file,[entry('界面需要改改。配色还可以。'),entry('密码不应显示'),entry('再批量导出文件')].join('\n'))
 }
 src.close()
 assert.throws(()=>recent({project,id:ids[1]}),/不可用/)
 await page.setViewportSize({width:390,height:860})
 await click('选取本项目的近期对话')
 await see('载入近期对话')
 assert.equal(await q('#s-recent option').count(),1)
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await click('载入近期对话')
 await see('选取本项目的近期对话')
 assert.equal(await q('#s-task').inputValue(),'我 · 界面需要改改。配色还可以。\n我 · 再批量导出文件')
 await click('复盘这段对话');await see('按轮次回看')
 assert.equal(await q('[data-do^=turn]').count(),2)
 await click('返回任务')
 console.log('PASS: 选取对话、项目隔离、敏感项过滤、按消息复盘')
 if(!process.env.RECENT_ONLY){
 await q('#s-task').fill('当前任务不能丢')
 await click('桌面提醒 · 仅发送后')
 await q('#draftConsent').check()
 await click('开启输入时提醒')
 await see('仅跟随已发送内容')
 assert(status().drafts)
 await click('关闭')
 assert.equal(await q('#s-task').inputValue(),'当前任务不能丢')
 await see('桌面提醒 · 等待输入')
 edits=1;pulse()
 await click('桌面提醒 · 已收到输入')
 await click('仅跟随已发送内容')
 await see('开启输入时提醒')
 assert(!status().drafts)
 await click('关闭')
 await page.setViewportSize({width:390,height:860})
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await page.goto(url+'.M16')
 await page.reload()
 await see('桌面提醒 / M16')
 assert.deepEqual(errors,[])
 console.log('PASS: 桌面设置输入开关、首页更新、内容保留、窄屏、M16')
 }
 }
} catch(e){
 if(page)console.log((await page.locator('body').innerText()).slice(0,1000))
 throw e
}finally{
 clearInterval(beat);closeControl();await chrome?.close()
 if(server&&server.exitCode===null){
  const done=once(server,'exit')
  if(url)await fetch(new URL('/api',url),{method:'POST',headers:{origin:new URL(url).origin,'X-Wingtip':new URL(url).hash.slice(1),'Content-Type':'application/json'},body:'{"op":"stop"}'}).catch(()=>{})
  const timer=setTimeout(()=>server.kill(),3000);await done;clearTimeout(timer)
 }
 close();await cleanup()
}
