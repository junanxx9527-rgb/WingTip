import {cleanup,browserEnv} from './isolate.mjs'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const require=createRequire(import.meta.url)
const loc=process.env.PLAYWRIGHT_PATH||path.join(path.dirname(process.env.APPDATA),'..','.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
const lab=await import('../lib/research.mjs')
let server,chrome,url,page
try{
 const {chromium}=require(fs.existsSync(loc)?loc:'playwright')
 const accounts=['editor','reviewer','replicator','maintainer'].map(r=>lab.issue(r,r))
 const author=lab.identity()
 lab.research(author,{action:'submit',key:'test',consent:true,body:{type:'实验报告',by:'作者',title:'受控验收',method:'M03',question:'条件',procedure:'输入与过程',results:'全部结果',limits:'限定范围'}})
 server=spawn(process.execPath,['server.mjs'],{windowsHide:true,stdio:['ignore','pipe','inherit']})
 for await(const line of createInterface({input:server.stdout})){if(line.startsWith('http')){url=line;break}}
 assert(url)
 chrome=await chromium.launch({channel:'chrome',headless:true,env:browserEnv})
 page=await chrome.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5000)
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 async function act(i,action,fields={},check=false){
  await page.goto('about:blank')
  await page.goto(new URL(url).origin+'/')
  await page.evaluate(()=>sessionStorage.clear())
  await page.reload()
  await page.locator('#credential').fill(accounts[i])
  await click('进入研究库')
  await click('分配事项')
  await click('查看进度')
  if(check)await page.locator('#checked').check()
  for(const [k,v] of Object.entries(fields))await page.locator('#'+k).fill(v)
  await click(action)
  await page.locator('dialog').waitFor({state:'hidden'})
  console.log('ok',action)
 }
 await act(0,'分配评审',{},true)
 await act(1,'建议接收',{note:'审阅依据与边界'})
 await act(0,'送独立复现')
 await act(2,'冻结方案',{input:'未见任务',comparison:'相同规则',exclude:'缺输入',budget:'10',stop:'完成'})
 await act(2,'登记全部结果',{note:'包含失败记录'})
 await act(0,'接收并在本地发表',{note:'有限条件内可复核'})
 assert.equal(lab.releases().length,0)
 await act(3,'发行关联方法',{note:'仅限局部风险'},true)
 assert.equal(lab.releases().length,1)
 await act(3,'撤回方法',{note:'发现覆盖不足'})
 assert(lab.releases()[0].revoked)
 assert.deepEqual(errors,[])
} catch(e){
 if(page)console.log((await page.locator('body').innerText()).slice(-500))
 throw e
} finally{
 lab.close()
 await chrome?.close()
 if(server&&server.exitCode===null){const done=once(server,'exit');server.kill();await done}
 await cleanup()
}