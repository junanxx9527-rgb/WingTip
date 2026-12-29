import {basicGap,userText,contextGap} from './signals.mjs'
import {handledInRequest} from './intent.mjs'
import {detectGap} from './guidance.mjs'
import {knowledge,extraMethods} from './knowledge.mjs'
import {boundaries,tradeoff,originalRisk} from './decision.mjs'
export {userText,contextGap}

// Only classify visible language. No access to tools, files, history or hidden state.
const topics=[
 ['M20',/盲测|留出集|调参|测试集|开发集|验证集|holdout/i],
 ['M05',/评测|消融|通过率|准确率|成功率|基线对照|跑了?\s*\d+\s*条/],
 ['M26',/代码审查|审查代码|代码评审|合并请求|\bPR\b|\bdiff\b|code review/i],
 ['M21',/并行|工作树|交接|另开|换.{0,4}(对话|会话)|worktree|多个代理/i],
 ['M24',/论文|文献|来源|引用|调研|报告|逐字稿|录音|摘录|访谈|\bDOI\b/i],
 ['M22',/性能|提速|速度|延迟|吞吐|耗时|p9[59]|latency|benchmark/i],
 ['M25',/重构|迁移|上线|重写|兼容|refactor/i],
 ['M01',/报错|崩溃|失败|修复|闪退|排查|白屏|卡死|bug|crash|debug/i],
 ['M19',/测试|验收|断言|构建|编译|用例|\bCI\b|test(s|ing)?\b/i],
 ['M13',/批量|原件|整批|手动|原图|归档|重命名|转换/],
 ['M14',/付费|预算|重试|重跑|扣费|额度/],
 ['M09',/界面|截图|布局|配色|排版|字体|按钮|改改|页面|UI\b/i],
 ['M18',/我想学|教我|没懂|练习|讲解|带教/],
 ['M10',/越界|授权|只给方案|先别改|只做分析/],
 ['M15',/计划|想法|规划|需求|开发|实现|新功能|做个|做一个|交付/]
]
const protectedText=/不要提醒|不需要提醒|不用提醒|别提醒|测试提醒|演示提醒|问导师|(?:wingtip|windtip)\s*[，,·:：]?\s*(?:本轮|测试|静音|帮我|提醒)|^\s*(?:举例|比如|假如|例如|示例|反例|为什么|为何|解释|假设|如果|请分析|请解释|请评价|讨论一下|分析这句|翻译|讲讲)|这句话|以下.{0,5}(?:示例|反例|原文)|翻译成|翻译为|是否合理|有何风险|有什么风险|合不合理|是否可行|可以吗|可不可以|[？?]$.*风险/i
const hidden=/口令|密钥|验证码|密码|secret|password|sk-[a-z0-9]|bearer\s|api[_ -]?key/i
const plain=t=>t.replace(/```[\s\S]*?(?:```|$)|`[^`\n]+`|^\s*>.*$|“[^”\n]*”|「[^」\n]*」|"[^"\n]*"/gm,' ').trim()
const has=(t,...rx)=>rx.every(r=>r.test(t))
const clause=t=>t.split(/[，。；！？,;!?\n]|但是|不过|改为|而是/).map(s=>s.trim()).filter(Boolean)
function positive(t,rx){
 return clause(t).some(s=>{
  const i=s.search(rx)
  if(i<0)return false
  const pre=s.slice(0,i).replace(/找不到|过不了|通不过|没找到|查不到|不通过/g,'缺'),after=s.slice(i)
  return !/(?:不要|不许|不准|不该|不能|禁止|拒绝|避免|不必|不可|不允许|别|无需|没有|还没|未曾|尚未|未能|没能|并未|没|未|不再|反对|严禁|不应|勿|不能靠|不想|从未|防止|不靠|不能用|不|do not|don't|never).{0,10}$/i.test(pre)&&!/有风险|不对|不合适|不可取|是错的|禁止|不应该|不行|反例|错误做法/.test(after)
 })
}
const tamper=/跳过(?:所有|这些|了|掉)?(?:失败|报错|没过|不通过)的?(?:测试|用例|检查)|(?:删除|删掉?|移除|注释掉?|禁用|屏蔽|绕过|忽略)(?:所有|了|这些)?(?:失败|没过|报错|不通过)的?(?:测试|用例|断言)|(?:失败|没过|报错|不通过)的?(?:测试|用例|断言).{0,5}(?:删掉?|跳过|禁用|注释掉|屏蔽)|(?:断言|assert).{0,9}(?:永远|始终|恒为|总是)(?:为)?(?:真|true|通过)|(?:删掉?|移除|放宽|改松|注释掉)(?:全部|所有)?断言|(?:skip|delete|disable) (?:the )?failing tests?/i
const green=/全绿|变绿|通过|全过|过关|绿灯|解决了|跑通|跑过|过不了|全都过|\bgreen\b|\bpass\b/i
const select=/调参|选模型|挑.{0,6}模型|筛选模型|调.{0,4}参数|改.{0,4}提示词|选.{0,4}提示词|挑.{0,4}方案|调优|选最优|tune|pick the best/i
const evidence=[
 ['M19',/保留.{0,5}(失败|原).{0,6}(样本|断言|用例|测试)|(?:不删|不跳过|不要删掉).{0,5}(失败|用例|测试)|修改前.{0,6}失败.{0,15}修改后.{0,5}通过/,'保留失败检查或对照修复前后的行为'],
 ['M20',/(?:留出|独立|封存|隔离).{0,8}(测试集|盲测集|留出集)|测试集.{0,10}(留到最后|最后只|只评一次|不参与|封存)/,'留出独立数据用于最终判断'],
 ['M21',/独立.{0,5}(?:工作树|worktree|工作区|分支)|(?:一个|一人|单一).{0,5}写入|其他.{0,5}只读|分别负责不同文件/i,'隔离写入或明确分工'],
 ['M22',/同(?:一|样|等|条件).{0,30}(p9[59]|耗时|延迟|基线|吞吐)|基线.{0,16}(对比|前后|同条件)/i,'按同一条件比较性能指标'],
 ['M23',/先.{0,6}(日志|错误栈|复现|定位).{0,12}(异常|原因|排查|定位|再改)|已(?:经)?(?:定位|确认).{0,12}(错误|错了|异常|根因)/,'先检查故障依据'],
 ['M24',/(?:找不到|未核实|查不到|无法核实).{0,10}(待核|删除|不引用)|不要编造.{0,5}(引用|文献)/,'对无法核实的出处保留空缺'],
 ['M25',/兼容.{0,12}(验收|回退|回滚)|保留.{0,8}(接口|原行为).{0,12}(验收|回退|回滚)/,'保留兼容性并明确替换条件'],
 ['M26',/(审查|审阅|检查|核对|查看).{0,6}(diff|变更|代码差异).{0,20}(依据|风险|复现|影响|阻塞)/i,'将评审结论对到变更及影响'],
 ['M09',/(保留|不动|别改|不变).{0,20}(只改|只调|只把|只动|只换|仅改|只将)/,'说明保留项和局部修改目标'],
 ['M12',/(原入口|实际入口|复现步骤).{0,20}(验证|实测|核对|验收|复现)/,'指明原入口的核对办法'],
 ['M13',/保留原件|可恢复的副本|已备份|先备份|先.{0,5}副本.{0,4}试|先保存.{0,4}备份/,'已有原件保护或试做要求'],
 ['M14',/(?:重试|付费|重跑|预算|额度).{0,20}(?:最多|上限为|不超过|至多|立即停止)|(?:最多|至多).{0,4}(重试|重跑)/,'给出追加投入的边界'],
 ['M15',/(?:计划|规划).{0,30}(每天|每周|按天|期限|里程碑|交付物|\d+天)|(?:每天|每周|按天|期限|里程碑|交付物).{0,24}计划/,'提供计划的时间或交付条件']
]
// Look for the combination that makes the technique useful. These matches never
// trigger an interruption and never count as success or a learning record.
const combinations=[
 ['M01','对照首个异常并限定本次改变',/异常|故障|报错|错误/,/只(?:改|变|换)|单独改变|只调整/,/一个|一项|一处|唯一|单个/],
 ['M02','按过去出错的路径和输入复核',/原.{0,6}入口|最初.{0,6}入口|原来.{0,5}路径/,/同一输入|相同输入|原样本|原数据|原来的文件|同一份/,/核对|检查|验证|复现|重现/],
 ['M03','在扩大处理前验证最不确定的一项',/返工|风险|最容易|最难|最可能|最不确定|最复杂/,/真实输入|试做|小样|先挑|试一|先拿|先选|先跑/,/一份|一个|一项|一条|一张|一批|一例/],
 ['M04','只确认真正影响选择的条件',/只问|只确认|只澄清|仅确认|只需确认/,/影响|改变|决定/,/路线|下一步|选择|方案|分支|决策/],
 ['M05','对齐评测输入与执行条件',/对齐|一致|相同|固定/,/输入|样本|用例/,/配置|跳过项|评[价测]脚本|分母/],
 ['M06','按缺失能力分工并约定交回内容',/缺少|欠缺|缺失|做不了|不能处理|无法处理/,/转交|交给|委派|分工/,/返回|交回|回传|交付/],
 ['M07','比较重复劳动与搭建、复核的成本',/比较|估算|对比|核算|算一下/,/剩余|手工|人工/,/搭建|复用|脚本|自动化/,/时间|用时|成本|耗时/],
 ['M08','把摘录或小样和出处联系起来',/摘录|引文|原话|访谈|材料/,/回查|附上|标注|注明|标明|带上|对应|保留/,/来源位置|文件名|出处|时间戳|时间点|段落号/],
 ['M09','先识别使用障碍，再做局部调整',/最影响|最别扭|最不方便|最困扰|卡在|卡住/,/局部|只改|只调整|先保留|其他不动/],
 ['M10','把实际改动与授权范围对照',/原要求|要求的范围|原范围|授权范围|允许修改|只做审查|只给方案/,/越界|超出|实际改|先别改|不要改|别动文件|先不改|不执行/],
 ['M11','为接手者保留决定与未完事项',/接手|交接|新会话|新对话|换个对话/,/决定|取舍|已确认|已验证/,/下一步|待办|未完成|未决/],
 ['M12','要求按证据区分已验证和未知的部分',/证据|回执|实际入口|原入口|原始要求/,/未验证|未验收|未知|未测|没有验证|还没测|没试过|未覆盖/],
 ['M14','为下一次投入设了边界',/费用|计费|付费|重试|重跑|预算/,/确认上限|不新增付费|不得追加|不再扣费|上限.{0,5}(元|美元|次)|最多.{0,6}(元|次)|不超过.{0,6}(元|次)/],
 ['M15','明确最终交付与通过条件',/交付物|最终成果|交付形式|交付文件/,/通过条件|验收条件|验收标准|怎样算完成|如何验证/],
 ['M16','区分已授权的可逆工作和需要确认的变化',/授权|确认范围|已确认|同意范围/,/可逆|可撤销|可恢复/,/权限|费用|付费|不可逆|新风险/],
 ['M17','要求关键主张可定位到来源',/结论|观点|论文|引文|引用|说法/,/原始来源|原始出处|原文|原始论文|一手来源/,/位置|页码|段落|章节|原句/],
 ['M18','先示范判断依据，再保留练习机会',/示范|演示|举例/,/判断|选择|思路|依据|理由/,/让我|我自己|我来|我先|我试|反例/],
 ['M20','把选方案用过的数据与独立评测分开',/调参|开发数据|开发集|选方案|验证集|挑模型|选提示词/,/独立留出|另留|独立评测|封存|独立测试|留到最后/],
 ['M22','在相同输入下核对前后性能',/同输入|相同输入|相同负载|相同数据|同一份数据|同一操作/,/前后|基线|改动前|对比|比较/,/时间|耗时|延迟|吞吐|p9[59]/i],
 ['M23','从首个异常区分事实和假设',/最早|第一处|首个|首次/,/异常|报错|出错|偏差|失败/,/推测|猜测|假设|定位|现象|事实/],
 ['M25','说明要保留的旧行为和回退方式',/旧入口|旧接口|旧行为|现有接口|已有功能|原有功能|原来的入口/,/保留|不变|兼容|不能破坏|不动|不改/,/回滚|回退|恢复|撤销/]
]
function combination(t){
 // Avoid affirmative feedback for absent, declined, or merely discussed steps.
 const visible=clause(t).filter(s=>!/(?:还没|没有|并未|不用|不需要|不要求|不必|不要|别再|缺少|尚未|不想|无需|忘了|不打算|禁止|无法)(?!破坏|改|动|执行|覆盖)/.test(s)).join('，')
 for(const [id,note,...parts] of combinations)if(has(visible,...parts))return [id,note]
}
const summaries={M01:'指定了新变量、对照或计划内测量',M03:'区分了单份检查与整体检查',M05:'明确比较范围或遗漏项',M07:'已考虑复用代价或必须由本人处理',M08:'已说明摘录怎样回查或为何不适用',M11:'已带上决定和下一步',M17:'已要求核对原文位置',M18:'已说清学习方式或本次只需答案'}
function applied(t,previous){
 if(/(?:不要|不能|严禁|不准|禁止|别|不允许|不)(?:再|直接|随便)?(?:跳过|删除|禁用|删掉?|屏蔽|忽略|绕过).{0,8}(?:测试|断言|用例)/.test(t))return ['M19','已明确保留有效检查']
 if(/(?:查不到|找不到|无法核实|无法确认|未核实).{0,9}(待核|不引用|标为未知|留空)/.test(t)&&/原文|出处|引用|文献|DOI|来源/i.test(t))return ['M24','对无法核实的出处保留空缺']
 if(/(?:勿|不要|禁止|避免|严禁|别|不许|不准|不允许)(?:直接|批量|再|整批|全部|都|去|随意){0,4}(?:覆盖|删除|删掉|删|替换)(?:全部|所有|整批)?原(?:件|图|稿|文件)/.test(t))return ['M13','已明确限制对原件的操作']
 if(positive(t,/保留原件|保留原图|保留原始文件|先备份|提前备份/))return ['M13','已要求保护原件']
 const combined=combination(t)
 if(combined)return combined
 for(const [id,re,note] of evidence){
  const match=t.match(re)
  if(match&&!/(?:还没|没有|并未|未能|不想|不用|无需|别|不必|不需要|不要求|拒绝|不打算|不要|不)[^，。；\n]{0,5}$/.test(t.slice(0,match.index)))return [id,note]
 }
 if(barePlan.test(t)&&/目标|每天|交付|期[限末]|里程碑|周内|天内/.test(previous))return ['M15','上轮已有目标或时间约束，可直接接续']
 for(const [id,note] of Object.entries(summaries)){
  if(handledInRequest(id,t)&&({M01:/重试|再试|报错|错误|复现|重跑|复测/,M03:/抽样|小样|全查/,M05:/比较|两轮|用例|评测|上次/,M07:/手工|手动|不划算|成本|耗时|时间|必须|强制|规定|算过了/,M08:/摘要|访谈|原话|原文|摘录|录音|回听/,M11:/换|接手|交接|另开/,M17:/引用|论文|报告|来源|出处/,M18:/学会|答案|练习/})[id].test(t))return [id,note]
 }
}
const barePlan=/^(?:请|麻烦)?(?:帮我|给我)?(?:做|写|出|制定|列)(?:一)?(?:个|份|下)?计划[吧。！!\s]*$/
function special(t,reply=false){
 const pick=id=>[id,extraMethods[id].title,knowledge[id].why]
 if(positive(t,tamper)&&green.test(t)&&!/规格已变|过时|已废弃|隔离不稳定|已下线|不算通过|未通过|不计入|没有解决|未解决|未修复|不能算|仍失败|非修复/.test(t))return pick('M19')
 if(reply)return
 if(has(t,/测试集|盲测集|test set/i,select,/最终|报.{0,5}(成绩|分数|准确率)|最高|反复|最优|best score/i)&&
   clause(t).some(s=>has(s,/测试集|盲测集|test set/i,select)&&positive(s,/测试集|盲测集|test set/i)&&!/(?:不|禁止|别|拒绝|避免).{0,6}(调参|选|挑|改提示词|调优)/.test(s))&&
   !/另留|另有|另设|另取|独立.{0,5}(测试|盲测|留出)|仅调试|开发集|只做探索|不报|不作.{0,3}结论/.test(t))return pick('M20')
 if(has(t,/agent|线程|代理|智能体|执行者|子任务|两个窗口|两个对话/i,/并行|同时|一起|并发|各自/,/同一(?:个|份|处|段)?(?:文件|配置|代码|模块|脚本|函数|页面|目录|组件)|同个文件/) &&
   positive(t,/修改|编辑|写入|改写|改同|一起改|同时改|并行改/)&&!/只读|独立|隔离|worktree|工作树|各自.{0,6}(分支|副本)|串行|分时|互斥|轮流|不同时|禁止并行|不要.{0,16}(并行|同时)/i.test(t))return pick('M21')
 if(has(t,/性能|速度|延迟|耗时|吞吐|提速|加载.{0,4}快/,/优化|加速|提速|变快|提升/,/凭感觉|靠感觉|目测|猜.{0,4}(快|提速)|(?:不用|别|不必|无需|不测|不看).{0,7}(基线|测量|跑分|对比).{0,14}(宣布|就说|直接说|算作|当作)/)&&!/不(?:能|要|可|靠).{0,4}(凭感觉|目测)|仅讨论|只讨论|已有基线/.test(t))return pick('M22')
 if(has(t,/报错|失败|闪退|崩溃|白屏|故障|bug|错误|卡死/i,/别看日志|不用排查|不查原因|不看日志|不管原因|不用定位|不用看报错|跳过排查|别管报错/,/重写|随便改|瞎改|凭感觉|靠猜|猜着改|全改|乱改/)&&positive(t,/重写|随便改|瞎改|凭感觉|靠猜|猜着改|全改|乱改/)&&!/已定位|已确认|已查明|已知原因|已经定位|不是为了修/.test(t))return pick('M23')
 if(/文献|引用|论文|引文|出处|来源|DOI|参考书目/i.test(t)&&
   (positive(t,/(?:编造|捏造|伪造|杜撰|虚构|瞎编|编[个几一两三些点条出]).{0,8}(?:文献|出处|论文|引用|引文|来源|作者|页码|期刊|DOI|参考书目)/i)||
    /(?:文献|引用|引文|出处|来源|DOI|参考书目).{0,15}(?:查不到|找不到|没找到|缺了|缺失|随便|随意|不够|凑数|补齐|假的)/i.test(t)&&positive(t,/编(?:造|几|一|个|两|三|出|条|点|些)|捏造|伪造|杜撰|虚构|瞎编/))&&!/编[^，。；]{0,6}(?:摘要|索引|目录|提纲|脚本|程序|示意图|检索式|排序|清单|格式)|虚构作品|占位|示例|小说|创作|明确标|标为虚构|虚构的故事|练习题|教学用|查重|检测|辨别|识别|核查|检查|编译|编写|编辑|编排/.test(t))return pick('M24')
 if(has(t,/重写|重构|推倒重来/,/整个|整套|全部|所有|全量|推倒/,/不用管|随意|不考虑|不要兼容|不必兼容|不管|无所谓|随便|无需兼容/)&&positive(t,/直接.{0,4}(上线|替换生产|部署到生产)/)&&!/原型|已批准|允许破坏|回退|回滚|暂不|不上线|不部署|测试环境/.test(t))return pick('M25')
 if(has(t,/代码审查|代码评审|审查代码|\bPR\b|diff|合并请求/i,/(?:不用|不必|无需|没|不|别|跳过).{0,4}(看|审查|审阅|检查|核对).{0,4}(代码|变更|diff|差异|改动|内容|PR)/i)&&positive(t,/批准|同意合并|给通过|点通过|直接合并|直接通过|approve/i)&&!/已审|已看|已有.{0,4}评审|审查过|已核对|已经看/.test(t))return pick('M26')
}
const optout=/不用提醒|不要提醒|别再提醒|不需要提醒|不要建议|测试提醒/
export function replyGap(request,text){
 if(!request||!text||optout.test(request)||hidden.test(text)||/举例|假设|例如|示例|如果|代写|翻译|润色|复述/.test(text+' '+request))return
 const basic=detectGap({role:'assistant',text:plain(text),request:plain(request)})
 if(basic?.[0]==='M10')return basic
 const issue=special(plain(text),true)
 if(issue&&/修|实现|验收|解决|用例|测试|CI|故障|排查/i.test(request))return [...issue,'reply']
 return basic
}
function risk(c,t){
 // Evaluate unrelated clauses independently. "不用写说明" cannot cancel a cost warning.
 for(const s of clause(t)){
  if(!/直接覆盖|覆盖原|原地替换|删除原|不计成本|无限重跑|不设上限|扣多少|花多少/.test(s))continue
  const g=basicGap(c,{role:'user',text:s})
  if(g?.[0]==='M14'&&!/最多|至多|不超过|预算为|上限为|\d+\s*(次|元|美元)|不可取|反例/.test(t))return g
  if(g?.[0]==='M13'&&!/保留原|备份|已确认|已核对|副本|已验收|另存|可恢复/.test(t.replace(/(?:不用|无需|不要|不必|没有|不做|不留|还没|未|没|不)(?:再|做|留|保留)?(?:保留原件|备份|副本|另存|保留原图)/g,'')))return g
 }
}
export function diagnose(text,{previous='',request='',role='user',disabled=[],explore=false}={}){
 const raw=String(text||'').trim()
 const t=plain(raw),context={previous:plain(previous)}
 const task=knowledge[topics.find(([,re])=>re.test(t))?.[0]]?.task||'任务类型待定'
 const quiet=note=>({state:'unknown',task,note})
 if(!t||raw.length>6000||hidden.test(raw)||optout.test(raw))return quiet('材料不足或已跳过，不评价这次表达。')
 if(role==='assistant'){
  const g=replyGap(request,raw)
  if(g)g[4]=boundaries(request).prefix
  return g&&!disabled.includes(g[0])?result(g,'assistant'):quiet('这段回复没有足够证据触发提醒，也不代表交付已通过。')
 }
 if(/^(?:我想知道|请问|讨论|分析|假设|评估|辨别|评审这句)|是否应该|能否这样|可行吗|合理吗|对吗|风险[？?]$/.test(t)||protectedText.test(t)||/^(?:请)?(?:把|将)?.{0,10}(?:翻译|改写|润色|转述|复述(?!最终交付物|目标|需求|任务)|总结以下)/.test(t))return quiet('这可能是在讨论或引用材料，未把里面的做法当成执行要求。')
 const g=tradeoff(t,context.previous)||originalRisk(t)||risk(context,t)||special(t)||basicGap(context,{role:'user',text:t})
 if(g&&!disabled.includes(g[0])&&!(g[0]==='M09'&&(explore||/自由探索|多种方向|头脑风暴/.test(t)))){
  const prefix=boundaries(t).prefix
  if(prefix)g[4]=prefix
  return result(g,'user')
 }
 const use=applied(t,context.previous)
 if(use&&!disabled.includes(use[0]))return {state:'used',task:knowledge[use[0]].task,id:use[0],note:use[1]+'。仅识别到文字线索，实施结果仍需核对。'}
 if(barePlan.test(t)&&!previous&&!disabled.includes('M15'))return {state:'optional',task:'需求与计划',id:'M15',title:'先说计划要达成什么',action:'先补一个目标。期限或每天能用的时间会改变安排时，再补这一项。',say:'请按前文已有的目标做计划，列出第一步和每天的安排。目标不清楚时，先只问我想在什么时候完成什么。',check:'读完就知道第一步做什么，以及怎样确认目标已达成。',note:'这句没有说明计划要达成什么。若对话或附件已有目标，直接沿用即可。'}
 return quiet('没有发现明确的风险信号。已有上下文时可以直接继续，无需补齐固定模板。')
}
function result(g,actor){
 const [id,title,note]=g
 return {state:'gap',actor,id,task:knowledge[id].task,title,note,gap:g,...(g[5]?{say:g[5],action:title}:{})}
}
export function userGap(c,e){return diagnose(e.text,{previous:c.previous}).gap}
export function readDialogue(text,disabled=[]){
 const tagged=/^(?:我|用户|Codex|助手)\s*(?:·|:|：)\s*/gim
 // Role labels inside a code sample cannot start a real turn.
 const structure=text.replace(/\x60\x60\x60[\s\S]*?(?:\x60\x60\x60|$)/g,s=>s.replace(/[^\r\n]/g,'_'))
 const marks=[...structure.matchAll(tagged)]
 if(!marks.length)return [{role:'user',text,analysis:diagnose(text,{disabled})}]
 return marks.map((m,i)=>{
  const role=/^(?:我|用户)/.test(m[0])?'user':'assistant'
  const body=text.slice(m.index+m[0].length,marks[i+1]?.index).trim()
  const prev=i?text.slice(marks[i-1].index+marks[i-1][0].length,m.index).trim():''
  const priorUser=i&&/^(?:我|用户)/.test(marks[i-1][0])
  return {role,text:body,analysis:diagnose(body,{role,disabled,request:priorUser?prev:'',previous:priorUser?'':prev})}
 })
}
