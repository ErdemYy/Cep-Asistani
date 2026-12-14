import { useEffect, useState, type ReactNode } from 'react'
import type { Act, Settings } from '../app/state'

export type T = (tr:string,en:string)=>string
export const trFor=(language:string):T => (tr,en)=>language==='en'?en:tr
export type PanelProps = { s:Settings; act:Act; t:T }
export const patch=(act:Act,value:Partial<Settings>)=>act('settings',value)
export function Section({title, sub, children}:{title:string;sub?:string;children:ReactNode}) {
  return <section className="panel section"><div className="section-heading"><h2>{title}</h2>{sub&&<p>{sub}</p>}</div>{children}</section>
}
export function Toggle({label,detail,value,onChange}:{label:string;detail?:string;value:boolean;onChange:(v:boolean)=>void}) {
  return <label className="setting-row"><span><strong>{label}</strong>{detail&&<small>{detail}</small>}</span>
    <input type="checkbox" className="switch" checked={value} onChange={e=>onChange(e.target.checked)} /></label>
}
export function Choice({label,value,options,onChange}:{label:string;value:string;options:readonly (readonly [string,string])[];onChange:(v:string)=>void}) {
  return <label className="setting-row"><strong>{label}</strong><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
    {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
}
export function Range({label,value,onChange}:{label:string;value:number;onChange:(v:number)=>void}) {
  return <label className="setting-row range-row"><strong>{label}</strong>
    <span><input type="range" value={value} min={0} max={100} onChange={e=>onChange(Number(e.target.value))} /><output>{value}%</output></span></label>
}
export function Minutes({label,value,onChange}:{label:string;value:number;onChange:(v:number)=>void}) {
  const [draft,setDraft]=useState(String(value))
  useEffect(()=>setDraft(String(value)),[value])
  function save() {
    const safe=Math.min(180,Math.max(1,Number(draft)||value))
    setDraft(String(safe))
    if (safe!==value) onChange(safe)
  }
  return <label className="setting-row"><strong>{label}</strong><input type="number" min={1} max={180} value={draft}
    onChange={e=>setDraft(e.target.value)} onBlur={save} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} /></label>
}
export function PageHeading({title,description}:{title:string;description:string}) {
  return <div className="page-heading"><h1>{title}</h1><p>{description}</p></div>
}
