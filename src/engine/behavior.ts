import type { Settings, Timer } from '../app/state'
import type { Animation } from './animation'

export const personalities = {
  calm: { interval:47, curiosity:.49, wander:.32, sleep:250, greet:22 },
  cheerful: { interval:34, curiosity:.58, wander:.48, sleep:360, greet:12 },
  curious: { interval:30, curiosity:.88, wander:.72, sleep:330, greet:17 },
  pro: { interval:83, curiosity:.28, wander:.15, sleep:480, greet:42 },
  sleepy: { interval:58, curiosity:.26, wander:.20, sleep:115, greet:30 },
}
export type Behavior = 'Idle'|'Curious'|'Wander'|'Walk'|'Sit'|'Rest'|'Sleep'|'Wake'|'Greeting'|'Focus'|'Celebrate'|'Thinking'|'Notification'|'Dragged'|'Landing'|'UserInteraction'
const clips: Record<Behavior,Animation> = {
  Idle:'idle',Curious:'curious',Wander:'look',Walk:'walk',Sit:'sit',Rest:'rest',Sleep:'sleep',Wake:'wake',Greeting:'greeting',
  Focus:'focus',Celebrate:'celebrate',Thinking:'thinking',Notification:'notification',Dragged:'dragged',Landing:'landing',UserInteraction:'touch'
}
const priority: Record<Behavior,number> = {
  Idle:0, Curious:2, Wander:1, Walk:1, Sit:1, Rest:0, Sleep:2, Wake:6, Greeting:4, Focus:0, Celebrate:5,
  Thinking:3, Notification:7, Dragged:10, Landing:8, UserInteraction:4
}
export class CompanionBehaviorEngine {
  state: Behavior = 'Wake'
  clip: Animation = 'wake'
  revision = 0
  private expires = performance.now()+2700
  private lastActivity = performance.now()
  private nextAuto = performance.now()+18000
  private lastHover = -60000
  private step = 0
  private pending: { state:Behavior; seconds:number; clip?:Animation } | null = null
  transition(state:Behavior, seconds:number, clip?:Animation, force=false) {
    const now=performance.now()
    if (!force && now < this.expires && (state === this.state || priority[state] < priority[this.state])) {
      if (state === 'Notification') this.pending = {state,seconds,clip}
      return false
    }
    if (state === this.state && this.clip === (clip ?? clips[state]) && seconds === 0) return false
    this.state=state; this.clip=clip ?? clips[state]; this.expires=now+seconds*1000; this.revision++
    return true
  }
  interact(state:Behavior, seconds:number, clip?:Animation) {
    this.lastActivity=performance.now()
    if (this.state === 'Sleep' && state !== 'Dragged') return this.transition('Wake',2.7)
    return this.transition(state,seconds,clip)
  }
  hover(settings:Settings) {
    const personality=personalities[settings.personality as keyof typeof personalities] ?? personalities.calm
    const now=performance.now()
    if (this.state==='Focus' || this.state==='Sleep' || !settings.mouse || settings.curiosity === 0 || now-this.lastHover < personality.greet*1000) return false
    this.lastHover=now
    return this.interact('Curious',1.8)
  }
  update(settings:Settings, timer:Timer|null, idle:number, requestWander:()=>void) {
    const now=performance.now()
    const profile=settings.profile
    const focusing=(timer?.kind === 'work' && timer.end!==null) || profile==='work'
    if(focusing && !['Focus','Notification','Dragged','Landing','Celebrate'].includes(this.state)){
      this.transition('Focus',0,undefined,true);return
    }
    if (now < this.expires) return
    if (this.pending) {
      const next=this.pending;this.pending=null
      this.transition(next.state,next.seconds,next.clip)
      return
    }
    if (focusing) { this.transition('Focus',0); return }
    if (!settings.automatic) { this.transition('Idle',0); return }
    const p=personalities[settings.personality as keyof typeof personalities] ?? personalities.calm
    if (settings.sleep && (profile==='night' || Math.max(idle,(now-this.lastActivity)/1000) > p.sleep)) {
      this.transition('Sleep',0,profile==='night' ? 'lie' : 'sleep')
      return
    }
    if (profile==='rest') { this.transition('Rest',0);return }
    if (['Idle','Curious','Rest','Sit','Sleep'].includes(this.state) && now >= this.nextAuto && settings.motion > 0 && !settings.reduced) {
      const hour=new Date().getHours(), quiet=hour>=23 || hour<7
      this.nextAuto=now+p.interval*1000*(quiet?1.75:1)/(0.6+settings.motion/100)
      this.step++
      if (settings.wander && this.step%3===0 && !quiet && p.wander*settings.motion/100 > .12) {
        this.transition('Wander',.8)
        requestWander()
      } else if (this.step%2===0 && p.curiosity*settings.curiosity/100 > .15) this.transition('Curious',2.2,'look')
      else this.transition('Sit',5+(settings.personality==='sleepy'?12:0),quiet?'yawn':'sit')
      return
    }
    this.transition('Idle',0)
  }
}
