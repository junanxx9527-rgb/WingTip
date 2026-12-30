import {headline} from '../desktop/wording.mjs'
// Exercise the shipped WinForms renderer against a disposable editor, without touching Codex.
import {spawnSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {assess} from '../desktop/drafts.mjs'
import {adapt} from '../desktop/response.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const message='这批讲义请直接覆盖全部原件。'
const card=adapt(assess({log:[]},message,10),[])
assert.deepEqual(card.span,[5,4,14])
const args=[message,'card',card.id,headline(card),card.reason,card.say,card.check,'draft',...card.span]
const dir=fs.mkdtempSync(path.join(root,'tests','position-'))
try {
 const run=spawnSync(process.argv[2],[path.join(root,'desktop','Wingtip.exe'),...args.map(s=>Buffer.from(String(s)).toString('base64'))],{cwd:dir,encoding:'utf8',timeout:10000,windowsHide:true})
 console.log(run.stdout,run.stderr)
 if(run.error)throw run.error
 assert.equal(run.status,0)
 if(process.argv.includes('--save'))fs.copyFileSync(path.join(dir,'result.png'),path.join(root,'docs','短语旁提示.png'))
} finally {
 for(const file of ['result.png','preview.png']){
  const name=path.join(dir,file)
  if(fs.existsSync(name)&&fs.lstatSync(name).isFile())fs.unlinkSync(name)
 }
 fs.rmdirSync(dir)
}
