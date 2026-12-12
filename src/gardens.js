import * as T from 'three'
import { Batch, pick, rand, painting, surface } from './geometry.js'
import { coast, avenue, lanes, nearLane } from './layout.js'
import { createVilla } from './villas.js'
import { createTree } from './trees.js'

const colors = [0xffb016, 0xe68811, 0xf2bc37, 0xf69a21, 0xc45d17, 0xe7a526, 0x964222, 0xf4590f]
const leafMap = () =>
  painting(128, 128, (c) => {
    c.beginPath()
    c.moveTo(64, 101)
    for (const s of [-1, 1]) {
      c.save()
      c.translate(64, 100)
      c.scale(s, 1)
      c.beginPath()
      c.moveTo(0, 0)
      for (const [x, y] of [
        [30, 3],
        [24, -9],
        [47, -13],
        [43, -24],
        [60, -45],
        [35, -43],
        [38, -62],
        [19, -48],
        [18, -77],
        [10, -71],
        [0, -98],
      ])
        c.lineTo(x, y)
      c.fillStyle = s === 1 ? '#ffe6c3' : '#fff'
      c.fill()
      c.strokeStyle = '#dca36e'
      c.lineWidth = 2
      for (const [x, y] of [
        [30, 3],
        [58, -44],
        [0, -95],
      ]) {
        c.moveTo(0, 20)
        c.lineTo(0, 0)
        c.lineTo(x, y)
      }
      c.stroke()
      c.restore()
    }
  })
function shrubMap() {
  return painting(256, 256, (c) => {
    for (let i = 0; i < 1300; i++) {
      const t = rand(0, Math.PI * 2),
        r = Math.sqrt(rand()) * rand(79, 122)
      const x = 128 + Math.cos(t) * r,
        y = 128 + Math.sin(t) * r
      const val = Math.min(255, rand(110, 280) * (1.14 - y / 512))
      c.fillStyle = 'rgb(' + val + ',' + val + ',' + val + ')'
      c.beginPath()
      c.ellipse(x, y, rand(3, 10), rand(1.7, 4.7), rand(-3, 3), 0, Math.PI * 2)
      c.fill()
    }
  })
}
function hedge(batch, x, y, z, height, col) {
  const size = height * 1.35
  for (let i = 0; i < 6; i++) {
    const a = rand(0, 6.3),
      r = rand(0.2, 0.48) * height
    const px = x + r * Math.sin(a),
      pz = z + r * Math.cos(a)
    const py = y + height * 0.48
    const dx = Math.cos(a) * size * 0.54,
      dz = Math.sin(a) * size * 0.54
    const u = Math.sin(a) * size * 0.21,
      v = Math.cos(a) * size * 0.21
    batch.quad(
      [px - dx + u, py - size * 0.53, pz + dz + v],
      [px + dx + u, py - size * 0.53, pz - dz + v],
      [px + dx - u, py + size * 0.46, pz - dz - v],
      [px - dx - u, py + size * 0.46, pz + dz - v],
      col,
      undefined,
      [0.2, 0.2, 1.3, 1.35],
    )
  }
}

// Low grasses, with scattered late-season flowers along the kerbs.
function plantBorders(scene) {
  const map = painting(256, 256, (c) => {
    for (let i = 0; i < 145; i++) {
      const x = rand(47, 209),
        dx = (x - 128) * rand(0.1, 0.45)
      const h = rand(45, 235) * (1 - Math.abs(x - 128) / 282)
      c.fillStyle = pick(['#bfbfbf', '#ffffff', '#b0b0b0', '#e3e3e3'])
      c.beginPath()
      c.moveTo(x, 256)
      c.quadraticCurveTo(x + dx * 0.5, 256 - h * 0.85, x + dx * 2, 256 - h)
      c.quadraticCurveTo(x + dx * 0.7, 256 - h * 0.75, x + rand(2, 7), 256)
      c.fill()
    }
    for (let i = 0; i < 24; i++) {
      const x = rand(32, 224),
        y = rand(12, 117)
      c.strokeStyle = '#ddd'
      c.beginPath()
      c.moveTo(100 + x * 0.26, 256)
      c.quadraticCurveTo(x * 0.91, y + 10, x, y)
      c.stroke()
      for (let j = 0; j < 7; j++) {
        c.fillStyle = pick(['#fff9d6', '#fae8a4', '#fff'])
        c.beginPath()
        c.ellipse(x + rand(-6, 6), y + rand(-4, 4), 3.7, 1.9, rand(0, 6), 0, Math.PI * 2)
        c.fill()
      }
    }
  })
  const blades = new Batch(surface({ map, alphaTest: 0.47, side: T.DoubleSide }), false)
  for (let i = 0; i < 630; i++) {
    const z = rand(-88, 88)
    if (nearLane(z, 3.8)) continue
    const x = pick([coast(z) - 3.64, coast(z) - 3.7, coast(z) + 3.84, avenue - 3.68, avenue + 3.68])
    const h = rand(0.24, 0.56),
      col = pick([0xd4bf59, 0xacc052, 0xeab35f, 0x9aa145, 0xe7d995])
    const lean = x > 0 ? -0.13 : 0.14
    blades.quad(
      [x, 0, z - h],
      [x + lean, 0, z + h],
      [x + lean, h, z + h],
      [x + lean * 1.6, h, z - h],
      col,
      undefined,
      [0.08, 0.08, 1.55, 1.4],
    )
  }
  blades.build(scene)
}

export function gardens(scene) {
  const plants = []
  const plant = (name, x, z, size = 1, angle = rand(-Math.PI, Math.PI), base = 0) => {
    const tree = createTree(name, Math.floor(rand(0, 4)))
    tree.position.set(x, base - 0.035, z)
    tree.scale.setScalar(size)
    tree.rotation.y = angle
    scene.add(tree)
    plants.push(tree)
  }
  const villa = (type, x, z, yaw, scale = 1) => {
    const model = createVilla(type)
    model.position.set(x, -0.03, z)
    model.scale.setScalar(scale)
    model.rotation.y = yaw
    scene.add(model)
    plants.push(model)
  }
  villa('manor', -14.7, -5, 0.67)
  villa('huashi', -18, -53, 0.75, 1.1)
  villa('princess', -58, 3, 1.28)
  villa('cottage', -17, 30, 1.86, 0.89)
  villa('cottage', -21, 63, 1.37, 1.14)
  villa('manor', -62, -40, 1.82, 0.9)
  villa('cottage', -60, 48, 1.37)
  villa('cottage', -17, -96, 0.84)
  villa('manor', -25, 102, 2.1)
  villa('manor', -69, 85, 1.77)

  for (const [z, name, s] of [
    [-90, 'red', 1.2],
    [-70, 'plane', 1.28],
    [-58, 'pine', 1.2],
    [-57, 'green', 0.67],
    [-29, 'plane', 0.92],
    [-19, 'ginkgo', 1.04],
    [-11, 'plane', 1.03],
    [-10, 'green', 0.52],
    [20.15, 'plane', 1.04],
    [26, 'red', 1.09],
    [36, 'plane', 1.2],
    [51, 'green', 1.18],
    [63, 'red', 1.12],
    [74, 'ginkgo', 1.2],
    [89, 'plane', 1.4],
  ]) {
    plant(name, coast(z) - 4.21, z, s)
  }
  for (const [z, name, scale] of [
    [20, 'plane', 1.18],
    [-1, 'pine', 0.73],
    [-14, 'red', 0.96],
    [-29, 'pine', 1.18],
    [-55, 'plane', 1.2],
    [-71, 'pine', 0.9],
    [-89, 'ginkgo', 1.08],
    [41, 'ginkgo', 1.22],
    [58, 'pine', 0.93],
    [81, 'red', 1.29],
  ]) {
    plant(name, coast(z) + 4.45, z, scale, undefined, -0.095)
  }
  for (const [x, z, name, s] of [
    [-11, 17, 'red', 0.76],
    [-8, 14, 'green', 0.55],
    [-13, -16, 'red', 1.16],
    [-9, -13, 'pine', 1.2],
    [-24, 9, 'ginkgo', 1.42],
    [-21, 13, 'plane', 1.11],
    [-28, -11, 'pine', 0.92],
    [-24, -41, 'red', 0.82],
    [-12, -64, 'red', 1.22],
    [-13, -34, 'pine', 0.69],
    [-55, -12, 'red', 1.25],
    [-53, 19, 'pine', 0.9],
    [-49, -5, 'green', 0.71],
    [-30, 29, 'red', 1.23],
    [-30, 21, 'pine', 1.31],
  ])
    plant(name, x, z, s)

  for (const side of [-1, 1]) {
    for (let z = -92; z < 95; z += 7.6) {
      if ((nearLane(z, 4.2) && side === 1) || (side === -1 && z > 1 && z < 19)) continue
      plant('ginkgo', avenue + side * 4.05, z + rand(-0.4, 0.4), rand(0.86, 1.15))
    }
    for (const z of lanes)
      for (let x = avenue + 9; x < -6; x += 8.7)
        plant(pick(['red', 'plane', 'green']), x, z + side * 3.48, rand(0.73, 1.23))
  }
  for (const x of [-80, -71, -53, -31, -7, 4]) {
    for (let z = -110; z <= 120; z += 9) {
      if (Math.abs(z) < 89 && x >= -65) continue
      plant(pick(['ginkgo', 'green', 'pine', 'red', 'plane']), x + rand(-3, 3), z, rand(1.05, 1.68))
    }
  }

  const shrubs = new Batch(surface({ map: shrubMap(), side: T.DoubleSide, alphaTest: 0.47 }))
  const evergreen = [0x718938, 0x8c993b, 0x4e6d34, 0x65772c, 0x959438, 0x737630]
  for (let z = -95; z < 95; z += 0.51) {
    if (!nearLane(z, 3.8)) {
      hedge(shrubs, coast(z) - 4.48, 0, z, rand(0.43, 1.06), pick(evergreen))
      hedge(shrubs, coast(z) - 6.3, 0, z, rand(1.2, 2.32), pick(evergreen))
      hedge(shrubs, avenue + 4.49, 0, z, rand(0.65, 1.1), pick(evergreen))
    }
    hedge(shrubs, avenue - 4.77, 0, z, rand(0.74, 1.38), pick(evergreen))
    hedge(shrubs, coast(z) + 4.53, -0.18, z, rand(0.34, 1.23), pick(evergreen))
  }
  for (const z of lanes)
    for (let x = -36; x < coast(z) - 5; x += 1.3)
      for (const d of [-1, 1]) hedge(shrubs, x, 0, z + d * 4.85, rand(0.96, 2.2), pick(evergreen))
  // Dense planting forms garden boundaries behind the street-facing villas.
  for (let z = -110; z <= 110; z += 2.1) {
    hedge(shrubs, -67, 0, z, rand(3.2, 6.6), pick(evergreen))
    if (!nearLane(z, 4)) hedge(shrubs, -30, 0, z, rand(1.6, 3.8), pick(evergreen))
    if (!nearLane(z, 6)) hedge(shrubs, -52, 0, z, rand(0.82, 1.51), pick(evergreen))
  }
  for (const side of [-1, 1]) {
    for (let x = -66; x <= 4; x += 1.3) hedge(shrubs, x, 0, 92 * side, rand(2, 4.9), pick(evergreen))
    for (let x = -65; x <= 4; x += 7) plant(pick(['pine', 'red', 'plane']), x, 96 * side, rand(1, 1.5))
  }
  shrubs.build(scene)

  const leaf = leafMap()
  leaf.anisotropy = 4
  const litter = new Batch(surface({ map: leaf, alphaTest: 0.43, side: T.DoubleSide }), false)
  const shape = new T.PlaneGeometry(1, 1)
  function scatter(x, z, y = 0, gold = false) {
    const s = rand(0.069, 0.233)
    litter.add(
      shape,
      x,
      y + rand(0.012, 0.029),
      z,
      gold ? pick([0xffdf28, 0xffc715, 0xffa416, 0xe5992e]) : pick(colors),
      rand(0, Math.PI * 2),
      -Math.PI / 2 + rand(-0.15, 0.15),
      0,
      s,
      s,
      1,
    )
  }
  for (let i = 0; i < 26200; i++) {
    const z = rand(-90, 90)
    const dx = (3.29 - 3.29 * rand() ** 2) * pick([-1, 1])
    if (i < 13800) scatter(coast(z) + dx, z)
    else scatter(avenue + dx, z, 0, true)
  }
  for (const z of lanes) for (let i = 0; i < 750; i++) scatter(rand(-38, -4), z + rand(-3, 3), -0.006)
  litter.build(scene)

  const airborne = new T.InstancedMesh(
    shape,
    surface({ map: leaf, vertexColors: false, alphaTest: 0.45, side: T.DoubleSide }),
    125,
  )
  const o = new T.Object3D()
  airborne.frustumCulled = false
  airborne.layers.set(1)
  const breeze = Array.from({ length: airborne.count }, (_, i) => {
    airborne.setColorAt(i, new T.Color(pick(colors)))
    return { x: rand(-14, 6), y: rand(0, 10), z: rand(-19, 19), scale: rand(0.058, 0.136) }
  })
  plantBorders(scene)
  scene.add(airborne)
  return (time, cam) => {
    for (const m of plants) {
      m.visible = m.position.distanceToSquared(cam.position) < 120 ** 2
    }
    const wrap = (dx) => T.MathUtils.euclideanModulo(dx + 18, 36) - 18
    breeze.forEach(({ x, y, z, scale }, i) => {
      const p = time + i * 17
      const px = cam.position.x + wrap(x - time * 0.52 - cam.position.x)
      const pz = cam.position.z + wrap(z + time * 0.23 - cam.position.z)
      const py = T.MathUtils.euclideanModulo(y - time * 0.87, 10)
      o.position.set(px + Math.sin(p) * 0.57, py, pz + Math.cos(p * 1.63) * 0.3)
      o.rotation.set(p * 1.8, p, Math.sin(p) * 2.1)
      const clearance = Math.max(0, o.position.distanceTo(cam.position) - 1.75)
      o.scale.setScalar(scale * Math.min(1, py * 4, (10 - py) * 3, Math.max(0, 6 - px), clearance))
      o.updateMatrix()
      airborne.setMatrixAt(i, o.matrix)
    })
    airborne.instanceMatrix.needsUpdate = true
  }
}
