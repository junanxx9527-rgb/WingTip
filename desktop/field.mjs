import {randomUUID,randomInt} from 'node:crypto'
import {upgrades} from '../plugins/wingtip/opportunities.mjs'
import {methods} from '../plugins/wingtip/engine.mjs'

// One per local profile. Rows contain only whitelisted structured fields.
export function fieldStore(db){
 db.exec(`PRAGMA secure_delete=ON;
 CREATE TABLE IF NOT EXISTS field_config(project TEXT PRIMARY KEY, started INTEGER, run TEXT);
 CREATE TABLE IF NOT EXISTS field_event(id TEXT PRIMARY KEY, project TEXT, at INTEGER, kind TEXT, topic TEXT, stage TEXT, vote TEXT, reply INTEGER, result TEXT);
 CREATE INDEX IF NOT EXISTS field_by_project ON field_event(project,at);`)
 if(!db.prepare('pragma table_info(field_event)').all().some(x=>x.name==='origin')){
  db.exec('BEGIN IMMEDIATE')
  try{
   if(!db.prepare('pragma table_info(field_event)').all().some(x=>x.name==='origin'))db.exec("alter table field_event add column origin text default 'local'")
   db.exec('COMMIT')
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 const config=project=>db.prepare('select started,run from field_config where project=?').get(project)
 const insert=db.prepare('insert into field_event(id,project,at,kind,topic,stage,origin) values(?,?,?,?,?,?,?)')
 const check=(ok,msg='实测记录无效或已经关闭，请刷新。')=>{if(!ok)throw Error(msg)}
 function add(project,kind,topic,stage,origin){
  check(Object.hasOwn(methods,topic)&&['draft','sent','reply','advanced','discovery','manual'].includes(stage))
  const id=randomUUID()
  insert.run(id,project,Date.now(),kind,topic,stage,kind==='missed'?'manual':origin==='model'?'model':'local')
  return id
 }
 function tx(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const value=fn();db.exec('COMMIT');return value}catch(e){db.exec('ROLLBACK');throw e}
 }
 function event(project,run,kind,data){
  if(!run)return
  return tx(()=>{
   if(config(project)?.run!==run)return
   if(kind==='feedback'){
    if(['useful','interrupt','known','skip'].includes(data.vote))db.prepare("update field_event set vote=? where project=? and id=? and kind='shown'").run(data.vote,project,data.id)
   }else if(kind==='follow'){
    db.prepare("update field_event set reply=? where project=? and id=? and kind='shown' and reply is null").run(Number(data.signal===true),project,data.id)
   }else if(['shown','skipped','failed'].includes(kind))return add(project,kind,data.topic,data.stage,data.origin)
  })
 }
 function read(project){
  const {started,run}=config(project)||{}
  const rows=db.prepare('select id,at,kind,topic,stage,origin,vote,reply,result from field_event where project=? order by at desc,rowid desc').all(project).map(r=>({...r,result:r.result?JSON.parse(r.result):null}))
  return {on:!!run,started,rows}
 }
 function manage(project,a){
  if(a.action==='read')return read(project)
  tx(()=>{
   if(a.action==='erase'){
    db.prepare('delete from field_event where project=?').run(project)
    db.prepare('delete from field_config where project=?').run(project)
    return
   }
   if(a.action==='disable'){db.prepare('update field_config set run=null where project=?').run(project);return}
   if(a.action==='enable'){
    check(a.consent===true,'请确认开启本机日常实测。')
    db.prepare('insert into field_config values(?,?,?) on conflict(project) do update set run=coalesce(run,excluded.run)').run(project,Date.now(),randomUUID())
    return
   }
   check(config(project)?.run)
   if(a.action==='reserveSet'){
    check(a.consent===true&&Object.hasOwn(upgrades,a.topic),'请先选定方法，确认有四项同标准的新任务。')
    check(Number.isInteger(a.minutes)&&a.minutes>0&&a.minutes<=100000,'每项预算应为正整数分钟。')
    const arms=['A','B','C','D'],block=randomUUID(),at=Date.now()
    for(let i=3;i>0;i--){const j=randomInt(i+1);[arms[i],arms[j]]=[arms[j],arms[i]]}
    const addTrial=db.prepare("insert into field_event(id,project,at,kind,topic,stage,origin,result) values(?,?,?,'trial',?,'manual','manual',?)")
    arms.forEach((arm,i)=>addTrial.run(randomUUID(),project,at,a.topic,JSON.stringify({block,arm,position:i+1,budget:a.minutes})))
    return
   }
   if(a.action==='finishTrial'){
    const row=db.prepare("select result from field_event where project=? and id=? and kind='trial'").get(project,a.id)
    check(row)
    const r=JSON.parse(row.result)
    check(!r.closed,'此项已登记，不能重复提交。')
    check(['pass','miss','unfinished','unknown'].includes(a.outcome)&&['entry','file','test','review','none'].includes(a.check),'请选择交付结果和核对方式。')
    check(a.outcome!=='pass'||a.check!=='none','请选实际核对方式。')
    check(Number.isFinite(a.minutes)&&a.minutes>=0&&a.minutes<=100000&&Number.isInteger(a.redo)&&a.redo>=0&&a.redo<=100000,'请核对实际用时和返工数。')
    check(a.outcome!=='pass'||a.minutes>0,'交付达标须填写实际用时。')
    const final={...r,closed:Date.now(),outcome:a.outcome,check:a.check,minutes:a.minutes,redo:a.redo,independent:a.independent===true,followed:a.followed===true}
    db.prepare('update field_event set result=? where project=? and id=?').run(JSON.stringify(final),project,a.id)
    return
   }
   if(a.action==='missed'){add(project,'missed',a.topic,'manual');return}
   const r=db.prepare("select * from field_event where project=? and id=? and kind='shown'").get(project,a.id)
   check(r)
   if(a.action==='vote'){
    check(['useful','interrupt','early','late','wrong','known','skip',null].includes(a.vote))
    db.prepare('update field_event set vote=? where id=?').run(a.vote,r.id)
    return
   }
   check(a.action==='result')
   const out={outcome:a.outcome,check:a.check}
   check(['pass','miss','unknown'].includes(out.outcome)&&['entry','file','test','review','none'].includes(out.check))
   check(out.outcome==='unknown'||out.check!=='none','请选实际核对方式。')
   for(const k of ['before','after','redoBefore','redoAfter']){
    if(a[k]==null||a[k]==='')continue
    check(typeof a[k]==='number'&&Number.isFinite(a[k])&&a[k]<=100000&&(k.startsWith('redo')?Number.isInteger(a[k])&&a[k]>=0:a[k]>0),'用时必须大于零，返工次数须为非负整数。')
    out[k]=a[k]
   }
   if(a.paired===true)check(out.outcome==='pass'&&['before','after','redoBefore','redoAfter'].every(k=>out[k]!=null),'对照须达标，并填写两次用时与返工数。')
   out.paired=a.paired===true
   if(['advanced','discovery'].includes(r.stage)){
    out.novelty=a.novelty??'unknown';out.adoption=a.adoption??'unknown'
    check(['new','known','unknown'].includes(out.novelty)&&['tried','skipped','unknown'].includes(out.adoption),'请核对新做法的反馈。')
   }
   if(a.transfer===true){
    check(Date.now()-r.at>=86400000&&a.newContext===true&&a.unaided===true&&['entry','file','test','review'].includes(a.transferCheck),'满一天后，在不同场景独立操作并核对才能登记。')
    out.transfer=true;out.transferCheck=a.transferCheck;out.transferAt=Date.now()
   }
   db.prepare('update field_event set result=? where id=?').run(JSON.stringify(out),r.id)
  })
  return read(project)
 }
 return {manage,event,run:project=>config(project)?.run}
}
