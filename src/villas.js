import * as THREE from 'three'

const PI = Math.PI
const tau = PI * 2
const stone = '#e0b694'
const granite = '#deceb3'
const cream = '#fff3d4'
const eave = '#683c2b'
const iron = '#323b3a'
const roof = '#c84c2a'

// All the buildings share a small library of repeating, metric textures.
function makeFinish(pattern) {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  let seed = 1826
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const grey = (t) => 'hsl(32 9% ' + t + '%)'
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  rect('#f3f1e9', 0, 0, size, size)
  if (pattern === 'stone') {
    rect('#908784', 0, 0, size, size)
    for (let j = 0; j < 12; j++) {
      let x = -rand() * 110
      while (x < size) {
        const w = 57 + 70 * rand()
        const y = (j * size) / 12
        ctx.fillStyle = grey(77 + 22 * rand())
        ctx.beginPath()
        ctx.roundRect(x, y, w - 1.6, size / 12 - 2, 1 + 6 * rand())
        ctx.fill()
        rect('#ffffff77', x + 4, y + 1, w - 9, 1.8)
        rect('#61493466', x + 4, y + size / 12 - 6, w - 9, 4)
        x += w
      }
    }
  } else if (pattern === 'tile') {
    // Red interlocking pantiles, with one fillet and a dark lip per course.
    for (let j = 0; j < 16; j++) {
      for (let i = 0; i < 24; i++) {
        const x = (i * size) / 24,
          y = j * 32
        const stripe = ctx.createLinearGradient(x, 0, x + size / 24, 0)
        const v = 9 * rand()
        stripe.addColorStop(0, grey(62 + v))
        stripe.addColorStop(0.24, grey(95 + v))
        stripe.addColorStop(0.5, grey(87 + v))
        stripe.addColorStop(0.78, grey(70 + v))
        stripe.addColorStop(1, grey(79 + v))
        rect(stripe, x, y, size / 24 + 1, 32)
        rect('#5c281c9a', x, y, size / 24 + 1, 3)
        rect('#ffdda475', x, y + 30, size / 24 + 1, 2)
      }
    }
  } else if (pattern === 'glass' || pattern === 'curtain') {
    const sky = ctx.createLinearGradient(0, 0, 0, size)
    sky.addColorStop(0, '#23333a')
    sky.addColorStop(0.1, '#4e6b79')
    sky.addColorStop(0.46, '#829899')
    sky.addColorStop(0.52, '#d7c6a9')
    sky.addColorStop(0.59, '#5e665b')
    sky.addColorStop(1, '#292d30')
    rect(sky, 0, 0, size, size)
    for (let i = 0; i < 400; i++) {
      const x = rand() * size
      rect(rand() < 0.6 ? '#16292ed0' : '#2f322d66', x, 170 + 80 * rand() + 80 * Math.sin(x / 90), 20, 360)
    }
    for (let i = 0; i < 90; i++) rect('#ffcfac0b', rand() * size, 0, 25, size)
    for (const x of [0, 1]) {
      const curtain = ctx.createLinearGradient(x * size, 0, (0.35 + 0.3 * x) * size, 0)
      curtain.addColorStop(0, '#e1c7a582')
      curtain.addColorStop(0.57, '#ffffff11')
      curtain.addColorStop(1, '#ffffff00')
      rect(curtain, 0, 0, size, size)
    }
  }
  if (pattern !== 'glass' && pattern !== 'curtain') {
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = rand() < 0.65 ? '#fffce914' : '#6c493f10'
      ctx.beginPath()
      ctx.ellipse(rand() * size, rand() * size, rand() * 11, rand() * 7, rand() * tau, 0, tau)
      ctx.fill()
    }
    const pixels = ctx.getImageData(0, 0, size, size)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (rand() - 0.5) * (pattern === 'stone' ? 59 : 26)
      for (let c = 0; c < 3; c++) pixels.data[i + c] += noise
    }
    ctx.putImageData(pixels, 0, 0)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  map.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshLambertMaterial({ map, vertexColors: true })
  if (pattern === 'curtain') {
    const glow = document.createElement('canvas')
    glow.width = glow.height = 128
    const light = glow.getContext('2d')
    const g = light.createRadialGradient(64, 43, 9, 64, 43, 90)
    g.addColorStop(0, '#fff3b6')
    g.addColorStop(0.64, '#ffb35a')
    g.addColorStop(1, '#e16d2a')
    light.fillStyle = g
    light.fillRect(0, 0, 128, 128)
    for (let x = 0; x < 128; x += 2) {
      light.fillStyle = 'rgba(80,30,4,' + 0.21 * Math.abs(Math.sin(x * 0.29)) + ')'
      light.fillRect(x, 0, 2, 128)
    }
    material.emissiveMap = new THREE.CanvasTexture(glow)
    material.emissiveMap.colorSpace = THREE.SRGBColorSpace
    material.emissive.set(0xffffff)
    material.emissiveIntensity = dusk
  }
  return material
}

const finishes = new Map()
const prototypes = new Map()
let dusk = 0

export function setVillaDusk(amount) {
  dusk = THREE.MathUtils.clamp(amount, 0, 1)
  const lit = finishes.get('curtain')
  if (lit) lit.emissiveIntensity = dusk
}

// Write triangles straight into per-finish buffers. Local +z faces out of
// the current facade, including the individual facets of the two towers.
class Masonry {
  x = 0
  z = 0
  cos = 1
  sin = 0
  layers = new Map()

  at(x, z, angle, fn) {
    const { x: ox, z: oz, cos, sin } = this
    this.x = ox + cos * x + sin * z
    this.z = oz - sin * x + cos * z
    this.cos = cos * Math.cos(angle) - sin * Math.sin(angle)
    this.sin = cos * Math.sin(angle) + sin * Math.cos(angle)
    fn()
    Object.assign(this, { x: ox, z: oz, cos, sin })
  }

  surface(pts, tint, pattern = 'lime', uv) {
    const { cos, sin } = this
    let layer = this.layers.get(pattern)
    if (!layer) {
      layer = { position: [], color: [], uv: [], index: [] }
      this.layers.set(pattern, layer)
    }
    const n = layer.position.length / 3
    const rgb = new THREE.Color(tint)
    const useX = Math.abs(pts[1][0] - pts[0][0]) >= Math.abs(pts[1][2] - pts[0][2])
    for (let i = 0; i < pts.length; i++) {
      const [x, y, z, shade = 1] = pts[i]
      layer.position.push(this.x + x * cos + z * sin, y, this.z - x * sin + z * cos)
      layer.color.push(rgb.r * shade, rgb.g * shade, rgb.b * shade)
      if (uv) layer.uv.push(...uv[i])
      else layer.uv.push((useX ? x : z) / 4, y / 4)
    }
    layer.index.push(n, n + 1, n + 2)
    if (pts.length === 4) layer.index.push(n, n + 2, n + 3)
  }

  box(x, y, z, w, h, d, color, pattern, base = 0.85, top = 1) {
    const a = x - w / 2,
      b = x + w / 2,
      l = y - h / 2,
      t = y + h / 2,
      u = z - d / 2,
      v = z + d / 2
    const p = [
      [a, v],
      [b, v],
      [b, u],
      [a, u],
    ]
    for (let i = 0; i < 4; i++) {
      const [x0, z0] = p[i],
        [x1, z1] = p[(i + 1) % 4]
      this.surface(
        [
          [x0, l, z0, base],
          [x1, l, z1, base],
          [x1, t, z1, top],
          [x0, t, z0, top],
        ],
        color,
        pattern,
      )
    }
    const tex = p.map(([x, z]) => [x / 4, z / 4])
    this.surface(
      p.map(([x, z]) => [x, t, z]),
      color,
      pattern,
      tex,
    )
    this.surface(
      p.reverse().map(([x, z]) => [x, l, z, 0.56]),
      color,
      pattern,
      tex.reverse(),
    )
  }

  beam(x1, y1, x2, y2, z, w, d, color) {
    const len = Math.hypot(x1 - x2, y1 - y2)
    const dx = ((y2 - y1) * w) / (2 * len),
      dy = ((x1 - x2) * w) / (2 * len)
    const p = [
      [x1 + dx, y1 + dy],
      [x2 + dx, y2 + dy],
      [x2 - dx, y2 - dy],
      [x1 - dx, y1 - dy],
    ]
    const back = z - d / 2,
      front = z + d / 2
    this.surface(
      p.map(([x, y]) => [x, y, front]),
      color,
    )
    for (let i = 0; i < 4; i++) {
      const [a, b] = p[i],
        [c, f] = p[(i + 1) % 4]
      this.surface(
        [
          [a, b, back, 0.67],
          [c, f, back, 0.67],
          [c, f, front],
          [a, b, front],
        ],
        color,
      )
    }
    this.surface(
      p.reverse().map(([x, y]) => [x, y, back]),
      color,
    )
  }

  round(x, z, y, h, r, rt, color, sides = 16, pattern = 'lime') {
    const delta = tau / sides
    const point = (angle, rad, height, shade = 1) => [
      x + Math.sin(angle) * rad,
      height,
      z + Math.cos(angle) * rad,
      shade,
    ]
    const du = Math.max(1, Math.round((tau * r) / 4)) / sides
    for (let i = 0; i < sides; i++) {
      const a = (i - 0.5) * delta,
        b = a + delta
      const bl = point(a, r, y, 0.74),
        br = point(b, r, y, 0.74)
      const tl = point(a, rt, y + h),
        tr = point(b, rt, y + h)
      this.surface([bl, br, tr, tl], color, pattern, [
        [i * du, y / 4],
        [(i + 1) * du, y / 4],
        [(i + 1) * du, (y + h) / 4],
        [i * du, (y + h) / 4],
      ])
      this.surface([[x, y, z, 0.66], br, bl], color)
      this.surface([[x, y + h, z], tl, tr], color)
    }
  }

  arc(x, y, z, r, w, d, color, segments = 12) {
    for (let i = 0; i < segments; i++) {
      const theta = (i * PI) / segments
      this.beam(
        x + Math.cos(theta) * r,
        y + Math.sin(theta) * r,
        x + Math.cos(theta + PI / segments) * r,
        y + Math.sin(theta + PI / segments) * r,
        z,
        w,
        d,
        color,
      )
    }
  }

  window(
    x,
    y,
    z,
    w,
    h,
    { frame = cream, arch = false, door = false, lintel = true, flower = false, shutter = false } = {},
  ) {
    const r = w / 2,
      k = arch ? h - r : h
    const p = y + k,
      m = y + k / 2
    const side = door ? 0.13 : 0.076
    const reflection = x < 0 ? '#efe8d9' : '#dde7f3'
    const warm = Math.sin((this.x + x) * 36.1 + (this.z + z) * 14.4 + y * 4.9) > 0.28
    const glass = warm ? 'curtain' : 'glass'
    this.box(x, m, z + 0.015, w + 0.2, k + 0.06, 0.05, '#574337')
    this.surface(
      [
        [x - r, y, z + 0.055],
        [x + r, y, z + 0.055],
        [x + r, p, z + 0.055],
        [x - r, p, z + 0.055],
      ],
      reflection,
      glass,
      [
        [0.001, 0.001],
        [0.999, 0.001],
        [0.999, 0.999],
        [0.001, 0.999],
      ],
    )
    for (const s of [-1, 1]) {
      this.box(x + s * r, m, z + 0.095, side, k, 0.12, frame)
      if (shutter) {
        const xx = x + s * (r + 0.39)
        this.box(xx, m, z + 0.1, 0.58, k, 0.09, '#395953')
        for (let i = 0; i < 9; i++)
          this.box(xx, y + 0.14 + (i * (k - 0.28)) / 8, z + 0.16, 0.5, 0.065, 0.044, '#53786a')
      }
    }
    if (door) {
      this.box(x, y + 0.9, z + 0.08, w * 0.86, 1.8, 0.14, '#613426')
      for (const s of [-1, 1]) {
        this.box(x + s * r * 0.41, y + 0.9, z + 0.16, w * 0.34, 1.5, 0.04, '#422a25')
        this.box(x + s * r * 0.41, y + 0.9, z + 0.19, w * 0.29, 1.4, 0.03, '#834f36')
        this.box(x + s * 0.11, y + 1.14, z + 0.23, 0.035, 0.28, 0.05, '#f1bc64')
      }
    }
    this.box(x, m, z + 0.106, 0.052, k, 0.049, frame)
    this.box(x, door ? y + 1.8 : y + k * 0.69, z + 0.103, w, 0.062, 0.07, frame)
    this.box(x, p, z + 0.096, w + 0.1, 0.081, 0.11, frame)
    if (arch) {
      const points = [[x, p, z + 0.07]]
      for (let i = 0; i <= 12; i++) {
        const theta = (i * PI) / 12
        const a = x + Math.cos(theta) * r,
          b = p + Math.sin(theta) * r
        if (i) {
          const cap = [points[0], points[i], [a, b, z + 0.07]]
          this.surface(
            cap,
            reflection,
            glass,
            cap.map(([xx, yy]) => [0.5 + (xx - x) / w, 0.58 + (0.39 * (yy - p)) / r]),
          )
        }
        points.push([a, b, z + 0.07])
        if (i === 3 || i === 6 || i === 9) this.beam(x, p, a, b, z + 0.11, 0.038, 0.05, frame)
      }
      this.arc(x, p, z + 0.108, r, 0.102, 0.107, frame)
      if (lintel) {
        this.arc(x, p, z + 0.045, r + 0.148, 0.2, 0.17, granite, 11)
        this.box(x, p + r + 0.14, z + 0.155, 0.22, 0.33, 0.2, cream)
      }
    } else if (lintel) {
      this.box(x, p + 0.12, z + 0.111, w + 0.35, 0.17, 0.23, cream)
      this.box(x, p + 0.23, z + 0.13, w + 0.45, 0.07, 0.29, granite)
    }
    this.box(x, y - 0.07, z + 0.13, w + 0.3, 0.126, 0.31, cream)
    if (flower) {
      this.box(x, y + 0.03, z + 0.29, w + 0.16, 0.21, 0.23, '#783c26')
      for (let i = 0; i < 9; i++) {
        const xx = x + w * (i / 8 - 0.5),
          yy = y + 0.18 + 0.032 * Math.sin(i * 7)
        this.round(xx, z + 0.29, yy - 0.12, 0.22, 0.1, 0.155, '#405f27', 5)
        this.round(xx, z + 0.31, yy, 0.16, 0.096, 0.065, i % 3 ? '#be2732' : '#ff7664', 5)
      }
    }
  }

  stairs(x, z, count, width) {
    for (let i = 0; i < count; i++) {
      this.box(
        x,
        (count - i) * 0.08,
        z + 0.17 + i * 0.34,
        width + 0.038 * i,
        (count - i) * 0.16,
        0.35,
        granite,
      )
      this.box(x, (count - i) * 0.16 - 0.02, z + 0.17 + i * 0.34, width + 0.08 + 0.038 * i, 0.06, 0.41, cream)
    }
  }

  rail(x, y, z, width, height, wood = false) {
    const post = wood ? cream : iron
    this.box(x, y + height, z, width + 0.09, 0.08, 0.105, wood ? eave : iron)
    this.box(x, y + 0.103, z, width, 0.05, 0.06, post)
    const count = Math.ceil(width / (wood ? 0.25 : 0.18))
    for (let i = 0; i <= count; i++) {
      const w = wood ? 0.092 : 0.032
      this.box(x - width / 2 + (i * width) / count, y + height / 2, z, w, height, w, post)
    }
  }

  chimney(x, y, z, h, material = 'stone') {
    this.box(x, y + h / 2, z, 0.79, h, 0.74, stone, material)
    this.box(x, y + h, z, 0.96, 0.16, 0.87, cream)
    this.box(x, y + h - 0.23, z, 0.86, 0.08, 0.82, granite)
    for (const dx of [-0.2, 0.2]) {
      this.round(x + dx, z, y + h, 0.42, 0.133, 0.125, eave, 8)
      this.round(x + dx, z, y + h + 0.36, 0.08, 0.156, 0.156, roof, 8)
    }
  }

  finish() {
    const group = new THREE.Group()
    for (const [pattern, layer] of this.layers) {
      const geo = new THREE.BufferGeometry()
      geo.setIndex(layer.index)
      for (const attr of ['position', 'color', 'uv'])
        geo.setAttribute(attr, new THREE.Float32BufferAttribute(layer[attr], attr === 'uv' ? 2 : 3))
      geo.computeVertexNormals()
      if (!finishes.has(pattern)) finishes.set(pattern, makeFinish(pattern))
      const mesh = new THREE.Mesh(geo, finishes.get(pattern))
      mesh.receiveShadow = mesh.castShadow = true
      group.add(mesh)
    }
    return group
  }
}

// A ridge shorter than the building gives the main villa a hipped roof.
// Longitudinal UVs follow the slope so tile courses stay the same height.
function roofPitch(b, x, z, base, w, d, rise, hip = 0) {
  const edge = base + rise,
    ridge = w / 2 - hip
  const p = [
    [x - w / 2, base, z + d / 2],
    [x + w / 2, base, z + d / 2],
    [x + w / 2, base, z - d / 2],
    [x - w / 2, base, z - d / 2],
  ]
  const l = [x - ridge, edge, z],
    r = [x + ridge, edge, z]
  const height = Math.hypot(d / 2, rise) / 4
  b.box(x, base - 0.115, z, w, 0.23, d, eave)
  b.box(x, base - 0.06, z, w + 0.06, 0.106, d + 0.06, roof)
  for (const [a, c, k, j] of [
    [p[0], p[1], r, l],
    [p[2], p[3], l, r],
  ]) {
    b.surface([a, c, k, j], roof, 'tile', [
      [0, 0],
      [w / 4, 0],
      [(w - hip) / 4, height],
      [hip / 4, height],
    ])
  }
  for (const [a, c, k] of [
    [p[1], p[2], r],
    [p[3], p[0], l],
  ]) {
    b.surface([a, c, k], hip ? roof : cream, hip ? 'tile' : 'lime', [
      [0, 0],
      [d / 4, 0],
      [d / 8, Math.hypot(hip, rise) / 4],
    ])
    if (hip)
      for (const [xx, yy, zz] of [a, c]) {
        b.at(xx, zz, Math.atan2(zz - k[2], k[0] - xx), () => {
          b.beam(0, yy, Math.hypot(hip, d / 2), edge, 0, 0.135, 0.135, '#d7582b')
        })
      }
  }
  b.box(x, edge, z, ridge * 2 + 0.16, 0.17, 0.22, '#d95d37')
}

function gable(b, x, z, depth, w, base, rise, color, timber) {
  // A projecting wing with a steep tiled gable and exposed bargeboards.
  const peak = base + rise
  b.box(x, base / 2, z - depth / 2, w, base, depth, color, 'lime', 0.63, 0.93)
  b.surface(
    [
      [x - w / 2, base, z],
      [x + w / 2, base, z],
      [x, peak, z],
    ],
    color,
  )
  b.surface(
    [
      [x + w / 2, base, z - depth],
      [x - w / 2, base, z - depth],
      [x, peak, z - depth],
    ],
    color,
  )
  b.box(x, base, z + 0.075, w + 0.27, 0.15, 0.23, timber)
  for (const sign of [-1, 1]) {
    const x0 = x + sign * (w / 2 + 0.32),
      y0 = base - (0.32 * rise * 2) / w
    const a = [x0, y0, z + 0.4],
      c = [x0, y0, z - depth],
      l = [x, peak, z + 0.4],
      r = [x, peak, z - depth]
    const uv = (depth + 0.4) / 4,
      h = Math.hypot(x0 - x, peak - y0) / 4
    b.surface(sign > 0 ? [a, c, r, l] : [c, a, l, r], roof, 'tile', [
      [0, 0],
      [uv, 0],
      [uv, h],
      [0, h],
    ])
    b.beam(x0, y0, x, peak, z + 0.29, 0.27, 0.25, timber)
    b.beam(x0, y0 + 0.11, x, peak + 0.11, z + 0.45, 0.094, 0.1, cream)
    b.box(x0, y0, z - depth / 2 + 0.19, 0.21, 0.23, depth + 0.44, timber)
    b.box(x + sign * (w / 2 - 0.117), base / 2, z + 0.045, 0.21, base, 0.13, timber)
  }
  b.box(x, peak, z - depth / 2 + 0.2, 0.19, 0.15, depth + 0.71, '#e96543')
}

function turret(b, x, z) {
  b.round(x, z, 0, 1.14, 2.38, 2.38, granite, 10, 'stone')
  b.round(x, z, 1.14, 7.88, 2.29, 2.29, '#ffe2ac', 10)
  for (const [y, h, r, tint] of [
    [1.14, 0.19, 2.43, cream],
    [4.35, 0.17, 2.41, cream],
    [4.57, 0.07, 2.36, stone],
    [8, 0.11, 2.39, cream],
    [8.65, 0.29, 2.46, cream],
    [8.92, 0.17, 2.66, eave],
  ]) {
    b.round(x, z, y, h, r, r, tint, 10)
  }
  for (const i of [-2, -1, 0, 1, 2, 3])
    b.at(x, z, (i * tau) / 10, () => {
      b.window(0, 1.98, 2.18, 0.86, 1.91, { arch: true, lintel: false })
      b.window(0, 5.23, 2.18, 0.86, 2.04, { arch: true, lintel: false })
      for (const s of [-1, 1]) b.box(0.43 * s, 8.48, 2.28, 0.157, 0.41, 0.42, eave)
    })
  b.round(x, z, 9.09, 0.77, 2.72, 2.12, roof, 20, 'tile')
  b.round(x, z, 9.86, 4.78, 2.15, 0.095, roof, 20, 'tile')
  b.round(x, z, 14.59, 0.78, 0.059, 0.022, iron, 8)
  b.round(x, z, 14.67, 0.24, 0.14, 0.11, '#dd9b47', 8)
  b.beam(x - 0.35, 15.23, x + 0.35, 15.23, z, 0.04, 0.05, iron)
}

function european(b, cottage) {
  const wall = cottage ? '#ffc791' : '#ffe6b4'
  b.box(0, 0.52, 0, 14.41, 1.04, 9.6, granite, 'stone', 0.38, 1)
  b.box(0, 4.44, 0, 14, 7, 9.2, wall, 'lime', 0.77, 0.84)
  for (const [y, w, h, col] of [
    [1.05, 14.6, 0.18, cream],
    [4.43, 14.28, 0.16, cream],
    [4.59, 14.19, 0.08, stone],
    [7.49, 14.26, 0.15, cream],
    [7.71, 14.42, 0.25, cream],
  ]) {
    b.box(0, y, 0, w, h, w - 4.8, col)
  }
  roofPitch(b, 0, 0, 8.04, 15.12, 10.07, cottage ? 3.77 : 4.29, 3.55)
  b.chimney(-4.84, 8, -0.27, 4.76)
  b.chimney(3.12, 8, -1.15, cottage ? 4.8 : 5.25)
  const gx = cottage ? 3.9 : -4.19
  const gz = 5.84
  gable(b, gx, gz, 5.63, 4.78, 7.84, 3.91, wall, eave)
  b.box(gx, 0.5, gz - 0.71, 4.96, 1, 1.73, stone, 'stone')
  b.box(gx, 1.04, gz - 0.67, 5.03, 0.22, 1.81, cream)
  b.box(gx, 4.45, gz - 0.67, 5.03, 0.24, 1.8, cream)
  for (const s of [-1, 1]) {
    b.window(gx + s * 0.91, 1.79, gz, 1.12, 2.07, { arch: true })
    b.window(gx + s * 0.91, 5.21, gz, 1.15, 1.85, { flower: !cottage })
    b.beam(gx + s * 1.83, 7.86, gx + s * 0.91, 9.19, gz + 0.12, 0.15, 0.14, eave)
    b.box(gx + s * 0.89, 9.015, gz + 0.102, 0.137, 2.21, 0.163, eave)
  }
  b.window(gx, 8.34, gz, 1.16, 1.67, { arch: true, lintel: false })
  b.box(gx, 10.59, gz + 0.12, 2 * 0.7, 0.17, 0.12, eave)
  b.box(gx, 11.02, gz + 0.12, 0.18, 1.29, 0.12, eave)
  for (const s of [-1, 1]) {
    b.at(s * 7, 0, (s * PI) / 2, () => {
      for (const x of [-2.65, 0, 2.65]) {
        if (!cottage && s === 1 && x < 0) continue
        b.window(x, 1.81, 0, 1.2, 2.09, { arch: x === 0 })
        b.window(x, 5.32, 0, 1.15, 1.72, { shutter: x === 0 })
      }
    })
  }
  b.at(0, -4.6, PI, () => {
    for (const x of [-5.26, -2.62, 0, 2.62, 5.26]) {
      b.window(x, 1.77, 0, 1.22, 2.11)
      b.window(x, 5.35, 0, 1.16, 1.78)
    }
  })
  if (!cottage) turret(b, 5.72, 3.94)
  else {
    for (const x of [-5.6, -2.95]) {
      b.window(x, 1.72, 4.6, 1.29, 2.21, { arch: true })
      b.window(x, 5.1, 4.6, 1.18, 1.97, { shutter: true })
    }
  }
  const px = cottage ? -0.42 : 0.57
  const ledge = 6.4
  b.window(px, 0.95, 4.61, 1.8, 3.25, { arch: true, door: true, frame: eave })
  b.window(px, 4.78, 4.61, 1.95, 2.43, { arch: true, frame: cream })
  b.box(px, 0.48, 5.46, 3.67, 0.96, 2.11, granite, 'stone')
  b.stairs(px, 6.52, 6, 3.27)
  for (const s of [-1, 1]) {
    const xx = px + s * 1.44
    b.round(xx, 6.1, 1, 3.4, 0.15, 0.135, cream, 10)
    for (const y of [1.01, 4.08]) b.box(xx, y + 0.14, 6.1, 0.46, 0.28, 0.46, cream)
    b.round(xx, 6.1, 1.26, 0.15, 0.23, 0.18, granite, 10)
    b.round(xx, 6.1, 3.87, 0.21, 0.17, 0.25, granite, 10)
    b.at(px + s * 1.66, 5.52, (s * PI) / 2, () => b.rail(0, 4.57, 0, 1.75, 0.95, true))
  }
  b.box(px, 4.46, 5.55, 3.71, 0.26, 2, cream)
  b.box(px, 4.31, 5.55, 3.59, 0.083, 1.94, stone)
  b.rail(px, 4.57, ledge, 3.32, 0.95, true)
  const dx = cottage ? -2.32 : 0.47
  gable(b, dx, 4.45, 3.18, 2, 9.96, 0.97, wall, eave)
  b.window(dx, 8.78, 4.45, 1.06, 1.04, { arch: true, lintel: false })
}

function huashi(b) {
  // Entrance front: pink granite below, pale pebble infill between the
  // upper windows, an octagonal bay opposite the round lookout.
  const pink = '#e4c3a9'
  const pebble = '#efdfc5'
  b.box(0, 5.24, -0.58, 13.99, 10.48, 9.3, pink, 'stone', 0.58, 1)
  b.box(0, 6.17, -0.56, 14.06, 2.88, 9.39, pebble)
  b.box(0, 10.43, -0.58, 14.31, 0.27, 9.52, granite)
  b.box(0, 10.9, -0.58, 14.16, 0.71, 9.4, pink, 'stone')
  b.box(0, 11.27, -0.58, 14.35, 0.15, 9.59, granite)
  b.chimney(-5.65, 10.53, -3.86, 2.07)
  b.chimney(5.55, 10.53, -3.68, 2.52)
  b.box(0, 1.03, -0.58, 14.52, 0.23, 9.7, stone)
  b.box(0, 4.62, -0.58, 14.15, 0.126, 9.43, stone)
  b.box(0, 7.86, -0.58, 14.34, 0.19, 9.5, granite)

  for (const s of [-1, 1]) {
    b.at(s * 7, -1.92, (s * PI) / 2, () => {
      for (const x of [-1.52, 1.52]) {
        b.window(x, 1.68, 0, 1.46, 2.41, { arch: true })
        b.window(x, 5.13, 0.027, 1.42, 2.16, { arch: true })
        b.window(x, 8.52, 0, 1.14, 1.48)
      }
    })
  }
  b.at(0, -5.26, PI, () => {
    for (const x of [-5.19, -1.73, 1.73, 5.19]) {
      b.window(x, 1.72, 0, 1.58, 2.28, { arch: true })
      b.window(x, 5.19, 0.015, 1.52, 2.13, { arch: true })
      b.window(x, 8.52, 0, 1.26, 1.5)
    }
  })

  const right = 4.64
  const bay = 3.09
  const R = 2.96
  b.round(right, bay, 0, 10.6, R, R, pink, 8, 'stone')
  b.round(right, bay, 4.7, 3.16, R + 0.02, R + 0.02, pebble, 8)
  for (const [y, h, r] of [
    [0.98, 0.16, 3.07],
    [4.5, 0.17, 3.06],
    [7.89, 0.17, 3.08],
    [10.49, 0.18, 3.1],
    [11.27, 0.14, 3.04],
  ]) {
    b.round(right, bay, y, h, r, r, granite, 8)
  }
  b.round(right, bay, 10.66, 0.61, 2.99, 2.99, pink, 8, 'stone')
  for (const i of [-1, 0, 1, 2]) {
    b.at(right, bay, (i * tau) / 8, () => {
      const z = R * Math.cos(PI / 8)
      b.window(0, 1.62, z, 1.54, 2.46, { arch: true })
      b.window(0, 5.09, z + 0.02, 1.57, 2.28, { arch: true })
      for (const s of [-1, 1]) b.window(0.532 * s, 8.53, z, 0.72, 1.44, { lintel: false })
    })
  }

  const x = -4.78,
    z = 3.38,
    radius = 2.59
  b.round(x, z, 0, 10.65, radius, radius, pink, 12, 'stone')
  for (const [y, h, r] of [
    [1.05, 0.18, 2.71],
    [4.49, 0.13, 2.68],
    [7.67, 0.17, 2.69],
    [10.42, 0.26, 2.73],
    [10.68, 0.22, 2.82],
    [10.9, 0.13, 2.77],
  ])
    b.round(x, z, y, h, r, r, granite, 24)
  for (let i = -4; i <= 2; i++)
    b.at(x, z, (i * tau) / 12, () => {
      const edge = radius * Math.cos(PI / 12)
      if (i % 2 === 0) b.window(0, 1.83, edge, 0.89, 2.16, { arch: true, lintel: false })
      b.window(0, 5.1, edge, 0.86, 2.17, { arch: true, lintel: false })
      if (i % 2 === 0) b.box(0, 9.12, edge, 1.25, 2.49, 0.098, pebble)
      else b.window(0, 8.15, edge, 0.81, 1.94, { arch: true, lintel: false })
    })

  // Open lookout gallery. Each arch spans two supports under a cap with
  // a narrow iron parapet and alternating raised merlons.
  b.round(x, z, 11, 0.62, 2.49, 2.49, pink, 20, 'stone')
  b.round(x, z, 11.55, 0.11, 2.56, 2.56, granite, 20)
  for (let i = 0; i < 10; i++)
    b.at(x, z, (i * tau) / 10, () => {
      b.box(0.74, 12.48, 2.29, 0.57, 1.72, 0.42, pink, 'stone')
      b.box(0.74, 12.39, 2.29, 0.63, 0.1, 0.54, granite)
      b.arc(0, 12.54, 2.28, 0.593, 0.268, 0.46, pink, 10)
      b.box(0, 13.26, 2.28, 1.56, 0.34, 0.45, pink, 'stone')
    })
  b.round(x, z, 13.38, 0.22, 2.57, 2.57, granite, 20)
  b.round(x, z, 13.6, 0.24, 2.47, 2.47, pink, 20, 'stone')
  for (let i = 0; i < 16; i++)
    b.at(x, z, (i * tau) / 16, () => {
      b.box(0, 14.015, 2.27, 0.54, 0.39, 0.39, pink, 'stone')
      b.box(0, 14.22, 2.27, 0.62, 0.08, 0.42, granite)
      b.box(0, 14.33, 2.28, 0.93, 0.038, 0.038, iron)
      b.box(0, 14.14, 2.28, 0.035, 0.43, 0.035, iron)
    })
  b.round(x, z, 13.72, 2.69, 0.041, 0.018, iron, 6)

  b.box(0, 0.54, 5.12, 4.12, 1.12, 2.41, granite, 'stone')
  b.stairs(0, 6.29, 7, 3.7)
  b.window(0, 1.12, 4.136, 1.97, 3.11, { arch: true, door: true, frame: iron })
  b.window(0, 5.04, 4.13, 2.02, 2.46, { arch: true })
  b.window(0, 8.46, 4.09, 2.03, 1.73, { arch: true })
  b.box(0, 4.69, 5.11, 4.13, 0.25, 2.44, cream)
  b.box(0, 4.54, 5.11, 4.26, 0.11, 2.46, stone)
  b.rail(0, 4.81, 6.15, 3.84, 0.77, true)
  b.rail(0, 11.34, 4.08, 6.3, 0.79)
  for (const s of [-1, 1]) {
    const xx = s * 1.6
    b.at(s * 1.92, 5.13, (s * PI) / 2, () => b.rail(0, 4.81, 0, 2.04, 0.77, true))
    b.box(xx, 1.48, 5.83, 0.56, 0.75, 0.56, pink, 'stone')
    b.round(xx, 5.83, 1.85, 2.47, 0.182, 0.153, cream, 12)
    for (const yy of [1.85, 4.18]) b.round(xx, 5.83, yy, 0.13, 0.257, 0.244, stone, 12)
    b.box(xx, 4.36, 5.83, 0.69, 0.19, 0.61, cream)
    b.box(1.95 * s, 0.55, 7.28, 0.39, 1.1, 0.4, stone, 'stone')
    b.round(1.95 * s, 7.28, 1.1, 0.23, 0.17, 0.13, granite, 12)
    b.round(1.95 * s, 7.28, 1.33, 0.41, 0.13, 0.3, granite, 12)
  }
}

function princess(b) {
  const jade = '#73c6bc'
  b.box(0, 0.51, 0, 14.53, 1.02, 9.15, granite, 'stone')
  b.box(0, 4.62, 0, 14.23, 7.27, 8.85, jade, 'lime', 0.71, 1)
  b.box(0, 1.04, 0, 14.65, 0.21, 9.22, cream)
  b.box(0, 8.13, 0, 14.53, 0.2, 9.13, cream)
  roofPitch(b, 0, 0, 8.48, 15.23, 9.71, 3.23, 2.03)
  b.chimney(-5.55, 8, -0.25, 4.08)
  const gx = 4.49
  gable(b, gx, 5.83, 7.18, 4.46, 10.63, 3.81, jade, cream)
  b.box(gx, 0.52, 5.17, 4.57, 1.04, 1.5, granite, 'stone')
  b.box(gx, 1.11, 5.17, 4.69, 0.15, 1.69, cream)
  for (const y of [2.03, 5.14, 8.36]) {
    b.window(gx, y, 5.83, 1.57, 1.94, { flower: y > 3, arch: y > 8 })
    if (y < 8) b.box(gx, y + 2.55, 5.867, 1.42, 0.76, 0.081, cream)
  }
  for (let i = -1; i <= 1; i++) b.box(gx + i * 0.26, 11.54, 5.889, 0.12, i === 0 ? 1.31 : 0.72, 0.107, cream)
  for (const x of [-5.77, -4.41, -0.64, 0.72]) b.window(x, 5.43, 4.43, 0.88, 1.81, { lintel: false })
  b.window(-2.51, 0.97, 4.43, 2.22, 2.87, { door: true })
  for (const x of [-5.15, 0.04]) b.window(x, 1.76, 4.43, 1.76, 1.96)
  b.box(-2.55, 0.47, 5.24, 9.59, 0.94, 2.21, granite, 'stone')
  b.stairs(-2.51, 6.33, 6, 3.38)
  for (const x of [-6.91, 1.79]) b.box(x, 2.78, 5.67, 0.61, 3.7, 1.32, jade)
  b.box(-2.55, 4.13, 5.29, 9.66, 0.21, 2.23, cream)
  b.box(-2.55, 4.52, 5.29, 9.66, 0.63, 2.21, jade)
  b.rail(-2.56, 4.82, 6.32, 9.47, 0.39)
  for (const s of [-1, 1])
    b.at(s * 7.12, 0, (s * PI) / 2, () => {
      for (const x of [-2.67, 0, 2.67]) {
        b.window(x, 1.78, 0, 1.42, 2)
        b.window(x, 5.29, 0, 1.45, 1.91)
      }
    })
  b.at(0, -4.43, PI, () => {
    for (const x of [-5.17, -1.71, 1.71, 5.17]) {
      b.window(x, 1.86, 0, 1.64, 1.95)
      b.window(x, 5.11, 0, 1.42, 2.04)
    }
  })
}

export function createVilla(type) {
  if (!prototypes.has(type)) {
    const b = new Masonry()
    if (type === 'huashi') huashi(b)
    else if (type === 'princess') princess(b)
    else european(b, type === 'cottage')
    const house = b.finish()
    house.name = type
    prototypes.set(type, house)
  }
  return prototypes.get(type).clone()
}
