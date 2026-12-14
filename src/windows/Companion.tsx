import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Moon, Sparkles, Timer, NotebookPen, ListPlus, EyeOff, Settings2, MapPin, Coffee, X } from 'lucide-react'
import { english, native, openCenter, useSnapshot, useSystem, visible } from '../app/state'
import { Stage, type MotionInput } from '../components/Stage'
import { CompanionBehaviorEngine, type Behavior } from '../engine/behavior'
import { playTone, unlockAudio } from '../engine/audio'
import type { Animation } from '../engine/animation'

type Area={x:number;y:number;left:number;right:number;floor:number;scale:number}
type Drag={x:number;y:number;id:number;moving:boolean;busy:boolean;offset:Promise<number[]>;last:Promise<unknown>}
const messages: Record<string,[string,string]> = {
  greeting:['Merhaba!','Hello!'], focus:['Odaklanma zamanı.','Time to focus.'], break:['Biraz soluklanalım.','Let’s take a breather.'],
  celebrate:['Görev tamamlandı!','Task complete!'], workDone:['Odak oturumu tamamlandı. Mola iyi gelir!','Focus session complete. Time for a break!'],
  breakDone:['Mola bitti. Hazır olduğunda buradayım.','Break over. I’m here when you’re ready.'],
  wake:['Buradayım!','I’m here!'], sleep:['Biraz dinleniyorum.','I’m taking a rest.'],
}
const reactions: Record<string,[Behavior,number,Animation?]> = {
  greeting:['Greeting',2.8], sit:['Sit',18], sleep:['Sleep',90], wake:['Wake',2.8], thinking:['Thinking',3],
  happy:['UserInteraction',1.8,'happy'], surprised:['UserInteraction',1.4,'surprised'],
  celebrate:['Celebrate',2], focus:['Focus',2.2,'timer'], break:['Notification',2.6,'break'],
  workDone:['Notification',5], breakDone:['Notification',5], reminder:['Notification',5]
}

export function Companion() {
  const {state, ready, act}=useSnapshot()
  const s=state.settings, en=english(s), shown=ready && visible(s)
  const system=useSystem(s)
  const engine=useRef(new CompanionBehaviorEngine()).current
  const [clip,setClip]=useState<Animation>(engine.clip), [rev,setRev]=useState(0)
  const [menu,setMenu]=useState(false), [bubble,setBubble]=useState('')
  const input=useRef<MotionInput>({x:0,y:0,direction:1})
  const drag=useRef<Drag|null>(null), lastTap=useRef(0)
  const cancelWalk=useRef<()=>void>(()=>{}), messageTimeout=useRef(0), lastSignal=useRef(0), batterySeen=useRef(false)
  const isWalking=useRef(false)
  const settingsRef=useRef(s); settingsRef.current=s
  function sync() {
    setClip(engine.clip);setRev(engine.revision)
    if (native) void invoke('behavior',{name:engine.state,clip:engine.clip}).catch(()=>{})
  }
  function say(message:string) {
    if (!message) return
    setBubble(message);window.clearTimeout(messageTimeout.current)
    messageTimeout.current=window.setTimeout(()=>setBubble(''),6400)
  }
  function tone(name:string, alert=false) {
    const current=settingsRef.current
    if (current.sound && !['game','night','invisible'].includes(current.profile)) playTone(name,alert?current.alertVolume:current.volume)
  }
  useEffect(() => {
    if (ready && !s.onboarded && shown) say(en?'Hi, I’m Piko. Double-click me to open the control center.':'Merhaba, ben Piko. Kontrol merkezini açmak için bana çift tıkla.')
  },[ready,shown,s.onboarded,en])
  useEffect(() => {
    if (!shown) {cancelWalk.current();setMenu(false);setBubble('')}
  },[shown])
  useEffect(() => {
    if (s.clickThrough) setMenu(false)
    if (!s.mouse) { input.current.x=0;input.current.y=0 }
  },[s.clickThrough,s.mouse])
  useEffect(() => {
    if (!shown || !s.system || system.battery === undefined) return
    if (!system.charging && system.battery<=14 && !batterySeen.current && s.messages>0 && s.alerts) {
      batterySeen.current=true
      say(en?'Your battery is running low.':'Pil seviyesi düşüyor.')
      engine.transition('Notification',4);sync()
    } else if (system.charging || system.battery>20) batterySeen.current=false
  },[shown,s.system,s.messages,s.alerts,system.battery,system.charging,en])
  useEffect(() => {
    const signal=state.signal
    if (!signal || signal.id<=lastSignal.current) return
    lastSignal.current=signal.id
    const cue=reactions[signal.kind]
    if (!cue) return
    if (shown) {
      cancelWalk.current()
      if (signal.kind==='focus' && engine.state!=='Dragged' && engine.state!=='Landing' && engine.state!=='Notification') {
        engine.transition(cue[0],cue[1],cue[2],true)
      } else engine.transition(...cue)
      sync()
      say(signal.message || messages[signal.kind]?.[en?1:0] || '')
    }
    if (['workDone','breakDone','reminder'].includes(signal.kind)) tone('alert',true)
    else if (shown) tone(signal.kind==='focus'||signal.kind==='break'?'timer':signal.kind)
  },[state.signal,shown,en])

  async function walk() {
    if (!native || !shown || menu || drag.current || isWalking.current) return
    isWalking.current=true
    let canceled=false, frame=0
    cancelWalk.current=()=>{canceled=true;cancelAnimationFrame(frame);isWalking.current=false}
    try {
      const p=await invoke<Area>('desktop_pointer',{cursor:false})
      if (canceled) return
      const step=(80+s.motion*.54)*p.scale
      const sign=p.right-p.x >= step ? 1 : -1
      const target=Math.max(p.left,Math.min(p.right,p.x+step*sign))
      if (Math.abs(target-p.x)<12) {isWalking.current=false;return}
      const speed=(41+s.motion*.14)*p.scale
      const total=Math.abs(target-p.x)/speed
      const floor=s.edge && Math.abs(p.floor-p.y)<80*p.scale ? p.floor : p.y
      input.current.direction=sign
      engine.transition('Walk',total+.28);sync()
      const start=performance.now()
      let last=0, busy=false
      function update(t:number) {
        if (canceled) return
        const elapsed=(t-start)/1000
        const ramp=Math.min(1,elapsed/total)
        if (!busy && t-last>28) {
          last=t;busy=true
          void invoke('move_companion',{x:Math.round(p.x+(target-p.x)*ramp),y:Math.round(p.y+(floor-p.y)*ramp)})
            .catch(()=>cancelWalk.current()).finally(()=>{busy=false})
        }
        if (ramp<1 || busy) frame=requestAnimationFrame(update)
        if (ramp===1 && elapsed>total+.05) {
          cancelWalk.current();engine.transition('Idle',1,'stop',true);sync()
        }
      }
      frame=requestAnimationFrame(update)
    } catch { cancelWalk.current() }
  }
  useEffect(() => {
    if (!shown) return
    const interval=setInterval(()=>{
      if (drag.current?.moving || menu) return
      const old=engine.revision
      engine.update(s,state.timer,system.idle??0,()=>void walk())
      if (old!==engine.revision) sync()
    },320)
    return ()=>clearInterval(interval)
  },[shown,s,state.timer,system.idle,menu])
  useEffect(() => {
    if (!shown || !native) return
    const id = setInterval(() => {
      if (!drag.current && !isWalking.current) void invoke('desktop_pointer',{cursor:false}).catch(()=>{})
    },8000)
    return ()=>clearInterval(id)
  },[shown])
  useEffect(() => {
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMenu(false);setBubble('')}}
    const close=(e:globalThis.PointerEvent)=>{ if (!(e.target as HTMLElement).closest('.quick-menu')) setMenu(false) }
    const blur=()=>setMenu(false)
    window.addEventListener('keydown',key);window.addEventListener('pointerdown',close);window.addEventListener('blur',blur)
    return ()=>{window.removeEventListener('keydown',key);window.removeEventListener('pointerdown',close);window.removeEventListener('blur',blur)}
  },[])
  useEffect(()=>()=>{cancelWalk.current();clearTimeout(messageTimeout.current)},[])

  function pointerDown(e:PointerEvent<HTMLDivElement>) {
    if (e.button!==0 || s.clickThrough) return
    unlockAudio();cancelWalk.current()
    e.currentTarget.setPointerCapture(e.pointerId)
    const offset=native?invoke<number[]>('drag_companion',{offset:null}).catch(()=>[0,0]):Promise.resolve([0,0])
    drag.current={x:e.clientX,y:e.clientY,id:e.pointerId,moving:false,busy:false,offset,last:Promise.resolve()}
  }
  function pointerMove(e:PointerEvent<HTMLDivElement>) {
    if (s.mouse) {
      const r=e.currentTarget.getBoundingClientRect()
      input.current.x=Math.max(-1,Math.min(1,(e.clientX-r.left-r.width/2)/(r.width*.4)))
      input.current.y=Math.max(-1,Math.min(1,1.2-(e.clientY-r.top)/(r.height*.36)))
    }
    const d=drag.current
    if (!d || d.id!==e.pointerId) return
    if (!d.moving && Math.hypot(e.clientX-d.x,e.clientY-d.y)>5) {
      d.moving=true; engine.transition('Dragged',0,undefined,true);sync();setBubble('')
    }
    if (native && d.moving && !d.busy) {
      d.busy=true
      d.last=d.offset.then(offset=>drag.current===d ? invoke('drag_companion',{offset}) : undefined).catch(()=>{}).finally(()=>{d.busy=false})
    }
  }
  function pointerEnd(e:PointerEvent<HTMLDivElement>, abort=false) {
    const d=drag.current
    if (!d || d.id!==e.pointerId) return
    drag.current=null
    if (d.moving) {
      engine.transition('Landing',.9,undefined,true);sync()
      if (native) void d.last.then(()=>invoke('save_position')).catch(()=>{})
      return
    }
    if (abort) return
    const now=performance.now()
    if (now-lastTap.current < 380 && lastTap.current!==0) {lastTap.current=0;void openCenter();return}
    lastTap.current=now
    const head=(e.clientY-e.currentTarget.getBoundingClientRect().top)<e.currentTarget.clientHeight*.57
    if (engine.interact(head?'UserInteraction':'Greeting',head?1.7:2.8)) {
      sync();tone(head?'touch':'greeting')
      if (s.messages>=35 && !head) say(messages.greeting[en?1:0])
    }
  }
  const quick=(action:()=>void)=>{setMenu(false);action()}
  const options=[
    [Sparkles,en?'Say hello':'Selam ver',()=>void act('react','greeting')],
    [Timer,en?'Start focus':'Birlikte çalışalım',()=>void act('start',{kind:'work',minutes:s.workMinutes})],
    [Coffee,en?'Take a break':'Mola ver',()=>void act('start',{kind:'break',minutes:s.breakMinutes})],
    [Timer,en?'Open timer':'Zamanlayıcı',()=>void openCenter('focus')],
    [NotebookPen,en?'Quick note':'Hızlı not',()=>void openCenter('notes')],
    [ListPlus,en?'Add a task':'Görev ekle',()=>void openCenter('tasks')],
    [Moon,clip==='sleep'||clip==='lie'?(en?'Wake up':'Uyandır'):(en?'Rest':'Dinlen'),()=>void act('react',clip==='sleep'||clip==='lie'?'wake':'sleep')],
    [MapPin,s.wander?(en?'Stay here':'Yerinde kal'):(en?'Let Piko roam':'Dolaşmaya izin ver'),()=>void act('settings',{wander:!s.wander})],
    [EyeOff,en?'Hide Piko':'Robotu gizle',()=>void act('show',false)],
    [Settings2,en?'Settings':'Ayarlar',()=>void openCenter('settings')]
  ] as const
  if (!shown) return null
  return <div className="companion">
    <div className="robot-hit" onPointerDown={pointerDown} onPointerMove={pointerMove}
      onPointerEnter={()=>{if(engine.hover(s))sync()}}
      onPointerLeave={()=>{if(!drag.current){input.current.x=0;input.current.y=0}}}
      onPointerUp={pointerEnd} onPointerCancel={e=>pointerEnd(e,true)} onLostPointerCapture={e=>pointerEnd(e,true)}
      onContextMenu={e=>{e.preventDefault();unlockAudio();cancelWalk.current();setBubble('');setMenu(m=>!m)}}>
      <Stage settings={s} clip={clip} revision={rev} desktop input={input} />
    </div>
    {bubble && !menu && <div className="speech"><span>{bubble}</span><button aria-label={en?'Dismiss':'Kapat'} onClick={()=>setBubble('')}><X size={13}/></button></div>}
    {menu && <div className="quick-menu" role="menu">{options.map(([Icon,label,action])=><button type="button" role="menuitem" key={label} onClick={()=>quick(action)}><Icon size={15}/>{label}</button>)}</div>}
  </div>
}
