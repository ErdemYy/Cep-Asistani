import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { FaceEngine } from './face'

export const accessoryNames = ['none', 'headphones', 'antenna', 'scarf', 'cap', 'backpack'] as const
export type Accessory = typeof accessoryNames[number]

function ceramicNormal() {
  const size = 64
  const pixels = new Uint8Array(size * size * 4)
  let seed = 413
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels.set([113 + (seed & 31), 113 + ((seed >>> 10) & 31), 252, 255], i)
  }
  const texture = new T.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(4, 4)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

// Cross-sections of the molded visor. Keeps the visible glass as a single smooth surface.
function visorShape(width: number, height: number, depth: number, power: number) {
  const positions: number[] = [], indices: number[] = []
  const rings = 20, spokes = 80
  for (let j = 0; j <= rings; j++) {
    const theta = .0001 + (Math.PI - .0002) * j / rings
    for (let i = 0; i < spokes; i++) {
      const a = i * Math.PI * 2 / spokes
      const rounded = (v: number) => Math.sign(v) * Math.abs(v) ** power
      positions.push(width * Math.sin(theta) * rounded(Math.cos(a)), height * Math.sin(theta) * rounded(Math.sin(a)), depth * Math.cos(theta))
      if (j === rings) continue
      const front = j * spokes + i, next = j * spokes + (i + 1) % spokes
      indices.push(front, front + spokes, next, next, front + spokes, next + spokes)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function createRobot(quality = 'balanced') {
  const detail = quality === 'eco' ? 24 : quality === 'ultra' ? 60 : 40
  const sphere = new T.SphereGeometry(1, detail, Math.floor(detail * .72))
  const normal = ceramicNormal()
  const ceramic = new T.MeshPhysicalMaterial({ color: '#e9e4da', roughness: .39, clearcoat: .31, clearcoatRoughness: .38, normalMap: normal, normalScale: new T.Vector2(.105, .105) })
  const trim = new T.MeshPhysicalMaterial({ color: '#263237', metalness: .62, roughness: .35, normalMap: normal, normalScale: new T.Vector2(.08, .022) })
  const metal = new T.MeshPhysicalMaterial({ color: '#a9aaa0', metalness: .83, roughness: .38, anisotropy: .47, normalMap: normal, normalScale: new T.Vector2(.2, .039) })
  const rubber = new T.MeshStandardMaterial({ color: '#202829', roughness: .84 })
  const light = new T.MeshStandardMaterial({ color: '#73d5bd', emissive: '#32d0a5', emissiveIntensity: .75, roughness: .35 })
  const sage = new T.MeshPhysicalMaterial({ color: '#52796d', roughness: .54, clearcoat: .22 })
  const fabric = new T.MeshStandardMaterial({ color: '#c0785a', roughness: .91, normalMap: normal, normalScale: new T.Vector2(.36, .36) })
  const group = (parent: T.Group, x: number, y: number, z: number) => {
    const node = new T.Group()
    node.position.set(x,y,z)
    parent.add(node)
    return node
  }
  const mesh = (parent: T.Group, geometry: T.BufferGeometry, material: T.Material, x: number, y: number, z: number) => {
    const node = new T.Mesh(geometry, material)
    node.position.set(x,y,z)
    parent.add(node)
    return node
  }
  const ell = (parent: T.Group, mat: T.Material, x: number, y: number, z: number, a: number, b: number, c: number) => {
    const node = mesh(parent, sphere, mat, x,y,z)
    node.scale.set(a,b,c)
    return node
  }
  const box = (parent: T.Group, mat: T.Material, x: number, y: number, z: number, a: number, b: number, c: number, r: number) =>
    mesh(parent, new RoundedBoxGeometry(a,b,c,quality === 'eco' ? 3 : 5,r),mat,x,y,z)
  const ring = (parent: T.Group, mat: T.Material, x: number, y: number, z: number, r: number, thickness: number) =>
    mesh(parent, new T.TorusGeometry(r, thickness, 10, 42), mat, x,y,z)

  const root = new T.Group()
  const rig = group(root, 0,0,0)
  const body = group(rig, 0,.69,0)
  ell(body, trim, 0,-.24,-.018, .466,.202,.328)
  ell(body, ceramic, 0,.02,-.025, .573,.52,.409)
  ell(body, ceramic, 0,-.16,.10, .49,.30,.347)
  box(body, trim, 0,-.01,.395,.295,.098,.052,.041)
  box(body, light, 0,-.01,.422,.105,.024,.014,.012)
  for (let i = 0; i < 3; i++) box(body,metal,-.29 + i*.049,-.223,.377,.017,.025,.009,.008)
  const neck = group(body,0,.48,0)
  ell(neck, rubber, 0,.021,0,.262,.116,.218)
  ell(neck, metal, 0,.083,0,.239,.061,.198)
  const head = group(neck,0,.09,0)
  const face = new FaceEngine()
  const glass = face.material()
  ell(head, ceramic, 0,.58,-.06, .89,.678,.574)
  mesh(head, visorShape(.808,.508,.36,.68), trim, 0,.566,.337)
  mesh(head, visorShape(.768,.468,.35,.68), metal, 0,.568,.365)
  mesh(head, visorShape(.735,.442,.35,.68), glass, 0,.57,.382)
  for (const side of [-1,1]) {
    const pod = group(head, side*.84,.54,-.105)
    ell(pod, trim, 0,0,0, .136,.265,.269)
    ell(pod, metal, side*.065,0,0, .104,.215,.222)
    ell(pod, ceramic, side*.099,0,0, .090,.182,.186)
    const rim = ring(pod, trim, side*.161,0,0,.103,.012)
    rim.rotation.y = Math.PI / 2
    ell(pod, light, side*.173,0,0,.016,.024,.024)
  }
  for (let i = -2; i <= 2; i++) box(head,trim,i*.064,.63,-.632,.038,.112,.017,.015)

  function arm(side: number) {
    const pivot = group(body,side*.54,.15,-.095)
    ell(pivot, metal, 0,0,0,.158,.157,.15)
    ell(pivot, ceramic, side*.06,-.18,.018,.141,.25,.144)
    const hand = group(pivot,side*.068,-.359,.029)
    ell(hand, trim, 0,0,0,.085,.084,.088)
    const mitt = box(hand, ceramic, 0,-.083,.012,.223,.224,.216,.093)
    mitt.rotation.z = side * .09
    ell(hand, metal, -side*.08,-.071,.037,.057,.076,.06)
    return { pivot, hand }
  }
  function leg(side: number) {
    const pivot = group(rig,side*.259,.47,-.01)
    ell(pivot, metal, 0,-.06,0,.122,.216,.134)
    const foot = group(pivot,0,-.316,.068)
    box(foot, rubber, 0,-.103,.043,.394,.103,.483,.05)
    box(foot, ceramic, 0,-.041,.057,.403,.195,.481,.091)
    box(foot, metal, 0,-.062,.297,.118,.024,.024,.011)
    return { pivot, foot }
  }
  const left = arm(-1), right = arm(1), legL = leg(-1), legR = leg(1)
  const accessories = {
    headphones: group(head,0,.59,-.122), antenna: group(head,.42,1.08,-.1),
    scarf: group(body,0,.49,0), cap: group(head,0,1.12,-.055),
    backpack: group(body,0,.02,-.426)
  }
  const arc = mesh(accessories.headphones, new T.TorusGeometry(.93,.056,14,64,Math.PI),sage,0,-.2,0)
  arc.scale.y = .91
  for (const side of [-1,1]) ell(accessories.headphones,sage,side*.967,-.19,0,.13,.284,.286)
  const stem = box(accessories.antenna,metal,.038,.115,0,.056,.348,.056,.028)
  stem.rotation.z = -.25
  ell(accessories.antenna,light,.08,.288,0,.08,.08,.08)
  const collar = ring(accessories.scarf,fabric,0,0,0,.285,.075)
  collar.rotation.x = Math.PI/2
  const tail = box(accessories.scarf,fabric,.272,-.152,.227,.147,.361,.093,.043)
  tail.rotation.z = -.31
  ell(accessories.cap,sage,0,.103,-.034,.54,.235,.374)
  ell(accessories.cap,sage,-.395,.221,-.1,.141,.146,.144)
  ell(accessories.cap,ceramic,-.478,.275,-.152,.094,.088,.086)
  box(accessories.backpack,trim,0,0,-.038,.47,.61,.2,.089)
  box(accessories.backpack,sage,0,.034,-.166,.412,.496,.141,.066)
  box(accessories.backpack,metal,0,.053,-.24,.192,.041,.015,.008)

  function style(bodyColor: string, eyeColor: string, accessory: string) {
    ceramic.color.set(bodyColor)
    face.color.value.set(eyeColor)
    light.color.set(eyeColor)
    light.emissive.set(eyeColor)
    for (const [key, node] of Object.entries(accessories)) node.visible = accessory === key
  }
  style('#e9e4da','#79ffdb','none')
  function dispose() {
    const geometries = new Set<T.BufferGeometry>()
    const materials = new Set<T.Material>()
    root.traverse(node => {
      if (node instanceof T.Mesh) {
        geometries.add(node.geometry)
        materials.add(node.material as T.Material)
      }
    })
    geometries.forEach(g => g.dispose())
    materials.forEach(m => m.dispose())
    normal.dispose()
  }
  return { root, rig, body, neck, head, left, right, legL, legR, face, light, style, dispose }
}
export type Robot = ReturnType<typeof createRobot>
