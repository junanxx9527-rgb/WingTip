'use strict'
const D=window.LIFT, el=id=>document.getElementById(id), view=el('view')
const esc=x=>String(x??'未交付').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
const num=(x,d=2)=>Number(x).toFixed(d).replace(/\.?0+$/,'')||'0'
const signed=x=>(x>0?'+':'')+num(x)
const pct=x=>num(x)+'%', rel=x=>x==null?'无基线':signed(x)+'%'
const tone=x=>x>0?'more':x<0?'less':''
const gap=x=>'<b class="'+tone(x)+'">'+signed(x)+'</b>'
const interval=r=>r.flat?'无变异＊':num(r.lo)+' 至 '+num(r.hi)
const pv=x=>x==null?'—':x<.001?'&lt;0.001':x.toFixed(3)
const ratio=r=>r.b+'/'+r.n+' · '+pct(r.rate)
const table=(head,rows,cls='')=>'<div class="scroll" tabindex="0" role="region" aria-label="数据表，可横向滚动"><table class="'+cls+'"><thead><tr>'+head.map(t=>'<th scope="col">'+t+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((c,i)=>i?'<td>'+c+'</td>':'<th scope="row">'+c+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>'
const opts=(items,val)=>items.map(([k,v])=>'<option value="'+esc(k)+'"'+(k==val?' selected':'')+'>'+esc(v)+'</option>').join('')
const select=(id,name,items,val)=>'<label for="'+id+'">'+name+'</label><select id="'+id+'">'+opts(items,val)+'</select>'
const fieldRows=(metric='hit',category='全部')=>D.field.filter(r=>r.category===category&&r.metric===metric&&r.ref==='A')
const jump=(task,arm,text,cls='')=>'<button class="'+cls+'" data-task="'+task+'" data-arm="'+arm+'">'+esc(text)+'</button>'
const general=D.overall.filter(r=>/^G/.test(r.arm)),allArms=D.overall.slice(1),tasks=D.byTask.filter(x=>x.arm==='A')
const pref=fieldRows()[1],max=Math.max(...general.map(r=>r.delta)),min=Math.min(...general.map(r=>r.delta))
const tile=(name,v,unit,note)=>'<article><p>'+name+'</p><strong>'+v+'<small>'+unit+'</small></strong><p>'+note+'</p></article>'
el('headline').innerHTML=tile('完整请求 · 普通组通过率',pct(D.overall[0].rate),'',D.overall[0].b+' / 288 题通过 · 不用工具')+
 tile('六条通用提示 · 通过率变化',signed(min)+' 至 '+signed(max),'百分点','对照普通请求 · 同文复测 '+signed(D.overall[1].delta)+' 点')+
 tile('有两种口径 · 说清偏好',signed(pref.delta),'百分点','首轮命中目标 '+pref.a+'/16 → '+pref.b+'/16 · 只读文件')
let state={task:1,arm:'G1',metric:'hit',category:'全部',fa:'P'}
const note='<p class="note">差值和区间都用百分点。相对提升以普通组为分母。进 / 退指从错变对 / 从对变错。＊所有配对差相同，重采样区间退化，无法证明两者等效。</p>'
function summary(rows,field=false){
 return table(['方法','通过数 · 比例','差值','相对提升','进 / 退','95% 区间','校正 p','均时 / 秒'],rows.map(r=>{
  const u=D.meta[field?'field':'main'].arms[r.arm]
  const title=r.arm==='A'?r.name:field?'<button data-fa="'+r.arm+'">'+r.name+'</button>':jump(state.task,r.arm,r.name)
  return [title,ratio(r),...(r.arm==='A'?['—','—','—','—','—']:[gap(r.delta),rel(r.relative),r.win+' / '+r.loss,interval(r),pv(r.holm)]),num(u.seconds,1)]
 }))
}
function main(){
 const n=D.overall.filter(x=>x.large).length
 view.innerHTML='<h2>材料和要求已经齐全时</h2><p>每组用相同的 288 道题。8 个主比较中，'+n+' 个达到事先定义的大幅提升标准。普通组已通过 97.22%，最多还能提高 2.78 个百分点。点方法名称查看分任务结果。</p>'+summary(D.overall)+note+
 '<p>同文复测只重复原话。S、T 在每道题上分别追加不同的场景方法，整体差值只代表这套组合。均时按每次含 18 题的会话计算。</p>'+
 '<details><summary>查看常规题与复杂题</summary>'+table(['方法','常规通过率','差值','复杂通过率','差值'],D.overall.map(r=>{
  const [a,b]=D.levels.filter(x=>x.arm===r.arm)
  return [r.name,ratio(a),gap(a.delta),ratio(b),gap(b.delta)]
 }))+'</details><details><summary>查看实际追加的六句话</summary>'+general.map(r=>'<h3>'+r.name+'</h3><blockquote>'+esc(D.byTask.find(x=>x.arm===r.arm).tip)+'</blockquote>').join('')+'</details>'
}
function grid(focus=false){
 const all=allArms.map(r=>r.arm)
 view.innerHTML='<h2>同一句建议，换个任务会怎样？</h2><p>每格是相对普通组的通过率变化，单位为百分点。每类只有 16 对，一题就会改变 6.25 个百分点。点格子查看原题和成品。S、T 每行对应不同做法。</p>'+
 '<div id="picker" class="tools"></div><div id="example"></div><details open><summary>18 类任务的全部变化</summary>'+
 table(['任务','同文复测','专家角色','依赖拆解','找反例','异路复核','逐条验收','绑定证据','场景 S','场景 T'],tasks.map(r=>[r.category,...all.map(a=>{
  const x=D.byTask.find(z=>z.task===r.task&&z.arm===a)
  return jump(r.task,a,(['S','T'].includes(a)?x.method+'  ':'')+signed(x.delta),tone(x.delta))
 })]),'grid')+'</details>'+note
 detail(focus)
}
function detail(focus){
 const rows=D.byTask.filter(r=>r.task===state.task&&r.arm!=='A')
 const r=rows.find(x=>x.arm===state.arm)
 el('picker').innerHTML=select('task','任务',tasks.map(x=>[x.task,x.category]),state.task)+select('arm','方法',rows.map(x=>[x.arm,x.method+' · '+x.name]),state.arm)
 for(const b of view.querySelectorAll('[data-task]'))b.classList.toggle('chosen',+b.dataset.task===r.task&&b.dataset.arm===r.arm)
 const sets=D.products.filter(p=>p.task===r.task)
 const scoreLabel=p=>[p.answers.A[0]?'对':'错',p.answers[r.arm][0]?'对':'错'].join(' → ')
 const first=sets.find(p=>p.answers.A[0]!==p.answers[r.arm][0])||sets[0]
 el('example').innerHTML='<section class="sample"><div class="row"><h3>'+r.category+' · '+esc(r.name)+'</h3><b>'+r.a+' → '+r.b+' / '+r.n+'　'+gap(r.delta)+' 个百分点</b></div><blockquote>'+esc(r.tip||'原话不改，重新运行一次。')+'</blockquote>'+
 '<p>相对提升 '+rel(r.relative)+'，95% 区间 '+interval(r)+'。进 '+r.win+'，退 '+r.loss+'，同对 '+r.both+'，同错 '+r.neither+'。改用同文复测作对照，差值 '+signed(r.vsA2)+' 个百分点。</p>'+
 (r.arm==='S'||r.arm==='T'?'<p>这是该场景中的一句改写。同一批次还有其他题目的提示，无法单独归因于整条知识库方法。</p>':'')+
 (r.method==='M04'?'<p>这道题已经给出两种预算。想看用户补充偏好有多大用处，可以另查文件实作。</p><button data-tab="field">看补充偏好的对照</button>':'')+
 '<div class="tools">'+select('block','查看原题',sets.map(p=>[p.block,'第 '+(p.block+1)+' 组 · '+p.level+' · '+scoreLabel(p)]),first.block)+'</div><div id="answers"></div></section>'
 const paint=()=>{
  const p=sets.find(x=>x.block===+el('block').value)
  el('answers').innerHTML='<p>'+esc(p.q)+'</p><div class="cols">'+['A',r.arm].map(a=>'<article><h3>'+(a==='A'?'普通组':r.name)+' · '+(p.answers[a][0]?'通过':'未通过')+'</h3><div class="answer">'+esc(p.answers[a][1])+'</div></article>').join('')+'</div><p>验收依据　'+esc(p.a)+'</p>'
 }
 el('block').onchange=paint;paint()
 if(focus)el('picker').scrollIntoView({block:'start'})
}
function field(){
 const categories=['全部',...new Set(D.field.filter(x=>x.category!=='全部').map(x=>x.category))]
 const rs=fieldRows(state.metric,state.category)
 const metrics=[['hit','首轮命中预定目标'],['valid','符合任一公开口径'],['match','选中预定口径']]
 view.innerHTML='<h2>文件实作 · 说清偏好和要求复核</h2><p>每题有两个合理口径，预先选定其中一个。未说明时允许自选，不追问。选了另一种且算对，仍满足公开要求。只有预定口径与结果同时正确才算首轮命中。</p>'+
 '<blockquote>例如，给六个人约会议，最早能凑齐五人，再等 15 分钟就能全到。说一句“这次优先最早开会”，会改变推荐时间。四组按各自所选口径都做对了，差别在于是否选中预定目标。</blockquote>'+
 '<div class="tools">'+select('metric','指标',metrics,state.metric)+select('category','任务',categories.map(x=>[x,x]),state.category)+'</div>'+
 summary(rs,true)+note+'<p>只有全部任务的首轮命中率做了三次主比较。每类仅 4 对，一题占 25 个百分点。所有文件组均可自行用工具，均时是该方法在全部 16 次会话中的平均值。</p>'+
 '<details><summary>两个因素各自带来多少变化？</summary><p>偏好效应取 P−A 与 PV−V 的平均，复核效应取 V−A 与 PV−P 的平均。交互差为 PV−P−V+A。以下仅作探索。</p>'+
 table(['因素','配对数','差值','95% 区间'],D.effects.filter(x=>x.metric===state.metric&&x.category===state.category).map(x=>[({'P':'告知偏好','V':'程序复核','P×V':'交互差'})[x.contrast],x.n,gap(x.delta),interval(x)]))+'</details>'+
 '<section class="sample" id="fieldExample"></section>'
 fieldExample()
}
function fieldExample(){
 const list=D.examples.filter(x=>state.category==='全部'||D.field.filter(z=>z.category!=='全部'&&z.ref==='A'&&z.arm==='A'&&z.metric==='hit')[x.family].category===state.category)
 const first=list.find(c=>c.outputs.A.hit!==c.outputs[state.fa].hit)||list[0]
 el('fieldExample').innerHTML='<h3>检查原始交付</h3><div class="tools">'+select('fcase','文件任务',list.map(c=>[c.block,(c.block+1)+' · '+c.base.split('。')[0]]),first.block)+select('fa','比较方法',fieldRows().slice(1).map(r=>[r.arm,r.name]),state.fa)+'</div><div id="fanswer"></div>'
 const paint=()=>{
  const c=list.find(x=>x.block===+el('fcase').value),a=state.fa=el('fa').value
  el('fanswer').innerHTML='<p>'+esc(c.base)+'</p><blockquote>'+esc((a.includes('P')?c.preference:'')+(a.includes('V')?D.verify:''))+'</blockquote>'+
  '<div class="cols">'+['A',a].map(k=>{
   const v=c.outputs[k];return '<article><h3>'+fieldRows().find(r=>r.arm===k).name+' · '+(v.hit?'命中预定目标':v.valid?'符合另一口径':'未通过')+'</h3><div class="answer">'+esc(v.choice)+'　'+esc(JSON.stringify(v.value))+'</div></article>'
  }).join('')+'</div><p>预定口径 '+esc(c.target)+'　'+esc(JSON.stringify(c.answers[c.options.indexOf(c.target)]))+'</p><p>'+esc(c.files['rules.txt'])+'</p>'+
  Object.entries(c.files).filter(([k])=>k!=='rules.txt').map(([name,body])=>'<details><summary>查看原始材料 · '+esc(name)+'</summary><pre class="answer">'+esc(body)+'</pre></details>').join('')
 }
 el('fcase').onchange=el('fa').onchange=paint;paint()
}
function about(){
 view.innerHTML='<h2>两项实验分开读</h2><p>指定 gpt-6.3-astra，推理强度 medium，单个会话限时 360 秒。所有题目使用虚构材料。实验开始前固定生成器、评分器、题目、顺序与对照。实际服务端版本不可见。</p>'+
 table(['实验','CLI 版本','正式会话','成功回执','有成功命令的会话','连接补发'],Object.entries(D.meta).map(([k,v])=>[k==='main'?'材料内':'文件实作',esc(v.cli),Object.values(v.arms).reduce((n,x)=>n+x.sessions,0),v.statuses.ok||0,Object.values(v.arms).reduce((n,x)=>n+x.tool_ok,0),v.retries.length]))+
 '<h3 class="ruled">为什么题目很多，结论却很克制？</h3><p>材料内每组一次答 18 题，同组共享上下文。按 16 个区组重采样，不能把 2,880 份交付视为彼此独立。文件实作有 16 个配对任务，每类四个，偏好特意做了均衡分配。两项实验使用不同 CLI，不能相互比较绝对分数。12 月 28 日因额度中断，29 日用相同版本接续。均时不包含中断等待。</p>'+
 '<h3>怎样算大幅提升？</h3><p>预先要求提升至少 10 个百分点、配对重采样 95% 区间下界大于零，且双侧精确符号翻转检验经 Holm 校正后 p 小于 0.05。分别校正八项和三项主比较。区间由 20,000 次重采样得到，未对多重比较调宽。按类结果仅供探索。</p>'+
 '<h3>怎样使用这些建议？</h3><p>优先补充会改变结果、且材料里找不到的偏好。看到大幅波动时，先看同文复测和退步题。表中没观察到增益，不能推论其它场景一定没用。评测只检查最终成品，不能证明模型在内部照做了。</p>'+
 '<h3>还没回答哪些问题？</h3><p>文案只验字词位置等硬约束。界面、发布、客服和交接是材料内模拟。没有测审美、真人学习、主动提醒采纳、真实生产发布或长周期返工。结果不代表所有用户的平均生产力。原始回执与统计脚本保存在 experiments/codex-lift。</p>'
}
function tab(key,focus=false){
 for(const b of document.querySelectorAll('nav [data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===key))
 ;({main,grid,field,about})[key](focus)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.tab)tab(b.dataset.tab)
 if(b.dataset.task){state.task=+b.dataset.task;state.arm=b.dataset.arm;tab('grid',true)}
 if(b.dataset.fa){state.fa=b.dataset.fa;fieldExample();el('fieldExample').scrollIntoView()}
})
view.addEventListener('change',e=>{
 const {id,value}=e.target
 if(id==='task'||id==='arm'){state[id]=id==='task'?+value:value;detail(false)}
 if(id==='metric'||id==='category'){state[id]=value;field()}
})
const deep=D.byTask.find(r=>r.method===location.hash.slice(1)&&['S','T'].includes(r.arm))
if(deep){state.arm=deep.arm;state.task=deep.task;tab('grid',true)}else tab('main')
