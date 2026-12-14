// Run explicitly with node --env-file=.env.test-users tests/calendar-cloud.mjs
import assert from 'node:assert/strict'
import {createClient} from '@supabase/supabase-js'
import {today,shift} from '../src/schedule.js'
const e=process.env, origin='https://financial-compass-hw3-elena.vercel.app'
assert.equal(new URL(e.TEST_SUPABASE_URL).hostname,'qtgfoikmpiudvjoxjibo.supabase.co')
async function login(name){
 const db=createClient(e.TEST_SUPABASE_URL,e.TEST_SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data,error}=await db.auth.signInWithPassword({email:e[name+'_EMAIL'],password:e[name+'_PASSWORD']})
 assert.ifError(error)
 return {db,token:data.session.access_token,user:data.user.id}
}
const [a,b]=await Promise.all(['TEST_USER_A','TEST_USER_B'].map(login))
assert.notEqual(a.user,b.user)
assert.ifError((await a.db.from('calendar_runs').select('id').limit(1)).error)
const scenario=crypto.randomUUID(),calc=crypto.randomUUID(),zone='Europe/Moscow'
const input={income:200000,expenses:120000,savings:500000,cost:200000,purchase:'Тест отказа OAuth',educational:true,months:3,goal:'',target:0}
assert.ifError((await a.db.from('scenarios').insert({id:scenario,request_id:crypto.randomUUID(),input,choice:'now',cheap_cost:160000,is_educational:true})).error)
const body=JSON.stringify({scenario,calc,zone,amount:80000,start:shift(today(zone),1),denied:true})
async function send(account){
 return fetch(origin+'/api/calendar',{method:'POST',headers:{origin,authorization:'Bearer '+account.token,'Content-Type':'application/json'},body})
}
assert.equal((await send(b)).status,400)
for(let i=0;i<2;i++)assert.equal((await send(a)).status,502)
const read=account=>account.db.from('calendar_runs').select('status,attempt,error_code,event_ids').eq('scenario_id',scenario).order('attempt')
const [own,other]=await Promise.all([read(a),read(b)])
assert.ifError(own.error)
assert.ifError(other.error)
assert.deepEqual(other.data,[])
assert.deepEqual(own.data,[1,2].map(attempt=>({status:'failed',attempt,error_code:'denied',event_ids:[]})))
const events=await b.db.from('events').select('kind').eq('calculation_id',calc)
assert.ifError(events.error)
assert.deepEqual(events.data.map(r=>r.kind).sort(),['calendar_export_failed','calendar_export_failed','calendar_export_retried','calendar_export_started','calendar_export_started'])
console.log('PASS: simulated OAuth denial, retry, owner isolation and admin events',calc)
