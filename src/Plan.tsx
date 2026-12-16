import {useEffect,useRef,useState} from 'react'
import {schedule,shift,today} from './schedule.js'
import {supabase} from './data'
import type {Input,Choice} from './finance'
type Props={input:Input;choice:Choice;cheap:number;scenario:string|null;calc:string;log:(kind:string)=>Promise<void>}
export function Plan({input,choice,cheap,scenario,calc,log}:Props){
 const zone=Intl.DateTimeFormat().resolvedOptions().timeZone,now=today(zone)
 const free=input.income-input.expenses
 const [amount,setAmount]=useState(Math.max(0,free)),[start,setStart]=useState(shift(now,1)),[show,setShow]=useState(false)
 const [msg,setMsg]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(0)
 const lock=useRef(false),client=import.meta.env.VITE_GOOGLE_CLIENT_ID
 const onView=useRef(log)
 useEffect(()=>{void onView.current('savings_plan_viewed')
 if(client&&!document.querySelector('#gis')){const script=document.createElement('script');script.id='gis';script.src='https://accounts.google.com/gsi/client';document.head.append(script)}},[])
 function changed(){setDone(0);setMsg('');void log('savings_plan_updated')}
 let warning=''
 let plan:ReturnType<typeof schedule>|undefined
 try{plan=schedule(input,choice,cheap,amount,start,now)}catch(e){warning=(e as Error).message}
 const rows=plan?.rows||[]
 function begin(){
 if(lock.current)return
 const oauth=(window as any).google?.accounts?.oauth2
 if(!client||!oauth){setMsg('Подключение Google Calendar пока недоступно.');return}
 lock.current=true;setBusy(true);setMsg('')
 async function finish(code?:string){
 try{
 if(code&&!window.confirm('Добавить напоминания в основной календарь Google? Всего '+rows.length+', в 09:00 ('+zone+'). '+(show?'Суммы будут видны.':'Без сумм.')))return
 const token=(await supabase?.auth.getSession())?.data.session?.access_token
 if(!token)throw Error()
 const response=await fetch('/api/calendar',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({scenario,calc,start,amount,show,zone,code,denied:!code})})
 const result=await response.json()
 if(response.ok&&result.count===rows.length)setDone(result.count)
 else setMsg(result.message||'Проверьте вход и повторите попытку.')
 }catch{setMsg('Нет подтверждения от сервера. Повторите с тем же аккаунтом.')}
 finally{lock.current=false;setBusy(false)}
 }
 try{oauth.initCodeClient({client_id:client,scope:'https://www.googleapis.com/auth/calendar.events.owned',ux_mode:'popup',include_granted_scopes:false,callback:(r:{code?:string})=>finish(r.code),error_callback:()=>finish()}).requestCode()}catch{void finish()}
 }
 return <section className="card plan"><h2>Ваш план накоплений</h2>
 <p>{choice==='later'?'Накопить на покупку':'Восстановить накопления после покупки'} «{input.purchase}» · {plan?.cost.toLocaleString('ru-RU')} ₽ · {rows.length} мес.</p>
 {warning&&<p role="alert">{warning}</p>}<fieldset disabled={busy}><div className="two"><label>Ежемесячное пополнение, ₽<input type="number" min="0.01" step="0.01" max={free} value={amount||''} onChange={e=>{setDone(0);setAmount(+e.target.value)}} onBlur={changed}/></label>
 <label>Дата первого пополнения<input type="date" min={now} value={start} onChange={e=>{setStart(e.target.value);changed()}}/></label></div>
 {plan&&input.target>0&&<p>Из свободных средств на другие цели в первый месяц останется {(free-rows[0].sum).toLocaleString('ru-RU')} ₽. Взнос уже учтён в плане.</p>}
 {plan?.late&&<p role="alert">К {plan?.deadline} не успеть. Увеличьте срок покупки или размер взноса в пределах свободных средств.</p>}
 <div className="schedule"><table><thead><tr><th>Дата</th><th>Взнос</th><th>Накоплено</th></tr></thead><tbody>{rows.map(row=><tr key={row.date}><td>{row.date.split('-').reverse().join('.')}</td><td>{row.sum.toLocaleString('ru-RU')} ₽</td><td>{row.total.toLocaleString('ru-RU')} ₽<progress max={plan?.cost} value={row.total}/></td></tr>)}</tbody></table></div>
 <label className="checkbox"><input type="checkbox" checked={show} onChange={e=>{setShow(e.target.checked);changed()}}/>Показывать суммы в календаре</label></fieldset>
 {!scenario&&<p>Для экспорта войдите и сохраните выбранный вариант.</p>}
 <button type="button" className="primary" disabled={!scenario||!plan||plan.late||busy||!!done} onClick={begin}>{busy?'Подключаем…':msg?'Повторить добавление':'Добавить план в календарь'}</button>
 {msg&&<p role="alert">{msg}</p>}{done>0&&<p role="status">План добавлен в календарь · {done} событий. <a href="https://calendar.google.com/" target="_blank" rel="noreferrer">Открыть календарь</a></p>}</section>
}
