import { Color, MeshPhysicalMaterial, Vector2 } from 'three'

export const expressions = {
  normal: [1, 1, 0, 0], happy: [.64, 1.13, -.55, .02], delighted: [.42, 1.25, -.83, .035],
  curious: [1.16, .94, .08, .005], surprised: [1.38, 1.25, .28, .035],
  drowsy: [.38, 1, .24, -.02], asleep: [.075, .93, -.1, -.045], thinking: [.75, .92, .42, -.018],
  shy: [.55, 1, -.45, -.03], sad: [.58, .94, .62, -.04], focused: [.75, .95, -.1, -.01],
  excited: [1.2, 1.16, -.3, .03],
} as const
export type Expression = keyof typeof expressions

const faceCode = `
float pikoEye(vec2 p, float side) {
  p -= vec2(side * 0.208, -0.005) + faceLook;
  float slope = side * faceMood.z * 0.28;
  p = mat2(cos(slope),-sin(slope),sin(slope),cos(slope)) * p;
  float bend = max(0.,-faceMood.z) * 7. * p.x*p.x;
  p.y += bend - faceLift;
  vec2 area = vec2(.075 * faceMood.y, .12 * faceMood.x);
  vec2 q = abs(p) - area + min(area.x,area.y)*.78;
  float d = length(max(q,0.)) + min(max(q.x,q.y),0.) - min(area.x,area.y)*.78;
  return (1.-smoothstep(-.0025,.0035,d)) + .20*exp(-max(0.,d)*48.);
}
`

export class FaceEngine {
  readonly look = { value: new Vector2() }
  readonly color = { value: new Color('#79ffdb') }
  readonly mood = { value: { x: 1, y: 1, z: 0 } }
  readonly lift = { value: 0 }
  readonly intensity = { value: .85 }
  private nextBlink = 2.8
  private blinkAt = -10
  private open = 1

  material() {
    const visor = new MeshPhysicalMaterial({
      color: '#111d22', roughness: .245, metalness: .26, clearcoat: 1, clearcoatRoughness: .22, envMapIntensity: .66,
    })
    visor.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { faceLook: this.look, faceColor: this.color, faceMood: this.mood, faceLift: this.lift, faceIntensity: this.intensity })
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 facePoint;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfacePoint = position;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 facePoint; uniform vec2 faceLook; uniform vec3 faceColor, faceMood;
        uniform float faceLift, faceIntensity;
        ${faceCode}
      `).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float eye = max(pikoEye(facePoint.xy, -1.), pikoEye(facePoint.xy, 1.));
        float led = 0.97 + 0.03 * sin(facePoint.y * 620.);
        totalEmissiveRadiance += faceColor * eye * led * faceIntensity * 1.75 * smoothstep(0.15,0.28,facePoint.z);
      `)
    }
    return visor
  }

  update(time: number, dt: number, expression: Expression, x: number, y: number, brightness: number, reduced: boolean) {
    const target = expressions[expression]
    if (time >= this.nextBlink) {
      this.blinkAt = time
      this.nextBlink = time + 3.2 + 2.8 * Math.random()
    }
    const blink = reduced || expression === 'asleep' ? 1 : Math.min(1, Math.abs((time - this.blinkAt - .095) / .095))
    const blend = 1 - Math.exp(-dt * 11)
    this.open += (target[0] - this.open) * blend
    this.mood.value.x = Math.max(.045, this.open * blink)
    this.mood.value.y += (target[1] - this.mood.value.y) * blend
    this.mood.value.z += (target[2] - this.mood.value.z) * blend
    this.lift.value += (target[3] - this.lift.value) * blend
    this.look.value.lerp(new Vector2(x * .079, y * .048), blend)
    this.intensity.value = brightness * (expression === 'asleep' ? .36 : expression === 'excited' ? 1.1 : .92)
  }
}
