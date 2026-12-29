// Only runtime preferences. A preference never becomes evidence of mastery.
const optional=new Set(['M01','M02','M03','M05','M07','M08','M09','M11','M17','M18','M21','M22','M23'])
// User preferences distinguish basic coaching from the corresponding extension.
const topicKey=(id,advanced)=>advanced?'up'+id:id
export function feedbackState(){
 const known=new Set(),skip=new Map()
 let serial=0
 return {
  get active(){return !!(known.size||skip.size)},
  clear(){known.clear();skip.clear()},
  forget(id){skip.delete(id)},
  suppressed(id,method,advanced=false){
   const topic=topicKey(method,advanced)
   return known.has(topic)||!!skip.get(id)?.has(topic)
  },
  offer(n){
   if(!n?.id||n.preview||n.replay)return ['','']
   const flags=(n.card.advanced||optional.has(n.card.id)?'s':'')+(n.observing||n.study?'v':'')
   if(!flags)return ['','']
   n.ticket=String(++serial)
   return [n.ticket,flags]
  },
  respond(cmd,n,s,counts){
   const match=/^feedback\|(known|skip|useful|interrupt)\|(\d+)$/.exec(cmd)
   if(!match||!n?.ticket||n.awaiting||match[2]!==n.ticket||!s.enabled||s.muted)return false
   const kind=match[1],topic=topicKey(n.card.id,n.card.advanced)
   const count=n.observing&&n.observing===s.observing
   if(['useful','interrupt'].includes(kind)?!(count||n.study&&n.study===s.study):!n.card.advanced&&!optional.has(n.card.id))return false
   delete n.ticket
   if(kind==='known')known.add(topic)
   if(kind==='skip'){
    if(!skip.has(n.id))skip.set(n.id,new Set())
    skip.get(n.id).add(topic)
   }
   if(count)counts[kind]=(counts[kind]||0)+1
   return true
  }
 }
}
