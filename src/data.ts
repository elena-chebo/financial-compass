import {createClient} from '@supabase/supabase-js';
import type {Input,Choice} from './finance';
const env=import.meta.env;
export const supabase=env.VITE_SUPABASE_URL&&env.VITE_SUPABASE_ANON_KEY?createClient(env.VITE_SUPABASE_URL,env.VITE_SUPABASE_ANON_KEY):null;
export type Saved={id:string;input:Input;choice:Choice;cheap_cost:number;updated_at:string;user_id?:string;is_educational:boolean;request_id:string};
export type Event={id:string;calculation_id:string;kind:string;is_educational:boolean;choice?:Choice;created_at:string};
function read<T>(key:string):T[]{return JSON.parse(localStorage.getItem(key)||'[]');}
export const local={list:()=>read<Saved>('compass-scenarios'),events:()=>read<Event>('compass-events'),save:(s:Saved)=>{const all=read<Saved>('compass-scenarios');localStorage.setItem('compass-scenarios',JSON.stringify([s,...all.filter(x=>x.id!==s.id)]));},event:(e:Event)=>localStorage.setItem('compass-events',JSON.stringify([...read<Event>('compass-events'),e]))};
export async function logEvent(e:Event){if(supabase){const {error}=await supabase.from('events').insert(e);if(error)throw error;}else local.event(e);}
