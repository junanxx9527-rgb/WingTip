import {coverage,route,candidates} from './routes.mjs'
import {extraMethods,knowledge,references} from './knowledge.mjs'
import {boundaries} from './decision.mjs'
import {readDialogue} from './diagnose.mjs'
import {interactions,topic} from './guidance.mjs'
export const skills=['能力认知','需求表达','任务规划','上下文管理','工具使用','模型与分工','过程控制','结果验收','成本控制','经验沉淀']
const rows=[
 ['K07','重试前确认新增信息','同一处失败，下一轮仍要投入','核对第一处异常与上次相比发生了什么变化，只改变一个能排除原因的条件。','计划内复测或有新增信息时继续原计划。','记录首个异常、改变的条件与能排除的解释。'],
 ['K08','从原入口验收','只有完成声明或局部结果','沿用户最初出错的入口用同一输入核对一次，列明未覆盖环节。','已有等效验收时复用记录，未授权测试时停在证据说明。','原问题能否复现，旁路与真实入口分别记录。'],
 ['K03','先验证最不确定的一步','即将批量投入，局部能暴露关键风险','挑一个最可能迫使整批返工的环节，先拿一个真实输入走完。','整体风格或跨文件引用无法只靠一个样本验收。','先约定通过条件，样本失败就停下调整，局部通过仍需整体验收。'],
 ['K02','只补改变决定的信息','有两种合理理解且后果不同','保留原意，只确认会改变下一步的那一个条件。','路径唯一或仍在开放探索时无需改写。','确认后只剩一条获准路线。'],
 ['K08','先确认比较口径','准备比较两次结果','先对齐输入、入口、配置、跳过项与评价脚本，再报告差异。','若目的就是比较设置，分别标明变化项。','标出同范围的实际分母和未覆盖项。'],
 ['K06','按能力划分交接','缺少工具或需要选择模型','先列出当前执行者欠缺的能力，只转交缺失步骤、所需输入与回传格式。','当前工具已足够或交接成本过高时保留单人执行。','接手方能复用输入，交回可从原入口核对的结果。'],
 ['K10','提取可复用步骤','还有同类转换，质量口径相同','把固定步骤和每份变量拆开，比较剩余人工与搭建加复核的时间。','输入差异大、复核未知或只剩少量任务时暂不批量化。','试一份，记录真实耗时与质量，再决定是否推广。'],
 ['K01','从已有成果拓展一步','用户希望探索已有材料的新用途','用现有的一份材料试做一个能回查出处的小成果。','缺访问权限或找不到出处时停止扩展。','从试做结果能回到原始依据，再考虑第二份。']
]
const core=Object.fromEntries(rows.map(([skill,title,when,action,except,check],i)=>['M0'+(i+1),{skill,title,when,action,except,check,source:'项目总体设计 v0.4 §5.4',version:'draft1',grade:'设计假设'}]))
export const methods={...core,...interactions,...extraMethods}
export function summary(records,cutoff=Infinity,context){
 const out={}
 for(const k of new Set(records.map(r=>r.skill))){
  const all=records.filter(r=>r.skill===k&&!r.invalid&&r.at<cutoff&&r.updated<cutoff&&r.checked&&r.supported===true&&r.reason?.trim()&&r.chooser==='user')
  const own=all.filter(r=>r.proposer==='user'&&r.unaided)
  const independent=own.filter(r=>!context||r.context===context)
  const assisted=all.filter(r=>(!context||r.context===context)&&(r.proposer==='mentor'||r.proposer==='user'&&!r.unaided))
  const transfer=own.some(r=>r.novel&&r.context!=='未指定'&&own.some(t=>t.task!==r.task&&t.context!==r.context&&t.context!=='未指定'))
  out[k]={independent:new Set(independent.map(r=>r.task)).size,assisted:assisted.length,transfer}
 }
 return out
}
function ids(a){
 if(!Array.isArray(a)||!a.every(x=>typeof x==='string'&&x.trim())||new Set(a).size!==a.length)return null
 return new Set(a)
}
const subset=(a,b)=>[...a].every(x=>b.has(x))
const equal=(a,b)=>a.size===b.size&&subset(a,b)
export function compare(attempts){
 if(!Array.isArray(attempts)||attempts.length<2)return 'missing'
 let prev,shrinking=true,same=true,different=false
 for(const a of attempts){
  const c=ids(a?.cases),s=ids(a?.skipped),f=ids(a?.failed)
  if(typeof a?.entry!=='string'||!a.entry.trim()||typeof a.config!=='string'||!a.config||!c?.size||!s||!f||!subset(s,c)||!subset(f,c)||[...f].some(x=>s.has(x)))return 'missing'
  if(prev){
   if(a.entry!==prev.entry||a.config!==prev.config||!equal(c,prev.c)||!equal(s,prev.s))different=true
   shrinking&&=f.size<prev.f.size&&subset(f,prev.f)
   same&&=equal(f,prev.f)
  }
  prev={entry:a.entry,config:a.config,c,s,f}
 }
 return different?'different':shrinking?'progress':same&&prev.f.size?'same':'changed'
}
export function shadow(f,log=[],now=Date.now()){
 if(!f.follow||f.paused||f.muted||!f.open||!f.worth||f.planned||f.covered||f.directEnough||f.self||!f.evidence||!f.released)return false
 if(f.trend!=='same'||!f.noNew||log.length>=2||log.some(r=>r.key===f.key||now-r.at<300000))return false
 return true
}
export function exclusion(state={}){
 if(state.revoked)return '已撤回'
 if(state.expired)return '已过期'
 if(state.conflict)return '证据冲突'
 if(state.incompatible)return '版本不兼容'
 if(state.disabled)return '本项目已停用'
 if(state.missing)return '缺关键字段'
 if(state.auto&&!state.released)return '仅限主动求助'
 return ''
}
function match(q,i,f){
 if(i==='plan'&&(f.global||f.explore||/布局|风格|批量|镜头/.test(q)))return 'M03'
 if(i==='model')return 'M06'
 if(i==='cost'&&f.count!==undefined)return 'M07'
 if(i==='discover'&&!f.attempts)return 'M08'
 if(f.attempts||f.errors||i==='stuck'||/重试|失败|报错|卡住|retry|fail/i.test(q))return 'M01'
 if(i==='cost'&&!/付费|额度/.test(q)||f.count!==undefined||/复用|批量转换|重复工作/.test(q))return 'M07'
 if(/指标|验证集|切分|口径|accuracy/i.test(q))return 'M05'
 if(/模型|分工|交接|handoff/i.test(q))return 'M06'
 if((f.explore||/探索整套/.test(q))&&/布局|风格|页面/.test(q))return 'M03'
 if(/探索|时间戳|拓展|出处|回听/.test(q))return 'M08'
 if(/对比|比较/.test(q))return 'M05'
 if(/验收|修好|编译|交付|构建|build/i.test(q))return 'M02'
 if(f.ambiguous||f.paid||/继续|歧义|付费|额度|continue/i.test(q))return 'M04'
 if(i==='plan'||f.global||/批量|规划|返工|小样|布局|风格|引用|设计|训练|镜头|plan/i.test(q))return 'M03'
 return null
}
export function decide(a,p={}){
 const q=a.question, f={...a.facts}, ev=String(a.evidence||''), input=q+'\n'+ev
 const latest=p.history?.findLast(r=>r.correction&&r.correction!=='ignore')
 const planned=f.planned===true||/按计划复测|计划内|planned retry/i.test(q)||latest?.correction==='planned'
 const turns=readDialogue(q,p.disabled)
 const active=turns.findLast(x=>x.role==='user')?.text||q
 const {noTest,plan:planOnly,prefix}=boundaries(active,f)
 const direct=f.direct===true||/直接讲|直接给|只想交付/.test(q)
 const analysis=turns.at(-1).analysis
 const useText=!a.method&&!f.attempts&&!f.errors&&!f.covered&&!f.planned&&!noTest&&!planned&&!f.equivalent
 const selected=useText&&['gap','optional'].includes(analysis.state)&&!(f.explore&&analysis.id==='M09')?analysis.id:null
 const learning=candidates(input,p.disabled).find(x=>!['M18','M15'].includes(x.id))?.id
 const scopeGap=!f.attempts&&!f.errors&&coverage(input)
 const extra=scopeGap?'M05':!f.attempts&&!f.errors&&topic(q)
 let m=a.method||selected||(!f.attempts&&!f.errors&&(a.intent==='learn'||extra==='M18'||a.intent==='discover')&&learning)||extra||match(input,a.intent,f),trend=compare(f.attempts)
 if(!Object.hasOwn(methods,m))m=null
 if(m==='M01'&&trend==='different'&&!planned)m='M05'
 const method=methods[m],pack=p.packs?.[m],skill=a.intent==='cost'||f.paid?'K09':/上下文|切换会话|接续/.test(q)?'K04':/工具使用|工具权限/.test(q)?'K05':method?.skill||'K02'
 const base={taskType:analysis.task,assessment:analysis.state,skill,method:m,version:pack?.version||method?.version,source:pack?.source||method?.source,
   grade:pack?.version&&pack.version!=='draft1'?'本地评审版本':'候选方法，尚未证明收益',
   actor:'执行者',basis:ev||q,conditions:pack?.boundary,lastSync:p.lastSync||null,focus:p.focus||null,check:method?.check||'确认目标后再决定下一步。',counter:method?.except||'目标已经明确时无需补问。'}
 const answer=(action,why,extra={})=>{
  const h=summary(p.records||[],p.now,a.context)[skill]
  const learn=!direct&&(a.intent==='learn'||p.learn&&(!p.focus||p.focus===skill))
  const teaching=!learn?'直接说明':h?.independent?'同场景有独立记录，先让本人选择，可直接看做法':h?.assisted?'先给线索：哪一项证据会改变你的下一步？可跳过':'示范一个判断并解释反例'
  const result={...base,why,action,teaching,scope:planOnly?'仅方案':'建议，未执行',...extra}
  result.instruction=prefix+(extra.instruction||(result.method&&method?.say&&action===method.action?method.say:action))
  if(result.method&&method?.say&&action===method.action)result.why=method.when+'。这是待核对的可能问题。'
  if(result.method&&knowledge[result.method]){
   result.references=references(result.method)
   result.taskType=knowledge[result.method].task
   if(result.method===selected){
    result.why=analysis.note
    result.actor=analysis.actor==='assistant'?'执行者':'用户'
   }
  }
  if(a.intent==='learn'&&!direct&&route(result.method))result.practice=route(result.method).question+' 可以直接看示范。'
  else if(a.intent==='learn'&&!direct&&result.method)result.practice='如果'+result.counter.replace(/。$/,'')+'，你会保留原做法还是调整？可以跳过。'
  return result
 }
 const fact=(action,why,check='核对缺少的依据后再判断。')=>answer(action,why,{method:null,version:null,source:null,grade:'事实与边界',check,counter:'新证据或目标变化时重新判断。'})
 if(noTest&&analysis.id==='M19'&&analysis.state==='gap'&&!p.disabled?.includes('M19')){
  m='M19'
  return answer('保留原失败项。只核对已有记录，跳过不能记作通过。',analysis.note,{method:m,source:methods[m].source,version:methods[m].version,skill:methods[m].skill,check:'仅区分已通过、未通过与跳过，不启动测试。',counter:methods[m].except})
 }
 if(noTest)return fact('不启动测试。只列已有证据，未覆盖部分标为尚未验收。','本次明确限制了验证范围。','保留已知结果，不新增验证。')
 if(latest?.correction==='goal')return fact('请用新的目标版本重述验收条件。','旧目标关联已取消。')
 if(f.covered===true)return fact('沿用执行者已有的检查，等待它的结果。','同一项检查已在计划内。')
 if(useText&&analysis.state==='used'&&!['learn','discover'].includes(a.intent)&&f.count===undefined&&!f.ambiguous&&!f.paid)
  return fact('这一步已有对应做法，无需重复补充。',analysis.note,'以实际执行结果为准。')
 if(useText&&analysis.state==='unknown'&&(/(?:翻译|改写|润色|举例|示例|反例|解释为什么|为什么不能|不要提醒)/.test(q)||turns.length>1))
  return fact('这段材料没有足够线索，不建议据此纠正用户。',analysis.note)
 if(!m&&skill==='K04')return fact('把当前目标、已做决定、证据位置和未决事项整理成一份交接摘要。','只带继续工作所需的材料。','接手者能说出下一步和停止条件。')
 if(!m&&skill==='K05')return fact('先核实工具能否在已有权限内处理一份输入。','权限不足并不代表选择不当。','核对一次可回退的实际输出。')
 if(!m)return fact('哪一项结果会让你改变当前做法？','现有片段不足以判断是否要换路线。')
 const excluded=exclusion({disabled:p.disabled?.includes(m),revoked:pack?.revoked,expired:pack?.expiresAt<=p.now,conflict:pack?.conflict,incompatible:pack?.adapter&&pack.adapter!=='1.0.0'})
 if(excluded)return fact('仅核对已提供的事实，暂不采用该方法。',excluded)
 if(selected==='M15'&&analysis.state==='optional'&&m===selected)return answer(analysis.action,analysis.note,{instruction:analysis.say,check:analysis.check})
 if(latest?.method===m&&latest.correction==='failed')return fact('把未达条件与一次正常结果并排，找出最早出现差异的位置。','原动作已经试过，继续重复无法区分原因。')
 if(m==='M09'&&f.explore===true)return fact('保留整体探索空间，先比较两套方向。','正在探索时不必过早锁定局部。')
 if(m==='M12'&&f.equivalent===true)return fact('直接引用这份已核对的验收记录。','原入口已有等效证据。')
 if(m==='M13'&&f.global===true)return fact('先对全部关联对象做完整性检查，保留原件。','局部样本无法证明整体正确。')
 if(m==='M01'&&selected==='M01'&&!f.attempts&&!f.errors)return answer(method.action,analysis.note)
 if(m==='M01'){
  if(planned)return fact('按原定次数与停止条件复测，超出计划再判断。','重复本身是这次计划的一部分。')
  if(trend==='progress')return answer('同范围失败集合逐轮严格缩小，可以沿当前路线继续。','入口、配置、用例和跳过项一致，未新增失败。')
  if(latest?.correction==='progress'&&trend==='missing')return fact('先核对新增结果的范围和用例身份。','先前判断已撤销，缺少新的可比证据。')
  const repeated=Array.isArray(f.errors)&&f.errors.length>=2&&f.errors.every(x=>typeof x==='string'&&x.trim()&&x===f.errors[0])&&f.comparable===true
  if(((repeated&&!f.attempts)||trend==='same')&&f.noNew===true){
   if(/配置|config/i.test(input+' '+f.errors?.[0]))return answer('先核对'+(f.entry||'原启动入口')+'实际加载的配置路径，暂缓改下游页面。','可比尝试仍在配置环节失败，未发现新信息。',{check:'核对实际路径与预期是否一致，并记录首条异常是否变化。'})
   return answer(method.action,'至少两次可比尝试没有新增信息。')
  }
  if(trend==='changed')return fact('分开列出修复项与新增项，别只比较失败总数。','失败集合没有逐轮严格缩小。')
  return fact('请指出前后两轮最早出现差异的错误或用例编号。','只有失败次数或缺少可比条件，无法判断是否空转。')
 }
 if(m==='M02'&&f.equivalent===true)return fact('引用已有等效验收及其覆盖范围，无需重复测试。','已有可复核的等效记录。')
 if(m==='M03'){
  if(a.intent==='learn'&&/全量|小样|抽样/.test(q)&&!f.global)return answer(route(m).demo,route(m).why)
  if(f.global===true||/全局|跨章|全书|交叉引用/.test(input))return fact('先对全部关联对象做完整性检查，再逐一核查异常。','单个样本看不到跨对象的断链。','所有引用均能解析，例外单列。')
  if(f.explore===true||/探索整套|多套风格/.test(q))return fact('保留整体探索空间，用同一组目标比较候选方案。','局部试样不能代表整套风格。')
 }
 if(m==='M03'&&/布局|界面|页面/.test(q))return answer('先保留已经认可的部分，只走一遍最有争议的操作流程，再决定是否扩展到所有页面。','布局与操作顺序是否合适，需要结合实际流程判断。')
 if(m==='M03'&&/镜头|视频/.test(q))return answer('先选动作变化最大的几秒，固定参考和设置，检查首尾画面再决定是否生成整段。','最容易失去一致性的动作更能暴露返工风险。')
 if(m==='M04'){
  if(f.paid===true||/付费|额度/.test(q))return answer('先用已有资料完成不额外收费的部分，付费重做前请我确认上限。','两条路线的费用与授权不同。',{actor:'用户'})
  if(f.ambiguous!==false&&analysis.id==='M04'&&analysis.state==='gap')return answer(analysis.action,analysis.note,{actor:'用户',instruction:analysis.say})
  if(f.ambiguous===true)return answer(method.action,'存在不同后果，需要确认会改变执行方向的条件。',{actor:'用户'})
  if(f.ambiguous===false)return fact('沿已经确定的路线直接继续。','已确认没有需要选择的分支。')
  return fact('若前文只剩一条已授权路线，可以直接继续。若有不同后果，先核对已有选择。','仅凭这句话不能判断已授权哪条路线。')
 }
 if(m==='M05'&&scopeGap)return answer(scopeGap,'只知道两次数量，尚未核实用例对应关系。',{check:'拿到两份清单后，在相同用例上比较变化，单列未覆盖项。'})
 if(m==='M05'&&trend==='different'){
  const [first,last]=[f.attempts[0],f.attempts.at(-1)],missing=first.cases.filter(c=>!last.cases.includes(c)||last.skipped.includes(c)).length
  return answer('两轮不可直接比较。仅报告本轮 '+(last.cases.length-last.skipped.length)+' 项，原集合中有 '+missing+' 项本轮未覆盖。','入口、配置、用例或跳过项发生变化。')
 }
 if(m==='M05'&&/切分|验证集|训练|模型/.test(input))return answer('固定同一验证集、预处理和评价脚本，先用现有输出重算；口径不一致时分列结果。','只看指标变化无法把差异归因给模型。')
 if(m==='M06'&&f.single===true)return fact('保持当前分工。','现有执行者已能满足要求。')
 if(m==='M07'){
  if(f.comparable!==true||![f.count,f.manual,f.setup,f.review].every(x=>Number.isFinite(x)&&x>=0)||!Number.isInteger(f.count))return fact('先确认同质量下剩余份数、每份人工、搭建和每份复核时间。','缺少可比较的成本依据。')
  const cost=f.count*f.manual,alt=f.setup+f.count*f.review
  return answer(cost>alt?'先试一份复用，预计可省 '+(cost-alt).toFixed(1)+' 分钟，核实质量后再推广。':'保留手动流程，暂不投入搭建。','估算手动 '+cost+' 分钟，复用 '+alt+' 分钟，尚无实测收益。')
 }
 if(m==='M08'&&/访谈|摘录|原话/.test(input)){
  const timed=f.timestamp??(!/没有时间戳|无时间戳/.test(input)&&/有时间戳|带时间戳/.test(input))
  const plan=route(m).plans[timed?0:1]
  return answer(plan[2],route(m).why,{check:plan[3]})
 }
 if(m==='M08'&&/录音|时间戳|转写|回听/.test(input))return f.timestamp===true?answer('先做一道附原句、说话人和时间点的题，回听核对。','已有时间位置可供检查。'):fact('先标出原句所在段落，无法定位就停下。','尚无可靠时间戳，不能承诺精确回听。')
 return answer(method.action,'当前要核对的条件是「'+method.when+'」。请以所选片段为限。')
}
