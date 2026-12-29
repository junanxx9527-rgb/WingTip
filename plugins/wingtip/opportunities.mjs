// Curated improvements for workflows that may already succeed.
// Tuple: cue, title, baseline, worked example, empirical check, reason to skip, next topic.
export const upgrades={
 M08:[/访谈|时间戳|摘录|转写|录音|原话|回听/,'把摘录做成双向索引','手动在报告和原材料之间来回找。','给每条引文一个编号。报告里的 Q03 指回文件和原句，原句旁也列出引用它的结论。更正一处原话时，顺着编号就能列出受影响的段落。','先取一条被多处引用的材料，从报告回到原文，再从原文找回所有引用处。','一次性引用且来源已经明确时，直接附原文位置即可。','M17'],
 M17:[/引用|文献|综述|出处|论文|研究现状/,'给重要结论做一次反向检索','按文章逐篇摘抄，容易漏掉相反结果。','把最重要的结论写成一句可证伪的话。列出一个可能不成立的人群或环境，按它查相反结果，把正反研究的对象、对照、指标排在同一行。','先选一条结论。若对照不同，就缩小结论范围，并保存两处原文位置。','仅润色现有材料或未获准检索时，只标出待核条件。','M05'],
 M05:[/评测|消融|验证集|通过率|只跑|成功率|比较|对照|准确率/,'把总分改成逐项变化表','只比较两次总分，退步项可能被改善项抵消。','按同一编号连接两轮结果，分成持续通过、修复、新增失败、持续失败。旧题缺失与新题加入单列，保留原始分母。','从新增失败里取一例，按原条件回查。若条件变了，先解释差异，停止归因。','只有总数时先找原始清单，不能用总数推断逐项变化。','M06'],
 M03:[/批量|全量|小样|抽样|全书|交叉引用|整批/,'按错误类型选样，给全局关系单独设检查','随机挑一份看上去正常的样本。','把风险分为单份内容损坏、极端格式和跨文件断链。前两类各选一份最容易失败的输入，第三类对所有编号做关联核对。','在一个副本上故意指出一条已知异常，看检查能否找到。漏掉就先改检查方法。','数据量很小且全量核对更快时，直接全查。','M07'],
 M07:[/逐个|每次|手工|手动|每天|重复|一条条|自动化|脚本|批处理|逐条/,'让工具处理常规项，人只看例外','每份都重做同一套检查。','先定义一条确定规则。把输入分成可直接处理、缺字段、规则冲突三组。保留原件，产出处理清单和例外表，先让人复核例外和一份正常样本。','拿一份正常、一份有误的材料试做。把漏判、搭建和复核时间一起计入。','错误代价高、处理量很小或个别判断占大多数时，保留人工复核。','M03'],
 M02:[/修复|软件|入口|桌面|闪退|崩溃|构建|回归|启动/,'把这次故障留作回归用例','这次修完，下次又从头描述如何复现。','记录实际入口、最小输入、版本、预期和可观察结果。保留一份脱敏失败样本，后续同类改动先用它核对。','已有旧版失败和新版通过的同条件回执时直接复用。两者都能通过就要重新检查样本。','禁止新增测试时只整理已有回执。不要为了复现恢复破坏性现场。','M01'],
 M01:[/调试|报错|失败|重试|重跑|排查|卡住/,'让两个解释预测不同结果','连续改几个变量，再猜是哪一个生效。','写出两条互相竞争的解释，例如配置路径错误、配置内容无效。先看实际加载路径，预测两种情况下会分别观察到什么。','优先选择一次就能排除一条解释的观察。若两种预测相同，换一个观察点。','按计划测量自然波动时不要中途换条件。','M05'],
 M09:[/界面|流程|风格|配色|视觉|设计稿|布局|按钮|原型/,'用同一个用户任务比较两套方案','每轮都看整页是否顺眼，难以定位分歧。','给两版相同内容，隐藏方案标签。分别从首次进入走到完成一次操作，标出第一处犹豫、回退和结束信号。只改产生差异的节点。','把一个首次使用者会遇到的问题写成可观察动作。两版都顺利时，再按视觉偏好选。','如果只改已确认的颜色或文案，直接改更省力。','M15'],
 M06:[/多.*agent|独立|分工|复核|盲评|并行|评审/i,'先独立写预期，再揭示实现','把第一位执行者的结论交给第二位复述。','把原始需求和一份输入交给审查者，暂时隐藏实现与已有回答。先写预期和边界，再比对实际交付，记录有分歧的原始条款。','看是否找出第一份结果遗漏的约束。两份答案相同也不能代替实际验收。','确定性规则可直接检查时，不增加第二位执行者。','M02'],
 M11:[/交接|接手|上下文|新会话|换窗口|新对话/,'用接手者的第一步检查交接是否完整','把整段对话附上，接手者重新找决定。','只交付当前目标、取消项、有效证据和待办，让接手者复述第一步及停止条件。对照原决定，只补会改变这一步的信息。','检查接手者是否能从路径找到正确版本，能否避免复做已验收内容。','短会话里下一步已经清楚时，不额外整理。','M07'],
 M18:[/教我|学习|复习|作业|教学|学习效果|掌握|练习|错题/,'用一道条件反转的题找出理解边界','拿着讲解重复同一道题。','保留题目的表面形式，只改变一个会影响选择的条件。先独立写出做法和理由，再揭示差异。隔一段时间换领域再做一次。','如果原题做对、反例仍照搬，就回看改变决定的条件。','只想拿到眼前答案时直接讲，不强制出题。','M05'],
 M15:[/做一个|需求|开发|交付|项目|报告|规划|功能|创作|提示词|视频/,'先写一条能推翻方案的验收任务','先列完整功能，做到最后才体验关键流程。','选一个具体的人和一份真实输入。写下他从哪里开始、做到哪步算成功、什么结果会让你放弃方案。先拿最难的一步做小范围验证。','如果两条候选路线都能通过，换一个能区分它们的输入再决定。','只做明确的小修改时不用另外设计验收任务。','M03']
}
import {currentPractice} from './learning.mjs'

// A topic's basic exercise and its specific extension are different actions.
// Preferences steer suggestions, never count as a successful task.
export const supportNames={cue:'一句提醒',direction:'指出方向',demo:'完整示范',unknown:'帮助程度不详'}
export function profile(id,logs=[],advanced=true){
 const rows=logs.filter(x=>x.topic===id&&!!x.advanced===advanced&&['work','discovery'].includes(x.type))
 const last=rows.at(-1),work=rows.findLast(x=>x.type==='work')
 const familiar=rows.findLast(x=>x.type==='discovery')?.familiarity
 let mode='show',why='还不知道你是否用过这招。先试一处，再决定是否值得。'
 if(last?.type==='discovery'){
  if(familiar==='known'){mode='quiet';why='你说已在用，暂停推荐这项进阶做法。这不代表已验证掌握。'}
  if(familiar==='new')why='你说以前没试过，先看一个小例子。'
  if(familiar==='restore')why='你选择重新推荐，先看这次是否适用。'
 }else if(work){
  if(work.outcome==='miss'){mode='repair';why='上次未达标。先检查卡在哪里，必要时再看示范。'}
  else if(work.outcome!=='pass'||!work.proof?.trim())why='上次没有完成核对，暂不推断能力。'
  else if(work.actor==='self'){mode='quiet';why='你报告曾在帮助前自己提出并核对达标。减少重复讲解，换情境能否独立使用仍待验证。'}
  else if(work.actor==='help'){
   mode=({demo:'direction',direction:'cue',cue:'try'})[work.help]||'show'
   why='上次在帮助后达标（'+supportNames[work.help||'unknown']+'）。'+({direction:'这次先给方向，关键一步由你选。',cue:'这次先给一句提示。',try:'这次先自己判断，需要时再展开。',show:'还不知道需要多少帮助。'})[mode]
  }else why='上次交付达标，尚无你独立选用这招的依据。'
 }
 return {mode,why,familiarity:familiar||'unknown'}
}

// The user can reveal the worked example at any point. These prompts never
// contain stored proof or a quotation from an earlier project.
export const actions={
 M08:['同一处材料会影响报告里的哪些地方？','选一句被引用两次的原话，先从原话往回找。','若原话更正，你会怎样找全要改的段落？',/双向索引|反向索引|反查所有引用/],
 M17:['什么证据会推翻你最想写进综述的结论？','先挑一句结论，换一个适用人群或对照条件。','你会怎样判断这条结论可以推广到哪里？',/反向检索|反证矩阵|已.{0,5}查找反例/],
 M05:['总分上升时，哪些旧题可能反而错了？','先固定共同编号，选一题看两轮状态。','你会用什么材料判断这次有没有退步？',/已.{0,6}(逐项对齐|列出新增失败)|四格变化表/],
 M03:['如果只查一份，什么问题会漏掉？','先把单份损坏和跨文件断链分开。','这批材料应抽查还是全查，依据是什么？',/已按错误类型|已.{0,5}全量核对关联/],
 M07:['哪一步每次判断都相同？','先拿一份常规项和一份例外，写下分界。','还剩这些工作，你会把哪部分交给工具？',/已.{0,6}(分流|只看例外|自动化)|已有例外表/],
 M02:['这次修好后，下次怎么一眼识别复发？','保留最小输入和原入口可观察的差异。','用哪条已有证据才能识别同一故障再现？',/已.{0,8}(回归用例|回归样本)/],
 M01:['什么现象能让两个解释只剩一个？','先让两个原因对同一观察做不同预测。','如果只能再观察一次，你会看什么？',/已.{0,5}写出.{0,5}预测/],
 M09:['两版在哪一步第一次让人犹豫？','固定一件用户要办成的事，只换路径。','怎样比较两版，才能排除个人审美影响？',/已.{0,6}(同一任务|同一操作|盲测)/],
 M06:['第二个人在看到答案前，会期待什么结果？','只给原始要求和输入，暂时隐藏第一份结论。','怎样避免复核者被第一份答案带偏？',/已经?盲评|已独立写出预期/],
 M11:['接手的人会先做什么？','只让接手者说出第一步和停止条件。','怎么知道这次交接没有漏掉关键决定？',/已.{0,5}复述第一步/],
 M18:['换一个条件，原来的做法还成立吗？','保留题目外观，改变决定解法的一项条件。','没有章节名和方法提示时，你会怎么选？',/已.{0,5}(反例|条件反转|变式题)/],
 M15:['哪一次实际使用就足以否定这个方案？','选最不确定的一步，先约定失败现象。','做完整套功能前，先验证哪一件事？',/已有否决条件|已.{0,4}验收任务/]
}
export function support(id,mode){
 const a=actions[id]
 return a&&({direction:a[1],cue:a[0],try:a[2],repair:'上次没有达标。先对照这次的输入和限制，找出第一处差异。'})[mode]
}
// High-specificity task matches take priority over topic words. A weak
// match is useful for explicit exploration only, never for an interruption.
const fitRules={
 M08:[/访谈|录音|逐字稿|原话|摘录/,/章节|多处|引用|时间戳|报告/,'同一条材料可能需要回查，修改原话时尤其容易漏掉引用处。'],
 M17:[/论文|文献|综述|研究现状/,/逐篇|一篇篇|结论|对照|摘要|整理|汇总|比较/,'逐篇摘要很难看出研究结论在哪些条件下相互冲突。'],
 M05:[/两轮|两版|前后|新旧|两次|基线/,/通过率|准确率|评测|用例|成功率/,'两轮总分可能掩盖个别退步，逐项比较才能找出变化。'],
 M07:[/手工|手动|逐个|一条条|逐条|每次|每天|一份份|重复/,/复制|整理|核对|录入|汇总|导出|归档|提取|检查/,'重复处理同一类输入时，可以把时间集中在真正需要判断的例外上。'],
 M03:[/批量|整批|全书|多个文件|跨文件/,/引用|关联|格式|编号|断链|链接/,'单份抽查不能覆盖文件之间的对应关系。'],
 M09:[/两版|两个方案|两套|多版|两个版本/,/界面|原型|导航|布局|入口/,'两版都有可走的路径时，固定一个目标才能定位真正的操作差异。'],
 M02:[/修复|修好|解决/,/反复|再次|复发|又出现|老问题/,'同一故障可能复发，现场信息现在最完整。'],
 M01:[/报错|失败|卡住/,/重试|重跑|反复|原因|排查/,'再试一次之前，先找一个能排除某个原因的观察。'],
 M06:[/复核|评审|审查/,/多位|第二|独立|分工|并行|多人/,'复核者看到原结论后，可能沿用同一个假设。'],
 M11:[/交接|接手|换对话|新会话/,/进度|版本|决定|遗漏|上下文|重复/,'接手者选的第一步，比摘要长度更能暴露遗漏。'],
 M18:[/学会|复习|刷题|例题|讲解|练习/,/照着|换题|自己|都会|看懂|独立|题型/,'在题目已经指定方法时做对，还没检验能否独立选法。'],
 M15:[/开发|项目|产品|功能|系统/,/用户|验收|需求|能否|不确定|做不完|无从下手/,'最不确定的一步如果走不通，后续投入可能都要重做。']
}
export function contextFit(id,text){
 const [a,b,why]=fitRules[id]||[]
 if(!a?.test(text)||!b.test(text))return
 return {signal:[text.match(a)[0],text.match(b)[0]].join('、'),fit:why}
}
const bridges={
 M17:['选一条核心结论，把两篇论文的对象、对照、指标和原文位置写在同一行。','只把口径可比的材料交给综合写作。其余按冲突条件分组，不合并数字。','从综述任抽一句回到原文，再核对相反证据是否改变结论范围。'],
 M08:['先交一条引文、来源位置和引用它的段落编号。','按编号把其他摘录分给各章节，同一句只维护一个来源。','更正一条摘录并反查受影响段落，缺位置的结论单列。'],
 M05:['先拿两轮各一份明细，约定共同编号和缺失规则。','分开整理新增、缺失和共同项。缺编号就暂停归因，保留各自分母。','核对四类变化之和是否等于交集，再回查一条退步。'],
 M07:['先约定常规项的输入、输出和一个必须转人工的反例。','用两份材料走通分流。漏判时停在样本阶段，修正规则。','核对总量与例外清单，再把搭建和复核时间计入比较。'],
 M15:['选一个人、一份真实输入和一个能推翻方案的失败现象。','从入口到结果先串通最短路径。把后续功能按依赖排开，前提不成立的分支暂停。','沿原需求逐项核验交付，标明哪些路径仍只有样例。'],
 M11:['先列已确认目标、取消项和最后一份有效回执。','让接手者只复述第一步和停止条件，对不上时只补缺口。','对照原清单划掉已验收项，未决项各保留一位负责人和依据。']
}
export function organizing(text,id){
 if(!actions[id]||!/无从下手|不知.{0,4}先|组织不起来|做不完|太复杂|拆分|依赖关系|怎么串|怎么安排|忙不过来|多阶段/.test(text))return
 return bridges[id]||['先交一份最小结果。'+upgrades[id][4],'把这份结果当作下一步输入。列出依赖它的后续产物、接手人和验收依据，缺材料的支线先停下。','沿原要求反查每项产物。记录已验证、缺证据和未完成的部分，样本达标不能代替全量交付。']
}
export function ranked(text,logs=[],disabled=[],skip=[],includeKnown=false){
 logs=currentPractice(logs)
 if(/不要建议|不需要建议|不要扩展|不必拓展|只改.{0,6}(字体|颜色|文案|标题)/.test(text))return []
 return Object.entries(upgrades).flatMap(([id,[cue,title,old,how,check,limit,next]])=>{
  if(disabled.includes(id)||skip.includes(id))return []
  const fit=contextFit(id,text),signal=fit?.signal||text.match(cue)?.[0]
  const adjacent=!text.trim()&&logs.findLast(x=>!disabled.includes(x.topic)&&upgrades[x.topic]?.[6]===id&&x.type==='work'&&x.outcome==='pass')
  if(!signal&&!adjacent)return []
  const p=profile(id,logs)
  if(!includeKnown&&(p.mode==='quiet'||actions[id][3].test(text)))return []
  const same=logs.filter(x=>x.topic===id&&!x.advanced)
  const independent=same.some(x=>x.type==='work'&&x.actor==='self'&&x.outcome==='pass'&&x.proof)
  const delayed=new Set(same.filter(x=>x.delayed&&x.correct&&x.reasonCorrect&&!x.hint).map(x=>x.item)).size
  const why=p.why+(independent?' 基础做法有本人达标记录，进阶动作另看。':'')
  const priority=(fit?15:signal?6:1)+(signal&&id==='M08'?3:0)+(id==='M15'?-2:0)+(p.mode==='repair'?2:0)-(independent?(delayed===2?5:2):0)
  return [{id,title,signal,origin:adjacent?.topic,why,old,how,check,limit,next,priority,fit:fit?.fit,mode:p.mode,step:support(id,p.mode),plan:organizing(text,id)}]
 }).sort((a,b)=>b.priority-a.priority)
}

// Local trials only. Never load files, guess a missing status or silently
// merge two different source locations for the same quote.
export function trialPreview(id,text){
 const rows=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
 if(!rows.length)return '只在本页计算，不保存材料。'
 const byId=new Map(),problems=[]
 const states=new Map([['1','1'],['0','0'],['通过','1'],['失败','0'],['缺失','-'],['-','-']])
 for(const [i,line] of rows.entries()){
  if(id==='M05'){
   const [key,a,b,...extra]=line.split(/[\s,，]+/)
   if(!key||extra.length||!states.has(a)||!states.has(b)||byId.has(key)||states.get(a)+states.get(b)==='--'){problems.push(i+1);continue}
   byId.set(key,states.get(a)+states.get(b))
  }else if(id==='M08'){
   const [key,source,target,...extra]=line.split(/[|｜\t]/).map(x=>x.trim())
   if(!key||!source||!target||extra.length||byId.has(key)&&byId.get(key).source!==source){problems.push(i+1);continue}
   if(!byId.has(key))byId.set(key,{source,targets:new Set()})
   byId.get(key).targets.add(target)
  }else return ''
 }
 if(problems.length)return '先核对第 '+problems.slice(0,12).join('、')+' 行（按非空行计）。'+(id==='M05'?'每个编号只写一次，两轮不能都缺失。':'同一编号只能对应一个来源，每行填一处引用。')+'暂不汇总。'
 if(id==='M08'){
  const reverse=new Map()
  for(const [key,{targets}] of byId)for(const t of targets){
   if(!reverse.has(t))reverse.set(t,[])
   reverse.get(t).push(key)
  }
  return ['从原话找段落',...[...byId].map(([key,x])=>key+'（'+x.source+'） → '+[...x.targets].join('、')),'从段落找原话',...[...reverse].map(([t,keys])=>t+' → '+keys.join('、')),'仅列出你提供的关联，未检查遗漏。'].join('\n')
 }
 const groups=[['新增失败',['10']],['修复',['01']],['持续通过',['11']],['持续失败',['00']],['本轮缺失',['1-','0-']],['本轮新增',['-1','-0']]]
 const labels=groups.map(([name,codes])=>{
  const list=[...byId].filter(([,v])=>codes.includes(v)).map(([key])=>key)
  return name+' '+list.length+' 项'+(list.length?'（'+list.slice(0,12).join('、')+(list.length>12?'…':'')+'）':'')
 })
 return ['共同范围 '+[...byId.values()].filter(v=>!v.includes('-')).length+' 项。缺失和新增不计为修复或退步。',...labels,'请按相同配置核对变化项，未验证原因。'].join('\n')
}
