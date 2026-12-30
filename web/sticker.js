import {readDialogue} from './diagnose.mjs'
import {cardFor} from './guidance.mjs'
import {targetFor,sentPhrase} from './targets.mjs'
import {wording,headline} from './wording.mjs'

// A mirror measures line breaks without changing the caret or the draft.
export function attachSticker(area,{methods,disabled,toast}){
 const host=area.parentElement,mirror=host.querySelector('.mirror'),note=host.querySelector('.sticker')
 const issue=note.querySelector('strong'),sentence=note.querySelector('span')
 let timer,composing=false,mark,observer
 function clear(){
  clearTimeout(timer)
  observer?.disconnect()
  note.hidden=true
  mirror.replaceChildren()
  host.style.paddingBottom=''
  mark=null
 }
 function place(){
  if(!area.isConnected)return clear()
  mirror.style.width=area.clientWidth+'px'
  mirror.style.height=area.clientHeight+'px'
  mirror.scrollTop=area.scrollTop
  mirror.scrollLeft=area.scrollLeft
  const field=area.getBoundingClientRect(),hit=mark?.getBoundingClientRect()
  const exact=hit&&mark.getClientRects().length===1&&hit.top>=field.top&&hit.bottom<=field.bottom
  const target=exact?hit.left-field.left+hit.width/2:0
  const left=Math.max(0,Math.min(area.clientWidth-note.offsetWidth,target-90))
  const last=mirror.lastElementChild.getBoundingClientRect()
  const top=Math.min(area.offsetHeight,Math.ceil(last.bottom-field.top)+14)
  note.style.left=left+'px'
  note.style.top=top+'px'
  note.style.setProperty('--tip',(target-left)+'px')
  note.classList.toggle('point',!!exact&&target-left>17&&target-left<note.offsetWidth-17)
  host.style.paddingBottom=Math.max(0,top+note.offsetHeight+14-area.offsetHeight)+'px'
 }
 function show(){
  if(!area.isConnected||composing||!area.value.trim())return
  const text=area.value
  const {analysis:a,text:body}=readDialogue(text,disabled).at(-1)
  if(a.state!=='gap')return
  const card=cardFor(a.gap,methods)
  if(!card)return
  const target=targetFor(a.id,body)
  const suggestion=wording({...card,variant:a.gap[3],...target})
  issue.textContent=headline(suggestion)
  sentence.textContent=suggestion.say
  const phrase=sentPhrase(a.id,body)
  const span=target.span||(phrase?[body.indexOf(phrase),phrase.length]:null)
  const start=span?text.lastIndexOf(body)+span[0]:-1
  if(start>=0){
   mark=document.createElement('mark')
   mark.textContent=text.slice(start,start+span[1])
   mirror.append(text.slice(0,start),mark,text.slice(start+span[1]))
  }else mirror.append(text)
  mirror.append(document.createElement('i'))
  note.hidden=false
  place()
  observer=new ResizeObserver(place)
  observer.observe(area);observer.observe(note)
 }
 function schedule(){
  clear()
  if(!composing)timer=setTimeout(show,600)
 }
 area.addEventListener('compositionstart',()=>{composing=true;clear()})
 area.addEventListener('compositionend',()=>{composing=false;schedule()})
 area.addEventListener('input',schedule)
 area.addEventListener('scroll',()=>{if(!note.hidden)place()})
 host.addEventListener('keydown',event=>{if(event.key==='Escape'&&!composing){clear();area.focus()}})
 note.querySelector('.dismiss').onclick=()=>{clear();area.focus({preventScroll:true})}
 note.querySelector('.copyLine').onclick=async()=>{
  try{await navigator.clipboard.writeText(sentence.textContent);toast('已复制建议，原文未改动。')}
  catch{const range=document.createRange();range.selectNodeContents(sentence);getSelection().removeAllRanges();getSelection().addRange(range);toast('已选中建议，请按 Ctrl+C 复制。')}
 }
 return clear
}
