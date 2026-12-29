import {upgrades} from './opportunities.mjs'
import {summarize} from './field-summary.js'
const when=t=>new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
const arms={A:'照常用 Codex',B:'直接给 Codex 相同做法',C:'只主动求助 Wingtip',D:'主动求助并开启跟随'}
const stage={draft:'发送前',sent:'发送后',reply:'回复后',advanced:'完成后',discovery:'发送后发现新做法',manual:'主动补记'}
const vote={useful:'有帮助',interrupt:'打扰了',wrong:'方向不对',early:'太早',late:'太晚',known:'已会',skip:'已略过'}
const checks={none:'尚未核对',entry:'原入口实际操作',file:'对照交付文件',test:'验收测试或回执',review:'人工核对结果'}
const outcomes={unknown:'尚未验收',pass:'达标',miss:'未达标'}
const kind={shown:'已展示',skipped:'切窗未展示',failed:'显示失败',missed:'漏报'}
const option=(list,current)=>Object.entries(list).map(([k,v])=>'<option value="'+k+'" '+(current===k?'selected':'')+'>'+v+'</option>').join('')
const choose=(id,title,list,value)=>'<label>'+title+'<select id="f-'+id+'">'+option(list,value)+'</select></label>'
const box=(id,title,on)=>'<label class="inline"><input id="f-'+id+'" type="checkbox" '+(on?'checked':'')+'>'+title+'</label>'
const number=(k,t,v)=>'<label>'+t+'<input id="f-'+k+'" type="number" step="'+(k.startsWith('redo')?'1':'any')+'" min="0" value="'+(v??'')+'"></label>'
const round=v=>Number(v.toFixed(2))
const stat=(key,v)=>'<div class="card pad"><small>'+key+'</small><h2>'+v+'</h2></div>'
export async function fieldPanel({api,show,btn,esc,state,project},first=false,page=0){
 const request=(action,data={})=>api('field',{action,project,...data})
 const d=await request('read'),desk=await api('desktop',{action:'status'})
 const live=desk.project===project&&desk.live&&!desk.muted&&!desk.problem
 const ready=state.projects.some(p=>p.project===project&&p.status==='ready')
 const until=d.started?new Date(d.started):null
 if(until){until.setHours(0,0,0,0);until.setDate(until.getDate()+7)}
 const rows=d.rows.filter(r=>!first||r.at<until),s=summarize(rows)
 const title=r=>esc(r.topic+' · '+(['discovery','advanced'].includes(r.stage)&&upgrades[r.topic]?upgrades[r.topic][1]:state.methods[r.topic].title))
 const action=(k,t,cls='',id='')=>'<button type="button" data-field="'+k+'" data-row="'+id+'" class="'+cls+'">'+t+'</button>'
 const can=d.on&&ready
 const trialRows=rows.filter(r=>r.kind==='trial'),events=rows.filter(r=>r.kind!=='trial')
 const sets=[...new Set(trialRows.map(r=>r.result.block))]
 const trials=(can||sets.length)?'<details class="stack separate"><summary>四种用法的任务对照 · '+sets.length+' 组</summary>'+
  '<p>事先按固定顺序备好四项难度相近的新任务。用同一模型、预算、材料条件和验收标准，分开会话执行。仅记录你的登记，不会改变任何开关。</p>'+
  (can?action('prepare','登记一组新任务'):'')+
  (sets.length?'<h3>预算内独立验收通过 / 全部分配</h3>'+Object.entries(s.trials).map(([arm,x])=>'<p>'+arm+' · '+arms[arm]+'　'+x.within+' / '+x.all+'<br>待登记 '+x.pending+'，超时 '+x.over+'，未完成 '+x.unfinished+'，未通过 '+x.failed+'，缺独立依据 '+x.missing+'，偏离条件 '+x.deviation+'。已登记用时 '+round(x.minutes)+' 分钟，返工 '+x.redo+' 次。</p>').join('')+
  '<small>异常原因可重叠。独立核验来自本人登记，系统不读取回执。任务难度和先后学习可能影响结果，不推断因果。</small>':'')+
  sets.map(block=>{
   const jobs=trialRows.filter(x=>x.result.block===block).sort((a,b)=>a.result.position-b.result.position)
   return '<section class="stack separate"><strong>'+when(jobs[0].at)+' · '+esc(upgrades[jobs[0].topic][1])+' · 每项 '+jobs[0].result.budget+' 分钟</strong>'+jobs.map(x=>{
    const r=x.result
    return '<div class="row">'+r.position+' · '+r.arm+' '+arms[r.arm]+(r.closed?' · '+({...outcomes,unfinished:'未完成'})[r.outcome]+' · '+r.minutes+' 分钟':can?action('trial','查看条件与登记','',x.id):' · 待登记')+'</div>'
   }).join('')+'</section>'
  }).join('')+'</details>':''
 const items=events.slice(page*12,page*12+12).map(r=>{
  const info=r.result,whenShown=when(r.at)+' · '+stage[r.stage]+' · '+(r.origin==='model'?'AI 建议 · ':r.stage==='manual'?'':'本机规则 · ')+kind[r.kind]
  return '<div class="stack separate"><small>'+whenShown+(r.reply==null?'':r.reply?' · 后续措辞相关':' · 有后续消息')+'</small><strong>'+title(r)+'</strong>'+
   '<div class="row">'+(r.vote?'<span class="tag">'+vote[r.vote]+'</span>':'')+(info?'<span>'+outcomes[info.outcome]+(info.paired?' · '+info.before+' → '+info.after+' 分钟':'')+(info.transfer?' · 已登记迁移':'')+'</span>':'')+
   (r.kind==='shown'&&can?action('record','评价或记结果','',r.id):'')+'</div></div>'
 }).join('')
 const byStage=Object.entries(s.timing).filter(([,x])=>x.shown).map(([k,x])=>
  '<div class="separate"><strong>'+stage[k]+' · 展示 '+x.shown+' 次，已评价 '+x.rated+' 次</strong><p>有帮助 '+x.useful+' · 太早 '+x.early+' · 太晚 '+x.late+' · 方向不对 '+x.wrong+' · 打扰了 '+x.interrupt+'</p></div>').join('')
 const summary='<div class="numbers">'+stat('实际展示',s.shown+' 次')+stat('有帮助 / 已评价',s.useful+' / '+s.rated)+stat('打扰或不合适',s.negative+' 次')+stat('主动补记漏报',s.missed+' 次')+'</div>'
 show('日常实测', '<div class="row between"><strong>'+esc(project)+'</strong><span class="tag '+(can&&live?'good':'')+'">'+(d.on?live?'正在记录':'记录已启用 · 跟随未就绪或静音':'已停止记录')+'</span></div>'+
 '<p>仅本项目目录。记录时间、方法、环节、显示结果、主动反馈和三分钟内第一条后续表达是否相关。不保存会话编号、原文、草稿或截图。关闭后保留历史，清空会同时关闭。</p>'+
 '<div class="row">'+(d.on?action('disable','停止记录'):ready?action('enable','开启日常实测','primary'):'')+(d.started?action('export','导出实测')+action('erase','清空实测','danger'):'')+btn('desktop','桌面提醒设置','link','',project)+'</div>'+
 (d.started?'<div class="row">'+action('all','全部记录',first?'':'primary')+action('first','首周',first?'primary':'')+'<small>'+when(d.started)+' 起 · 首周截止 '+when(until.getTime())+'</small></div>':'')+
 summary+'<p>主动评价覆盖 '+(s.shown?round(s.rated/s.shown*100)+'%':'暂无')+'。未评价、已会和略过不计好坏。'+s.replies+' 次有后续消息，'+s.signals+' 次措辞相关，不能据此认定采纳。</p>'+
 (s.shown?'<h3>提醒来源</h3>'+Object.entries(s.origins).map(([k,x])=>'<p>'+(k==='model'?'AI 建议':'本机规则')+' · 展示 '+x.shown+' 次，已评价 '+x.rated+' 次，有帮助 '+x.useful+' 次，不合适 '+x.negative+' 次。</p>').join(''):'')+
 (s.discovery.shown?'<section class="info stack"><h3>发现的新做法</h3><p>进阶建议展示 '+s.discovery.shown+' 次。以前没试过 '+s.discovery.new+'，已经在用 '+s.discovery.known+'，熟悉度未知 '+(s.discovery.shown-s.discovery.new-s.discovery.known)+'。</p><p>新做法中尝试 '+s.discovery.tried+' 次，交付达标 '+s.discovery.pass+'，未达标 '+s.discovery.miss+'，尚未核对 '+(s.discovery.tried-s.discovery.pass-s.discovery.miss)+'。另一个情境独立达标 '+s.discovery.transfer+' 次。</p><small>按提醒统计本人反馈。尝试、达标和之后独立应用分开计数，不用于推断能力。</small></section>':'')+
 (byStage?'<h3>各个时机的反馈</h3>'+byStage:'')+
 '<div class="info stack"><h3>实际生产力 · '+s.verdict+'</h3><p>交付达标 '+s.pass+'，未达标 '+s.failed+'，未知 '+s.unknown+'。无提示迁移自报 '+s.transfer+' 次。</p>'+
 '<p>'+(s.n?s.n+' 对同标准任务，合计节约 '+round(s.saved)+' 分钟，中位数 '+round(s.median)+' 分钟，返工减少 '+s.redo+' 次。负值表示额外投入。':'暂无可比用时。完成工作后，可在下方对应提醒中记录结果。')+'</p>'+
 '<small>至少 5 对、2 种方法，合计和中位用时均下降、返工未增加且没有已登记失败才标正向。前后对照来自自报，可能有选择偏差，不能说明因果。首周按提示日期分组，允许后补结果。</small></div>'+
 trials+'<h3>提醒明细</h3>'+(can?'<div class="row">'+choose('topic','本来希望收到的提醒',Object.fromEntries(Object.entries(state.methods).map(([k,v])=>[k,esc(k+' · '+v.title)])))+action('missed','补记一次漏报')+'</div>':'')+
 (items||'<p>还没有实测事件。预览、测试口令与回看不计入。</p>')+'<div class="row">'+(page?action('prev','上一页'):'')+(events.length>(page+1)*12?action('next','下一页'):'')+action('refresh','刷新')+'</div>',true)
 const dlg=document.querySelector('dialog')
 const redraw=(range=first,index=page)=>fieldPanel({api,show,btn,esc,state,project},range,index)
 const elem=k=>dlg.querySelector('#f-'+k)
 const val=k=>elem(k).value
 function bind(){
  for(const b of dlg.querySelectorAll('[data-field]'))b.onclick=async()=>{
   if(dlg.dataset.saving)return
   dlg.dataset.saving='1'
   try{
    const {field:k,row:id}=b.dataset
    if(k==='prepare'){
     show('登记一组新任务','<p>先在本地准备任务 1 至 4 和独立验收依据。确认后随机分配四种条件，未完成和超时也保留在分母。仅保存方法、组号、顺序、时间预算和后续结构化结果，不保存任务正文。请勿为对照关闭必要的保护。</p>'+
      choose('method','比较哪项进阶做法',Object.fromEntries(Object.entries(upgrades).map(([key,a])=>[key,esc(a[1])])))+
      number('budget','每项上限（分钟）',30)+box('prepared','四项任务顺序、资料条件、质量标准和预算已经确定',false)+
      action('allocate','确认并分配')+action('refresh','返回'),true);bind();return
    }
    if(k==='allocate'){
     await request('reserveSet',{topic:val('method'),minutes:elem('budget').valueAsNumber,consent:elem('prepared').checked})
     await redraw(false,0);dlg.querySelector('details')?.setAttribute('open','');return
    }
    if(k==='trial'){
     const x=trialRows.find(x=>x.id===id),r=x.result
     show('任务 '+r.position+' · '+arms[r.arm],'<p>每项上限 '+r.budget+' 分钟。'+({A:'按原有方式完成，不用导师或额外方法。',B:'只把下面的做法交给执行者，不用导师。',C:'有需要时主动问导师，不用自动跟随。',D:'允许主动求助和已授权的自动跟随。没有出现提醒也保留结果。'})[r.arm]+'</p>'+
      (r.arm==='B'?'<p>'+esc(upgrades[x.topic][3])+'</p>':'')+
      '<small>在独立会话中按指定条件操作。未按分配处理也照实登记。用时含等候、阅读、操作、返工和核对。</small>'+
      choose('trialOutcome','本次结果',{...outcomes,unfinished:'未完成'})+choose('trialCheck','实际证据',checks)+number('time','总分钟数')+number('redo','返工次数')+
      box('followed','按分配条件完成，无额外方法或提示干扰',false)+box('independent','独立检查者或预先固定的程序已核对全部必需条件',false)+
      action('finish','提交本项结果','primary',id)+action('refresh','返回'),true);bind();return
    }
    if(k==='finish'){
     if(!confirm('提交后此项不可重填。确认已核对结果？'))return
     await request('finishTrial',{id,outcome:val('trialOutcome'),check:val('trialCheck'),minutes:elem('time').valueAsNumber,redo:elem('redo').valueAsNumber,independent:elem('independent').checked,followed:elem('followed').checked})
     await redraw();dlg.querySelector('details')?.setAttribute('open','');return
    }
    if(k==='record'){
     const r=rows.find(x=>x.id===id),v=r.result||{},later=Date.now()-r.at>=86400000
     show('评价或记结果','<strong>'+title(r)+'</strong><p>'+when(r.at)+' · '+stage[r.stage]+'</p>'+
      choose('vote','当时的建议',{'':'未评价',...vote},r.vote||'')+action('vote','只保存评价','',id)+
      (['advanced','discovery'].includes(r.stage)?choose('novelty','收到建议前',{unknown:'不确定',new:'以前没试过',known:'已经在用'},v.novelty)+choose('adoption','后来怎样',{unknown:'还不确定',tried:'实际试过了',skipped:'没有尝试'},v.adoption):'')+
      '<hr><h3>实际交付</h3>'+choose('outcome','本次结果',outcomes,v.outcome)+choose('check','怎样核对的',checks,v.check)+
      '<p>有可比任务再填。两次都要计入读提示、操作、返工和核对时间。</p><div class="numbers">'+
      number('before','原用时（分钟）',v.before)+number('after','本次用时（分钟）',v.after)+number('redoBefore','原返工次数',v.redoBefore)+number('redoAfter','本次返工次数',v.redoAfter)+'</div>'+
      box('paired','同类、同范围，前后均按同一标准达标',v.paired)+
      (later?'<h3>一天后的独立应用</h3>'+box('transfer','登记另一次独立达标',v.transfer)+box('newContext','是另一个情境，已按要求完成',v.transfer)+box('unaided','本人先作判断，没有看提示或请人代答',v.transfer)+choose('transferCheck','另一次的核对方式',checks,v.transferCheck):'<small>满一天后，如在其他情境独立完成，可在这里补记迁移。</small>')+
      '<div class="row">'+action('save','保存结果与评价','primary',id)+action('refresh','返回')+'</div>',true)
     bind();return
    }
    if(k==='export'){
     const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({project,...d,summary:summarize(d.rows)},null,2)],{type:'application/json'}));a.download='Wingtip-日常实测.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);return
    }
    if(k==='first'||k==='all')return await redraw(k==='first',0)
    if(k==='prev'||k==='next')return await redraw(first,page+(k==='next'?1:-1))
    if(k==='erase'||k==='enable'){
     if(!confirm(k==='erase'?'永久清空这个项目的日常实测，并停止记录？':'允许为本项目在本机跨天保存以上实测数据？可随时停止和删除。'))return
     await request(k,{consent:true});return await redraw(false,0)
    }
    if(k==='disable')await request(k)
    if(k==='missed'){await request(k,{topic:val('topic')});return await redraw(false,0)}
    if(k==='save'){
     const input={id,outcome:val('outcome'),check:val('check')}
     if(elem('novelty')){input.novelty=val('novelty');input.adoption=val('adoption')}
     for(const key of ['before','after','redoBefore','redoAfter'])if(val(key)!=='')input[key]=elem(key).valueAsNumber
     for(const key of ['paired','transfer','newContext','unaided'])input[key]=!!elem(key)?.checked
     if(input.transfer)input.transferCheck=val('transferCheck')
     await request('result',input)
    }
    if(k==='vote'||k==='save')await request('vote',{id,vote:val('vote')||null})
    await redraw()
   }catch(e){const el=dlg.querySelector('.error');if(el){el.textContent=e.message;el.scrollIntoView({block:'nearest'})}}
   finally{delete dlg.dataset.saving}
  }
 }
 bind()
}
