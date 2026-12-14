import {createHash} from 'node:crypto'
export const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export async function exportRows(plan,request,record){
 const ids=[]
 for(const [index,row] of plan.rows.entries()){
  const id=hash([plan.id,row.date])
  const data={id,summary:'Пополнить накопления на '+plan.title,
   description:'Шаг '+(index+1)+' из '+plan.rows.length+(plan.show?' · '+row.sum+' ₽':'')+'\n'+plan.origin,
   start:{dateTime:row.date+'T09:00:00',timeZone:plan.zone},end:{dateTime:row.date+'T09:15:00',timeZone:plan.zone},
   reminders:{useDefault:false,overrides:[{method:'popup',minutes:0}]},extendedProperties:{private:{version:plan.version}}}
  let result=await request('/'+id)
  if(result.status===404)result=await request('',data)
  if(result.status===409)result=await request('/'+id)
  if(!result.ok)throw Error('google_'+result.status)
  const event=await result.json()
  if(event.id!==id||event.status==='cancelled'||event.extendedProperties?.private?.version!==plan.version)throw Error('conflict')
  ids.push(id)
  await record([...ids])
 }
 return ids
}
