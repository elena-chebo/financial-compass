import {it,expect} from 'vitest'
// @ts-ignore Node crypto is used on the server only
import {exportRows} from '../scripts/calendar-export.js'
it('partial, retry, conflict verification, amounts hidden',async()=>{
 const db=new Map()
 let offline=true
 const api=async(path:string,body:any)=>{
 if(path)return db.has(path.slice(1))?Response.json(db.get(path.slice(1))):new Response(null,{status:404})
 if(db.has(body.id))return new Response(null,{status:409})
 if(db.size===1&&offline)return new Response(null,{status:503})
 db.set(body.id,body);return Response.json(body)}
 const p={id:'p',version:'v',title:'Отпуск',zone:'Europe/Moscow',origin:'https://app.test',rows:[{date:'2027-01-01',sum:80000},{date:'2027-02-01',sum:40000}]}
 const run=()=>exportRows(p,api,async()=>{})
 await expect(run()).rejects.toThrow('503')
 expect(db.size).toBe(1);offline=false
 expect(await run()).toEqual(await run());expect(db.size).toBe(2)
 expect(JSON.stringify([...db.values()].map(x=>x.description))).not.toContain('80000')
})
