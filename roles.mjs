import {issue} from './lib/research.mjs'
const [role,id]=process.argv.slice(2)
console.log('请仅交给指定的本地参与者，凭证仅显示一次。')
console.log(issue(role,id))
