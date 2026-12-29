import {infer} from './infer.mjs'
import {historyFor} from './review.mjs'

// One model turn at a time. Newer messages replace queued or running advice
// from the same conversation. The watcher continues reading while calls run.
export function reviewer({ready,reserve,deliver,run=infer,clock=Date.now}){
 const pending=new Map()
 let active=null,cooldown=0,failures=0
 const stats={calls:0,quiet:0,guides:0,stale:0,errors:0,filtered:0,last:'等待新消息',ms:0,tokens:0}
 function cancel(c){
  pending.delete(c)
  if(active?.c===c)active.abort.abort()
 }
 function forget(c){
  cancel(c);delete c.history
 }
 function clear(){
  for(const c of pending.keys())forget(c)
  if(active)forget(active.c)
 }
 function offer(c,e,meta){
  cancel(c)
  c.history=historyFor(c.history||[],e)
  if(!c.history.length){stats.filtered++;stats.last='已略过敏感、被排除或缺少上下文的内容';return false}
  const now=clock()
  if(now<cooldown||now-e.at>20000||e.at>now+3000||meta.skip)return false
  pending.set(c,{c,history:c.history,meta,at:e.at,due:now+800})
  return true
 }
 function valid(job){
  return job.history===job.c.history&&clock()-job.at<=45000&&ready(job)
 }
 function tick(){
  const now=clock()
  if(active){if(!valid(active))active.abort.abort();return}
  for(const [c,j] of pending){
   if(now<j.due)continue
   pending.delete(c)
   if(!valid(j)){stats.stale++;continue}
   if(now<cooldown||!reserve(j)){
    stats.last=now<cooldown?'调用暂缓，本地判断':'今日调用已到上限，本地判断'
    deliver(j,null,true);continue
   }
   active={...j,abort:new AbortController()}
   stats.calls++;stats.last='正在比对知识库'
   void review(active)
   break
  }
 }
 async function review(j){
  try{
   const {card,ms,tokens}=await run(j.history,j.meta.disabled,j.abort.signal)
   if(j.abort.signal.aborted||!valid(j))throw Error('cancelled')
   failures=0;cooldown=0;stats.ms=ms;stats.tokens+=tokens
   if(!card){stats.quiet++;stats.last='模型判断无需打扰';return}
   if(deliver(j,card,false)){stats.guides++;stats.last='模型给出建议 · '+card.id}
   else{stats.stale++;stats.last='已按当前状态略过建议'}
  }catch(e){
   if(j.abort.signal.aborted||e.message==='cancelled'||!valid(j)){stats.stale++;stats.last='对话已变化，丢弃旧建议';return}
   const reason=({quota:'额度或速率受限',auth:'需要重新登录 Codex',cli:'找不到已安装的 CLI',config:'CLI 配置不兼容',timeout:'模型超时',tool:'拒绝工具调用',invalid:'输出格式无效',evidence:'依据不匹配',boundary:'建议与限制冲突'})[e.message]||'模型暂不可用'
   stats.errors++;stats.last=reason+'，本地判断'
   cooldown=clock()+(e.message==='quota'?1800000:Math.min(300000,15000*2**Math.min(5,failures++)))
   deliver(j,null,true)
  }finally{active=null}
 }
 return {offer,tick,cancel,clear,forget,summary:()=>({...stats,busy:!!active,waiting:pending.size,cooldown})}
}
