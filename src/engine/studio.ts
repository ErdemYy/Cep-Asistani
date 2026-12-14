import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createRobot } from './robot'

export type StageKind = 'preview' | 'desktop' | 'icon'
export function createStage(canvas: HTMLCanvasElement, kind: StageKind, quality: string) {
  const renderer = new T.WebGLRenderer({ canvas, alpha:true, antialias:quality !== 'eco', powerPreference:'low-power', preserveDrawingBuffer:kind === 'icon' })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.setClearColor(0,0)
  const scene = new T.Scene()
  const room = new RoomEnvironment()
  const pmrem = new T.PMREMGenerator(renderer)
  const reflection = pmrem.fromScene(room,.055)
  scene.environment = reflection.texture
  scene.environmentIntensity = .79
  scene.environmentRotation.y = .48
  room.dispose()
  pmrem.dispose()
  const lit = (color: string, intensity: number, x: number, y: number, z: number) => {
    const light = new T.DirectionalLight(color,intensity)
    light.position.set(x,y,z)
    scene.add(light)
  }
  scene.add(new T.HemisphereLight('#eaf7ff','#ada092',1.04))
  lit('#fff2df',2.45,-3,5,4)
  lit('#d3ffee',1.64,3,3,-4)
  lit('#fff1e9',.62,4,1,5)
  const robot = createRobot(quality)
  scene.add(robot.root)

  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 128
  const ctx = shadowCanvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64,64,2,64,64,64)
  gradient.addColorStop(0,'rgba(41,35,28,.52)')
  gradient.addColorStop(.33,'rgba(49,43,35,.35)')
  gradient.addColorStop(.65,'rgba(56,48,38,.15)')
  gradient.addColorStop(1,'rgba(56,48,38,0)')
  ctx.fillStyle = gradient; ctx.fillRect(0,0,128,128)
  const shadowTex = new T.CanvasTexture(shadowCanvas)
  shadowTex.colorSpace = T.SRGBColorSpace
  const shadowMat = new T.MeshBasicMaterial({ map:shadowTex, transparent:true, depthWrite:false, toneMapped:false, opacity:kind === 'desktop' ? .78 : 1 })
  const shadow = new T.Mesh(new T.PlaneGeometry(2.77,2.14),shadowMat)
  shadow.rotation.x = -Math.PI/2
  shadow.position.set(0,-.006,.09)
  scene.add(shadow)
  const camera = new T.OrthographicCamera(-2,2,2,-2,.1,30)
  let size = { width: 1, height: 1 }
  let angle = kind === 'desktop' ? .15 : .31, elevation = kind === 'desktop' ? .10 : .12, zoom = 1
  if (kind === 'icon') {
    scene.updateMatrixWorld(true)
    scene.attach(robot.head)
    robot.root.visible = false
    shadow.visible = false
    angle = .27
  }
  function draw() {
    const aspect = size.width/size.height
    const vertical = (kind === 'icon' ? 2.42 : kind === 'desktop' ? 3.22 : 3.47) / zoom
    const half = Math.max(vertical, (kind === 'icon' ? 2.37 : 2.46)/aspect) / 2
    camera.top = half; camera.bottom = -half; camera.left = -half*aspect; camera.right = half*aspect
    const center = kind === 'icon' ? 1.82 : kind === 'desktop' ? 1.30 : 1.19
    camera.position.set(Math.sin(angle)*6, center + elevation*6, Math.cos(angle)*6)
    camera.lookAt(0,center,kind === 'icon' ? .06 : 0)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
  return {
    robot, draw,
    size(width:number,height:number) {
      if (width < 1 || height < 1) return
      size = { width, height }
      const cap = quality === 'eco' ? .8 : quality === 'balanced' ? 1.35 : quality === 'high' ? 1.75 : 2.5
      renderer.setPixelRatio(kind === 'icon' ? 1 : Math.min(devicePixelRatio,cap))
      renderer.setSize(width,height,false)
    },
    orbit(dx:number,dy:number) { angle -= dx*.009; elevation = Math.max(-.3,Math.min(.65,elevation+dy*.004)) },
    zoom(delta:number) { zoom = Math.max(.68,Math.min(1.58,zoom-delta*.001)) },
    reset() { angle = .31; elevation = .12; zoom = 1 },
    dispose() {
      if (kind === 'icon') robot.neck.add(robot.head)
      robot.dispose(); shadowTex.dispose(); shadowMat.dispose(); shadow.geometry.dispose(); reflection.dispose()
      renderer.dispose(); renderer.forceContextLoss()
    }
  }
}
