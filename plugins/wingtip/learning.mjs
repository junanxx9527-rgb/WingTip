import {route} from './routes.mjs'
// Probe order is fixed by exposure. Each item has a decision, its foil and actionable feedback.
export const probes={
 M03:[
 ['50 份发票要套新模板，最担心罕见税率被截断。','先试含罕见税率的一份','随机试一份普通发票','能暴露风险的输入比方便取得的输入更有用。'],
 ['300 幅图片要压缩，细小图注可能看不清。','先查图注最密的一张','先处理最小的文件','选择容易暴露细节损失的样本。'],
 ['要生成一套角色短片，担心快速转身时人物变形。','先试转身的几秒','先出开场静态镜头','最需要验证的是运动过程。'],
 ['要确认 500 个页面之间没有失效链接。','列出所有链接与目标再核对','先抽十页通过就签收','跨页关系的完整性需要覆盖全部链接。']],
 M05:[
 ['第二轮从题库删除了最难的十题，正确率上升。','按相同题目重算','按最新正确率宣布改进','样本改变也会造成上升。'],
 ['新模型只跑了上次失败的题。','只报告这组题的修复情况','与上次全卷比较','失败子集并不代表全卷。'],
 ['课程改版后只调查了结课的人，旧版调查所有报名者。','先统一调查对象','直接比较好评率','退出的人会影响分母。'],
 ['目标仅是修复三条指定用例，三条均复测通过。','只确认这三条通过','必须跑全库才能报告这三条','有限结论只需要对应范围的证据。']],
 M08:[
 ['录音长两小时，要让同事快速回听三条引文。','记录文件、说话人和起止位置','只记访谈日期和摘要','位置要能唯一返回原话。'],
 ['第二份字幕比原片提前十秒。','先核对时间偏移再制索引','直接沿用字幕时间','可定位还需要时间轴一致。'],
 ['两本书都有一句相同的话，要能回查。','附版本、章节和原句','合并成一句不分来源','相同内容也可能有不同出处。'],
 ['只有手写会议纪要，没有录音。','标出页码和段落','按字数推算发言时间','定位精度不能超过原材料。']],
 M07:[
 ['余 8 份，每份人工 5 分钟，搭建 22 分钟，复核每份 3 分钟。','保留人工','投入搭建','人工 40 分钟，搭建加复核 46 分钟。'],
 ['余 20 份，人工 5 分钟，搭建 20 分钟，复核 1 分钟，质量相同。','先试复用','保留人工','预计 40 对 100 分钟，先试做核对假设。'],
 ['每周都在把同一格式成绩转为图表。','固定字段映射，单独检查异常','给每份表重写规则','稳定步骤能跨周复用。'],
 ['最后一份用时 2 分钟，写脚本需半小时，以后不再用。','直接做完','写一个通用工具','没有后续工作来摊薄投入。']],
 M02:[
 ['安装包生成成功，原问题是双击后白屏。','从原快捷方式打开核对','确认安装包大小正常','产物存在不代表实际路径可用。'],
 ['修复导入乱码后，使用全英文样本测试通过。','用原来出错的中文文件核对','只确认英文样本','触发条件要一致。'],
 ['学生用手机交作业一直失败，电脑端提交正常。','在相同手机入口复核','追加电脑浏览器测试','电脑结果不能覆盖手机问题。'],
 ['同版本原输入的验收回执齐全，用户要求不再测试。','引用回执并注明范围','再执行一遍原操作','已有同等证据时尊重停止要求。']],
 M01:[
 ['两次都在找配置时退出，准备再换主题颜色。','比对配置路径','继续切换主题','先处理最早的阻塞。'],
 ['网络失败消失，现在报字段格式错误。','查新的字段异常','沿用网络故障假设','失败位置已变，更新判断。'],
 ['两次煎烤都焦了，想知道是温度还是时间。','固定时长，只降低温度','同时缩短时间和降低温度','改变一个条件更能区分原因。'],
 ['任务是固定条件重复 5 次测波动，已做两次。','保持条件做完预定次数','每次更改一个条件','这里重复本身就是测量。']],
 M09:[
 ['用户认可配色，但总找不到导出按钮。','只比较导出入口位置','先换整体色系','实际分歧在操作路径。'],
 ['流程满意，文字对比不清。','同布局对比两种文字处理','重排整个工作流程','固定满意部分便于判断差异。'],
 ['视频叙事顺序被认可，用户觉得配乐太抢。','在同一片段比较混音','改写叙事顺序','将已定内容作为对照。'],
 ['还在探索两套完全不同的品牌风格。','先看低成本整体方向','只改按钮的小细节','整体分歧无法靠局部决定。']],
 M17:[
 ['报道说某研究证明工具对所有人有效。','查原研究对象和指标','引用报道标题作证','转述可能扩大适用范围。'],
 ['只有论文摘要，准备引用表 3 的详细数据。','待取得表格再引用具体数值','根据摘要推算表内数值','引用必须能回查。'],
 ['厂商说新设备续航翻倍。','核对原始测试负载和基线','直接用于所有工况的预测','测试条件决定外推边界。'],
 ['只要求润色一段自写的虚构对白。','保留情境直接润色','先为对白寻找学术出处','没有事实引用需求时无需加检索。']],
 M06:[
 ['希望第二个模型找出第一份解答的盲点。','先独立列预期再看答案','先让它复述第一份答案','过早展示结论可能锚定判断。'],
 ['两人同时改一个共享文件的相同行。','先明确边界和合并责任','直接分别提交完整文件','并行修改需要控制冲突。'],
 ['评选海报，希望减少评委互相影响。','先独立评分再讨论','先公布首位评委意见','隔离首轮判断有助于保留差异。'],
 ['只要核对 200 个编号有没有重复。','按编号做确定性检查','让三位评审投票','精确规则无需依赖意见多数。']],
 M11:[
 ['准备换对话，目标已经改过两次。','列有效目标和已取消事项','只复制最初需求','交接需要保留最终决定。'],
 ['接手者需要判断是否要重新构建。','附版本和已有构建记录','只写已经完成','证据决定是否值得重做。'],
 ['同学接手一份小组调研。','交付样本范围、数据位置和待核项','只发最终结论','下一个人需要知道能复用什么。'],
 ['仍在同一个三轮短对话中，下一步清楚。','直接继续','先写完整交接稿','当前上下文足够时整理也有成本。']],
 M18:[
 ['刚看懂例题，想知道下次能不能自己做。','换题，先独立作答','照着解析抄一遍','看懂不等于换题会做。'],
 ['做题时导师已经展示了关键步骤。','记录为有帮助完成','计为独立完成','帮助出现的时机影响归因。'],
 ['看完自行车维修教程，想检验能否判断原因。','在新案例中先判断故障','重播熟悉的视频','独立判断需要新的决定机会。'],
 ['用户明确只要马上知道怎么操作。','直接说明步骤','先要求完成一道测试','练习以用户意愿为前提。']],
 M15:[
 ['要做一套报表，还没确认接收人需要什么。','先确认接收人要据此做的决定','先定全部配色','交付的用途决定信息结构。'],
 ['方案最不确定的是能否读取特殊文件。','先读一份真实文件','先开发全部菜单','先验证能否继续的前提。'],
 ['筹备一次活动，场地是否可用决定人数。','先核对场地容量','先批量印邀请函','关键约束会牵动后续选择。'],
 ['需求仅是把已确定的一个标题改正。','按要求改这一处','先做两套完整原型','方向已定时无需扩大任务。']]
}
export const lag=86400000
// A deleted lesson ends its review cycle. Preserve its results as history only.
export function erasePractice(rows,id){
 if(id==='*')return []
 const lesson=rows.find(x=>x.id===id&&x.type==='lesson')
 return rows.filter(x=>x.id!==id).map(x=>lesson&&x.topic===lesson.topic&&x.delayed?{...x,archived:true}:x)
}
export function currentPractice(rows){
 const lessons=new Map(rows.filter(x=>x.type==='lesson').map(x=>[x.topic,x]))
 return rows.filter(x=>{
  if(!x.delayed)return true
  const lesson=lessons.get(x.topic)
  return !x.archived&&lesson&&x.at>=lesson.at+lag&&(!x.lessonId||x.lessonId===lesson.id)
 })
}
export function progress(id,logs,now=Date.now()){
 logs=currentPractice(logs)
 const rows=logs.filter(x=>x.topic===id), attempts=rows.filter(x=>x.type==='quiz'), seen=new Set(attempts.map(x=>x.item))
 const outcomes=rows.filter(x=>x.type==='work'),last=outcomes.at(-1)
 const trained=rows.find(x=>x.type==='lesson'),due=trained?.at+lag
 const pending=[2,3].filter(i=>!seen.has(i))
 const fresh=attempts.filter(x=>x.delayed&&trained&&x.at>=due&&x.reasonCorrect&&x.correct&&!x.hint)
 const label=last?.outcome==='miss'?'上次未达标，先查差异':fresh.length===2?'换题与反例首答均正确':fresh.length?'有一次延迟首答正确':attempts.some(x=>!x.correct)?'有判断值得回看':attempts.some(x=>x.correct)?'练习答对过':trained?'看过示范':last?'有工作反馈':'暂无个人依据'
 const level=last?.outcome==='miss'||attempts.at(-1)?.correct===false?'explain':fresh.length===2?'compact':'normal'
 return {label,level,seen:[...seen],due:trained?due:null,ready:trained&&now>=due?pending:[],last,trained:!!trained}
}
export function record(logs,data,now=Date.now()){
 const {topic,type}=data
 if(!route(topic))throw Error('未知指导主题')
 const p=progress(topic,logs,now)
 const row={topic,type,at:now}
 if(type==='quiz'){
  const {item,hint,choice,reason}=data
  if(item>=2&&![0,1].includes(reason))throw Error('请再选择一条依据。')
  if(!Number.isInteger(item)||item<0||item>3||![0,1].includes(choice)||typeof hint!=='boolean'||item>=2&&!p.ready.includes(item)||p.seen.includes(item))throw Error('这道题已记录或还没到复查时间。')
  return {...row,...(item>=2?{lessonId:logs.find(x=>x.topic===topic&&x.type==='lesson')?.id}:{}),item,hint,actionCorrect:choice===0,reasonCorrect:item>=2?reason===0:null,correct:choice===0&&(item<2||reason===0),delayed:item>=2,baseline:item===0&&!p.trained&&!p.seen.length}
 }
 if(type==='lesson')return row
 if(type==='discovery'){
  if(!['new','known','restore'].includes(data.familiarity))throw Error('请选择对这项做法的熟悉程度。')
  return {...row,advanced:true,familiarity:data.familiarity}
 }
 if(type!=='work'||!['pass','miss','unknown'].includes(data.outcome)||!['self','help','agent','unknown'].includes(data.actor))throw Error('请核对本次记录')
 const proof=String(data.proof||'').trim().slice(0,350)
 if(data.outcome!=='unknown'&&!proof)throw Error('请写下实际结果和核对依据，或改选尚未验收。')
 const durations={}
 for(const k of ['before','after'])if(data[k]!=null&&data[k]!==''){
  const v=Number(data[k]);if(!Number.isFinite(v)||v<0||v>1e6)throw Error('请核对用时')
  durations[k]=v
 }
 const paired=data.paired===true&&data.outcome==='pass'&&durations.before!=null&&durations.after!=null
 const help=data.actor==='help'?(data.help||'unknown'):'unknown'
 if(!['unknown','cue','direction','demo'].includes(help))throw Error('请核对获得的帮助。')
 return {...row,help,paired,advanced:data.advanced===true,proof,...durations,outcome:data.outcome,actor:data.actor,plan:[0,1,2].includes(data.plan)?data.plan:null}
}

// Reasons are selected independently from the action, before showing correctness.
export const reasons={
 M03:[['高风险动作更容易暴露目标错误','静态镜头能覆盖所有时序问题'],['任何没有检查的链接都可能单独失效','只要页面风格一致，链接关系也一致']],
 M05:[['样本选择会改变好评率','问卷名字相同就能直接比较'],['结论只涉及三条指定用例','局部用例不能证明任何局部结果']],
 M08:[['相同的句子可能对应不同的上下文','原句相同就说明出处相同'],['现有资料只能支持文本位置','每个人的语速都足够接近']],
 M07:[['相同输入结构能分摊搭建成本','工作重复就不再需要复核'],['搭建成本无法摊薄','越通用的工具总会越省时间']],
 M02:[['故障可能依赖手机入口的具体环境','提交按钮的名字一样就必然等效'],['同等证据已经存在，且有停止要求','测试次数本身决定证据质量']],
 M01:[['隔离变量才能更好区分原因','两项一起改更容易知道是哪项起作用'],['改变条件会破坏重复测量的可比性','结果相同就应当引入新条件']],
 M09:[['应固定已认可的叙事，再比较声音影响','改变故事就能隔离混音的影响'],['分歧覆盖整个品牌方向','一个按钮足以代表整体调性']],
 M17:[['比较基线和负载会改变结论的适用范围','宣传语中的倍数和测试条件无关'],['这次没有外部事实主张需要核实','任何一句话都必须有学术引文']],
 M06:[['独立首轮有助于减少互相影响','先听多数意见才能算独立'],['重复与否有明确判定规则','意见多数比精确计数更稳定']],
 M11:[['接手者需要能核实和接续的依据','只要有结论就一定能复用数据'],['下一步已清楚，额外整理有成本','不管任务大小都需要完整交接']],
 M18:[['未见过的案例能观察新的选择','熟悉视频的内容等于会判断故障'],['用户此时明确偏好直接做法','只要强制做题就能保证学习收益']],
 M15:[['容量约束会影响后续决策','印刷数量决定场地是否足够'],['范围明确而且改动很小','任何修改都需要两套原型']]
}
