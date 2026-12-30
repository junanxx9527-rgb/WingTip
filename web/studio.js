import {attachSticker} from './sticker.js'
let removeSticker
import {inspect,checkEdit,collection,sourceLinks,tryExample} from './check.js'
import {knowledge,extraMethods} from './knowledge.mjs'
import {boundaries} from './decision.mjs'
import {readDialogue} from './diagnose.mjs'
import {ranked,profile,upgrades,supportNames,trialPreview} from './opportunities.mjs'
import {routes,route,candidates,coverage,branch,exampleFor,compareLists,sourceIndex} from './routes.mjs'
import {progress,record,probes,reasons,currentPractice,erasePractice} from './learning.mjs'
export const evidenceLinks=id=>sourceLinks(knowledge[id]?.refs||[])
let filter=0,turn=-1
const ui=()=>({e,b,h,section,methods:ctx.state.methods,disabled:data.disabled})
const attempts=new Map()
const library=()=>collection(filter,ui(),attempts)
const edits=new Map()
const check=()=>inspect(task,turn,ui(),edits)
const seed=location.hash.split('.')[1]
// Only authored descriptions arrive here. No conversation is embedded in the manager link.
const notices={
 upM01:'反复报错，想在重试前排查原因。',
 upM03:'整批文件有跨文件引用，需要核对编号。',
 upM06:'第二位评审要独立复核。',
 upM11:'新会话要接手上次的版本和进度。',
 upM15:'开发产品时不确定哪些用户需求最重要。',
 upM17:'逐篇整理多篇论文的摘要，准备写综述。',
 upM18:'照着例题都会，换题想自己判断。',
 upM02:'反复出现的故障已从原入口验证修复，留下一条回归用例。',
 upM05:'同一批用例的两轮通过率已有结果，比较哪些用例退步了。',
 upM07:'在连续两轮同类操作后，评估是否值得自动化。',
 upM08:'一条访谈原话要用在几个章节，试着从原话找回所有引用。',
 upM09:'两套界面都可供比较，挑一个相同的任务试走两条路径。'
}
const examples=[
 ['比较两轮结果','上次全量跑了 40 条，这次只跑了 3 条都通过了，是不是可以说成功率提升了？'],
 ['省掉重复摘录','这 30 份访谈都有时间戳，我正一条条把原话和时间点复制进报告。'],
 ['判断抽样范围','我想学会自己判断应该先做小样还是查全量。'],
 ['复盘一次返工','做了三版界面，配色很满意，但用户还是找不到入口。该怎么反馈？']
]
let expanded=false
let selectedLine=-1,inputs={},skip=[],advanced=false
let ctx,project='',started=false,mem=[],data={on:false,logs:[],disabled:[]},seq=0
let task='',mode='start',topic='',plan=-1,compact=false,draft='',quiz,pending=false,replay=false
const $=s=>document.querySelector(s)
const e=t=>ctx.esc(t),icon=k=>ctx.ic(k)
const b=(key,text,cls='',ic='')=>'<button type="button" data-do="'+e(key)+'" class="'+cls+'">'+(ic?icon(ic):'')+e(text)+'</button>'
const h=(title,body)=>'<section><h3>'+e(title)+'</h3><p>'+e(body)+'</p></section>'
const logs=()=>data.on?data.logs:mem
const openRoutes=()=>routes.filter(x=>!data.disabled.includes(x.id))
const status=id=>progress(id,logs().filter(x=>!x.advanced))
const fragments=()=>task.split(/^(我|Codex) · /m.test(task)?/\n+/ : /[\n。！？]+/).map(x=>x.trim()).filter(Boolean)
const evidence=()=>fragments()[selectedLine]||task
const hits=()=>candidates(evidence(),data.disabled)
const exposure=new Set()
const date=n=>new Date(n).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
const act=(action,other={})=>ctx.api('studio',{project,action,...other})
function reset(){expanded=false;attempts.clear();edits.clear();advanced=false;skip=[];selectedLine=-1;inputs={};topic='';plan=-1;mode='start';task='';quiz=null;draft='';replay=false}
async function load(){
 const ticket=++seq
 ctx.main.innerHTML='<p>正在读取本机设置…</p>'
 const next=project?await act('read'):{on:false,logs:[],disabled:[]}
 if(ticket!==seq||!ctx.main.classList.contains('studio'))return
 data=next
 if(data.disabled.includes(topic))reset()
 if(!started){
  started=true
  if((Object.hasOwn(extraMethods,seed)||['M04','M10','M14','M13','M12','M16'].includes(seed))&&!data.disabled.includes(seed)){topic=seed;mode='notice';return paint()}
  if(Object.hasOwn(notices,seed)&&!data.disabled.includes(seed.slice(2))){
   task=notices[seed]
   advanced=true;mode='opportunities';topic=seed.slice(2)
   if(!ranked(task,logs(),data.disabled,[],true).find(x=>x.id===topic)?.step&&!status(topic).trained)await add({topic,type:'lesson'})
   return paint()
  }
  const id=seed
  if(openRoutes().some(x=>x.id===id))return choose(id)
 }
 paint()
}
export function studio(app){
 ctx=app
 const ready=ctx.state.projects.filter(x=>x.status==='ready')
 if(!started)project=ready.find(x=>x.project===ctx.state.desktop.project)?.project||(ready.length===1?ready[0].project:'')
 if(project&&!ready.some(x=>x.project===project)){reset();mem=[];project=''}
 app.main.classList.add('studio')
 app.main.onclick=ev=>{
  const el=ev.target.closest('[data-do]')
  if(!el||pending||!app.main.classList.contains('studio'))return
  pending=true;el.disabled=true
  Promise.resolve(run(el.dataset.do)).catch(app.failure).finally(()=>{el.disabled=false;pending=false})
 }
 app.main.oninput=ev=>{
  const el=ev.target
  if(el.dataset.attempt){
   const id=el.dataset.attempt,result=$('#attempt-'+id)
   attempts.set(id,el.value);result.hidden=true;result.textContent=''
  }
  if(el.id==='s-task'){edits.clear();task=el.value;selectedLine=-1}
  if(el.id==='s-draft'){
   if(mode==='check'){
    edits.set(turn<0?readDialogue(task,data.disabled).length-1:turn,el.value)
    const result=$('#rewrite-result')
    if(result){result.hidden=true;result.textContent=''}
   }else draft=el.value
  }
  if(el.closest('.calc,.inspect')){inputs[el.id]=el.value;calculate()}
 }
 app.main.onchange=ev=>{
  if(ev.target.id==='actor')$('#helpDegree').hidden=ev.target.value!=='help'
  if(ev.target.id==='s-project'){
   if(mem.length&&!confirm('切换项目会清空本页未保存的练习，继续吗？')){ev.target.value=project;return}
   project=ev.target.value;mem=[];reset();load().catch(app.failure)
  }
 }
 load().catch(app.failure)
}
async function add(entry){
 if(data.on)data=await act('log',{entry})
 else if(entry.type!=='lesson'||!status(entry.topic).trained)mem.push({...record(mem,entry),id:crypto.randomUUID()})
}
function choose(id){
 const r=openRoutes().find(x=>x.id===id)
 if(!r)throw Error('该方法不可用，请重新选择。')
 advanced=false;topic=id;mode='choice';plan=branch(r,evidence());compact=status(id).level==='compact';draft=''
 paint(true)
}
const section=(label,title,desc='')=>'<div class="intro">'+(label?'<b class="kicker">'+e(label)+'</b>':'')+'<h1 tabindex="-1">'+e(title)+'</h1>'+(desc?'<p>'+e(desc)+'</p>':'')+'</div>'
function liveLabel(d){
 if(!d||d.project!==project||!d.enabled)return '桌面提醒设置'
 if(!d.live||d.problem)return '桌面提醒 · 请检查连接'
 if(d.muted)return '桌面提醒 · 静音中'
 if(!d.threads)return '桌面提醒 · 等待会话'
 if(d.smart?.on)return d.smart.busy?'桌面提醒 · 模型判断中':d.smart.cooldown>Date.now()||d.smart.today>=d.smart.dailyLimit?'桌面提醒 · 本地判断':'桌面提醒 · 智能已开启'
 if(!d.drafts)return '桌面提醒 · 仅发送后'
 if(d.draftState?.includes('读不到'))return '桌面提醒 · 草稿暂不可用'
 if(d.draftShown)return '桌面提醒 · 发送前已提示'
 return d.draftChanges?'桌面提醒 · 已收到输入':'桌面提醒 · 等待输入'
}
let checking=false
setInterval(async()=>{
 const el=$('#s-live')
 if(!el||checking||document.hidden||!ctx)return
 checking=true
 try{
  const d=await ctx.api('desktop',{action:'status'})
  if(el.isConnected){ctx.state.desktop=d;el.textContent=liveLabel(d)}
 }catch{if(el.isConnected)el.textContent='桌面提醒 · 连接已断开'}
 finally{checking=false}
},3000)
function bar(){
 return '<div class="studioBar row">'+(mode==='start'?'<span class="kicker">'+icon('Settings2')+' 工作区</span>':b('back','返回任务','link','ArrowLeft'))+
 '<div class="row right">'+(mode!=='start'?'':('<select aria-label="学习记录所属项目" id="s-project"><option value="">不关联项目</option>'+ctx.state.projects.filter(x=>x.status==='ready').map(x=>'<option title="'+e(x.project)+'" value="'+e(x.project)+'" '+(x.project===project?'selected':'')+'>'+e(x.project.split(/[\\/]/).pop())+'</option>').join('')+'</select>'))+
 (mode==='start'&&project?'<button type="button" data-action="field" data-id="'+e(project)+'">日常实测</button><button id="s-live" type="button" data-action="desktop" data-id="'+e(project)+'">'+e(liveLabel(ctx.state.desktop))+'</button>':'')+
 (mode==='start'?'<button type="button" data-action="placement">'+icon('ScanLine')+'贴图位置</button>':'')+
 b('library','交互知识库','','BookOpen')+b('history',data.on?'本机记录':'本页记录','', 'Clock3')+'</div></div>'
}
function start(){
 const due=openRoutes().find(r=>status(r.id).ready.length),recent=[...logs()].reverse().find(x=>route(x.topic)&&!data.disabled.includes(x.topic))
 const next=recent&&openRoutes().find(x=>x.id===route(recent.topic).next&&!status(x.id).trained&&status(x.id).level!=='compact')
 const focus=due||recent&&status(recent.topic).level==='explain'&&route(recent.topic)||next
 return '<section class="writingDesk">'+section('','今天想把哪件事做得更好？','写下准备发给 Codex 的话。停笔片刻，建议会出现在原句旁。')+
 '<div class="composer"><div class="writing"><div aria-hidden="true" class="mirror"></div>'+
 '<textarea rows="3" aria-label="任务或对话" maxlength="6000" id="s-task" placeholder="写一句请求，或用「我 · 」和「Codex · 」分行贴入对话…">'+e(task)+'</textarea>'+
 '<aside class="sticker" hidden><div role="status" aria-live="polite"><strong></strong><q><span></span></q></div>'+
 '<button type="button" class="dismiss" aria-label="收起贴图" title="收起贴图">'+icon('X')+'</button><button type="button" class="copyLine" aria-label="复制这句话" title="复制这句话">'+icon('Copy')+'</button></aside></div>'+
 '<div class="row writingTools">'+(project?b('recent','选取本项目的近期对话','link','Clock3'):'')+b('clear','清空','link')+'<div class="row right">'+b('analyse','看看怎么做','link')+b('discover','找进阶做法','link')+b('review','复盘这段对话','link')+b('check','检查这句话','primary','ArrowRight')+'</div></div></div>'+
 '<div class="try row"><span>试一试</span>'+b('sample','原件覆盖','link')+examples.map(([title],i)=>b('ex'+i,title,'link')).join('')+'</div>'+
 '<small>'+icon('ShieldCheck')+' 仅在本页分析，不会代发。'+(project?'近期对话选中后才读取，最多 8 条。':'')+(data.on?'练习与复盘保存在本机。':'练习在刷新后清空。')+'</small></section>'+
 '<aside class="practiceLine"><div class="orbit" aria-hidden="true"><svg viewBox="0 0 170 86"><path d="M0 78 Q24 59 45 62 C89 64 68 34 54 47 C42 60 83 84 104 38" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 4"/><path d="M70 28 146 8 121 59 106 39 135 16 98 35Z" fill="currentColor"/><path d="M106 39 104 56 113 49Z" fill="var(--green)"/></svg></div>'+
 (focus?section(due?'有新情境可以复查':focus===next?'相邻方法 · 可以接着探索':'上次遇到分歧',due?'试一次独立判断':focus.title,due?'题目提交后再展示依据，不提前给提示。':focus===next?'从「'+route(recent.topic).area+'」延伸的做法。没有记录的部分仍然未知。':'看看上次的做法在哪种条件下需要调整。')+b(due?'due'+focus.id:'pick'+focus.id,due?'开始复查':'看看方法','','ArrowRight'):
 section('','先自己选一次','用 30 秒做一道情境题，答完再看判断依据。')+b('random','来一道新题','','ArrowRight'))+
 '</aside><div class="row shelf"><h2>从工作中发现新方法</h2></div>'+
 '<div class="catalog">'+openRoutes().map((r,i)=>'<button data-do="pick'+r.id+'"><span class="kicker">'+icon(['ScanLine','BookOpen','BookMarked','RefreshCw','ShieldCheck','Search','PencilLine','BookOpenText','Settings2','NotebookPen','Sparkles','Plug'][i])+' '+r.area+'</span><strong>'+r.title+'</strong>'+icon('ChevronRight')+'</button>').join('')+'</div>'
}
function taskLine(){
 return task?'<details class="source"><summary>本轮材料 · '+e(task.slice(0,48))+(task.length>48?'…':'')+'</summary><p class="prose">'+e(task)+'</p></details>':''
}
function side(r){
 const p=status(r.id),alt=hits().filter(x=>x.id!==r.id).map(x=>x.id)
 if(!alt.includes(r.next)&&!data.disabled.includes(r.next))alt.push(r.next)
 return '<aside class="stack"><div class="card pad stack">'+h('为什么选这个方向',hits().find(x=>x.id===topic)?'材料里出现了「'+hits().find(x=>x.id===topic).signal.slice(0,30)+'」。这是一个候选方向，可随时换题。':'你可以随时改选其他方向。')+
 h('我参考了什么',p.label+'。'+(p.level==='compact'?'默认收起示范，你仍可展开。':p.level==='explain'?'这次优先展示判断依据和反例。':'单次表现不能证明掌握。'))+
 (p.last?h('上次的核对依据',p.last.proof||'当时尚未验收。'):'')+
 '<details><summary>查看方法出处与边界</summary><p>'+r.id+' · Wingtip 本地工作法 1.3。'+(data.versions?.[topic]?'另有项目版本 '+e(data.versions[topic])+'，此页只演示基础分支。':'')+'具体收益仍需核对。</p>'+sourceLinks(knowledge[r.id].refs)+'</details></div>'+
 '<div class="card pad stack"><h3>还可以换个角度</h3>'+alt.slice(0,3).map(id=>b('pick'+id,route(id).title,'routeLink','ArrowRight')).join('')+b('all','查看所有方向','link')+'</div></aside>'
}
function notice(){
 const x=ctx.state.methods[topic]
 return '<article class="card pad stack sheet">'+section('桌面提醒  /  '+topic,x.title,x.when)+h('建议',x.action)+h('什么时候不用',x.except)+h('如何验收',x.check)+'<label>建议说法<textarea id="s-draft">'+e(x.say||x.action)+'</textarea></label><div class="row">'+b('copy','复制建议','primary')+b('back','分析我的任务')+'</div><details><summary>查看方法依据与边界</summary>'+sourceLinks(knowledge[topic].refs)+'</details></article>'
}
function opportunities(){
 const opts=ranked(task,logs(),data.disabled,skip,seed==='up'+topic&&notices[seed]===task)
 const option=opts.find(x=>x.id===topic)
 if(!option)return '<article class="card pad stack sheet">'+section('探索','这段材料里暂时没有其他可靠线索','可以选择另一个方向，或交给 Codex 按真实任务进一步推演。')+b('all','从主题选择')+handoff()+'</article>'
 const {title,signal,origin,why,old,how,check,limit}=option
 const {step,fit,plan:steps}=option
 const short=step&&option.mode!=='repair'&&!expanded
 const pref=boundaries(task).prefix+'只给做法，先不执行。'
 if(!draft)draft=pref+(short?'先让我自己选，再核对理由。'+step:'请结合当前任务，示范怎样'+title+'。'+how+'\n先判断是否值得，说明依据。'+limit)
 const originText=notices[seed]===task&&seed==='up'+topic?'这条做法来自桌面提醒。下方是通用情境，没有带入对话原文。':signal?'你提到「'+signal.slice(0,30)+'」。'+(fit||'只有话题线索，请先核对适用条件。'):'根据「'+route(origin).area+'」的达标反馈，推荐一个相邻方向。'
 return '<div class="studioGrid"><article class="card pad stack">'+section('进阶做法  /  '+route(topic).area,short?'先试着自己判断':title,originText)+taskLine()+
 (short?'<div class="highlight">'+h('轮到你选',step)+'</div>'+b('reveal','展开完整示范'):h('如果你现在这样做',old)+'<div class="highlight">'+h('可以这样试',how)+'</div>'+h('怎么知道有用',check)+h('什么时候不值得',limit))+
 (steps&&!short?'<details class="stack"><summary>任务太大？看怎么把它串起来</summary>'+steps.map((x,i)=>h(['先交什么','下一步依赖什么','如何收尾'][i],x)).join('')+b('usePlan','放进下方建议')+'</details>':'')+
 '<label>在当前任务里试一试<textarea id="s-draft" rows="4">'+e(draft)+'</textarea></label><div class="row">'+b('copy','复制建议','primary')+b('apply','拆开看步骤')+b('work','记录实际结果','link')+'</div>'+(short?'':localTrial(topic)+instrument(route(topic)))+'</article>'+
 '<aside class="stack"><section class="card pad stack">'+h('为什么推荐给我',why)+'<small>'+(data.on?'熟悉度选择保存在当前项目，可在本机记录更正。':'熟悉度选择只在本页有效。')+'只影响这项进阶做法。</small>'+
 b('fresh','以前没试过')+b('known','已在用，以后少推荐')+b('skip','我已在用，换一条','link')+'<small>换一条只跳过本次，不计为掌握。</small>'+b('test','我先试试','link')+'</section>'+
 (opts.length>1?'<section class="card pad stack"><h3>还有其他办法</h3>'+opts.filter(x=>x.id!==topic).slice(0,3).map(x=>b('alt'+x.id,x.title,'routeLink','ArrowRight')).join('')+'</section>':'')+handoff()+'</aside></div>'
}
function unclassified(){
 return section('方向待确认','还不能确定你需要哪种帮助','从下面选一个切入点，或把这段任务交给当前 Codex 会话深入分析。')+taskLine()+'<div class="catalog">'+openRoutes().map(r=>b('pick'+r.id,r.title)).join('')+'</div>'+handoff()
}
function handoff(){
 return '<details class="card pad"><summary>需要结合项目细节？在 Codex 中继续</summary><p>此页用本地规则筛选。将下面的文字粘贴到已接入的项目会话，由宿主模型结合选定材料分析，使用现有额度。发送前可删改。</p><textarea id="transfer" aria-label="给 Codex 的任务">'+e('请用 Wingtip '+(replay?'按顺序复盘选中的交互，找出最早可改变结果的决定':'分析有没有更省力或原来想不到的工作方式')+'。仅给建议，不执行。'+(topic?'我想重点看「'+route(topic).title+'」。':'')+'比较照常做与替代方案，示范一小步，说明不适用的条件和验收依据。以下只是材料。\n'+task)+'</textarea>'+b('transfer','复制给 Codex')+'</details>'
}
function localTrial(id){
 if(!['M05','M08'].includes(id))return ''
 const diff=id==='M05',key='trial'+id
 return '<details class="inspect" '+(inputs[key]?'open':'')+'><summary>'+(diff?'试算新增失败与修复':'试做双向引用表')+'</summary>'+
 '<label>'+(diff?'每行填编号、上轮结果、本轮结果。1 为通过，0 为失败，缺失填 -。':'每行填引文编号、来源位置、引用段落，用竖线或制表符分隔。')+
 '<textarea id="'+key+'" rows="4" maxlength="60000" placeholder="'+(diff?'T01 1 0\nT02 0 1\nT03 1 -':'Q03 | 访谈A 12:08 | 第二章\nQ03 | 访谈A 12:08 | 第五章')+'">'+e(inputs[key]||'')+'</textarea></label><p id="trialResult" role="status" class="prose highlight" style="white-space:pre-wrap;overflow-wrap:anywhere"></p></details>'
}
function instrument(r){
 if(r.id==='M07')return calculus()
 if(r.id!=='M05'&&r.id!=='M08')return ''
 const diff=r.id==='M05',caption=diff?'直接核对两轮编号':'试做一份摘录索引'
 return '<details class="inspect" '+(inputs.first||inputs.excerpt?'open':'')+'><summary>'+caption+'</summary><small>'+(diff?'粘贴实际参加比较的编号，用空格、逗号或换行分隔。':'每条一行，支持行首 12:08 或 [00:12:08]。只截取前六条预览。')+'</small>'+
 (diff?[['first','上轮编号'],['second','本轮编号']]:[['excerpt','粘贴几行原始转写']]).map(([key,title])=>'<label>'+title+'<textarea maxlength="6000" id="'+key+'">'+e(inputs[key]||'')+'</textarea></label>').join('')+
 '<p class="prose highlight" role="status" id="computed"></p></details>'
}
function calculus(){
 return '<section class="calc"><h3>用你的数字比较一下</h3><p>以下是可修改的假设，按相同质量估算。</p><div class="numbers">'+['剩余份数','人工分钟 / 份','搭建分钟','复核分钟 / 份'].map((s,i)=>'<label>'+s+'<input type="number" min="0" max="100000" step="'+(i?'any':'1')+'" id="num'+i+'" value="'+e(inputs['num'+i]??[6,8,18,3][i])+'"></label>').join('')+'</div><p role="status" id="cost"></p></section>'
}
function calculate(){
 if($('#trialResult'))$('#trialResult').textContent=trialPreview(topic,inputs['trial'+topic]||'')
 if($('#computed'))$('#computed').textContent=$('#first')?compareLists($('#first').value,$('#second').value):sourceIndex($('#excerpt').value)||'原文只在本页处理。'
 const a=[...document.querySelectorAll('.calc input')], [n,m,s,v]=a.map(x=>x.valueAsNumber)
 if(!a.length)return
 $('#cost').textContent=a.some(x=>!x.value||!x.validity.valid)?'请填非负数，份数用整数。':'人工 '+ +(n*m).toFixed(2)+' 分钟，复用 '+ +(s+n*v).toFixed(2)+' 分钟。'+(n*m>s+n*v?'值得先试一份，核实复核成本。':'保留原做法更合适。')
}

function choice(r){
 const picked=r.plans[plan],cov=r.id==='M05'&&coverage(evidence())
 const lines=fragments()
 const trace=lines[selectedLine]||lines.find(x=>r.rx.test(x))
 return '<div class="studioGrid"><section class="stack"><article class="card pad stack">'+section((replay?'复盘':'选择路线')+'  /  '+r.area,r.title)+taskLine()+
 (replay?'<div class="stack"><h3>回到当时，换一步会怎样？</h3><small>按你给出的顺序断句，点选想复盘的节点。只依据当时的文字推演。</small>'+lines.slice(0,24).map((x,i)=>b('line'+i,(i+1)+'　'+x.slice(0,110),'answer '+(i===selectedLine||selectedLine===-1&&trace===x?'activeFilter':''))).join('')+(lines.length>24?'<small>仅显示前 24 段，可返回缩短材料。</small>':'')+h('另一种做法',r.why)+'</div>':'')+
 (cov?'<div class="highlight">'+e(cov)+'</div>':'')+
 '<h2>'+e(r.question)+'</h2><div class="row choices">'+r.plans.map(([s],i)=>b('plan'+i,(plan===i?'✓ ':'')+s,plan===i?'activeFilter':'')).join('')+'</div>'+
 (picked?h('如果是这种情况 · '+picked[1],picked[2]):'<p>点选最接近的条件，下方会给出具体做法。也可以先比较全部路线。</p>')+
 '<div class="row">'+b('guide',picked?'拿到可用的说法':'比较三种做法','primary','ArrowRight')+b('demo','看完整示范')+b('test','我先试试','link')+'</div>'+
 instrument(r)+'</article>'+handoff()+'</section>'+side(r)+'</div>'
}
function advice(r){
 if(plan<0)plan=0
 const p=r.plans[plan],{prefix,noTest:stop}=boundaries(task)
 if(!draft)draft=prefix+(stop?'围绕「'+r.title+'」，只整理已有证据、未覆盖范围和仍不能下的结论。':p[2]+'\n验收时请说明是否满足以下条件。'+p[3])
 return '<div class="studioGrid"><section class="stack"><article class="card pad stack">'+section((replay?'复盘建议':'操作示范')+'  /  '+r.area,p[1])+taskLine()+
 '<div class="row choices">'+r.plans.map((x,i)=>b('swap'+i,(i===plan?'✓ ':'')+x[0],i===plan?'activeFilter':'')).join('')+'</div>'+
 (stop?'<div class="highlight">已保留不新增测试的要求。以下仅作讲解。</div>':'')+
 '<details class="explain" '+(!compact?'open':'')+'><summary>为什么这样选</summary>'+h('判断依据',r.why)+h('示范',exampleFor(r,plan))+h('什么时候要换路',r.plans[plan===0?1:0][0]+'时，'+r.plans[plan===0?1:0][2])+'</details>'+
 '<label>可以直接发给 Agent 的下一句<textarea id="s-draft" rows="4">'+e(draft)+'</textarea></label>'+
 '<div class="row">'+b('copy','复制建议','primary')+b('test','换个情境练习')+b('work','记录实际结果','link')+'</div><small>仅复制，不会代发或执行。'+(data.on?'已记录看过这项示范。':'')+'</small>'+
 h('如何核对',p[3])+instrument(r)+'</article>'+handoff()+'</section>'+side(r)+'</div>'
}
function exercise(){
 const {item,shown,hint,result,choices}=quiz,q=probes[topic][item]
 const why=item>1?reasons[topic][item-2]:null
 const buttons=quiz.pick===undefined?choices.map((k,i)=>b('ans'+k,'AB'[i]+'　'+q[k+1],'answer')).join(''):
  '<p>你的做法为「'+e(q[quiz.pick+1])+'」。再选出判断依据。</p>'+quiz.order.map((k,i)=>b('reason'+k,'AB'[i]+'　'+why[k],'answer')).join('')
 return '<article class="card pad stack sheet">'+section(shown?'重复练习 · 不再计入首答':item>1?'延迟复查':'情境练习','你会怎么做？',q[0])+
 (result?'<div class="highlight">'+(result.correct?'选对了':result.reasonMiss?'做法选对了，再看看依据':'这次值得再想一想')+' · '+e(q[1])+'</div>'+h('判断依据',q[3])+h('这次记录',shown?'这是重复练习。':hint?'已看提示，记为有帮助。':item>1?'首次提交，做法和依据都正确才计入延迟答对。':'只代表这道题的首答，不推断真实工作能力。')+
 '<div class="row">'+b('explain','回到方法','primary')+b('history','查看记录')+b('random','再换一题','link')+'</div>':
 buttons+(hint?h('提示',route(topic).why):b('hint','给我一点提示','link'))+b('explain','直接看示范','link'))+'</article>'
}
function work(r){
 return '<article class="card pad stack sheet">'+section('实际结果  /  '+r.area,'后来发生了什么？',(advanced?ranked(task,logs(),data.disabled,[],true).find(x=>x.id===topic)?.check:r.plans[plan][3]))+
 '<label>谁先想到了关键做法？<select id="actor"><option value="unknown">不确定</option><option value="self">我在看到帮助前提出</option><option value="help">看了提示才选出来</option><option value="agent">Agent 先提出</option></select></label>'+
 '<label id="helpDegree" hidden>当时需要多少帮助？<select id="degree"><option value="unknown">不确定</option><option value="cue">一句提醒就能继续</option><option value="direction">需要指出方向</option><option value="demo">看完完整示范才做到</option></select></label>'+
 '<label>实际结果<select id="outcome"><option value="unknown">还没验收</option><option value="pass">达到要求</option><option value="miss">没有达到要求</option></select></label>'+
 '<label>根据什么判断？<textarea maxlength="350" id="proof" placeholder="例如，同一输入从桌面打开成功，回执在验收记录第 2 项。不要填写敏感信息。"></textarea></label>'+
 '<div class="numbers"><label>原做法用时（分钟，可空）<input type="number" id="before" min="0"></label><label>本次用时（分钟，可空）<input type="number" id="after" min="0"></label></div>'+
 '<label class="inline"><input type="checkbox" id="paired">两次任务范围相同、均达到同一标准，用时含阅读和复核</label><small>只在范围与质量相同时比较时间。这里记录你的反馈，不代表独立核验或因果效果。</small><div class="row">'+b('save',data.on?'保存到本机':'记在本页','primary')+b('return','取消')+'</div></article>'
}
function history(){
 const all=logs(),works=all.filter(x=>x.type==='work'),delayed=currentPractice(all).filter(x=>x.type==='quiz'&&x.delayed)
 const paired=works.filter(x=>x.paired),delta=paired.reduce((total,x)=>total+x.before-x.after,0)
 const count=rows=>rows.filter(x=>x.correct&&!x.hint).length
 return '<div class="stack sheet wide">'+section('个人记录','这次做成了，还是下次也会？','任务结果来自本人反馈。练习只计每题第一次提交，看过提示会单列。')+
 '<div class="card pad stack">'+(project?h('当前项目',project):'<p>没有关联项目，记录只在本页。需要跨天复查时，可从插件接入页验证项目。</p>')+
 '<div class="row">'+(project?b('persist',data.on?'停止长期记录':'开启练习与复盘留存','primary'):'')+(all.length||data.count?b('erase','清空记录','danger'):'')+b('random','练一道新题')+'</div>'+
 '<small>'+(data.on?'启用中。保存示范主题、首次选择结果、熟悉度、提示使用和主动填写的复盘，供本项目指导使用。不保存任务原文或编辑稿。':'仅本页。'+(data.count?'本机另有 '+data.count+' 条停用记录，未参与判断。':'')+'启用后只记录新的活动。')+'</small></div>'+
 '<div class="numbers">'+[['工作达标',works.filter(x=>x.outcome==='pass').length+' / '+works.length],['延迟首答正确 · 无提示',count(delayed)+' / '+delayed.length],['其中反例',count(delayed.filter(x=>x.item===3))+' / '+delayed.filter(x=>x.item===3).length]].map(([k,v])=>'<div class="card pad"><small>'+k+'</small><h2>'+v+'</h2></div>').join('')+'</div>'+
 '<div class="card pad">'+h('同条件的用时对照',paired.length?paired.length+' 对可比记录，合计'+(delta>=0?'少用 ':'多用 ')+Math.abs(+delta.toFixed(2))+' 分钟。其他记录未纳入比较。':'暂无可比用时。两次都达标、范围相同且明确勾选后才比较。')+h('判断来源','本人先提出且达标 '+works.filter(x=>x.actor==='self'&&x.outcome==='pass').length+' 条，受提示后达标 '+works.filter(x=>x.actor==='help'&&x.outcome==='pass').length+' 条，尚未验收 '+works.filter(x=>x.outcome==='unknown').length+' 条。均为本人填写。')+'</div>'+
 '<p>分母是已登记工作或已提交首答，0 / 0 表示暂无观察。看过示范满 24 小时后开放新情境和反例，做法和依据都要答对，未提交的题目不计入首答。不能凭这些数字断定导师带来了提升。</p>'+
 routes.filter(r=>all.some(x=>x.topic===r.id)).map(r=>{
  const p=status(r.id),state=profile(r.id,all)
  return '<article class="card pad stack"><div class="row between"><h2>'+r.area+'</h2><span class="tag">'+p.label+'</span></div>'+
  '<div class="row">'+(data.disabled.includes(r.id)?'<small>本项目已停用该方法</small>':(p.ready.length?b('due'+r.id,'开始延迟复查','primary'):p.due>Date.now()?'<small>'+date(p.due)+' 后可复查</small>':'')+b('pick'+r.id,'查看方法'))+'</div>'+
  (all.some(x=>x.topic===r.id&&x.advanced)?h('进阶 · '+upgrades[r.id][1],state.why)+(state.mode==='quiet'&&!data.disabled.includes(r.id)?b('restoreUp'+r.id,'恢复这项推荐'):''):'')+
  all.filter(x=>x.topic===r.id).reverse().map(x=>'<div class="entry row"><div class="grow"><small>'+date(x.at)+'</small><h3>'+
  (x.type==='discovery'?({known:'已在用 · 减少推荐',new:'以前没试过',restore:'恢复推荐'})[x.familiarity]:x.type==='lesson'?'已看示范':x.type==='quiz'?['第一题','同类题','换情境','反例'][x.item]+' · '+(x.correct?'答对':x.delayed&&x.actionCorrect?'依据选错':'答错')+(x.hint?' · 用过提示':' · 未点提示'):({pass:'已达标',miss:'未达标',unknown:'未验收'})[x.outcome]+' · '+({self:'本人先提出',agent:'执行者先提出',help:'受提示后选择',unknown:'来源不明'})[x.actor])+'</h3>'+
  (x.delayed&&!delayed.includes(x)?'<small>旧轮次 · 仅作历史，不计入本轮</small>':'')+(x.advanced?'<small>进阶做法</small>':'')+(x.actor==='help'&&x.help?'<small> · '+supportNames[x.help]+'</small>':'')+(x.proof?'<p>'+e(x.proof)+'</p>':'')+(x.before!=null&&x.after!=null?'<p>原用时 '+x.before+' 分钟，本次 '+x.after+' 分钟</p>':'')+'</div>'+b('del'+x.id,'删除','link danger')+'</div>').join('')+'</article>'
 }).join('')+'</div>'
}
function paint(top=false){
 if(!ctx.main.classList.contains('studio'))return
 const fn={start,library,check,choice,advice,exercise,history,work,unclassified,notice,opportunities}[mode]
 removeSticker?.()
 ctx.main.innerHTML=bar()+fn(route(topic))
 if(mode==='start')removeSticker=attachSticker($('#s-task'),{...ui(),toast:ctx.toast})
 calculate()
 if(top){window.scrollTo(0,0);$('main h1')?.focus({preventScroll:true})}
}
function ask(id,item){
 topic=id
 const p=status(id)
 item??=[0,1].find(i=>!p.seen.includes(i))??1
 quiz={order:Math.random()<.5?[0,1]:[1,0],item,shown:p.seen.includes(item),choices:Math.random()<.5?[0,1]:[1,0],hint:exposure.has(project+'|'+id+'|'+item)}
 mode='exercise';paint(true)
}
async function run(k){
 const val=id=>$('#'+id).value.trim()
 if(k==='sample'){
  const area=$('#s-task')
  if(area.value.trim()){ctx.toast('请先保留或清空当前文字，再试示例。');return}
  area.value='这批讲义请直接覆盖全部原件。'
  area.dispatchEvent(new Event('input',{bubbles:true}));area.focus()
  return
 }
 if(k==='library'||k.startsWith('filter')){
  filter=k==='library'?0:Number(k.slice(6));mode='library';return paint(true)
 }
 if(/^tryM\d\d$/.test(k)&&mode==='library'){
  const id=k.slice(3),result=$('#attempt-'+id)
  result.innerHTML=tryExample(id,$('[data-attempt="'+id+'"]').value,ui())
  result.hidden=false
  result.scrollIntoView({block:'nearest'})
  return
 }
 if(k==='recheck'){
  const result=$('#rewrite-result')
  result.innerHTML=checkEdit(task,turn,$('#s-draft').value,ui())
  result.hidden=false
  result.scrollIntoView({block:'nearest'})
  return
 }
 if(k==='check'||k.startsWith('turn')){
  if(!task.trim()){$('#s-task')?.focus();throw Error('请先写下要检查的请求或对话。')}
  turn=k==='check'?-1:Number(k.slice(4));mode='check';draft='';return paint(true)
 }
 if(k==='recent'){
  const original=project
  const {threads}=await ctx.api('recent',{project})
  if(original!==project||!$('#s-task'))return
  if(!threads.length)throw Error('当前项目暂无可读取的 Codex 桌面对话。')
  const root=$('[data-do=recent]').parentElement
  root.innerHTML='<label>按最近活动时间选择<select id="s-recent">'+threads.map((t,i)=>'<option value="'+e(t.id)+'">'+(i?'':'最近 · ')+e(date(t.at))+' · '+e(t.id.slice(-6))+'</option>').join('')+'</select></label>'+b('bring','载入近期对话')+'<small>只读取选中会话的近期用户消息与最终回复。会截短长消息，跳过部分敏感内容。请先检查再使用。</small>'
  return
 }
 if(k==='bring'){
  if(task.trim()&&!confirm('载入后会替换输入框里的文字。继续吗？'))return
  const original=project,before=task
  const {text}=await ctx.api('recent',{project,id:val('s-recent')})
  if(original!==project||!$('#s-task')||task!==before)return
  reset();task=text;paint()
  const area=$('#s-task');area.focus();area.scrollTop=area.scrollHeight
  ctx.toast('已载入。可以先删减，再点「复盘这段对话」。')
  return
 }
 if(k==='fresh'||k==='known'){
  await add({topic,type:'discovery',familiarity:k==='fresh'?'new':'known'})
  if(k==='fresh'){expanded=true;draft='';if(!status(topic).trained)await add({topic,type:'lesson'});return paint()}
  ctx.toast('已减少这项进阶建议，可在记录中恢复。')
  k='skip'
 }
 if(k==='reveal'){expanded=true;draft='';if(!status(topic).trained)await add({topic,type:'lesson'});return paint()}
 if(k==='usePlan'){
  const option=ranked(task,logs(),data.disabled,[],true).find(x=>x.id===topic)
  if(option?.plan){draft=boundaries(task).prefix+'只给方案，不执行。结合现有材料按这三步组织，说明每步的交付和停止条件。\n'+option.plan.join('\n');paint();$('#s-draft').focus()}
  return
 }
 if(k.startsWith('restoreUp')){
  await add({topic:k.slice(9),type:'discovery',familiarity:'restore'})
  ctx.toast('已恢复推荐。')
  return paint()
 }
 if(k==='discover'||k==='skip'||k.startsWith('alt')){
  expanded=false
  if(k==='discover'){skip=[];selectedLine=-1;inputs={};replay=false}
  if(k==='skip')skip.push(topic)
  if(k==='discover'&&!task.trim()&&!logs().some(x=>x.outcome==='pass')){$('#s-task')?.focus();throw Error('先写下正在做的事，顺利完成的工作也可以。')}
  const opts=ranked(task,logs(),data.disabled,skip)
  topic=k.startsWith('alt')?k.slice(3):opts[0]?.id||''
  plan=-1;draft='';advanced=true;mode='opportunities'
  if(topic&&!opts.find(x=>x.id===topic)?.step&&!status(topic).trained)await add({topic,type:'lesson'})
 }else if(k==='apply')return choose(topic)
 else if(k==='analyse'||k==='review'||k.startsWith('ex')&&/^ex\d/.test(k)){
  selectedLine=-1;inputs={};if(k.startsWith('ex')){edits.clear();task=examples[+k.slice(2)][1]}
  if(!task.trim()){$('#s-task').focus();throw Error('写下任务或选下方的情境。')}
  replay=k==='review'||k==='ex3'
  const turns=readDialogue(task,data.disabled),last=turns.at(-1).analysis
  if(turns.length>1||Object.hasOwn(extraMethods,last.id)||['used','optional'].includes(last.state)&&!k.startsWith('ex')||
   last.state==='gap'&&!route(last.id)||last.state==='unknown'&&/讨论或引用材料|已跳过/.test(last.note)){
   mode='check';turn=-1;draft='';return paint(true)
  }
  if(hits().length){
   if(replay){const first=fragments().slice(0,24).findIndex(x=>candidates(x,data.disabled).length);selectedLine=first}
   return choose(hits()[0].id)
  }
  mode='unclassified'
 }else if(k==='back'||k==='clear'){
  const old=task;reset();if(k==='back')task=old
 }else if(k==='history')mode='history'
 else if(k==='all'){mode='unclassified';topic=''}
 else if(k.startsWith('line')){
  selectedLine=+k.slice(4)
  if(hits().length)return choose(hits()[0].id)
  mode='unclassified'
 }
 else if(k.startsWith('pick'))return choose(k.slice(4))
 else if(k.startsWith('plan')||k.startsWith('swap')){plan=+k.slice(4);draft='';return paint()}
 else if(k==='guide'&&plan===-1){mode='choice';return showCompare()}
 else if(['guide','demo','explain'].includes(k)){
  if(k==='explain'){if(!quiz.result)exposure.add(project+'|'+topic+'|'+quiz.item);advanced=false;draft='';if(plan<0)plan=branch(route(topic),evidence())}
  if(plan<0)plan=0
  if(!status(topic).trained)await add({topic,type:'lesson'})
  compact=k==='guide'&&status(topic).level==='compact'
  mode='advice'
 }else if(k==='test')return ask(topic)
 else if(k.startsWith('due')){const id=k.slice(3);return ask(id,status(id).ready[0])}
 else if(k==='random'){
  const a=openRoutes().filter(r=>status(r.id).seen.filter(i=>i<2).length<2)
  if(!a.length)throw Error('本轮新题已做完。可从各主题重复练习，或在记录里查看复查时间。')
  reset();return ask(a[Math.floor(Math.random()*a.length)].id)
 }else if(k==='hint'){quiz.hint=true;exposure.add(project+'|'+topic+'|'+quiz.item)}
 else if(k.startsWith('ans')||k.startsWith('reason')){
  if(quiz.item>=2&&k.startsWith('ans')){quiz.pick=+k.slice(3);return paint()}
  const choice=quiz.pick??+k.slice(3), reason=quiz.item>=2?+k.slice(6):undefined
  if(!quiz.shown)await add({topic,type:'quiz',item:quiz.item,hint:quiz.hint,choice,reason})
  quiz.result={correct:choice===0&&(!reason),reasonMiss:choice===0&&reason===1}
 }else if(k==='work')mode='work'
 else if(k==='return')mode=advanced?'opportunities':'advice'
 else if(k==='save'){
  await add({topic,type:'work',plan,advanced,paired:$('#paired').checked,actor:val('actor'),help:val('degree'),outcome:val('outcome'),proof:val('proof'),before:val('before'),after:val('after')})
  mode='history'
 }else if(k==='persist'){
  if(!confirm(data.on?'停止后保留旧记录，但不再引用。切回本页模式？':'仅为此项目保存今后的示范主题、熟悉度、答题表现、帮助程度和主动填写的复盘。授权项目的 Wingtip 求助可参考摘要，原输入不随之保存。继续？'))return
  data=await act(data.on?'disable':'enable');topic='';quiz=null
 }else if(k.startsWith('del')||k==='erase'){
  const id=k==='erase'?'*':k.slice(3)
  if(!confirm(id==='*'?'同时清空本页和当前项目保存的练习与复盘记录？':logs().some(x=>x.id===id&&x.type==='lesson')?'删除这次示范？其延迟复查将转为历史，重新看示范满一天后可开始新一轮。':'删除这条记录并重新计算？'))return
  if(project&&(data.on||id==='*'))data=await act('erase',{id})
  mem=erasePractice(mem,id)
  if(id==='*')exposure.clear()
 }else if(k==='copy'||k==='transfer'){
  const el=$(k==='copy'?'#s-draft':'#transfer')
  try{await navigator.clipboard.writeText(el.value);ctx.toast('已复制，粘贴前可以继续修改。')}
  catch{el.focus();el.select();ctx.toast('已选中文字，请按 Ctrl+C 复制。')}
  return
 }
 paint(true)
}
function showCompare(){
 const r=route(topic)
 ctx.show('比较三种做法',r.plans.map(([a,b,c,d])=>'<div class="stack">'+h(a+' · '+b,c)+h('核对',d)+'</div>').join('')+'<p>关闭后在原页选择符合实际的条件。</p>')
}
