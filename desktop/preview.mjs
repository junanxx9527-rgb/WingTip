import {headline} from './wording.mjs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {example as c} from './brief.mjs'
const folder=fileURLToPath(new URL('.',import.meta.url))
const proc=spawn(path.join(folder,process.env.WINGTIP_STAGING?'Wingtip.next.exe':'Wingtip.exe'),['--preview'],{cwd:folder,windowsHide:true})
const done=once(proc,'exit')
let output=''
proc.stdout.on('data',c=>{output+=c;process.stdout.write(c)})
proc.stdin.end(['card',c.id,headline(c),c.reason,c.say,c.check,'draft','','','','1','sv'].map(s=>Buffer.from(s).toString('base64')).join('|')+'\n')
const [code]=await done
if(!['known','skip','useful','interrupt'].every(x=>output.includes('feedback|'+x+'|1')))throw Error('缺少主动反馈回执')
if(code||!output.includes('drag-ok')||!output.includes('controls-ok')||!output.includes('guide|')||!fs.existsSync(path.join(folder,'preview.png')))throw Error('桌面卡片生成失败')
if(process.env.WINGTIP_UPDATE_DOCS==='1'){
 fs.renameSync(path.join(folder,'preview.png'),path.join(folder,'../docs/桌面指导.png'))
 fs.renameSync(path.join(folder,'expanded.png'),path.join(folder,'../docs/展开指导.png'))
}