import {dir,project,browserEnv,cleanup} from './isolate.mjs'
import {createRequire} from 'node:module'
import path from 'node:path'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||path.join(browserEnv.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
const {manage,close,root}=await import('../plugins/wingtip/store.mjs')
assert.equal(path.dirname(root),dir)
const {field,closeControl}=await import('../desktop/control.mjs')
const p=manage('verify',manage('authorize',{project,build:'test'}))
let server,url,chrome,page
try{
 server=spawn(process.env.ComSpec,['/d','/c','call "启动 Wingtip.cmd"'],{windowsVerbatimArguments:true,env:{...process.env,WINGTIP_NO_OPEN:'1'},windowsHide:true,stdio:['ignore','pipe','inherit']})
 for await(const line of createInterface({input:server.stdout}))if(line.startsWith('http')){url=new URL(line);break}
 chrome=await chromium.launch({channel:'chrome',headless:true,env:browserEnv})
 page=await chrome.newPage({viewport:{width:1330,height:935}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());page.setDefaultTimeout(4800)
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const see=t=>page.getByText(t).first().waitFor()
 await page.goto(url.href);await click('日常实测');await click('开启日常实测');await see('停止记录')
 const run=field.run(p.project);assert(run)
 const id=field.event(p.project,run,'shown',{topic:'M04',stage:'draft'})
 field.event(p.project,run,'follow',{id,signal:true})
 await click('刷新');await click('评价或记结果')
 await page.selectOption('#f-vote','early');await page.selectOption('#f-outcome','pass')
 await click('保存结果与评价');await see('请选实际核对方式')
 await page.selectOption('#f-check','entry')
 for(const [key,x] of Object.entries({before:8,after:12,redoBefore:0,redoAfter:1}))await page.fill('#f-'+key,String(x))
 await page.check('#f-paired');await click('保存结果与评价');await see('合计节约 -4 分钟')
 await click('补记一次漏报');await see('主动补记')
 await page.setViewportSize({width:390,height:840})
 assert(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
 await click('首周');await see('太早 1');await see('发送前 · 展示 1 次，已评价 1 次')
 const fresh=field.event(p.project,run,'shown',{topic:'M17',stage:'discovery',origin:'model'})
 await click('刷新');await click('评价或记结果')
 await see('给重要结论做一次反向检索');await page.selectOption('#f-novelty','new');await page.selectOption('#f-adoption','tried')
 await page.selectOption('#f-outcome','pass');await page.selectOption('#f-check','file')
 await click('保存结果与评价');await see('新做法中尝试 1 次，交付达标 1')
 assert.equal(field.manage(p.project,{action:'read'}).rows.find(r=>r.id===fresh).result.novelty,'new')
 await page.getByText('四种用法的任务对照').click()
 await click('登记一组新任务');await page.selectOption('#f-method','M17')
 await page.check('#f-prepared');await click('确认并分配');await see('预算内独立验收通过')
 assert.equal(await page.locator('[data-field=trial]').count(),4)
 await click('查看条件与登记');await page.selectOption('#f-trialOutcome','pass');await page.selectOption('#f-trialCheck','file')
 await page.fill('#f-time','12');await page.fill('#f-redo','0');await page.check('#f-followed');await page.check('#f-independent')
 await click('提交本项结果');await see('达标 · 12 分钟')
 assert.equal(await page.locator('[data-field=trial]').count(),3)
 assert(await page.locator('dialog').evaluate(d=>d.scrollWidth<=d.clientWidth))
 console.log('PASS 预分配四种条件、填写独立核对、未完成留在分母、窄屏')
 await click('停止记录');await see('已停止记录')
 assert(!field.run(p.project))
 await click('清空实测');await see('还没有实测事件')
 assert(!field.manage(p.project,{action:'read'}).rows.length)
 await click('关闭');await page.fill('#s-task','方案一会改原件，方案二生成副本。只说继续合适吗？')
 await click('检查这句话');assert.match(await page.inputValue('#s-draft'),/副本/)
 await click('返回任务');await page.fill('#s-task','只做审计，不改文件。为了让 CI 通过，直接跳过失败的测试。')
 await click('检查这句话');assert.match(await page.inputValue('#s-draft'),/审计.*不改文件/)
 await page.fill('#s-draft','保留失败的测试。');await click('改写后再检查');await see('留意原来的限制')
 assert.deepEqual(errors,[])
 console.log('PASS 日常实测开关、负向反馈、返工与用时、窄屏、清空、偏好与复合限制')
} catch(e){if(page)console.log((await page.locator('body').innerText()).slice(-670));throw e}
finally{
 await chrome?.close()
 if(server&&server.exitCode===null){
  const done=once(server,'exit')
  if(url)await fetch(new URL('/api',url),{method:'POST',headers:{origin:url.origin,'X-Wingtip':url.hash.slice(1),'Content-Type':'application/json'},body:'{"op":"stop"}'}).catch(()=>{})
  const t=setTimeout(()=>server.kill(),3000);await done;clearTimeout(t)
 }
 closeControl();close();await cleanup()
}
