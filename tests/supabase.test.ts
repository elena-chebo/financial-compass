import {describe,it,expect} from 'vitest';
import {createClient} from '@supabase/supabase-js';
import {initial} from '../src/finance';
const env=(globalThis as unknown as {process:{env:Record<string,string|undefined>}}).process.env;
const ready=!!(env.TEST_SUPABASE_URL&&env.TEST_SUPABASE_KEY&&env.TEST_USER_A_EMAIL&&env.TEST_USER_A_PASSWORD&&env.TEST_USER_B_EMAIL&&env.TEST_USER_B_PASSWORD);
describe.skipIf(!ready)('реальный Supabase: сохранение и RLS',()=>{
 it('изолирует пользователей и общий журнал; запрещает повышение роли',async()=>{
  const client=()=>createClient(env.TEST_SUPABASE_URL!,env.TEST_SUPABASE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
  const a=client(),b=client(),admin=client(),anon=client();
  for(const [c,email,password] of [[a,env.TEST_USER_A_EMAIL,env.TEST_USER_A_PASSWORD],[b,env.TEST_USER_B_EMAIL,env.TEST_USER_B_PASSWORD],[admin,env.TEST_ADMIN_EMAIL||env.TEST_USER_B_EMAIL,env.TEST_ADMIN_PASSWORD||env.TEST_USER_B_PASSWORD]] as const){const res=await c.auth.signInWithPassword({email:email!,password:password!});expect(res.error).toBeNull();}
  const uid=(await a.auth.getUser()).data.user!.id;
  const id=crypto.randomUUID(),calculation=crypto.randomUUID();
  const row={id,user_id:uid,input:initial,choice:'now',cheap_cost:160000,is_educational:true,request_id:crypto.randomUUID()};
  expect((await a.from('scenarios').insert(row)).error).toBeNull();
  expect((await a.from('scenarios').select('*').eq('id',id).single()).data?.input).toEqual(initial);
  // Retry/update is idempotent, and the changed row can be reopened.
  expect((await a.from('scenarios').upsert({...row,input:{...initial,purchase:'RLS test'}})).error).toBeNull();
  expect((await a.from('scenarios').select('*').eq('id',id)).data).toHaveLength(1);
  expect((await a.from('scenarios').select('*').eq('id',id).single()).data?.input.purchase).toBe('RLS test');
  for(const c of [b,anon,admin])expect((await c.from('scenarios').select('*').eq('id',id)).data||[]).toHaveLength(0);
  const tamper=await b.from('scenarios').update({choice:'later'}).eq('id',id).select();expect(tamper.data||[]).toHaveLength(0);
  expect((await b.from('scenarios').insert({...row,id:crypto.randomUUID(),request_id:crypto.randomUUID()})).error).not.toBeNull();
  expect((await anon.from('scenarios').insert({...row,id:crypto.randomUUID(),request_id:crypto.randomUUID()})).error).not.toBeNull();
  expect((await b.from('admins').insert({user_id:(await b.auth.getUser()).data.user!.id})).error).not.toBeNull();
  const ev={id:crypto.randomUUID(),calculation_id:calculation,kind:'saved',is_educational:true,choice:'now'};
  expect((await a.from('events').insert(ev)).error).toBeNull();
  expect((await anon.from('events').select('*').eq('id',ev.id)).data||[]).toHaveLength(0);
  expect((await a.from('events').select('*').eq('id',ev.id)).data||[]).toHaveLength(0);
  expect((await admin.from('events').select('*').eq('id',ev.id)).data).toHaveLength(1);
  expect((await a.from('scenarios').select('*').eq('id',id).single()).data?.choice).toBe('now');
  // Retain this explicitly educational test row for audit; no delete permissions are granted.
 },30000);
});
