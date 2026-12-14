import { useEffect, useState } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import defaults from '../defaults.json'

export type Settings = typeof defaults
export type Task = { id:string; title:string; text:string; priority:string; done:boolean; day:string }
export type Note = { id:string; title:string; text:string; updated:number }
export type Reminder = { id:string; title:string; at:number; enabled:boolean }
export type Timer = { kind:'work'|'break'; minutes:number; end:number|null; left:number }
export type Signal = { id:number; kind:string; message:string }
export type Snapshot = {
  version:number; revision:number; settings:Settings;
  position:{x:number;y:number}|null; tasks:Task[]; notes:Note[]; reminders:Reminder[];
  history:{at:number;minutes:number}[]; timer:Timer|null; signal?:Signal
}
export type SystemStatus = { battery?:number; charging?:boolean; cpu?:number; memory?:number; idle?:number }
export const initial: Snapshot = { version:1, revision:0, settings:defaults, position:null, tasks:[], notes:[], reminders:[], history:[], timer:null }
export const visible = (settings:Settings) => settings.visible && !['game','invisible'].includes(settings.profile)
export const english = (settings:Settings) => settings.language === 'en'
export const dayKey = (at = Date.now()) => new Date(at).toLocaleDateString('en-CA')
export const makeId = () => crypto.randomUUID()
export const duration = (t: Timer|null, now:number) => t ? Math.max(0,t.end === null ? t.left : t.end-now) : 0

let browserState = structuredClone(initial)
export const native = isTauri()
const browserEvent = new EventTarget()
function demo(action:string, payload:unknown) {
  const result = structuredClone(browserState)
  const value = payload as {list:'tasks'|'notes'|'reminders';item:{id:string};id:string;kind:'work'|'break';minutes:number}
  switch (action) {
    case 'settings': Object.assign(result.settings,payload); break
    case 'show': result.settings.visible = payload === true; if (payload === true && !visible(result.settings)) result.settings.profile='daily'; break
    case 'start': result.timer={kind:value.kind,minutes:value.minutes,end:Date.now()+value.minutes*60000,left:value.minutes*60000}; break
    case 'pause': if (result.timer?.end) {result.timer.left=duration(result.timer,Date.now());result.timer.end=null};break
    case 'resume': if (result.timer && result.timer.end === null) result.timer.end=Date.now()+result.timer.left;break
    case 'clear': result.timer=null; break
    case 'put': {
      const records = result[value.list] as {id:string}[]
      const index=records.findIndex(v=>v.id===value.item.id)
      if (index < 0) records.push(value.item); else records[index]=value.item
      break
    }
    case 'delete': {
      const records = result[value.list] as {id:string}[]
      const index=records.findIndex(v=>v.id===value.id)
      if (index >= 0) records.splice(index,1)
      break
    }
    case 'react': result.signal={id:result.revision+1,kind:String(payload),message:''};break
  }
  result.revision++
  browserState=result
  browserEvent.dispatchEvent(new CustomEvent('state',{detail:result}))
  return result
}
export function dispatch(action:string, payload:unknown = null) {
  return native ? invoke<Snapshot>('dispatch',{action,payload}) : Promise.resolve(demo(action,payload))
}
export function openCenter(page = '') {
  if (native) return invoke('center',{page})
  return Promise.resolve()
}
export function useSnapshot() {
  const [state,set] = useState<Snapshot>(initial)
  const [ready,setReady] = useState(false)
  const [error,setError] = useState('')
  useEffect(() => {
    let active = true
    const update = (data:Snapshot) => {
      if (!active) return
      set(old => data.revision >= old.revision ? data : old)
      setReady(true)
    }
    if (native) {
      const subscription = listen<Snapshot>('state-update',event => update(event.payload))
      subscription.then(() => invoke<Snapshot>('snapshot')).then(update).catch(e => { if(active) setError(String(e)) })
      return () => { active=false; void subscription.then(remove => remove()).catch(() => {}) }
    }
    const read = (event:Event) => update((event as CustomEvent<Snapshot>).detail)
    browserEvent.addEventListener('state',read); update(browserState)
    return () => { active=false;browserEvent.removeEventListener('state',read) }
  },[])
  const act = (action:string,payload:unknown=null) => dispatch(action,payload).then(data => {
    set(old => data.revision >= old.revision ? data : old); setError(''); return true
  }).catch(e => { setError(String(e)); return false })
  return { state, ready, error, act, dismissError:() => setError('') }
}
export type Act = ReturnType<typeof useSnapshot>['act']

export function useSystem(settings:Settings) {
  const [status,set] = useState<SystemStatus>({})
  useEffect(() => {
    if (!native || !(settings.system || settings.idleDetection)) { set({}); return }
    let active=true
    const read = () => { void invoke<SystemStatus>('system_status').then(data => { if(active) set(data) }).catch(() => {}) }
    const interval = setInterval(read,15000)
    read()
    return () => { active=false;clearInterval(interval) }
  },[settings.system,settings.idleDetection])
  return status
}
