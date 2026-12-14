import {createClient} from '@supabase/supabase-js'
import {schedule,today} from '../src/schedule.js'
import {hash,exportRows} from '../scripts/calendar-export.js'
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const origin='https://'+req.headers.host
 if(req.method!=='POST'||req.headers.origin!==origin)return res.status(403).end()
 const auth=req.headers.authorization
 if(!auth?.startsWith('Bearer '))return res.status(401).end()
 const env=process.env
 const db=createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY,{global:{headers:{Authorization:auth}},auth:{persistSession:false}})
 const {data:{user}}=await db.auth.getUser(auth.slice(7))
 if(!user)return res.status(401).end()
 const {scenario,amount,start,zone,show,code,calc,denied}=req.body
 const {data:s}=await db.from('scenarios').select('*').eq('id',scenario).single()
 if(!s)return res.status(400).json({message:'Сначала сохраните сценарий.'})
 let plan
 try{plan=schedule(s.input,s.choice,s.cheap_cost,amount,start,today(zone));if(plan.late)throw Error()}catch{return res.status(400).json({message:'Проверьте срок и взнос.'})}
 const id=hash([user.id,scenario,s.choice]),parameters={amount,start,zone,show:show===true,cost:plan.cost,title:s.input.purchase}
 const version=hash(parameters)
 const {data:prev,error}=await db.from('calendar_runs').select('attempt').eq('plan_id',id).eq('version',version).order('attempt',{ascending:false}).limit(1)
 if(error)return res.status(503).json({message:'Журнал недоступен. Проверьте миграцию базы.'})
 const run=crypto.randomUUID(),attempt=(prev[0]?.attempt||0)+1
 const insert=await db.from('calendar_runs').insert({id:run,scenario_id:scenario,parameters,version,plan_id:id,status:'started',attempt})
 if(insert.error)return res.status(409).json({message:'Не удалось начать запись. Обновите страницу.'})
 const log=kind=>db.from('events').insert({id:crypto.randomUUID(),kind,calculation_id:calc,is_educational:s.is_educational})
 const update=async fields=>{const r=await db.from('calendar_runs').update(fields).eq('id',run).select('id').single();if(r.error)throw Error('journal')}
 let count=0
 try{
 await log('calendar_export_started')
 if(attempt>1)await log('calendar_export_retried')
 if(denied||!code)throw Error('denied')
 if(!env.GOOGLE_CLIENT_SECRET)throw Error('config')
 const token=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({code,client_id:env.VITE_GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,grant_type:'authorization_code',redirect_uri:origin})})
 const {access_token}=await token.json()
 if(!access_token)throw Error('oauth')
 const request=(path,body)=>fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events'+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)})
 await exportRows({...plan,...parameters,id,version,origin},request,async ids=>{count=ids.length;await update({event_ids:ids})})
 await update({status:'succeeded'})
 await log('calendar_export_succeeded')
 return res.json({count})
 }catch(e){
 const key=/^(denied|config|oauth|journal|conflict|google_\d+)$/.test(e.message)?e.message:'network'
 const message=({denied:'Доступ не предоставлен.',config:'Google Calendar пока не настроен.',oauth:'Авторизуйтесь повторно.',conflict:'На эту дату уже есть другая версия плана. Проверьте календарь.',journal:'Не удалось подтвердить запись журнала.'})[key]||'Календарь недоступен. Повторите попытку с тем же аккаунтом.'
 await update({status:count?'partial':'failed',error_code:key,error_message:message}).catch(()=>{})
 await log('calendar_export_failed')
 return res.status(502).json({message:'Подтверждено '+count+' из '+plan.rows.length+'. '+message})
 }
}
