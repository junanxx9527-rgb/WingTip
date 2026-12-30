const {studio,evidenceLinks}=await import('./studio.js').catch(()=>({studio({main}){main.innerHTML='<div class="card pad"><h2>请重新打开 Wingtip</h2><p>本页连接的旧管理器无法加载新版导师。请双击「启动 Wingtip.cmd」，或从托盘打开协作导师。</p></div>'}}))
import {mark,brand,skyInk,journal,ic} from './art.js'
const $=s=>document.querySelector(s),main=$('main'),dialog=$('dialog')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))
let token=location.hash.slice(1).split('.')[0]||sessionStorage.getItem('wingtip'),state,page='studio',timer,project,selected,search='',favorites=false,draft={},prepared,activeId
if(token){sessionStorage.setItem('wingtip',token);history.replaceState(null,'','/')}
document.documentElement.classList.toggle('dark',localStorage.getItem('theme')==='dark')
const btn=(action,title,cls='',icon='',v='')=>`<button type="button" class="${cls}" data-action="${action}" data-id="${esc(v)}">${icon?ic(icon):''}${esc(title)}</button>`
const icon=(a,k,t)=>`<button class="icon" title="${t}" aria-label="${t}" data-action="${a}">${ic(k)}</button>`
const tag=(t,g=false)=>`<span class="tag ${g?'good':''}">${esc(t)}</span>`
const check=(id,label,on)=>`<label class="inline"><input id="${id}" type="checkbox" ${on?'checked':''}>${esc(label)}</label>`
const field=(id,label,v='',area=false)=>`<label>${esc(label)}${area?`<textarea maxlength="6000" id="${id}">${esc(v)}</textarea>`:`<input id="${id}" value="${esc(v)}">`}</label>`
const options=(arr,v)=>arr.map(([k,t])=>`<option value="${esc(k)}" ${v===k?'selected':''}>${esc(t)}</option>`).join('')
const select=(id,label,arr,v)=>`<label>${label}<select id="${id}">${options(arr,v)}</select></label>`
const val=id=>$('#'+id)?.value?.trim()||'',on=id=>!!$('#'+id)?.checked
const part=(title,v)=>`<div><h3>${esc(title)}</h3><p class="prose">${esc(v)}</p></div>`
const bottom=(...s)=>`<div class="bottom">${s.join('')}</div>`,cancel=btn('close','取消')
const date=t=>t?new Date(t).toLocaleString('zh-CN'):'尚无记录'
const titles={ready:'已验证 · 仅求助',paused:'已暂停',pending:'待验证',off:'已解除'}
const stages={draft:'本地草稿',submitted:'等待初审',review:'同行评审',reviewed:'评审已通过',assigned:'待冻结方案',frozen:'等待复现结果',replicated:'复现完成',published:'已在本地发表',revise:'待修订',reject:'已拒稿',retracted:'已撤回'}
const roles={author:'作者',editor:'编辑',reviewer:'评审人',replicator:'复现者',maintainer:'方法维护者'}
async function api(op,data={}){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Wingtip':token||''},body:JSON.stringify({...data,op})})
 const result=await r.json();if(!r.ok)throw Error(result.error)
 return result
}
function toast(t){
 const el=$('#toast');clearTimeout(timer);el.textContent=t;el.hidden=false;timer=setTimeout(()=>el.hidden=true,4400)
}
function show(title,body,wide=false){
 dialog.className=wide?'wide':''
 dialog.innerHTML=`<div class="top row between"><h2 id="dialogTitle">${esc(title)}</h2>${icon('close','X','关闭')}</div><div class="pad stack">${body}<div class="error" role="alert"></div></div>`
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function failure(e){
 const message=e.message==='Failed to fetch'?'管理器连接已中断，请重新启动。':e.message
 if(dialog.open){const box=$('.error');box.textContent=message;box.scrollIntoView({block:'nearest'})}
 else toast(message)
}
async function refresh(){state=await api('state');if(!state.local&&['home','studio'].includes(page))page='library';render()}
function render(){
 const nav=[...(state.local?[['studio','协作导师','Sparkles'],['home','插件接入','Plug']]:[]),['library','研究论文','BookOpen'],['mine',state.who.role==='author'?'我的投稿':'分配事项','NotebookPen']]
 $('header').innerHTML=`<div class="wrap"><button class="word" data-action="${nav[0][0]}">${mark}Wingtip</button><nav>${nav.map(([a,t,k])=>btn(a,t,a===page?'active':'',k)).join('')}</nav><div class="tools"><small><i class="dot"></i> 本地运行</small>${icon('help','CircleHelp','使用帮助')}${icon('theme',document.documentElement.classList.contains('dark')?'Sun':'Moon','切换明暗主题')}${state.who.role==='author'?btn('new','投稿','primary','PencilLine'):tag(roles[state.who.role])}</div></div>`
 $('footer').innerHTML=`<span>${ic('ShieldCheck')} 本机管理器 · 智能提醒使用 Codex 额度</span><span>Wingtip 1.3　${esc(state.who.id)} · ${roles[state.who.role]}</span>${state.local?btn('stop','关闭管理器','link'):''}`
 if(page==='studio')studio({state,api,esc,ic,toast,show,main,dialog,failure})
 else main.classList.remove('studio')
 if(page==='home')home()
 if(page==='library')library()
 if(page==='mine')mine()
}
const head=(title,sub,action='')=>`<div class="head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div>${action}</div>`
function home(){
 const p=state.projects.find(x=>state.desktop.live&&x.project===state.desktop.project)||state.projects.find(x=>x.status==='ready')||state.projects.find(x=>x.status!=='off')
 const watching=state.desktop?.live
 const agents=[['Codex',watching?(state.desktop.muted?'桌面跟随 · 静音中':'桌面跟随 · 试用中'):p?titles[p.status]:state.host?.build||'原会话求助 · 按项目授权'],['Claude Code','终端会话'],['Antigravity','编辑器会话']]
 main.innerHTML=head('插件接入','选择常用的智能体，在原会话里获得协作建议。',btn('detect',state.host?'重新检测':'检测本机','link','ScanLine'))+
 `<div class="grid"><div><section class="card agents">${agents.map(([t,s],i)=>`<div class="agent">${brand(i)}<div><h2>${t}</h2><p>${esc(s)}</p></div>${i?tag('暂未开放'):btn(p||state.installed?'projects':'connect',p||state.installed?'管理插件':'接入插件','primary',p?'Settings2':'Plus')}</div>`).join('')}</section>
 <div class="info"><h3 class="row">${ic('ShieldCheck')} 由你决定分享什么</h3><p>${watching?(state.desktop.smart?.on?'已开启智能提醒。仅本项目新发文字和最终回复交给 Codex 模型。草稿仅在本机判断，可在桌面设置中关闭智能提醒。':'只在本机检查开启后的新消息。输入时提醒和智能提醒均可在桌面设置中单独开关。'):'默认只分析你主动提供的片段，不读取历史会话。个人记录需单独开启，随时可以暂停或撤销授权。'}</p>${p?.status==='ready'?btn('desktop','桌面提醒设置','link','Settings2',p.project):''}${state.projects.length&&!p&&!state.installed?btn('projects','管理保留的个人记录','link'):''}</div></div>
 <section class="card"><div class="art">${skyInk}<h2>${watching?'桌面指导':p?.status==='ready'?'开始求助':'第一次使用'}</h2></div><div class="steps">${(watching?[['照常和 Codex 对话','跟随新消息，可单独开启输入时提醒。'],['看看输入框附近','直接看建议，移到贴图上就能复制。'],['决定要不要采纳','复制后自行发送。也可以忽略或静音。']]:p?.status==='ready'?[['打开已验证的项目','在项目根目录的新会话中选择 wingtip:coach。'],['说清卡在哪一步','例如“请用 Wingtip 核对这份验收结果”。'],['决定下一步','查看依据、反例和建议，自行决定是否执行。']]:[['选择项目和权限','确认接入范围，决定是否保留判断记录。'],['验证 Codex 连接','发送空白测试事件，收到回执后启用。'],['回到原来的工作','在 Codex 里说“用 Wingtip 帮我看看”。']]).map(([t,s],i)=>`<div class="step"><b class="index">${i+1}</b><div><h3>${t}</h3><p>${s}</p></div></div>`).join('')}</div></section></div>
 <section class="card book">${journal}<div><h2>先看看有哪些协作方法</h2><p>读一条方法的依据和反例，再决定是否用在自己的项目里。</p></div><div class="row right">${btn('trial','体验判断','','Sparkles')}${btn('library','浏览研究','link','BookOpen')}</div></section>`
}
function trial(m='M01'){
 const choices=[['M01','是否继续重试'],['M03','先做哪一步'],['M07','复用是否划算']]
 const conditions=m==='M01'?select('kind','两次尝试的条件',[['stuck','同一输入、同一错误，没有新信息'],['progress','同一批用例，有进展'],['subset','末轮缩小了检查范围'],['planned','计划内的重复实验'],['covered','执行者已准备核查配置']])+field('entry','启动入口','桌面快捷方式'):
 m==='M03'?select('kind','当前主要风险',[['local','尚未确认页面布局和操作顺序'],['global','全书的跨章引用可能断链'],['explore','希望探索整套视觉风格']]):
 '<div class="numbers">'+[['count','剩余份数',6],['manual','每份手动耗时（分钟）',8],['setup','搭建耗时（分钟）',18],['review','每份复核耗时（分钟）',3]].map(([k,t,n])=>'<label>'+t+'<input type="number" min="0" id="'+k+'" value="'+n+'"></label>').join('')+'</div>'
 show('体验导师判断','<small>与插件共用判断规则 · 可修改示例条件，不读取项目，不留存结果。</small>'+select('scenario','想判断什么',choices,m)+conditions+'<section id="judgment" aria-live="polite"></section>')
 $('#scenario').onchange=()=>trial(val('scenario')).catch(failure)
 for(const input of dialog.querySelectorAll('#kind,input'))input.oninput=()=>calculate().catch(failure)
 return calculate()
}
let calculation=0
async function calculate(){
 const i=++calculation,m=val('scenario'),kind=val('kind'),entry=val('entry'),box=$('#judgment')
 let question,facts={}
 if(m==='M07'){
  for(const k of ['count','manual','setup','review']){
   if(!val(k)||Number(val(k))<0||!Number.isFinite(+val(k))||k==='count'&&!Number.isInteger(+val(k))){box.textContent='请填写非负耗时和整数份数。';return}
   facts[k]=+val(k)
  }
  facts.comparable=true
  question='同样的转换还剩 '+facts.count+' 份，值得复用吗？'
 }else if(m==='M03'){
  question={local:'页面布局已经返工两次，下一步怎么做？',global:'全书跨章引用怎么验收？',explore:'想探索整套视觉风格，先做一页吗？'}[kind]
  facts={global:kind==='global',explore:kind==='explore'}
 }else{
  if(!entry){box.textContent='请填写启动入口。';return}
  const row=(n,total=40)=>{const cases=Array.from({length:total},(_,i)=>String(i+1));return {entry,config:'A',cases,failed:cases.slice(0,n),skipped:[]}}
  const progress=['progress','subset'].includes(kind)
  question=progress?'失败从 12 项降到 5 项再降到 1 项，能继续吗？':'两轮都在读取配置时退出，还要改登录页面吗？'
  facts=progress?{attempts:[row(12),row(5),row(1,kind==='subset'?3:40)]}:{entry,errors:['配置缺失','配置缺失'],comparable:true,noNew:true,planned:kind==='planned',covered:kind==='covered'}
 }
 const a=await api('trial',{method:m,question,facts})
 if(i!==calculation)return
 box.innerHTML='<p class="prose">'+esc(question)+'</p><div class="info stack"><div class="row">'+mark+'<b>Wingtip</b>'+tag(a.method?a.method+' · 候选方法':'事实核对')+'</div><h3>'+esc(a.action)+'</h3>'+part('依据',a.why)+part('如何确认',a.check)+'<details><summary>查看适用边界</summary><p>'+esc(a.counter)+'</p></details></div>'
}
async function detect(){
 try{await api('detect', {exe:val('custom')||state.host?.exe});await refresh()}
 catch(e){show('检测 Codex',part('未能确认宿主',e.message)+field('custom','手动指定 codex.exe 绝对路径')+bottom(btn('detect','重试','primary')));return false}
 return true
}
function draftReceipt(d){
 if(!d.live||d.project!==project)return '跟随已断开或已切换项目，请刷新状态。'
 if(!d.drafts||d.muted)return '输入时提醒已暂停。'
 return (d.draftState||'正在连接')+'。本次已收到 '+(d.draftChanges||0)+' 次输入变化，发送前弹出 '+(d.draftShown||0)+' 次。'+(d.placed?'上次显示位置在'+({fixed:'自定义位置',message:'已发送的原句旁',phrase:'建议修改的短语旁',caret:'文字光标旁',editor:'输入框旁',window:'Codex 窗口内',screen:'桌面右下角'}[d.placed]||'桌面上')+'。':'')
}
function smartReceipt(ai){
 const location=ai.placement==='unlocated'?'上次没能确认原句位置，已跳过贴图。':ai.placement==='message'?'上次贴图已显示在原句旁。':''
 return location+'今日已发起 '+ai.today+' / '+ai.dailyLimit+' 次。'+(ai.on?(ai.last||'等待监听器连接')+'。模型建议 '+(ai.guides||0)+' 次，静默 '+(ai.quiet||0)+' 次，过期或略过 '+(ai.stale||0)+' 次，异常 '+(ai.errors||0)+' 次。'+(ai.ms?'最近耗时 '+(ai.ms/1000).toFixed(1)+' 秒。':''):'关闭时只用本机规则。模型不可用或达到上限也会切回本机判断。')
}
const positionText=d=>d.fixed?'普通贴图已固定。AI 贴图仍会自动找原句。':'AI 贴图自动指向问题原句。普通贴图优先靠近原句或输入框。'
async function placementPanel(){
 const d=await api('desktop',{action:'status'})
 show('贴图位置','<div class="stack"><strong id="placement-state">'+positionText(d)+'</strong><p>开启智能提醒后，AI 在当前 Codex 对话中找到原句才会贴出建议。原句滚走或切换窗口时，贴图会收起。</p><p>以下试放和拖动只设置普通贴图的位置，所有项目共用。</p>'+
 bottom(btn('autoPlace','恢复自动定位'),btn('place','显示可拖动贴图','primary','ScanLine'))+
 '<small>试放贴图无需开启跟随，不会读取对话或调用模型。</small></div>')
}
let readingStatus=false
setInterval(async()=>{
 const el=$('#draft-receipt'),ai=$('#smart-receipt'),place=$('#placement-state')
 if(!dialog.open||(!el&&!ai&&!place)||document.hidden||readingStatus)return
 readingStatus=true
 try{
  const data=await api('desktop',{action:'status'})
  if(place?.isConnected)place.textContent=positionText(data)
  if(el?.isConnected)el.textContent=draftReceipt(data)
  if(ai?.isConnected&&data.smart)ai.textContent=data.project===project?smartReceipt(data.smart):'跟随已切换，请刷新。'
 }catch{for(const item of [el,ai])if(item?.isConnected)item.textContent='没有收到桌面助手的回复，请重新打开 Wingtip。'}
 finally{readingStatus=false}
},1200)
async function desktopPanel(message=''){
 const d=await api('desktop',{action:'status'}),active=d.live&&d.project===project
 const ai=d.smart
 const intelligence=d.project===project&&d.enabled&&ai?'<div class="info stack">'+part('智能提醒 · '+(ai.on?(active&&!d.muted&&!d.problem?'已开启':'等待跟随恢复'):'未开启'),
  ai.model+' · '+ai.effort+'。对照交互知识库评估最近 15 分钟内同一会话最多 4 条新发文字及最终回复。草稿仅在本机判断。迁移例外、工具消息和附件不交给提醒模型。会额外使用 Codex 额度。')+
  '<p id="smart-receipt">'+esc(smartReceipt(ai))+'</p>'+
  (ai.on?bottom(btn('desktopControl','关闭智能提醒','','','smartOff'),btn('desktopControl','用示例检验模型（1 次）','','','smartProbe')):check('smartConsent','允许以上内容交给当前 Codex 服务判断，使用现有额度。')+bottom(btn('desktopControl','开启智能提醒','primary','','smartOn')))+'</div>':''
 const controls=active?bottom(btn('desktopControl',d.muted?'恢复提醒':'全部静音','','',d.muted?'unmute':'mute'),btn('desktopControl','停止跟随','danger','','off')):
 check('followConsent','同意仅跟随这个项目开启后的新消息，切换项目将停止原来的跟随。')+bottom(btn('desktopControl','开启桌面跟随','primary','','on'))
 show('Wingtip · 桌面提醒',tag(active?d.problem|| (d.muted?'静音中':'跟随中 · 试用版'):d.enabled&&d.project===project?'连接中断':'未跟随',active&&!d.problem)+part('项目',project)+intelligence+
 (d.project===project&&d.exception?part('迁移会话例外 · 尾号 '+d.exception,'另含一段旧目录会话，只跟随新发消息与最终回复。不会读取它的草稿。移除后不再接续。')+btn('desktopControl','移除迁移例外','danger','','removeException'):'')+
 (active?'<div class="info stack"><h3>在原句旁直接看改法</h3><p>AI 自动找到对话里需要改的那句话，在旁边贴出建议。找不到唯一可见的原句就跳过。点正文看原因和核对方法，悬停可复制或关闭。</p>'+bottom(btn('placement','贴图位置'),btn('desktopControl','显示示例','primary','','test'))+(message?'<p>'+esc(message)+'</p>':'')+'</div>':'')+
 (active?(d.drafts?'<div class="stack"><h3>输入时提醒</h3><p id="draft-receipt">'+esc(draftReceipt(d))+'</p><p>在这个项目已打开的 Codex 对话里，单独输入 <strong>这个不行，再改改</strong>。停五秒看看光标附近，然后删掉就好，不用发送。</p><small>等 Codex 把草稿存到本机后才会判断。普通输入不用提醒，同类建议半小时内只出现一次。</small></div>':part('输入时提醒','未开启。开启后仅读取相同项目已匹配会话的本地草稿，停笔后判断，不保存原文。'))+
 (d.drafts?bottom(btn('desktopControl','仅跟随已发送内容','','','sentOnly')):check('draftConsent','允许读取当前项目的 Codex 本地草稿')+bottom(btn('desktopControl','开启输入时提醒','primary','','drafts'))):'')+
 (active?part('提醒之后发生了什么',d.observing?
  (d.counts?'提示 '+d.counts.cards+' 次。其中 '+d.counts.replies+' 次在三分钟内有下一句，'+d.counts.signals+' 次出现相关表达。主动反馈中，点了 '+(d.counts.useful||0)+' 次有帮助、'+(d.counts.interrupt||0)+' 次打扰、'+(d.counts.known||0)+' 次我会了、'+(d.counts.skip||0)+' 次本对话略过。':'正在等待统计回执。')+'例如，设计反馈同时写明保留项和局部改动。这只能说明措辞吻合，不能证明提醒有效或已经学会。':
  '可选。仅汇总提醒次数、主动反馈次数、同一会话三分钟内的下一句和其中出现相关表达的次数。只留本次运行的总数，不保存原文，不影响能力判断。')+
  (d.observing?bottom(btn('desktopControl','关闭并清空统计','','','forgetCounts')):bottom(btn('desktopControl','开启本次提醒统计','','','observe'))):'')+
 part('日常实测',d.project===project&&d.fieldOn?'已开启 · 本机跨天保存结构化反馈。':'与本次提醒统计分开管理。')+bottom(btn('field','查看日常实测','','',project))+
 part('哪些内容会被使用','跟随项目中新发的文字和最终回复。输入时提醒单独控制。不截图，不监听键盘。仅开启智能提醒时另调模型。相邻消息在内存中保留约 15 分钟。每个会话半小时最多两次，间隔至少五分钟。')+
 part('怎么停止','悬浮提示不自动发送。关闭管理器后托盘仍工作，可在此页或托盘菜单停止。暂停或撤销项目会停止跟随。')+
 (active?part('本次连接',d.threads+' 个会话 · 收到 '+d.received+' 条可见消息 · 已提示 '+d.shown+' 次。最后消息 '+date(d.last)):'')+
 controls+bottom(btn('desktop','刷新状态','link','RefreshCw',project),btn('settings','项目设置')))
}
async function connect(){
 if(!state.host&&!await detect())return
 show('接入 Codex',`<div>${tag(state.host.build,true)}<p>${esc(state.host.exe)}</p></div>${field('project','项目文件夹的绝对路径',project||'')}<small>只授权这个目录。可从文件资源管理器复制文件夹路径。</small>
 <div class="info">${part('仅求助','只处理主动选中的片段。验证后可单独选择是否开启桌面试用提醒。')}</div>${check('retention','保留任务名、证据摘要、判断和反馈，仅存本机')}${check('learn','边做边学，每次解释一个判断')}${bottom(cancel,btn('preview','查看接入范围','primary','ArrowRight'))}`)
}
async function preview(){
 const v=await api('preview',{project:val('project').replace(/^"|"$/g,'')})
 prepared={project:v.project,retention:on('retention'),learn:on('learn')}
 show('确认接入范围',part('项目 · 仅求助',v.project)+part('读取和保留',`仅传入本次问题、任务标识和选中证据。${prepared.retention?'本地保留摘要与反馈。':'不保留任务内容。'}${prepared.learn?'开启学习提示。':''}不导入历史或跨项目共享。`)+part('费用','无额外模型请求。原会话仍使用 Codex 自身额度。')+part('配置差异',v.installed?'沿用已安装插件，更新该项目授权。':`新增插件目录 ${v.target}\n在 ${v.market} 追加 wingtip\n由 Codex CLI 在 ${v.config} 启用 wingtip@personal。`)+part('下一步','安装后需单独验证。请在 Codex 新会话中使用技能。')+bottom(cancel,btn('install','确认接入','primary')))
}
function projects(){
 show('Codex · 本机项目',`${state.projects.map(x=>`<div class="row between separate"><div class="grow"><b>${esc(x.project)}</b><p>${state.desktop?.live&&state.desktop.project===x.project&&x.status==='ready'?'桌面跟随':titles[x.status]} · ${esc(x.build)}</p></div>${btn('settings','设置','','Settings2',x.project)}</div>`).join('')||'<p>暂无项目授权。</p>'}${bottom(state.installed?btn('remove','卸载插件','danger'):'',btn('connect','接入项目','primary','Plus'))}`,true)
}
const manage=(action,fields={})=>api('manage',{project,...fields,action})
async function settings(id=project,msg=''){
 project=id
 const p=await manage('details'),ready=p.status==='ready'
 const command=`请用 Wingtip 帮我判断是否要继续重试。只分析这两条记录：同一输入连续两次在加载配置时退出，没有新错误。`
 const actions=[btn('projects','所有项目','link','ArrowLeft')]
 actions.push(btn('field','日常实测','','',project))
 if(p.status!=='off')actions.push(btn('revoke','撤销项目','danger'))
 if(ready)actions.push(btn('desktop','桌面提醒','','Settings2',project),btn('pause','暂停插件'))
 if(p.status==='paused')actions.push(btn('resume','恢复插件','primary'))
 if(['ready','pending'].includes(p.status))actions.push(btn('verify',ready?'重新验证':'发送空白测试事件',ready?'':'primary','RefreshCw'))
 show('Codex · 项目设置',`${msg?`<div class="info">${esc(msg)}</div>`:''}<div>${tag(state.desktop?.live&&state.desktop.project===project&&ready?(state.desktop.muted?'桌面跟随 · 静音中':'桌面跟随 · 试用中'):titles[p.status],ready)} <b>${esc(project)}</b><p>${esc(p.build)} · 上次验证 ${date(p.lastProbe)}</p></div>${bottom(...actions)}
 ${ready?`<div class="info">${part('在项目根目录的新会话中选择 wingtip:coach','复制下面这句到已授权项目中试用。只会给出建议。')}<pre id="sample">${command}</pre>${btn('copy','复制求助语','link')}</div>
 ${check('retention','保留本地摘要和反馈（关闭不删除旧记录）',p.retention)}${check('learn','边做边学',p.learn)}${select('focus','想练习的判断',[['','按当前任务选择'],...state.skills.map((t,i)=>['K'+String(i+1).padStart(2,'0'),t])],p.focus)}
 ${bottom(btn('prefs','保存偏好','primary'))}
 <details><summary>方法与撤回记录</summary><p>最后同步 ${date(p.lastSync)} · 本地研究库</p>
 ${Object.entries(state.methods).map(([m,x])=>`<div class="row separate"><div class="grow">${m} ${x.title}<p>${p.disabled.includes(m)?'已停用':esc(p.packs[m]?.version||'候选 · 按情境使用')}</p></div>${p.packs[m]?btn('rollback','回退','','',m):''}${btn(p.disabled.includes(m)?'enable':'disable',p.disabled.includes(m)?'恢复':'停用','','',m)}</div>`).join('')}
 ${p.changes.map(x=>`<p>${date(x.at)} · ${esc(x.method)} ${esc(x.version)} ${esc(x.reason)}</p>`).join('')}${btn('sync','检查撤回','link','RefreshCw')}</details>`:''}
 <section class="separate stack"><h3>个人证据 · ${p.records.length} 条</h3><small>只反映已登记的判断。采用、执行和验收分别记录，无法据此推断教学效果。</small>
 ${Object.entries(p.summary).map(([k,v])=>`<div>${esc(k)}　辅助 ${v.assisted} 次 · 独立 ${v.independent} 项 ${v.transfer?' · 初步迁移迹象':''}</div>`).join('')}
 ${p.records.length||p.practice?.length?`<div class="row">${btn('export','导出个人记录','','Download')}${btn('erase','删除全部记录','danger','','*')}</div>`:''}
 ${p.records.toReversed().map(r=>`<details><summary>${esc(r.task)} · ${esc(r.node)} · ${r.checked?'有验收引用':'验收未知'}</summary>${part('当时依据',r.basis)}${part('建议',r.action)}${part('判断依据',r.why)}${part('反例',r.counter)}${part('验收条件',r.check)}<p>${esc(r.method)} ${esc(r.version)} · ${esc(r.source)} · ${esc(r.actor)} · ${esc(r.elapsedMs)} ms · ${r.accepted?'已采用':'采用未知'} · ${r.executed?'已执行':'执行未知'} · ${esc(r.correction||'无纠正')}</p>${part('结果及引用',[r.result,r.evidence].filter(Boolean).join(' · ')||'未知')}${bottom(btn('record','更正与反馈','','',r.id),btn('discovery','记为发现','','',r.id),btn('erase','删除','danger','',r.id))}</details>`).join('')}</section>`,true)
}
const people=[['unknown','未知'],['user','本人'],['agent','执行者'],['mentor','导师'],['template','模板']]
async function record(id){
 const r=(await manage('details')).records.find(r=>r.id===id)
 activeId=id
 show('更正与反馈',part('建议',r.action)+select('event','本次动作',[['correct','更正归属'],['outcome','登记结果'],['accept','采用'],['execute','执行'],['planned','计划内复测'],['progress','已有新进展'],['goal','目标理解错误'],['failed','做法无效'],['ignore','忽略'],['mute','静音本任务'],['unmute','解除静音']])+select('proposer','最先提出',people,r.proposer)+select('chooser','作出选择',people,r.chooser)+select('executor','实际执行',people,r.executor)+field('reason','判断依据',r.reason)+field('result','结果',r.result)+field('evidence','验收记录位置',r.evidence)+check('unaided','本人先作判断，事前没有提示',r.unaided)+check('novel','属于新的情境',r.novel)+check('supported','已核对证据，支持这次判断（与任务成败分开）',r.supported)+bottom(btn('settings','返回'),btn('feedback','保存反馈','primary')))
}
function library(){
 main.innerHTML=head('研究论文','查看研究结果、限制与反例。收藏不会改变插件。')+`<div class="row filter">${ic('Search')}<input id="query" aria-label="搜索" placeholder="搜索标题、作者、方法或编号" value="${esc(search)}">${btn('favorites','我的收藏 '+state.saved.length,favorites?'activeFilter':'','BookMarked')}</div><div id="catalog"></div>`
 $('#query').oninput=e=>{search=e.target.value;results()}
 results()
}
const allItems=()=>[...state.papers,...Object.entries(state.methods).map(([id,x])=>({id,body:{title:x.title,question:x.when,by:x.source,method:id,type:'方法笔记'},note:true}))]
const bookmark=id=>btn('bookmark',state.saved.includes(id)?'已收藏':'收藏','link','BookMarked',id)
function results(){
 const list=allItems().filter(x=>(!favorites||state.saved.includes(x.id))&&JSON.stringify(x).toLowerCase().includes(search.toLowerCase()))
 $('#catalog').innerHTML=`<p class="hint">${state.papers.length} 篇本地发表文章 · ${Object.keys(state.methods).length} 条候选方法笔记，尚未经独立验证</p><section class="library">${list.map(({id,body:b,note,withdrawn,outcome})=>`<article class="card pad tile"><div class="row">${tag(withdrawn?'已撤回':note?'设计假设':outcome||'同行评审',!withdrawn&&!note)}<small>${esc(id)} · ${esc(b.type)}</small></div><h2>${esc(b.title)}</h2><p>${esc(b.question.slice(0,140))}</p><small>${esc(b.by)}</small><div class="row between">${btn('read','查看详情','','BookOpenText',id)}${bookmark(id)}</div></article>`).join('')||'<p>没有匹配的记录。</p>'}</section>`
}
function paragraphs(b){
 return ['question','procedure','results','limits'].map((k,i)=>part(state.types[b.type][i],b[k])).join('')
}
function read(id){
 activeId=id
 const p=allItems().find(x=>x.id===id),b=p.body,m=state.methods[b.method]
 const content=p.note?part('何时考虑',m.when)+part('建议做法',m.action)+part('何时不适用',m.except)+part('如何核对',m.check)+(m.say?part('可以这样说',m.say):'')+part('证据等级','draft1 · 候选假设，尚无独立用户收益证据。')+(evidenceLinks?.(id)||''):paragraphs(b)+part('独立复现',p.outcome||'尚无复现结论')+(p.report?part('全部结果与限制',p.report)+part('冻结方案',Object.values(p.protocol).join(' / ')):'')+p.corrections.map(c=>part('更正 · '+date(c.at),c.note)).join('')
 show(b.title,`<div class="row between">${tag(id+' · '+(p.note?'候选方法':p.withdrawn?'已撤回':'本地发表 v'+p.rev))}${bookmark(id)}</div><small>${esc(b.by)}</small>${content}
 ${m&&!p.note?part('关联方法',m.title+' · '+(p.release?.revoked?'已撤回':p.release?.version||'尚未发行')):''}
 ${p.release?part('适用边界',p.release.boundary):''}
 ${bottom(btn('close','返回目录'),state.local&&(p.note||p.release&&!p.release.revoked)?btn('use','在 Codex 中使用','primary','Plug',id):'')}`,true)
}
function use(id){
 selected=id
 const p=allItems().find(x=>x.id===id)
 if(!p||p.release?.revoked)throw Error('此方法已撤回')
 const m=state.methods[p.body.method],arr=state.projects.filter(x=>x.status==='ready').map(x=>[x.project,x.project])
 show('确认使用方法',part(m.title,p.release?.version||'draft1 · 候选，仅用于主动求助')+part('适用条件',p.release?.boundary||m.when)+part('排除条件',m.except)+part('权限变化','不新增权限，不开启跟随。仅切换选定项目中的方法来源和版本，基础动作由本地插件提供。')+(arr.length?select('choose','已验证项目',arr,project)+bottom(cancel,btn('confirmMethod','确认使用','primary')):part('请先接入 Codex','完成验证后可继续选择方法。')+bottom(cancel,btn('connect','接入插件','primary'))))
}
function mine(){
 const author=state.who.role==='author'
 main.innerHTML=head(author?'我的投稿':'分配事项',author?'草稿仅保存在本机。提交后进入本地评审流程。':'当前身份 · '+roles[state.who.role],btn('reload','刷新进度','link','RefreshCw'))+
 `<div class="stack">${state.queue.map(p=>`<article class="card pad"><div class="row">${tag(stages[p.stage],p.stage==='published')}<small>${p.id} · ${esc(p.body.type)} · 第 ${p.rev} 版</small></div><h2>${esc(p.body.title||'未命名草稿')}</h2><div class="row between"><p>更新于 ${date(p.history.at(-1).at)}</p>${btn('review','查看进度','','ChevronRight',p.id)}</div></article>`).join('')||`<div class="card empty">${journal}<h2>${author?'还没有投稿':'暂无分配事项'}</h2><p>${author?'从一个真实问题开始，记下做法、结果和反例。':'收到分配后，可在这里查看稿件。'}</p>${author?btn('new','写第一篇','link','PencilLine'):''}</div>`}</div>`
}
function edit(){
 const b=draft.body||{type:'方法发现'}
 show(draft.id?'修订稿件':'新建投稿',select('type','稿件类型',Object.keys(state.types).map(x=>[x,x]),b.type)+field('title','标题',b.title)+field('by','公开署名',b.by)+['question','procedure','results','limits'].map((k,i)=>field(k,state.types[b.type][i],b[k],true)).join('')+select('method','关联方法（选填）',[['','不关联'],...Object.entries(state.methods).map(([id,x])=>[id,id+' · '+x.title])],b.method)+bottom(btn('save','保存草稿'),btn('inspect','预览提交内容','primary')),true)
 $('#type').onchange=()=>{capture();edit()}
}
function capture(){
 draft.body=Object.fromEntries(['title','by','type','question','procedure','results','limits','method'].map(k=>[k,val(k)]))
}
function inspect(){
 capture()
 const b=draft.body
 if(['title','by','question','procedure','results','limits'].some(k=>!b[k]))throw Error('请补齐标题、署名和四项正文。')
 draft.key=crypto.randomUUID()
 show('提交前逐项核对',part('标题与类型',b.title+' · '+b.type)+part('署名',b.by)+paragraphs(b)+part('关联方法',b.method||'无')+check('consent','我已检查署名、路径、凭据和敏感信息，同意交给本地评审，接收后在本地研究库可见。')+bottom(btn('backEdit','继续编辑'),btn('submit','确认提交','primary')),true)
}
const req=(action,data)=>api('research',{...data,action})
function review(id){
 const p=state.queue.find(x=>x.id===id),r=state.who.role,s=p.stage
 activeId=id
 const cmd=(a,t)=>btn('transition',t,'','',a)
 const assignment=(role,label)=>select('to',label,state.people.filter(x=>x.role===role).map(x=>[x.id,x.id]))
 let controls=''
 if(r==='author'&&['draft','revise'].includes(s))controls=bottom(s==='draft'?btn('discard','删除草稿','danger'):'',btn('revise','继续编辑','primary'))
 if(r==='editor'&&s==='submitted')controls=assignment('reviewer','选择评审人')+check('checked','已查重并核对利益冲突')+cmd('assign','分配评审')
 if(r==='editor'&&s==='reviewed')controls=assignment('replicator','选择独立复现者')+cmd('replicate','送独立复现')
 if(r==='editor'&&['reviewed','replicated'].includes(s))controls+=cmd('publish','接收并在本地发表')
 if(r==='reviewer'&&s==='review')controls=cmd('recommend','建议接收')
 if(r==='reviewer'&&s==='review'||r==='editor'&&['submitted','review','reviewed','replicated'].includes(s))controls+=bottom(cmd('revise','要求退修'),cmd('reject','拒稿'))
 if(r==='replicator'&&s==='assigned')controls=['input','comparison','budget','exclude','stop'].map((k,i)=>field(k,['输入和版本','对照方法','预算','排除条件','停止规则'][i])).join('')+cmd('freeze','冻结方案')
 if(r==='replicator'&&s==='frozen')controls=select('outcome','结论',['支持','无增益','相反','不确定'].map(t=>[t,t]))+cmd('report','登记全部结果')
 if(r==='editor'&&s==='published')controls=bottom(cmd('amend','登记更正'),cmd('retract','撤回文章'))
 if(r==='maintainer'&&s==='published'&&p.outcome==='支持'&&p.body.method)controls=p.release?(p.release.revoked?'版本已撤回':cmd('withdraw','撤回方法')):check('checked','已核对适用范围、反例与独立复现记录')+cmd('release','发行关联方法')
 show(p.body.title||'未命名草稿',`<div>${tag(stages[s])} ${p.id} · ${esc(p.body.by)} · ${esc(p.body.method)}</div>${paragraphs(p.body)}
 ${p.protocol?part('冻结方案',Object.values(p.protocol).join(' / ')):''}${p.outcome?part(p.outcome,p.report):''}
 <details><summary>历史版本 · ${p.versions.length}</summary>${p.versions.map(v=>part('v'+v.rev+' '+v.body.title,Object.values(v.body).join('\n'))).join('')}</details>
 <div class="stack">${p.history.map(h=>`<div>${tag(stages[h.stage])} <small>${date(h.at)} · ${esc(h.actor)} · ${esc(({save:'保存草稿',submit:'提交',assign:'分配评审',recommend:'建议接收',replicate:'分配复现',freeze:'冻结方案',report:'登记结果',publish:'发表',amend:'更正',release:'发行方法',withdraw:'撤回方法',retract:'撤回文章',revise:'退修',reject:'拒稿'})[h.action])}</small><p>${esc(h.note)}</p></div>`).join('')}</div>
 ${controls&&r!=='author'?field('note','审阅意见、全部结果与限制或适用边界','',true):''}${controls}`,true)
}
async function click(a,id){
 if(['studio','home','library','mine'].includes(a)){page=a;dialog.close();await refresh();window.scrollTo(0,0);return}
 switch(a){
 case 'stop':
  if(confirm('关闭此管理器？已安装插件仍可使用。')){
   await api('stop')
   sessionStorage.removeItem('wingtip')
   $('header').innerHTML='';$('footer').innerHTML=''
   main.innerHTML=head('管理器已关闭','需要再次使用时，双击「启动 Wingtip.cmd」。')
  }
  return
 case 'theme':localStorage.setItem('theme',document.documentElement.classList.toggle('dark')?'dark':'light');render();return
 case 'help':return show('使用 Wingtip',part('协作导师','描述任务或选一个主题，比较做法、看示范或先练习。学习记录默认仅留在本页。选择已验证项目后，可单独启用练习与复盘留存。')+part('接入','安装需 Codex CLI 与 Node.js 24。选项目并验证，安装后请在项目根目录的新会话中选择 wingtip:coach 技能。空白回执只验证 CLI 工具通路。')+part('求助','说“用 Wingtip 帮我看看”并附上要分析的片段。可以要求直接讲、只给方案、不要测试，或纠正一条判断。')+part('研究','阅读和收藏不改变插件。投稿只进入本地研究库，编辑和复现需要管理员单独签发凭证。')+part('退出','关闭启动窗口会停止仪表盘。需要取消插件权限时，在项目设置里撤销或卸载。'))
 case 'close':dialog.close();return
 case 'reload':return refresh()
 case 'field':project=id||project;return (await import('./field.js')).fieldPanel({api,show,btn,esc,state,project})
 case 'placement':return placementPanel()
 case 'place':await api('desktop',{action:'place'});return
 case 'autoPlace':{
  const result=await api('desktop',{action:'autoPlace'})
  if($('#placement-state'))$('#placement-state').textContent=positionText(result)
  return
 }
 case 'desktop':project=id||project;return desktopPanel()
 case 'desktopControl':{
  if(id==='smartOn'&&!on('smartConsent'))throw Error('请先确认模型使用范围及额度。')
  if(id==='on'&&!on('followConsent'))throw Error('请先确认跟随范围。')
  if(id==='drafts'&&!on('draftConsent'))throw Error('请先确认读取草稿的范围。')
  await api('desktop',{action:id,project,consent:id==='smartOn'?on('smartConsent'):id==='observe'||(id==='drafts'?on('draftConsent'):on('followConsent'))})
  await refresh();return desktopPanel(id==='test'?'已请求显示普通示例。AI 贴图会在真实对话中自动定位。':'')
 }
 case 'trial':return trial()
 case 'detect':if(await detect()){dialog.close();toast('已发现 '+state.host.build)}return
 case 'connect':project='';return connect()
 case 'preview':return preview()
 case 'install':{
  const p=await api('install',{...prepared,consent:true})
  await refresh();return settings(p.project,'插件已安装。请发送一次无工作内容的验证事件。')
 }
 case 'verify':{
  let r
  try{r=await api('verify',{project})}
  catch(e){await refresh();await settings(project,'验证未通过，请检查 Codex 构建和插件配置后重试。');throw e}
  await refresh()
  if(selected)return use(selected)
  return settings(project,'已收到 '+r.build+' 的工具回执，wingtip:coach 已启用。桌面已有会话可能需要重载。')
 }
 case 'copy':await navigator.clipboard.writeText($('#sample').textContent);$('.error').textContent='已复制，可粘贴到 Codex。';return
 case 'projects':return projects()
 case 'settings':return settings(id||project)
 case 'prefs':await manage('settings',{learn:on('learn'),retention:on('retention'),focus:val('focus')});await refresh();return settings(project,'偏好已保存')
 case 'revoke':if(!confirm('撤销此项目权限？已保留的证据和稿件不变。'))return
 case 'pause':case 'resume':await manage(a);await refresh();return settings()
 case 'remove':if(confirm('确认卸载 Wingtip 并撤销所有项目授权？个人记录和稿件将保留。')){const result=await api('uninstall',{confirm:true});dialog.close();await refresh();toast(result.warning||'已卸载')}return
 case 'export':{
  const data=await manage('details');delete data.nonce;data.field=await api('field',{project,action:'read'})
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));link.download='Wingtip-个人记录.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);return
 }
 case 'record':return record(id)
 case 'feedback':await manage('feedback',{id:activeId,event:val('event'),...Object.fromEntries(['proposer','chooser','executor','reason','result','evidence'].map(k=>[k,val(k)])),unaided:on('unaided'),novel:on('novel'),supported:on('supported')});return settings()
 case 'erase':if(confirm('永久删除'+(id==='*'?'全部个人记录（含日常实测）':'这条证据')+'？相关汇总将重算。已转交稿件不受影响。')){await manage('delete',{id});return settings()}return
 case 'discovery':{
  const r=(await manage('details')).records.find(x=>x.id===id)
  prepared={question:r.basis,procedure:r.action,results:r.result||''}
  return show('选择转交内容',Object.entries(prepared).filter(([,v])=>v).map(([k,v])=>check(k,v)).join('')+part('仅带到编辑器','未选字段不会转交。下一步可以删改，预览确认后才会提交。')+bottom(cancel,btn('transfer','带到编辑器','primary')))
 }
 case 'transfer':draft={body:{type:'方法发现',...Object.fromEntries(Object.entries(prepared).filter(([k])=>on(k)))}};return edit()
 case 'sync':await api('sync');return settings()
 case 'rollback':case 'enable':case 'disable':await api('method',{project,method:id,rollback:a==='rollback',disable:a==='disable'});return settings()
 case 'favorites':favorites=!favorites;return library()
 case 'bookmark':await req('bookmark',{id,on:!state.saved.includes(id)});await refresh();if(dialog.open)read(id);return
 case 'read':return read(id)
 case 'use':return use(id)
 case 'confirmMethod':{
  const p=allItems().find(x=>x.id===selected)
  project=val('choose')
  await api('method',{method:p.body.method,project,version:p.release?.version})
  selected=null;return settings(project,'方法已确认。原会话不受影响。')
 }
 case 'new':draft={};return edit()
 case 'backEdit':return edit()
 case 'revise':{
  const p=state.queue.find(p=>p.id===activeId)
  draft={body:{...p.body},id:p.id,seq:p.seq};return edit()
 }
 case 'inspect':return inspect()
 case 'save':case 'submit':{
  if(a==='save')capture()
  await req(a,{...draft,consent:on('consent')});dialog.close();page='mine';await refresh();toast(a==='save'?'草稿已保存在本机':'已提交本地评审');return
 }
 case 'review':return review(id)
 case 'discard':case 'transition':{
  if(a==='discard'&&!confirm('永久删除此草稿？'))return
  const p=state.queue.find(x=>x.id===activeId)
  await req(a==='discard'?a:id,{id:p.id,seq:p.seq,checked:on('checked'),...Object.fromEntries(['note','to','outcome','input','comparison','budget','exclude','stop'].map(k=>[k,val(k)]))})
  dialog.close();await refresh();return
 }
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-action]')
 if(!b)return
 if(dialog.open&&dialog.getAttribute('aria-busy')==='true')return
 const modal=dialog.open
 if(modal)dialog.setAttribute('aria-busy','true')
 b.disabled=true
 const old=b.innerHTML
 if(['install','verify','detect'].includes(b.dataset.action))b.textContent='正在处理…'
 try{await click(b.dataset.action,b.dataset.id)}catch(error){failure(error)}
 finally{if(modal)dialog.removeAttribute('aria-busy');b.disabled=false;b.innerHTML=old}
})
dialog.addEventListener('cancel',e=>{if(dialog.getAttribute('aria-busy')==='true')e.preventDefault()})
dialog.addEventListener('close',()=>{selected=null})
refresh().catch(e=>{
 main.innerHTML=head('连接本地管理器','请使用启动窗口中的新链接，或输入管理员签发的研究凭证。')+`<div class="card pad stack"><label>研究凭证<input id="credential" type="password"></label><button id="login">进入研究库</button></div>`
 $('#login').onclick=async()=>{token=val('credential');try{await refresh();sessionStorage.setItem('wingtip',token)}catch(e){failure(e)}}
})
