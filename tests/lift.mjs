import {cleanup,browserEnv} from './isolate.mjs'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import path from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||path.join(browserEnv.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'))
let server,chrome,url
try{
 server=spawn(process.env.ComSpec,['/d','/c','call "启动 Wingtip.cmd"'],{windowsVerbatimArguments:true,env:{...process.env,WINGTIP_NO_OPEN:'1'},windowsHide:true,stdio:['ignore','pipe','inherit']})
 for await(const line of createInterface({input:server.stdout})){if(line.startsWith('http')){url=line;break}}
 assert(url)
 chrome=await chromium.launch({channel:'chrome',headless:true,env:browserEnv})
 const ctx=await chrome.newContext({viewport:{width:1440,height:990},deviceScaleFactor:1})
 ctx.setDefaultTimeout(5500)
 const errors=[]
 ctx.on('page',p=>{p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('400 (Bad Request)'))errors.push(m.text())})})
 const page=await ctx.newPage()
 await page.goto(url)
 await page.getByRole('button',{name:'交互知识库',exact:true}).click()
 assert.equal(await page.locator('.kbGrid a[href^="/lift.html#"]').count(),26)
 const open=async sel=>{
  const [tab]=await Promise.all([ctx.waitForEvent('page'),page.locator(sel).first().click()])
  await tab.locator('#headline article').first().waitFor()
  return tab
 }
 const lab=await open('a[href="/lift.html"]')
 const width=async p=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.equal(await lab.locator('#view>.scroll tbody tr').count(),10)
 console.log(await lab.evaluate(()=>({dpr:devicePixelRatio,scale:visualViewport.scale,body:getComputedStyle(document.body).fontSize,panel:document.getElementById('headline').innerText})))
 await width(lab)
 await lab.screenshot({path:path.join(process.env.WINGTIP_UPDATE_DOCS==='1'?'docs':process.env.TEMP,'技巧实测.png')})
 await lab.locator('button[data-arm="G2"]').first().click()
 assert.equal(await lab.locator('#block option').count(),16)
 assert.equal(await lab.locator('.grid button').count(),162)
 await lab.locator('.grid button[data-task="18"][data-arm="T"]').click()
 assert.equal(await lab.locator('#task').inputValue(),'18')
 await lab.locator('#block').selectOption('15')
 assert.equal(await lab.locator('.answer').count(),2)
 await lab.locator('#task').selectOption('16')
 await lab.locator('#arm').selectOption('S')
 assert.match(await lab.locator('blockquote').innerText(),/旧接口/)
 await lab.locator('button[data-tab="field"]').click()
 await lab.locator('#metric').selectOption('valid')
 await lab.locator('#category').selectOption('跨团队排期')
 await lab.locator('#fa').selectOption('PV')
 assert.equal(await lab.locator('#fcase option').count(),4)
 await lab.locator('#fcase').selectOption('15')
 assert.match(await lab.locator('#fanswer').innerText(),/程序或查询/)
 await lab.setViewportSize({width:390,height:844})
 for(const k of ['field','about','main','grid']){
   await lab.locator('button[data-tab="'+k+'"]').click(); await width(lab)
 }
 await lab.close()
 await page.locator('.kbGrid>details').filter({has:page.locator('a[href="/lift.html#M04"]')}).locator('summary').first().click()
 const deep=await open('a[href="/lift.html#M04"]')
 assert.equal(await deep.locator('#task').inputValue(),'18')
 assert.equal(await deep.locator('#arm').inputValue(),'S')
 await deep.getByRole('button',{name:'看补充偏好的对照'}).click()
 assert.equal(await deep.locator('#fcase').inputValue(),'3')
 assert.match(await deep.locator('#fanswer').innerText(),/44661/)
 await deep.locator('nav [data-tab="about"]').click()
 assert.equal(await deep.locator('tbody tr:last-child td').nth(3).innerText(),'64')
 await deep.close()
 const local=await ctx.newPage()
 await local.goto(new URL('../web/lift.html',import.meta.url).href)
 await local.locator('#headline article').first().waitFor()
 assert.equal(await local.evaluate(()=>window.LIFT.products.length),288)
 assert.deepEqual(errors,[])
 console.log('PASS launcher → knowledge → report, 26 anchors, 162 task cells, examples, field filters, narrow screen and offline mode')
}finally{
 await chrome?.close()
 if(server&&server.exitCode===null){
  const done=once(server,'exit')
  if(url)await fetch(new URL('/api',url),{method:'POST',headers:{origin:new URL(url).origin,'X-Wingtip':new URL(url).hash.slice(1),'Content-Type':'application/json'},body:'{"op":"stop"}'}).catch(()=>{})
  const timer=setTimeout(()=>server.kill(),3000);await done;clearTimeout(timer)
 }
 await cleanup()
}
