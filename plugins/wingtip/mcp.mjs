import {createInterface} from 'node:readline'
import {invoke} from './store.mjs'
const string={type:'string'},bool={type:'boolean'},number={type:'number'}
const facts={type:'object',properties:{
 entry:string,attempts:{type:'array',items:{type:'object',properties:{entry:string,config:string,cases:{type:'array',items:string},failed:{type:'array',items:string},skipped:{type:'array',items:string}}}},
 errors:{type:'array',items:string},count:number,manual:number,setup:number,review:number,
 ...Object.fromEntries('comparable noNew timestamp planned covered global explore ambiguous paid equivalent single direct noTest planOnly'.split(' ').map(k=>[k,bool]))
}}
function tool(name,description,properties={},required=[]){
 return {name,description,inputSchema:{type:'object',properties:{project:{type:'string',description:'当前已授权项目绝对路径'},...properties},required:['project',...required],additionalProperties:false}}
}
const tools=[
 tool('probe','仅检查当前项目的 Wingtip 接入状态。',{nonce:string}),
 tool('coach','仅在用户主动向 Wingtip 求助时分析选中片段。不给其他任务自动调用。',{question:string,task:string,node:string,goalRev:{type:'integer'},context:string,evidence:string,method:string,intent:{enum:['ask','stuck','plan','model','cost','learn','discover'],type:'string'},facts},['question','task','node']),
 tool('feedback','在用户明确要求时登记纠正、行动或验收。',{id:string,action:{type:'string',enum:['ignore','mute','unmute','planned','progress','goal','failed','accept','execute','outcome','correct']},reason:string,result:string,evidence:string,proposer:string,chooser:string,executor:string,unaided:bool,novel:bool,supported:bool},['id','action'])
]
function validate(value,schema){
 if(schema.type==='object'){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('应传入字段对象')
  for(const [k,v] of Object.entries(value)){
   if(!Object.hasOwn(schema.properties,k))throw Error('不支持的字段 '+k)
   validate(v,schema.properties[k])
  }
 }else if(schema.type==='array'){
  if(!Array.isArray(value))throw Error('需要数组')
  for(const item of value)validate(item,schema.items)
 }else if((schema.type==='integer'?!Number.isSafeInteger(value):typeof value!==schema.type)||schema.enum&&!schema.enum.includes(value)||typeof value==='number'&&!Number.isFinite(value))throw Error('字段类型或取值不符')
}
for await(const line of createInterface({input:process.stdin})){
 let m
 const reply=body=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m?.id??null,...body})+'\n')
 try{
  m=JSON.parse(line)
  if(m.id===undefined)continue
  const p=m.params||{}
  if(m.method==='initialize')reply({result:{protocolVersion:p.protocolVersion,capabilities:{tools:{}},serverInfo:{name:'wingtip',version:'1.3.0'}}})
  else if(m.method==='ping')reply({result:{}})
  else if(m.method==='tools/list')reply({result:{tools}})
  else if(m.method==='tools/call'){
   try{
    const def=tools.find(t=>t.name===p.name)
    if(!def||line.length>64000||def.inputSchema.required.some(k=>!p.arguments?.[k]))throw Error('工具或参数错误')
    validate(p.arguments,def.inputSchema)
    const result=invoke(p.name,p.arguments)
    reply({result:{content:[{type:'text',text:JSON.stringify(result)}]}})
   }catch(e){reply({result:{isError:true,content:[{type:'text',text:e.message}]}})}
  }else reply({error:{code:-32601,message:'Unsupported method'}})
 }catch{reply({error:{code:-32700,message:'Malformed JSON'}})}
}
