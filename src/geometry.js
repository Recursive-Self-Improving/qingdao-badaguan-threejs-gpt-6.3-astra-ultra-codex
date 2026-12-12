import { imageUrl } from './assets.js'
import * as T from 'three'

let seed = 356775
export const rand = (min = 0, max = 1) => {
  seed = Math.imul(seed, 16807) >>> 0
  return min + (seed / 4294967296) * (max - min)
}
export const pick = (arr) => arr[Math.floor(rand() * arr.length)]
export const V = T.Vector3
export function texture(name) {
  const img = new T.TextureLoader().load(imageUrl(name))
  img.wrapS = img.wrapT = T.RepeatWrapping
  img.colorSpace = T.SRGBColorSpace
  img.anisotropy = name === 'concrete_pavement' ? 4 : 1
  return img
}
export function painting(width, height, draw) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  draw(c.getContext('2d'))
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 1
  return t
}
export function surface(options = {}) {
  return new T.MeshLambertMaterial({ vertexColors: true, ...options })
}

const cube = new T.BoxGeometry()
const obj = new T.Object3D()
const v = new V(),
  tint = new T.Color()
const up = new V(0, 1, 0)

// Static objects share vertex buffers by material and district for frustum culling.
export class Batch {
  constructor(material, cast = true, receive = true) {
    this.material = material
    this.cast = cast
    this.receive = receive
    this.cells = new Map()
  }
  cell(x, z) {
    const key = Math.floor(x / 36) + ',' + Math.floor(z / 36)
    if (!this.cells.has(key)) this.cells.set(key, { pos: [], uv: [], col: [], idx: [] })
    return this.cells.get(key)
  }
  quad(a, b, c, d, color = 0xffffff, uv = [0, 0, 1, 0, 1, 1, 0, 1], shade = [1, 1, 1, 1]) {
    const { pos, col, idx, uv: coords } = this.cell(a[0], a[2])
    const i = pos.length / 3
    pos.push(...a, ...b, ...c, ...d)
    coords.push(...uv)
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
    tint.set(color)
    for (const k of shade) col.push(tint.r * k, tint.g * k, tint.b * k)
  }
  box(x, y, z, w, h, d, color, yaw = 0) {
    obj.position.set(x, y, z)
    obj.rotation.set(0, yaw, 0)
    obj.scale.set(w, h, d)
    this.model(cube, color)
  }
  bar(a, b, width, color) {
    obj.position.copy(a).lerp(b, 0.5)
    obj.quaternion.setFromUnitVectors(up, v.copy(b).sub(a).normalize())
    obj.scale.set(width, a.distanceTo(b), width)
    this.model(cube, color)
  }
  add(geo, x, y, z, color, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    obj.position.set(x, y, z)
    obj.rotation.set(rx, ry, rz, 'YXZ')
    obj.scale.set(sx, sy, sz)
    this.model(geo, color)
  }
  model(geo, color) {
    const { pos, uv, col, idx } = this.cell(obj.position.x, obj.position.z)
    const n = pos.length / 3
    obj.updateMatrix()
    tint.set(color)
    const attr = geo.attributes
    for (let i = 0; i < attr.position.count; i++) {
      v.fromBufferAttribute(attr.position, i).applyMatrix4(obj.matrix)
      pos.push(v.x, v.y, v.z)
      uv.push(attr.uv?.getX(i) ?? 0, attr.uv?.getY(i) ?? 0)
      col.push(tint.r, tint.g, tint.b)
    }
    if (geo.index) for (const j of geo.index.array) idx.push(n + j)
    else for (let j = 0; j < attr.position.count; j++) idx.push(n + j)
  }
  build(scene) {
    for (const { pos, uv, col, idx } of this.cells.values()) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setIndex(idx)
      geo.computeVertexNormals()
      const m = new T.Mesh(geo, this.material)
      m.castShadow = this.cast
      m.receiveShadow = this.receive
      scene.add(m)
    }
    this.cells.clear()
  }
}
