export function summarize(rows){
 const shown=rows.filter(x=>x.kind==='shown'),results=shown.filter(x=>x.result)
 const pairs=results.filter(x=>x.result.paired&&x.result.outcome==='pass')
 const times=pairs.map(x=>x.result.before-x.result.after).sort((a,b)=>a-b),n=times.length
 const saved=times.reduce((a,b)=>a+b,0),median=n?(times[(n-1)>>1]+times[n>>1])/2:null
 const redo=pairs.reduce((sum,x)=>sum+x.result.redoBefore-x.result.redoAfter,0)
 const failed=results.filter(x=>x.result.outcome==='miss').length
 const rated=shown.filter(x=>['useful','interrupt','early','late','wrong'].includes(x.vote))
 const useful=rated.filter(x=>x.vote==='useful').length
 const timing=Object.fromEntries(['draft','sent','reply','advanced','discovery'].map(stage=>{
  const events=shown.filter(x=>x.stage===stage)
  const count=vote=>events.filter(x=>x.vote===vote).length
  return [stage,{shown:events.length,rated:rated.filter(x=>x.stage===stage).length,useful:count('useful'),early:count('early'),late:count('late'),wrong:count('wrong'),interrupt:count('interrupt')}]
 }))
 const enough=n>=5&&new Set(pairs.map(x=>x.topic)).size>=2
 const origins=Object.fromEntries(['model','local'].map(key=>{
  const counts=shown.filter(x=>(x.origin||'local')===key),reviews=rated.filter(x=>(x.origin||'local')===key)
  return [key,{shown:counts.length,rated:reviews.length,useful:reviews.filter(x=>x.vote==='useful').length,negative:reviews.filter(x=>x.vote!=='useful').length}]
 }))
 const offers=shown.filter(x=>['advanced','discovery'].includes(x.stage))
 const fresh=offers.filter(x=>x.result?.novelty==='new')
 const tried=fresh.filter(x=>x.result.adoption==='tried')
 const discovery={shown:offers.length,new:fresh.length,known:offers.filter(x=>x.result?.novelty==='known').length,tried:tried.length,pass:tried.filter(x=>x.result.outcome==='pass').length,miss:tried.filter(x=>x.result.outcome==='miss').length,transfer:tried.filter(x=>x.result.transfer).length}
 return {trials:compareTrials(rows),discovery,origins,timing,shown:shown.length,rated:rated.length,useful,missed:rows.filter(x=>x.kind==='missed').length,
   negative:rated.length-useful,replies:shown.filter(x=>x.reply!=null).length,signals:shown.filter(x=>x.reply===1).length,
   transfer:results.filter(x=>x.result.transfer).length,pass:results.filter(x=>x.result.outcome==='pass').length,
   unknown:shown.length-results.filter(x=>x.result.outcome!=='unknown').length,failed,n,median,redo,saved,
   verdict:!enough?'证据不足':saved>0&&median>0&&redo>=0&&!failed?'出现个人正向迹象':'未达到改善条件'}
}

// All allocated attempts remain in the denominator, including missing receipts.
export function compareTrials(rows){
 const trials=rows.filter(x=>x.kind==='trial').map(x=>x.result)
 return Object.fromEntries(['A','B','C','D'].map(arm=>{
  const all=trials.filter(x=>x.arm===arm),closed=all.filter(x=>x.closed)
  const within=closed.filter(x=>x.minutes<=x.budget&&x.independent&&x.followed&&x.check!=='none'&&x.outcome==='pass')
  return [arm,{all:all.length,within:within.length,pending:all.length-closed.length,
   over:closed.filter(x=>x.minutes>x.budget).length,failed:closed.filter(x=>x.outcome==='miss').length,
   unfinished:closed.filter(x=>x.outcome==='unfinished').length,
   missing:closed.filter(x=>!x.independent||x.check==='none'||x.outcome==='unknown').length,
   deviation:closed.filter(x=>!x.followed).length,minutes:closed.reduce((n,x)=>n+x.minutes,0),redo:closed.reduce((n,x)=>n+x.redo,0)}]
 }))
}
