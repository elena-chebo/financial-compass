export type Input={income:number;expenses:number;savings:number;purchase:string;cost:number;months:number;goal:string;target:number;educational:boolean};
export type Choice='now'|'later'|'cheaper';
export const initial:Input={income:200000,expenses:120000,savings:500000,purchase:'Новый ноутбук',cost:200000,months:3,goal:'Финансовая подушка',target:1000000,educational:true};
export function validate(i:Input){if(!i.purchase.trim())return 'Укажите название покупки.';if([i.income,i.expenses,i.savings,i.cost,i.months,i.target].some(x=>!Number.isFinite(x)||x<0||x>1e12))return 'Введите конечные неотрицательные числа до 1 трлн.';if(i.cost<=0)return 'Стоимость должна быть больше нуля.';if(!Number.isInteger(i.months)||i.months>1200)return 'Срок — целое число от 0 до 1200 месяцев.';if(i.target>0&&!i.goal.trim())return 'Укажите название финансовой цели.';return '';}
export function calculate(i:Input,choice:Choice,cheapCost=Math.round(i.cost*.8)){
 const free=i.income-i.expenses, delay=choice==='later'?i.months:0,cost=choice==='cheaper'?cheapCost:i.cost;
 const available=i.savings+free*delay, affordable=available>=cost, balance=available-cost;
 const baseline=i.target<=i.savings?0:free>0?Math.ceil((i.target-i.savings)/free):null;
 // Goal means reaching the target while funding the selected purchase, never a transient pre-purchase crossing.
 const goalMonths=!i.target?null:!affordable?null:balance>=i.target?delay:free>0?delay+Math.ceil((i.target-balance)/free):null;
 return {choice,free,delay,cost,available,affordable,balance:affordable?balance:null,recovery:!affordable?null:balance>=i.savings?0:free>0?Math.ceil((i.savings-balance)/free):null,reserve:affordable&&i.expenses>0?balance/i.expenses:null,goalMonths,baseline};
}
