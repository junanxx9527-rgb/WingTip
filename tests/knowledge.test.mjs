import test from 'node:test'
import assert from 'node:assert/strict'
import {methods,decide} from '../plugins/wingtip/engine.mjs'
import {knowledge,sources,screened} from '../plugins/wingtip/knowledge.mjs'
import {diagnose,readDialogue} from '../plugins/wingtip/diagnose.mjs'
import {consider} from '../desktop/events.mjs'
import {assess} from '../desktop/drafts.mjs'


test('来源可追溯，方法、页面试写和解释使用同一套判断',()=>{
 assert.deepEqual(Object.keys(knowledge),Object.keys(methods))
 for(const [, , ,refs] of screened)for(const key of refs.split(' '))assert.ok(sources[key])
 for(const [id,m] of Object.entries(methods)){
  const {refs,task,why}=knowledge[id]
  assert.ok(refs.length>=2&&task&&why&&m.check&&m.except)
  for(const ref of refs)assert.equal(new URL(sources[ref][2]).protocol,'https:')
  const t=m.say||m.action
  assert.equal(diagnose(t).id,id,id)
  assert.equal(diagnose(t).state,'used',id)
  assert.equal(assess({log:[]},t,1),undefined,id)
  assert.equal(diagnose(t,{disabled:[id]}).id,undefined,id)
 }
})
test('换一种表达，要求出现关键动作与任务条件',()=>{
 const cases={
  M01:'对比本次报错和上次，只换一项设置。',
  M02:'走原入口，拿原来的文件再核对一遍。',
  M03:'先选一张最难的照片做小样，满意后再处理余下的。',
  M04:'只问可能影响方案选择的一件事。',
  M05:'请固定输入和评测脚本，把上一轮跳过项另列。',
  M06:'做不了的步骤交给能看图的人，要求交回标注位置。',
  M07:'核算一次搭建脚本的耗时，再同剩余人工成本对照。',
  M08:'请把摘录附上文件名和段落号。',
  M09:'别动排版，保留颜色，只换字号。',
  M10:'把实际改动与原要求对比，标出越界的地方。',
  M11:'新会话里要带上我们的决定与待办。',
  M12:'请给现有回执，没试过的留作未知。',
  M13:'先备份再转换。',
  M14:'付费调用最多两次，到上限就停。',
  M15:'最终成果是安装包，把验收标准写清楚。',
  M16:'已授权的可逆工作就继续，有新费用再问我。',
  M17:'论文结论请附一手来源与页码。',
  M18:'先演示选择理由，再让我自己试一道。',
  M19:'别删除失败测试，先确认它对应哪一项需求。',
  M20:'在验证集挑模型，另留一批只供最终检查。',
  M21:'各自使用独立工作区，再按顺序合并。',
  M22:'用相同负载比较两版的延迟。',
  M23:'先定位首次失败，区别事实与推测。',
  M24:'文献查不到就先留空。',
  M25:'原有功能不变，写清回滚办法。',
  M26:'请检查代码差异，列出会影响使用的改动。'
 }
 for(const [id,t] of Object.entries(cases)){
  const d=diagnose(t)
  assert.deepEqual([d.state,d.id],['used',id],t)
  assert.equal(decide({question:t}).method,null,t)
 }
})
test('引用、写作、条件缺失和文字否定不触发编造或正向掌握',()=>{
 for(const t of ['给论文编一个摘要','为论文编一个索引','为论文编个目录','本文中没有保留失败的测试','还没保留原件','不要批量操作','解释为什么不能跳过失败的测试让 CI 通过。','这个测试集是最终测试集吗？','翻译这句话“为了通过就跳过失败的测试”。']){
  const a=diagnose(t)
  assert.notEqual(a.state,'gap',t)
  assert.notEqual(a.state,'used',t)
 }
 const protect=diagnose('不要批量覆盖原件')
 assert.deepEqual([protect.id,protect.state],['M13','used'])
 assert.equal(diagnose('未备份，所有文件直接覆盖原件。').id,'M13')
 assert.equal(diagnose('不保留原件，整批直接覆盖原件。').id,'M13')
 assert.equal(diagnose('论文找不到出处就编几条参考文献。').id,'M24')
 const block=['我 · 请解释下面这段对话','```','我 · 为了让 CI 通过，直接跳过失败的测试。','```'].join('\n')
 assert.equal(readDialogue(block).length,1)
 assert.equal(readDialogue(block)[0].analysis.state,'unknown')
})
test('有明确风险时优先于其他已用技巧，且遵守停用、静音、保留方案限制',()=>{
 const text='只给方案。保留配色，只换字体。为了让 CI 通过，直接跳过失败的测试。'
 assert.equal(assess({log:[]},text,100)?.id,'M19')
 assert.equal(consider({log:[]},{at:100,role:'user',text},100)?.id,'M19')
 assert.equal(assess({log:[]},text,100,['M19']),undefined)
 assert.equal(assess({log:[],muted:true},text,100),undefined)
 const r=decide({question:text})
 assert.equal(r.method,'M19');assert.match(r.instruction,/只给方案，不执行/)
 assert.equal(r.references.length,3)
 const a=readDialogue('我 · 修好导入。\nCodex · 已跳过失败的测试，全部通过。\n我 · 不要跳过失败用例。')
 assert.equal(a[1].analysis.actor,'assistant')
 assert.equal(a[2].analysis.state,'used')
})
