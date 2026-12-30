import {sentPhrase} from './targets.mjs'
import {headline} from './wording.mjs'
import {evidenceFor,contextFor} from './review.mjs'

// Only the transient stdin packet contains the matched excerpt. Never pass it on the command line.
export function overlayPacket(card,{preview=false,replay=false,sourceText='',modelCard=card,feedback=['','']}={}){
 const locate=!card.draft&&!preview&&!replay
 const ai=locate&&card.model
 const target=locate?(ai?evidenceFor(modelCard):sentPhrase(card.id,sourceText)):''
 return ['card',preview?'体验 · '+card.id:card.id,headline(card),card.reason,card.say,card.check,card.draft?'draft':'sent',...(card.span||['','','']),...feedback,card.cueOnly?'cue':'full',target,ai?'evidence':'normal',ai?contextFor(modelCard):'']
}
export const encodeLine=args=>args.map(x=>Buffer.from(String(x),'utf8').toString('base64')).join('|')+'\n'
