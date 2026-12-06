import {describe,it,expect} from 'vitest';
import {calculate,initial,validate} from '../src/finance';
describe('финансовое ядро',()=>{
 it('контрольный пример',()=>{expect(calculate(initial,'now')).toMatchObject({balance:300000,recovery:3,reserve:2.5,goalMonths:9,baseline:7});});
 it('движение до и после отложенной покупки',()=>{expect(calculate(initial,'later')).toMatchObject({available:740000,balance:540000,recovery:0,goalMonths:9});});
 it('дешёвая покупка',()=>expect(calculate(initial,'cheaper',100000)).toMatchObject({balance:400000,goalMonths:8}));
 it('не кредитует',()=>expect(calculate({...initial,savings:10},'now')).toMatchObject({affordable:false,balance:null,recovery:null,goalMonths:null}));
 it('нет выдуманных сроков',()=>expect(calculate({...initial,income:100000},'now')).toMatchObject({recovery:null,goalMonths:null,baseline:null}));
 it('доход равен расходам',()=>expect(calculate({...initial,income:120000},'now').recovery).toBeNull());
 it('нулевые расходы',()=>expect(calculate({...initial,expenses:0},'now').reserve).toBeNull());
 it('учитывает убыль до покупки',()=>expect(calculate({...initial,income:0,months:5},'later').affordable).toBe(false));
 it('не считает временное достижение цели до покупки',()=>expect(calculate({...initial,target:600000,months:3},'later').goalMonths).toBe(4));
 it('валидирует',()=>{expect(validate({...initial,cost:-1})).toBeTruthy();expect(validate({...initial,months:1.5})).toBeTruthy();expect(validate({...initial,income:NaN})).toBeTruthy();expect(validate(initial)).toBe('');});
});
