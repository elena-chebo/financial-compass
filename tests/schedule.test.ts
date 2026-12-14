import {it,expect} from 'vitest'
import {initial} from '../src/finance'
import {schedule} from '../src/schedule.js'
const plan=(amount=80000)=>schedule(initial,'later',160000,amount,'2028-01-31','2027-12-31')
it('остаток и привязка к концу месяца',()=>{
 expect(plan().rows).toEqual([{date:'2028-01-31',sum:80000,total:80000},{date:'2028-02-29',sum:80000,total:160000},{date:'2028-03-31',sum:40000,total:200000}])
 expect(plan().late).toBe(false)
 expect(plan(50000).late).toBe(true)
 expect(()=>plan(80001)).toThrow()
})
it('нет свободных средств и восстановление',()=>{
 expect(()=>schedule({...initial,income:0},'now',1,1,'2028-01-01','2027-12-01')).toThrow()
 expect(schedule(initial,'cheaper',150000,80000,'2028-01-01','2027-12-01').rows[1].sum).toBe(70000)
})
