import {progress} from '../plugins/wingtip/learning.mjs'
import {profile,support} from '../plugins/wingtip/opportunities.mjs'
import {brief} from './brief.mjs'

// A demonstrated method may need a short cue in a new situation.
// Approval boundaries, destructive actions and evidence checks always stay explicit.
const cues={
 M01:'先别急着重跑。这一次，只改哪个条件？',
 M03:'这个错单看一份能发现吗？再决定要查多少。',
 M05:'先对齐两轮的用例编号，再比结果。',
 M09:'这次保留什么，只改哪里？',
 M11:'换对话前，带上最新决定、依据和下一步。',
 M17:'先把这条结论对到原文的具体位置。',
 M18:'留一个没揭晓的选择，试试自己怎么判断。'
}
export function adapt(card,logs){
 const base=card.model?card:brief(card)
 if(!logs?.length)return base
 // A basic quiz does not measure the extension. Only an independent result
 // for the same extension can suppress that specific recommendation.
 const same=logs.filter(x=>x.topic===card.id)
 if(card.advanced){
  const {mode}=profile(card.id,same)
  if(mode==='quiet')return null
  const step=support(card.id,mode)
  if(!step)return base
  if(mode==='repair')return {...base,reason:step+' '+base.reason}
  return {...base,cueOnly:true,tip:(card.model?'AI · ':'')+step,reason:'上次在帮助后达标。这次可以先自己选，想看完整示范可点「看做法」。',say:(card.prefix||'')+'请先等我判断，再核对我的选择。'+step,check:'先自己说明做法和适用条件，再对照实际结果。'}
 }
 const basic=same.filter(x=>!x.advanced)
 const p=progress(card.id,basic)
 const state=profile(card.id,basic,false)
 if(cues[card.id]&&['cue','try'].includes(state.mode)&&p.level!=='explain')return {...base,cueOnly:true,tip:(card.model?'AI · ':'')+cues[card.id]}
 const known=p.level!=='explain'&&(p.level==='compact'||p.last?.actor==='self'&&p.last.outcome==='pass')
 if(!known)return base
 if(['M07','M08'].includes(card.id))return null
 if(!cues[card.id])return base
 return {...base,cueOnly:true,tip:(card.model?'AI · ':'')+cues[card.id]}
}

// These textual signals describe the next user message, never task success or mastery.
const patterns={
 M04:[/优先|选用|选择|只按|目标是|就用|我选|只生成|先定/,/最早|人齐|人数|全员|原件|副本|净额|总额|成本|质量|依赖|方案|口径/],
 M19:[/保留|替代|恢复|核对/,/失败|测试|断言|需求/],
 M20:[/独立|留出|封存|另留/,/数据|样本|盲测|测试集/],
 M21:[/只读|独立|隔离|一个写入者/,/文件|工作树|工作区|worktree|写入/],
 M22:[/基线|改动前|同输入|同条件/,/耗时|延迟|性能|p95/],
 M23:[/定位|先查|最早|第一处/,/日志|原因|异常|报错/],
 M24:[/核实|待核|真实|不编/,/出处|原文|文献|引用|来源/],
 M25:[/兼容|回退|回滚|保留/,/入口|行为|接口|上线|替换/],
 M26:[/核对|审查|查看|检查/,/diff|变更|代码差异/i],
 upM02:[/回归|复现/,/用例|入口|样本|输入/],
 upM05:[/编号|逐项|用例|对齐/,/新增失败|退步|由对变错|修复项/],
 upM08:[/编号|双向|反向|索引/,/段落|引用|原话|受影响/],
 upM09:[/两版|两个方案|两套/,/同一个|同一项|相同|同一条/,/任务|操作|流程/],
 M01:[/只改|只变|一次只|单独|保持其他/,/条件|变量|参数|排除|假设|对照/],
 M03:[/抽样|小样|抽查|单份|单个/,/全查|全量|整体|跨文件|全局/],
 M05:[/用例|样本|编号|清单|测试项/,/交集|对齐|共同|相同范围|漏掉|缺失|没跑到/],
 M07:[/复用|批量|自动化|脚本|重复步骤/,/成本|耗时|多久|时间|值得|划算|剩余|例外/],
 M08:[/摘录|引文|原句|原话|访谈/,/时间戳|时间点|出处|段落|索引|文件名/],
 M09:[/保留|不动|不变|维持|别改/,/只改|只调|只动|仅改|只换|局部|只优化|只把|只放大|只缩小/],
 M10:[/原要求|原范围|授权范围|超出|越界/,/列出|核对|对照|暂停|先停/],
 M11:[/交接|接手|新对话|下一位/,/决定|已确认|已验证|已取消/,/下一步|待办|未决/],
 M12:[/原入口|实际入口|原来出问题|原来的入口|实际打开/,/验证|实测|看到|结果|回执/],
 M13:[/副本|保留原件|备份/,/试一份|先试|样本|一份|确认后/],
 M14:[/费用|付费|额度|重跑|重试|预算/,/上限|至多|最多|不超过|先停|不再付费|不付费/],
 M16:[/授权|同意|范围内/,/才问|再问|停下来|才停|先问|等我确认/],
 M17:[/原文|原始出处|原始论文/,/页码|段落|位置|章节|原句/],
 M18:[/让我|我先|我自己/,/先选|自己选|试一|先答|作答|回答后|判断完/]
}
export function signal(id,text){
 if(/举例|比如说|不用提醒|不要提醒|示例|测试提醒|^Wingtip/i.test(text))return false
 return patterns[id]?.every(rx=>rx.test(text))===true
}
export function totals(){return {cards:0,replies:0,signals:0}}
export function offered(c,card,counts,now){
 const id=card.advanced&&patterns['up'+card.id]?'up'+card.id:card.id
 if(!patterns[id])return
 counts.cards++
 c.follow={id,at:now,draft:!!card.draft}
}
export function observe(c,e,counts,now){
 const f=c.follow
 if(!f||e.role!=='user')return
 delete c.follow
 if(c.muted||now-f.at>180000||e.at<f.at||e.at>now+30000||/静音|恢复提醒|取消提醒|^Wingtip/i.test(e.text))return
 counts.replies++
 if(signal(f.id,e.text))counts.signals++
}
