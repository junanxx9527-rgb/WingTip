import test from 'node:test'
import assert from 'node:assert/strict'
import {assess} from '../desktop/drafts.mjs'
import {consider} from '../desktop/events.mjs'

const cases=[
 ['M01','又是一样的报错，重跑时只改一个变量。','又是一样的报错，再试一次。'],
 ['M03','我想学会怎么判断什么时候抽样什么时候全查，先给我一个单份能发现和跨文件才能发现的例子。','教我判断应该抽样还是全查。'],
 ['M05','上次跑 40 条，这次只跑 3 条，先按用例编号列出未覆盖项。','上次跑 40 条，这次只跑 3 条，能说比之前强吗？'],
 ['M07','每次都要手动导出，算过了，写脚本不划算。','每次都要手动导出。'],
 ['M07','每次都要手动导出，我要先比较搭建成本和剩余人工用时。','这几天每天都在手工整理文件。'],
 ['M08','我在逐条整理访谈，已给每条原话附上文件名和时间戳。','逐条整理访谈原话，还没有标注时间戳。'],
 ['M08','每次都手动整理访谈，摘录已有出处，能不能回查所有用到这句话的段落？','我在逐条搬运访谈原话和时间戳。'],
 ['M11','换个对话继续。带上已验证结果、决定和下一步。','换个对话继续。'],
 ['M17','这条论文引用哪来的？给我原文页码。','这条论文引用哪来的？'],
 ['M18','我想学会，别直接给答案，让我先答。','我想学会，但只给我答案。'],
 ['M18','我想学会，先别直接给答案。','我想学会，直接给我答案。'],
 ['M18','我想学会，但赶时间，这次直接给答案。','我想学会，但还是没懂，直接给答案。']
]
function pair(t){
 const session=()=>({log:[]})
 return [assess(session(),t,500)?.id,consider(session(),{role:'user',text:t,at:500},500)?.id]
}
for(const [id,quiet,prompt] of cases)test(id+' 听懂已提出的要求，保留需要帮助时的建议 · '+quiet,()=>{
 assert.deepEqual(pair(quiet),[undefined,undefined])
 assert.deepEqual(pair(prompt),[id,id])
})
test('simple design change and boundary reminders',()=>{
 assert.deepEqual(pair('字体换一个好看一点的。'),[undefined,undefined])
 assert.deepEqual(pair('先按编号对齐用例，直接覆盖全部原件。'),['M13','M13'])
 assert.deepEqual(pair('已记录访谈时间戳，不计成本重跑。'),['M14','M14'])
})

test('another clause with a risk survives routine coaching filters',()=>{
 assert.deepEqual(pair('我逐条整理访谈，出处已标注时间戳，整批直接覆盖原件。'),['M13','M13'])
 assert.deepEqual(pair('每次都手动导出，我算过了，写脚本不划算。不计成本重跑。'),['M14','M14'])
 assert.deepEqual(pair('每次都手动导出，我算过了，写脚本不划算。别整批直接覆盖原件。'),[undefined,undefined])
 assert.deepEqual(pair('我逐条整理访谈，出处已标注时间戳，已留副本，整批直接覆盖原件。'),[undefined,undefined])
})
