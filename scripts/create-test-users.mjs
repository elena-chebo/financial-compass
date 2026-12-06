// Uses only the public project key. Passwords never leave the ignored local file or Auth request.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
const env=Object.fromEntries(readFileSync('.env.local','utf8').trim().split('\n').map(x=>x.split(/=(.*)/s).slice(0,2)));
const prior=existsSync('.env.test-users')?Object.fromEntries(readFileSync('.env.test-users','utf8').trim().split('\n').map(x=>x.split(/=(.*)/s).slice(0,2))):{};
const url=env.VITE_SUPABASE_URL,key=env.VITE_SUPABASE_ANON_KEY;
const fields={...prior,TEST_SUPABASE_URL:url,TEST_SUPABASE_KEY:key};
const emails={A:process.argv[2],B:process.argv[3]};
if(!emails.A||!emails.B)throw Error('Provide two controlled test email addresses as arguments.');
const stamp=Date.now();
for(const role of ['A','B']){
 if(fields[`TEST_USER_${role}_ID`]){console.log(`Account ${role} already recorded; skipping.`);continue;}
 const email=emails[role],password=randomBytes(30).toString('base64url');
 const res=await fetch(`${url}/auth/v1/signup`,{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({email,password,data:{purpose:'financial-compass automated educational test'}})});
 const data=await res.json();if(!res.ok)throw Error(`Account ${role}: ${data.msg||data.message||res.status}`);
 const user=data.user||data;if(!user.id)throw Error('No user id returned');
 fields[`TEST_USER_${role}_EMAIL`]=email;fields[`TEST_USER_${role}_PASSWORD`]=password;fields[`TEST_USER_${role}_ID`]=user.id;
 // Persist after each success so failed partial runs do not hide account credentials.
 writeFileSync('.env.test-users',Object.entries(fields).map(([k,v])=>`${k}=${v}`).join('\n')+'\n',{mode:0o600});
 console.log(JSON.stringify({role,id:user.id,email,confirmed:!!user.email_confirmed_at}));
}
