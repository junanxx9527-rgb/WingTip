import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
export const browserEnv={...process.env}
const dir=fs.mkdtempSync(path.join(fs.existsSync(os.tmpdir())?os.tmpdir():process.cwd(),'wingtip-check-'))
process.env.TMP=process.env.TEMP=dir
const cli=process.env.WINGTIP_TEST_CLI||(await import('../lib/codex.mjs')).findCli()
Object.assign(process.env,{USERPROFILE:dir,HOME:dir,CODEX_HOME:path.join(dir,'.codex'),WINGTIP_DATA:path.join(dir,'.wingtip')})
fs.mkdirSync(process.env.CODEX_HOME)
if(os.homedir()!==dir)throw Error('无法隔离用户目录')
export const project=path.join(dir,'测试 项目')
fs.mkdirSync(project)
export const host=await import('../lib/codex.mjs?isolated')
export {dir,cli}
export async function cleanup(){
 if(!path.basename(dir).startsWith('wingtip-check-')||fs.lstatSync(dir).isSymbolicLink())throw Error('隔离目录不匹配')
 await new Promise(r=>setTimeout(r,650))
 for(let i=0;i<12;i++)try{fs.rmSync(dir,{recursive:true,force:true});break}catch(e){if(i===11)throw e;await new Promise(r=>setTimeout(r,500))}
}
