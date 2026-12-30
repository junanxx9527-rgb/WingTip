import {advancedBrief} from './advanced.mjs'
import {wording} from './wording.mjs'

export function brief(card){
 if(card.advanced&&card.id!=='M07')return advancedBrief(card)||wording(card)
 return wording(card)
}
export const example=brief({
 id:'M09',title:'改界面时',variant:'design',
 reason:'让它先对照两版，你只需要选一个方向，也能避免下一轮把喜欢的地方一起改掉。',
 check:'确认选中的地方变了，原来满意的部分还在。'
})
