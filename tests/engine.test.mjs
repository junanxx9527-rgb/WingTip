import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,decide,summary,shadow,exclusion} from '../plugins/wingtip/engine.mjs'
const ids=Array.from({length:40},(_,i)=>String(i+1))
const run=(n,k=40,extras={})=>({entry:'入口',config:'标准',cases:ids.slice(0,k),failed:ids.slice(0,n),skipped:[],...extras})
const progress=[run(12),run(5),run(1)]
const entries=[
 ['P04 反复返工','布局返工三次',{},/只走一遍/],
 ['P04 整体探索','布局返工三次',{explore:true},/整体探索/],
 ['P05 复用6份','复用资料',{count:6,manual:8,setup:18,review:3,comparable:true},/12.0/],
 ['P05 复用2份','复用资料',{count:2,manual:8,setup:18,review:3,comparable:true},/保留手动/],
 ['P05 复核成本未知','复用',{count:6,manual:8,setup:18,comparable:true},/先确认/],
 ['P06 定位','录音回听',{timestamp:true},/时间点/],
 ['P06 缺时间戳','录音回听',{},/所在段落/],
 ['P07 已覆盖','重试',{covered:true},/等待/],
 ['P08 不测','已修好，不用测试',{},/不启动测试/],
 ['P12 局部','批量生成',{},/一个真实输入/],
 ['P12 全局','全书交叉引用',{},/全部关联/],
 ['V01 已定方案','继续',{},/直接继续/],
 ['V01 有额度','继续',{paid:true},/确认上限/],
 ['V02 同范围','重试',{attempts:progress},/逐轮严格缩小/],
 ['V02 缩小范围','失败',{attempts:[run(12),run(5),run(1,3)]},/37 项/],
 ['V02 新失败','失败',{attempts:[run(3),run(1,40,{failed:["4"]})]},/新增项/],
 ['V02 只有数字','失败从12到5到1',{},/差异/],
 ['V02 跳过','重试',{attempts:[run(12),run(1,40,{skipped:["7"]})]},/39 项/],
 ['V03 无新信息','失败',{attempts:[run(4),run(4)],noNew:true},/首?第?一处异常/],
 ['V03 配置','retry',{errors:['config','config'],comparable:true,noNew:true},/配置路径/],
 ['V03 错误变化','fail',{errors:['X','Y'],comparable:true,noNew:true},/差异/],
 ['V04 计划复测','重试',{planned:true},/停止条件/],
 ['V07 缺字段','retry',{attempts:[run(1),{entry:'入口'}]},/差异/],
 ['V09 已经验收','构建通过',{equivalent:true},/无需重复/],
 ['M02 需验收','构建通过',{},/最初出错/],
 ['M03 视频','转身镜头',{},/几秒/],
 ['M05 指标','不同验证集，比较指标',{},/同一验证集/],
 ['M06 单人','分工',{single:true},/保持/],
 ['K04 交接','切换会话',{},/交接摘要/],
 ['K05 权限','工具权限',{},/已有权限/]
]
for(const [title,question,facts,re] of entries)test(title,()=>{
 const a=decide({question,facts})
 assert.match(a.action,re)
 assert.ok(a.check&&a.why&&a.basis&&a.counter&&a.instruction)
})
test('P08 限方案、直接讲',()=>{
 const a=decide({question:'批量生成，先给我看看，直接讲',intent:'learn'})
 assert.equal(a.teaching,'直接说明');assert.match(a.instruction,/不执行/)
})
test('P01 P02 P14 V06 归因、时序与迁移',()=>{
 const a={skill:'K03',task:'A',context:'录音',reason:'独立选了样本',supported:true,at:2,updated:3,checked:true,proposer:'user',chooser:'user',unaided:true}
 for(const proposer of ['unknown','mentor','template','agent'])assert.equal(summary([{...a,proposer}]).K03.independent,0)
 assert.equal(summary([{...a,proposer:'mentor'}]).K03.assisted,1)
 assert.equal(summary([{...a,supported:false}]).K03.independent,0)
 assert.equal(summary([a,a],2).K03.independent,0)
 assert.equal(summary([a,a]).K03.independent,1)
 const b={...a,task:'B',context:'引用',novel:true}
 assert.equal(summary([a,b]).K03.transfer,true)
 assert.equal(summary([a,{...b,context:'录音'}]).K03.transfer,false)
 assert.match(decide({question:'批量',context:'录音'},{learn:true,records:[a]}).teaching,/独立/)
 assert.match(decide({question:'批量',context:'录音'},{learn:true,records:[a],focus:'K07'}).teaching,/直接/)
})
test('P09 P13 影子判断、撤销、节奏',()=>{
 const f={follow:true,open:true,worth:true,evidence:true,released:true,noNew:true,trend:'same',key:'a'}
 assert(shadow(f))
 for(const k of ['muted','paused','directEnough','planned','covered','self'])assert(!shadow({...f,[k]:true}))
 assert(!shadow({...f,trend:compare(progress)}))
 assert(!shadow(f,[{at:1,key:'a'}],400000))
 assert(!shadow(f,[{at:1,key:'b'}],300000))
 assert(!shadow(f,[{at:1,key:'b'},{at:2,key:'c'}],400000))
})
test('P11 V07 证据冲突、撤回、过期、版本及缺字段',()=>{
 const reasons=['expired','incompatible','conflict','missing','revoked','disabled','auto'].map(k=>exclusion({[k]:true}))
 assert.equal(new Set(reasons).size,7)
 for(const pack of [{revoked:true},{conflict:true},{expiresAt:1},{adapter:'0'}])assert.equal(decide({question:'批量'},{now:2,packs:{M03:pack}}).method,null)
})