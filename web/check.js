import {knowledge,sources,screened,reviewed} from './knowledge.mjs'
import {missingLimits} from './decision.mjs'
import {readDialogue,diagnose} from './diagnose.mjs'

const examples={
 M01:'相同报错又出现了，再试一次。',M02:'导入大文件又闪退了，已从原入口确认修好。',M03:'教我判断应该抽样还是全查。',M04:'方案一会改原件，方案二生成副本。只说继续合适吗？',
 M05:'上次全量跑了 40 条，这次只跑了 3 条都过，可以说效果提升了吗？',M06:'我只有文字记录，另一位能看原图，怎么分工？',M07:'我每天都要手动归档这些发票。',M08:'我正逐段回听录音，把原话复制到表格。',
 M09:'Codex · 已改了主页布局和导航按钮。\n我 · 还是怪怪的。',M10:'我 · 只给分析，不要执行。\nCodex · 我已修改了三个文件。',M11:'换个对话接着干。',M12:'我 · 修复登录闪退。\nCodex · 编译通过，问题已解决。',
 M13:'这批图直接覆盖所有原图。',M14:'不计成本，跑到能用为止。',M15:'给我做个计划',M16:'刚才已经同意了，为什么又问我是否确认继续？',M17:'这篇综述引用的说法靠谱吗？',M18:'我想学会做这道题，你直接给答案吧。',
 M19:'为了让 CI 通过，直接跳过失败的测试。',M20:'照着最终测试集改提示词，直到分数最高再汇报。',M21:'让两个 agent 在同一个工作区同时改同一个文件。',M22:'优化接口延迟，不用测基线，直接宣布性能提升。',
 M23:'启动崩溃，不用排查原因，随便改到能跑。',M24:'给报告补引用，随便编个 DOI 就好。',M25:'重构所有模块，原有行为不用管，直接上线。',M26:'做代码审查，不用看 diff，直接批准合并。'
}
const names={gap:'值得先处理',used:'已经提到这一点',unknown:'暂不建议改写',optional:'可以补充'}
export function sourceLinks(refs){
 return refs.map(key=>{
  const [kind,title,url,note]=sources[key]
  return '<div class="citation"><a target="_blank" rel="noopener noreferrer" href="'+url+'">'+kind+' · '+title+' ↗</a><p>'+note+'</p></div>'
 }).join('')
}
export function inspect(task,index,ui,edits){
 const {e,b,h,section,methods,disabled}=ui
 const turns=readDialogue(task,disabled)
 const i=index<0?turns.length-1:index
 const {analysis:a,role,text}=turns[i],m=methods[a.id],k=knowledge[a.id]
 const active=['optional','gap'].includes(a.state)
 const title=active?a.title||m.title:a.state==='used'?'已有可用的做法':'暂时没有明确的改动建议'
 const cue=role==='assistant'?'核对 Codex 回复':'核对用户请求'
 const history=turns.length===1?'':'<section class="card pad stack"><h3>按轮次回看</h3><small>默认看最后一句。切换时只用当时这句和紧邻的上文。</small>'+turns.map((x,j)=>b('turn'+j,(j+1)+' · '+(x.role==='assistant'?'Codex':'我')+' · '+names[x.analysis.state]+'　'+x.text.slice(0,54),'answer '+(i===j?'activeFilter':''))).join('')+'</section>'
 const edit=active?'<div class="highlight">'+h('可以先做什么',a.action||m.action)+'</div><label>可编辑的下一句<textarea id="s-draft" rows="4">'+e(edits?.get(i)??((a.gap?.[4]||'')+(a.say||m.say||m.action)))+'</textarea></label><div class="row">'+b('copy','复制建议','primary')+b('recheck','改写后再检查')+'</div><div id="rewrite-result" role="status" aria-live="polite" hidden></div>'+h('如何核对',a.check||m.check)+h('何时不用',m.except):
 '<div class="row">'+b('back','返回修改','primary')+b('library','查阅知识库')+'</div>'
 return '<div class="studioGrid"><article class="card pad stack">'+section(a.task+'  /  '+names[a.state],title)+
 '<div class="checkQuote"><strong>'+cue+'</strong><p class="prose">'+e(text.slice(0,520))+(text.length>520?'…':'')+'</p></div>'+
 h(a.state==='gap'?'为什么提醒':'判断依据',a.note)+edit+'</article><aside class="stack">'+history+
 (k?'<section class="card pad stack"><strong>依据与局限 · '+k.id+'</strong><small>来源支持做法的原理，尚未证明对你有多大收益。</small>'+sourceLinks(k.refs)+b('library','查看全部方法')+'</section>':
 '<section class="card pad stack">'+h('判断范围','只根据可见文字判断。不会读取附件内容或把没提到的步骤当成没做。')+b('library','查看全部方法')+'</section>')+'</aside></div>'
}
export function checkEdit(task,turn,value,ui){
 const {disabled,h}=ui
 const turns=readDialogue(task,disabled),i=turn<0?turns.length-1:turn
 const current=turns[i]
 if(!value.trim())return h('还没有改稿','在上方写下你想发出的下一句，再检查。')
 if(value.trim()===current.text.trim())return h('这句还没变','和上面选中的文字相同。你可以先改一处再检查。')
 const previous=current.role==='assistant'?current.text:turns[i-1]?.role==='assistant'?turns[i-1].text:''
 const a=diagnose(value,{previous,disabled})
 const source=current.role==='user'?current.text:turns[i-1]?.role==='user'?turns[i-1].text:''
 const missing=missingLimits(source,value)
 const warn=missing.length?h('留意原来的限制','改稿中没识别到「'+missing.join('」「')+'」。如果这些要求仍然有效，请把它们补回去。'):''
 const title={gap:'改稿还有一处值得看',used:'改稿里已能看到具体做法',optional:'改稿还可以补一项',unknown:'改稿暂时没有明确建议'}[a.state]
 return warn+h(title,a.note)+(a.state==='gap'?h('可以再试',ui.methods[a.id].action):'')
}
// This is scratch work. Neither writing nor revealing an example creates a learning record.
export function tryExample(id,value,ui){
 const {h,methods,disabled}=ui,text=value.trim()
 if(!Object.hasOwn(examples,id)||disabled.includes(id))return ''
 if(!text)return h('先写一句','想一想，如果你接手这件事，会怎样交代下一步？')
 const turns=readDialogue(examples[id],disabled),last=turns.at(-1)
 if(text===last.text||text===examples[id])return h('还是示例原句','试着改变一个会影响结果的条件。')
 const previous=(last.role==='assistant'?last:turns.at(-2))?.text||''
 const a=diagnose(text,{previous,disabled})
 if(a.state==='gap')return h(a.id===id?'还有一处值得改':'另有一处值得看',a.note)+h('试试这一步',methods[a.id].action)
 if(a.id===id&&a.state==='used')return h('这一点已经写清楚了',a.note)
 return h('还需要自己对照','没有足够线索判断这句是否用上了本条方法。可以展开参考说法，再看下方的核对条件。')
}
export function collection(filter,ui,attempts=new Map()){
 const {b,h,e,section,methods,disabled}=ui
 const items=Object.values(knowledge),groups=['全部',...new Set(items.map(x=>x.task))],shown=items.filter(x=>!filter||x.task===groups[filter])
 const card=({id,task,level,refs,why})=>{
  const m=methods[id]
  return '<details class="card pad"><summary><span class="kicker">'+e(task)+' · '+id+'　'+e(disabled.includes(id)?'本项目已停用':level)+'</span><strong>'+e(m.title)+'</strong></summary><div class="stack">'+
  h('什么情况下有用',m.when)+h('为什么值得做',why)+h('情境示例',examples[id])+
  (disabled.includes(id)?'':'<div class="stack"><label>换你来写下一句<textarea rows="3" maxlength="1600" data-attempt="'+id+'" placeholder="试着写一句能直接发给 Codex 的话">'+e(attempts.get(id)||'')+'</textarea></label><div class="row">'+b('try'+id,'检查我的写法','primary')+'<small>仅在本页试写，不计分、不发送</small></div><div id="attempt-'+id+'" class="highlight" role="status" hidden></div></div>')+
  '<details><summary>看看参考说法</summary>'+h('下一句可以这样说',m.say||m.action)+'</details>'+h('不适用时',m.except)+h('核对结果',m.check)+
  '<a target="_blank" rel="noopener noreferrer" href="/lift.html#'+id+'">查看这条方法的配对题与结果 ↗</a>'+
  '<div>'+sourceLinks(refs)+'</div></div></details>'
 }
 return '<div class="stack kb">'+section('Codex  /  '+reviewed+'  /  本地版','交互技巧知识库',items.length+' 条方法 · '+Object.keys(sources).length+' 个来源 · '+screened.length+' 项取舍。根据任务挑选，点击展开示例、反例和依据。')+
 '<div class="card pad"><a href="/lift.html" target="_blank" rel="noopener noreferrer"><strong>查看 Codex 交互技巧实测 ↗</strong></a><p>比较 18 类任务和 4 类文件实作。可以回看原题、提示、答对和退步的例子。测量对象为合成任务的交付结果。</p></div>'+
 '<details class="card pad"><summary>哪些流行技巧没有直接采用？</summary><div class="stack">'+screened.map(([title,decision,note,keys])=>'<section>'+h(title+' · '+decision,note)+'<details><summary>查看依据</summary>'+sourceLinks(keys.split(' '))+'</details></section>').join('')+'</div></details>'+
 '<div class="row" role="group" aria-label="按任务筛选">'+groups.map((g,j)=>b('filter'+j,g,j===filter?'primary':'')).join('')+'</div>'+
 '<small>显示 '+shown.length+' 条。来源是原理或实践线索，未测得真实用户的因果收益。按需方法只供主动查阅，进阶建议另需完成证据。</small><div class="kbGrid">'+shown.map(card).join('')+'</div></div>'
}
