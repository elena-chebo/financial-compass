export function shift(date,n){
 const [y,m,d]=date.split('-').map(Number)
 const last=new Date(Date.UTC(y,m+n,0))
 last.setUTCDate(Math.min(d,last.getUTCDate()))
 return last.toISOString().slice(0,10)
}
export function today(zone){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date())
}
export function schedule(i,choice,cheap,amount,start,now){
 const cost=Math.round(100*(choice==='cheaper'?cheap:i.cost))
 const limit=Math.round(100*(i.income-i.expenses)),step=Math.round(amount*100)
 if(limit<=0)throw Error('Доход не превышает расходы. Для взносов нет свободных средств.')
 if(choice!=='later'&&i.savings*100<cost)throw Error('Сейчас накоплений недостаточно для покупки. Выберите другой вариант.')
 if(!Number.isSafeInteger(step)||step<=0||step>limit||step/100!==amount)throw Error('Введите положительный взнос в пределах свободных средств, до двух знаков после запятой.')
 if(!/^\d{4}-\d\d-\d\d$/.test(start)||start<now||shift(start,0)!==start)throw Error('Укажите дату не раньше сегодняшней.')
 const count=Math.ceil(cost/step)
 if(!Number.isSafeInteger(cost)||cost<=0||count>1200)throw Error('Проверьте стоимость или увеличьте взнос. График ограничен 1200 месяцами.')
 const rows=Array.from({length:count},(_,j)=>({date:shift(start,j),sum:Math.min(step,cost-j*step)/100,total:Math.min(cost,(j+1)*step)/100}))
 const deadline=choice==='later'?shift(now,i.months):null
 return {rows,cost:cost/100,deadline,late:!!deadline&&(count>i.months||rows[count-1].date>deadline)}
}
