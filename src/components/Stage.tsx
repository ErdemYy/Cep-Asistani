import { createContext, useContext, useEffect, useRef, useState, type RefObject } from 'react'
import type { Settings } from '../app/state'
import { Animator, type Animation } from '../engine/animation'
import type { Expression } from '../engine/face'
import { createStage } from '../engine/studio'

export type MotionInput = { x:number;y:number;direction:number }
const zero:MotionInput={x:0,y:0,direction:1}
export const RenderVisibility=createContext(true)
export function Stage({ settings, clip='idle', revision=0, desktop=false, paused=false, rate=1, face, allowMotion=false,
  reset=0, input, enabled=true }: {
  settings:Settings;clip?:Animation;revision?:number;desktop?:boolean;paused?:boolean;rate?:number;face?:Expression;
  reset?:number;input?:RefObject<MotionInput>;enabled?:boolean;allowMotion?:boolean
}) {
  const node=useRef<HTMLDivElement>(null), canvas=useRef<HTMLCanvasElement>(null)
  const shown=useContext(RenderVisibility)
  const scene=useRef<ReturnType<typeof createStage>|null>(null)
  const props=useRef({settings,clip,revision,paused,rate,face,input,allowMotion})
  props.current={settings,clip,revision,paused,rate,face,input,allowMotion}
  const cameraChange=useRef(0)
  const drag=useRef<{x:number;y:number;id:number}|null>(null)
  const [failed,setFailed]=useState(false)
  useEffect(() => {
    if (!enabled || !shown || !node.current || !canvas.current) return
    let stage
    try { stage=createStage(canvas.current,desktop?'desktop':'preview',settings.quality);setFailed(false) }
    catch { setFailed(true);return }
    scene.current=stage
    const anim = new Animator()
    const ro = new ResizeObserver(([entry]) => {
      stage.size(entry.contentRect.width,entry.contentRect.height);stage.draw()
    })
    ro.observe(node.current)
    let frame=0, last=0, currentStyle='', lastDrawState='', settleUntil=0
    const animate = (t:number) => {
      frame=0
      if (document.hidden) return
      frame=requestAnimationFrame(animate)
      const p=props.current, s=p.settings
      const motion=p.input?.current ?? zero
      const reduced=s.reduced && !p.allowMotion
      const style=[s.body,s.eyes,s.accessory].join('|')
      const drawState=[style,p.clip,p.revision,p.face,p.paused,s.brightness,s.profile,reduced,motion.x,motion.y,cameraChange.current].join('|')
      if(drawState!==lastDrawState){lastDrawState=drawState;settleUntil=t+500}
      if((p.paused||reduced)&&t>settleUntil)return
      const sleeping=['sleep','lie','rest'].includes(p.clip)
      const rate=s.fps==='auto' ? (sleeping?12:p.paused||s.reduced?15:p.clip==='idle'||p.clip==='focus'?30:60) : Number(s.fps)
      if (last && t-last < 1000/rate-1) return
      const dt=last?Math.min(.11,(t-last)/1000):.016
      last=t
      if (style!==currentStyle) { stage.robot.style(s.body,s.eyes,s.accessory);currentStyle=style }
      anim.render(stage.robot,dt,p.clip,p.revision,{
        lookX:motion.x,lookY:motion.y,brightness:(s.brightness/100)*(s.profile==='night'?.36:1),
        reduced,direction:motion.direction,rate:p.rate,paused:p.paused,expression:p.face
      })
      stage.draw()
    }
    const visibility=()=>{ if (!document.hidden && !frame) {last=0;frame=requestAnimationFrame(animate)} }
    document.addEventListener('visibilitychange',visibility);visibility()
    return () => { document.removeEventListener('visibilitychange',visibility);cancelAnimationFrame(frame);ro.disconnect();stage.dispose();scene.current=null }
  },[settings.quality,desktop,enabled,shown])
  useEffect(() => { scene.current?.reset();cameraChange.current++ },[reset])
  return <div className={desktop?'stage desktop-stage':'stage'} ref={node}
    onPointerDown={e=>{if(desktop||e.button!==0)return;drag.current={x:e.clientX,y:e.clientY,id:e.pointerId}; e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerMove={e=>{ const d=drag.current;if(!d)return;scene.current?.orbit(e.clientX-d.x,e.clientY-d.y);cameraChange.current++;d.x=e.clientX;d.y=e.clientY }}
    onPointerUp={()=>{drag.current=null}} onLostPointerCapture={()=>{drag.current=null}}
    onWheel={e=>{if(!desktop){scene.current?.zoom(e.deltaY);cameraChange.current++}}}>
    {failed ? <div className="webgl-error"><img src="/brand/piko.png" alt="" />{settings.language==='en'?'WebGL 2 is unavailable.':'WebGL 2 kullanılamıyor.'}</div> : null}
    <canvas ref={canvas} aria-label={settings.language==='en'?'Live Piko 3D model':'Canlı Piko 3B modeli'} />
  </div>
}
