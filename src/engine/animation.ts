import { MathUtils } from 'three'
import type { Expression } from './face'
import type { Robot } from './robot'

export const animations = [
  ['idle','Bekleme','Idle'], ['look','Etrafa bakma','Look around'], ['tilt','Baş eğme','Head tilt'],
  ['yawn','Esneme','Yawn'], ['curious','Merak','Curiosity'], ['walk','Yürüme','Walk'],
  ['run','Hafif koşu','Light run'], ['turn','Dönme','Turn'], ['stop','Durma','Stop'],
  ['back','Geri adım','Step back'], ['hop','Zıplama','Hop'], ['sit','Oturma','Sit'],
  ['stand','Ayağa kalkma','Stand up'], ['rest','Dinlenme','Rest'],
  ['sleep','Oturarak uyku','Seated sleep'], ['lie','Uzanarak uyku','Reclined sleep'],
  ['wake','Uyanma ve gerinme','Wake and stretch'], ['greeting','Selamlama','Greeting'],
  ['wave','El sallama','Wave'], ['happy','Mutluluk','Happy'], ['celebrate','Kutlama','Celebrate'],
  ['surprised','Şaşırma','Surprised'], ['shy','Utanma','Shy'], ['nod','Başla onay','Nod'],
  ['shake','Başla ret','Shake head'], ['touch','Dokunma tepkisi','Touch'], ['dragged','Sürüklenme','Dragged'],
  ['landing','Dengelenme','Landing'], ['startle','İrkilme','Startle'], ['focus','Odaklanma','Focus'],
  ['timer','Zamanlayıcı başlangıcı','Start timer'], ['notification','Hatırlatma','Reminder'],
  ['break','Mola','Break'], ['thinking','Düşünme','Thinking'],
] as const
export type Animation = typeof animations[number][0]
type Pose = Record<'bob'|'bodyY'|'bodyX'|'bodyZ'|'neck'|'headX'|'headY'|'headZ'|'leftX'|'rightX'|'leftZ'|'rightZ'|'leftHand'|'rightHand'|'legL'|'legR'|'footL'|'footR'|'liftL'|'liftR'|'roll'|'yaw', number>
const neutral: Pose = {
  bob:0,bodyY:0,bodyX:0,bodyZ:0,neck:0,headX:0,headY:0,headZ:0,
  leftX:0,rightX:0,leftZ:-.18,rightZ:.18,leftHand:0,rightHand:0,
  legL:0,legR:0,footL:0,footR:0,liftL:0,liftR:0,roll:0,yaw:0
}
const pi = Math.PI, sin = Math.sin, cos = Math.cos
const ease = (x: number) => { const clamp = MathUtils.clamp(x,0,1); return clamp*clamp*(3-2*clamp) }
const pulse = (time: number, peak: number, length: number) => ease(time/peak) * (1-ease((time-peak)/(length-peak)))

export class Animator {
  private age = 0
  private time = 0
  private clip: Animation = 'idle'
  private revision = -1
  private pose = { ...neutral }
  private turn = 0

  render(r: Robot, dt: number, clip: Animation, revision: number, input: {
    lookX:number; lookY:number; brightness:number; reduced:boolean; direction:number; rate:number; paused:boolean; expression?:Expression
  }) {
    if (this.clip !== clip || this.revision !== revision) { this.age = 0; this.clip = clip; this.revision = revision }
    this.age += input.paused ? 0 : dt * input.rate
    this.time += input.paused ? 0 : dt
    const a = this.age, t = this.time
    const p = { ...neutral, bob: .012*sin(t*2.1), headY: input.lookX*.29, headX: -input.lookY*.19 }
    let expression: Expression = 'normal'
    const seated = (amount: number) => {
      p.bodyY = -.232*amount; p.bodyX = .08*amount
      p.legL = p.legR = -1.04*amount
      p.footL = p.footR = 1.04*amount
      p.liftL = p.liftR = -.15*amount
      p.leftX = p.rightX = -.23*amount
    }
    switch (clip) {
      case 'look': p.headY += .58*sin(a*2.1); p.headX += .11*cos(a*2); break
      case 'tilt': p.headZ = .22*pulse(a,.65,2.6); p.headY += .21; break
      case 'curious': expression = 'curious'; p.headZ = -.15 + .08*sin(a*3); p.neck = .044; p.bodyX = .08; break
      case 'yawn': expression = a < .5 ? 'drowsy' : a < 1.2 ? 'surprised' : 'drowsy';
        p.headX -= .28*pulse(a,.84,2.6); p.leftZ -= .4*pulse(a,.8,2.4); p.rightZ += .4*pulse(a,.8,2.4); break
      case 'walk': case 'run': case 'back': {
        const running = clip === 'run', back = clip === 'back' ? -1 : 1
        const phase = a * 2*pi*(running ? 2.15 : 1.58)
        const stride = running ? .68 : .49
        const gain = ease(a/.15)
        p.yaw = input.direction * (back < 0 ? 1.02 : 1.39)
        p.legL = stride*cos(phase)*gain*back; p.legR = -p.legL
        p.liftL = Math.max(0,sin(phase))*.092*gain; p.liftR = Math.max(0,-sin(phase))*.092*gain
        p.footL = -p.legL*.68+ .2*Math.max(0,sin(phase)); p.footR = -p.legR*.68+.2*Math.max(0,-sin(phase))
        p.leftX = -p.legL*.72; p.rightX = -p.legR*.72
        p.bodyX = running ? .21 : .075; p.bodyZ = .052*cos(phase)
        p.bob = (.035 + .029 * -cos(phase*2))*gain; p.headY *= .32
        break
      }
      case 'turn': p.yaw = Math.PI*2*ease(a/2.9); p.bob = .042*Math.abs(sin(a*13)) * (1-ease((a-2.4)/.5)); break
      case 'stop': p.bodyX = .19*pulse(a,.19,.8); p.headX += .18*pulse(a,.26,1); break
      case 'hop': case 'celebrate': {
        const jump = Math.max(0, 1 - ((a-.56)/.37)**2)
        p.bob = .315*jump; p.bodyY = -.092*pulse(a,.16,.32)-.10*pulse(a,1,1.32)
        p.legL = p.legR = -.32*jump; p.leftZ -= .78*jump; p.rightZ += .78*jump
        expression = clip === 'celebrate' ? 'delighted' : 'excited'; break
      }
      case 'sit': seated(ease(a/.8)); break
      case 'stand': seated(1-ease(a/1.1)); p.bodyX = .19*pulse(a,.51,1.25); break
      case 'rest': seated(1); p.headX += .17; p.headZ = .095; expression = 'drowsy'; break
      case 'sleep': case 'lie': {
        seated(1)
        p.headX = .31 + .045*sin(a*1.65); p.headY = 0; p.headZ = -.08
        p.bob = .008*sin(a*1.68); expression = a < .85 ? 'drowsy' : 'asleep'
        if (clip === 'lie') { p.roll = -.96*ease(a/1.85); p.bob += .51*ease(a/1.85); p.bodyX = .15 }
        break
      }
      case 'wake': {
        seated(1-ease(a/1.15))
        const stretch = pulse(a,1.15,2.75)
        p.leftZ -= stretch*1.59; p.rightZ += stretch*1.59
        p.neck = stretch*.075; p.headX -= stretch*.14; expression = a < .6 ? 'drowsy' : 'happy'; break
      }
      case 'greeting': case 'wave': {
        const wave = pulse(a,.43,2.8)
        p.rightZ += 1.87*wave; p.rightX = -.64*wave
        p.rightHand = .46*sin(a*17)*wave; p.headZ = .11*wave; p.bodyZ = -.043*wave
        expression = 'happy'; break
      }
      case 'happy': p.headZ = .15*pulse(a,.27,1.7); p.bob += .055*pulse(a,.4,1.6); expression = 'happy'; break
      case 'surprised': case 'startle':
        p.headX -= .22*pulse(a,.17,.93); p.bodyY += .09*pulse(a,.11,.72); p.leftZ -= .3*pulse(a,.18,.67); p.rightZ += .3*pulse(a,.18,.67);
        expression = 'surprised'; break
      case 'shy': p.headX += .22; p.headY += .31; p.headZ = -.14; expression = 'shy'; break
      case 'nod': p.headX += .26*sin(a*11)*pulse(a,.39,1.65); expression = 'happy'; break
      case 'shake': p.headY += .4*sin(a*10)*pulse(a,.4,1.7); break
      case 'touch': p.headX -= .12*pulse(a,.38,1.8); p.neck = -.035*pulse(a,.21,.7); expression = 'delighted'; break
      case 'dragged':
        p.leftZ = -.76; p.rightZ = .76; p.legL = .28 + .1*sin(a*6); p.legR = -.16 + .1*cos(a*6)
        p.headZ = -.11; expression = 'surprised'; break
      case 'landing': p.bodyY = -.16*pulse(a,.1,.72); p.headX += .16*pulse(a,.17,.72); p.leftZ -= .35*pulse(a,.12,.61); p.rightZ += .35*pulse(a,.12,.61); break
      case 'focus': seated(.8); p.headX += .075; p.headZ = .01; expression = 'focused'; break
      case 'timer': p.rightX = -.85*pulse(a,.7,2.1); p.headX += .19*pulse(a,.8,2.1); expression = 'focused'; break
      case 'notification': p.headZ = -.12*pulse(a,.6,2.5); p.neck = .044; p.rightZ += .84*pulse(a,.62,2.3); expression = 'curious'; break
      case 'break': p.leftZ -= .85*pulse(a,.62,2.4); p.rightZ += .85*pulse(a,.62,2.4); expression = 'happy'; break
      case 'thinking': p.headX += .18; p.headZ = .15; p.rightX = -.57; p.rightHand = .18; expression = 'thinking'; break
    }
    const blend = 1-Math.exp(-dt*(clip === 'walk' ? 12 : 8))
    for (const key of Object.keys(p) as (keyof Pose)[]) {
      this.pose[key] += ((input.reduced ? neutral[key] : p[key])-this.pose[key])*blend
    }
    const q = this.pose
    const targetYaw = input.reduced ? 0 : p.yaw
    this.turn += Math.atan2(sin(targetYaw-this.turn),cos(targetYaw-this.turn))*blend
    r.rig.rotation.set(0,this.turn,q.roll)
    r.rig.position.y = q.bob
    r.body.position.y = .69 + q.bodyY
    r.body.rotation.set(q.bodyX,0,q.bodyZ)
    r.neck.position.y = .48+q.neck
    r.head.rotation.set(q.headX,q.headY,q.headZ)
    r.left.pivot.rotation.set(q.leftX,0,q.leftZ); r.right.pivot.rotation.set(q.rightX,0,q.rightZ)
    r.left.hand.rotation.z = q.leftHand; r.right.hand.rotation.z = q.rightHand
    r.legL.pivot.rotation.x = q.legL; r.legR.pivot.rotation.x = q.legR
    r.legL.pivot.position.y = .47 + q.liftL; r.legR.pivot.position.y = .47 + q.liftR
    r.legL.foot.rotation.x = q.footL; r.legR.foot.rotation.x = q.footR
    r.face.update(t,dt,input.expression ?? expression,input.lookX,input.lookY,input.brightness,input.reduced)
  }
}
