import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const candidates=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const privateValues=[];
for(const envPath of ['.env.test-users','.env.local'])if(existsSync(envPath))for(const line of readFileSync(envPath,'utf8').split('\n')){
 const [key,...parts]=line.split('=');if(/PASSWORD|TOKEN|SECRET/.test(key)&&parts.join('='))privateValues.push(parts.join('='));
}
const patterns=[/sb_secret_[A-Za-z0-9_-]{12,}/,/gh[pousr]_[A-Za-z0-9]{20,}/,/-----BEGIN [A-Z ]*PRIVATE KEY-----/];
const violations=[];
function scan(path){const body=readFileSync(path,'utf8');if(privateValues.some(v=>body.includes(v))||patterns.some(p=>p.test(body)))violations.push(path);}
for(const path of candidates)if(existsSync(path)&&statSync(path).isFile())scan(path);
function walk(dir){for(const name of readdirSync(dir)){const p=dir+'/'+name;if(statSync(p).isDirectory())walk(p);else scan(p);}}
if(existsSync('dist'))walk('dist');
// Check each historical blob separately. Never print matching content.
const commits=execFileSync('git',['rev-list','--all'],{encoding:'utf8'}).trim().split('\n').filter(Boolean);
for(const sha of commits){const paths=execFileSync('git',['ls-tree','-r','--name-only',sha],{encoding:'utf8'}).trim().split('\n').filter(Boolean);for(const path of paths){const body=execFileSync('git',['show',`${sha}:${path}`],{encoding:'utf8',maxBuffer:20e6});if(privateValues.some(v=>body.includes(v))||patterns.some(p=>p.test(body)))violations.push(`history:${sha.slice(0,8)}:${path}`);}}
const result={passed:violations.length===0,filesChecked:candidates.length,commitsChecked:commits.length,buildChecked:existsSync('dist'),violations};console.log(JSON.stringify(result,null,2));if(violations.length)process.exit(1);
