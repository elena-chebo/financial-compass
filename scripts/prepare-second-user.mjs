import {readFileSync,writeFileSync} from 'node:fs';import {randomBytes} from 'node:crypto';
const path='.env.test-users';const env=Object.fromEntries(readFileSync(path,'utf8').trim().split('\n').map(x=>x.split(/=(.*)/s).slice(0,2)));
if(!process.argv[2])throw Error('Provide the controlled test email as an argument.');
env.TEST_USER_B_EMAIL=process.argv[2];env.TEST_USER_B_PASSWORD ||= randomBytes(30).toString('base64url');
writeFileSync(path,Object.entries(env).map(([k,v])=>`${k}=${v}`).join('\n')+'\n',{mode:0o600});console.log('Second account email and local password prepared; no credentials printed.');
