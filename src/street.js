import * as T from 'three'
import { avenue, coast, lanes, nearLane, obstacle } from './layout.js'
import { Batch, surface, texture, painting, V, rand, pick } from './geometry.js'

const bronze = 0x303731,
  trim = 0x574e3a,
  stone = 0xd1c2a8,
  black = 0x262b29
const ball = new T.SphereGeometry(1, 8, 6)
const block = new T.BoxGeometry()
const curveYaw = (z) => Math.atan((coast(z + 1) - coast(z - 1)) * 0.5)

export function createStreet(scene) {
  const fixtures = new Batch(surface())
  const detail = new Batch(surface(), false)
  const walls = new Batch(surface({ map: texture('rock_wall_06'), side: T.DoubleSide }))
  const masonry = new Batch(surface({ map: texture('concrete_pavement') }))
  const ground = new Batch(surface({ map: texture('concrete_pavement') }), false)
  const grass = new Batch(surface({ map: texture('grass_ground') }), false)
  const boulders = new Batch(surface({ map: texture('seaside_rock') }))
  const light = new T.MeshBasicMaterial({ color: 0xfff6d2 })
  const glass = new Batch(light, false, false)
  const soft = painting(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.22, '#ffffffa8')
    g.addColorStop(0.5, '#ffffff40')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const ao = new Batch(
    new T.MeshBasicMaterial({
      map: soft,
      color: 0x261810,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
    false,
    false,
  )
  const glow = new T.SpriteMaterial({
    map: soft,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    color: 0xffc674,
    blending: T.AdditiveBlending,
  })
  const lamps = []
  function shade(x, z, rx, rz, y = 0.012) {
    ao.quad([x - rx, y, z + rz], [x + rx, y, z + rz], [x + rx, y, z - rz], [x - rx, y, z - rz])
  }

  // Stone flags, with a warmer running border, inset joints and shaded edges.
  function path(center, start, end, across = false) {
    const place = (u, v, h = 0) => (across ? [v, h, center - u] : [center(v) + u, h, v])
    const strip = (a, b, z, w, tint, left, right, y) => {
      const uv = (u, v) => [u / 2.85, v / 2.85]
      ground.quad(
        place(a, z, y),
        place(b, z, y),
        place(b, w, y),
        place(a, w, y),
        tint,
        [...uv(a, z), ...uv(b, z), ...uv(b, w), ...uv(a, w)],
        [left, right, right, left],
      )
    }
    for (let i = start; i < end; i++) {
      const z = i + 1
      if (across) strip(-3, 3, z, i, 0xfffcf6, 1, 1, -0.006)
      else {
        const open = nearLane(z - 0.5, 3)
        const left = open && center === coast
        const right = open && center !== coast
        strip(-2.87, 2.87, z, i, 0xfffcf8, 1, 1, 0)
        strip(-3.4, -2.87, z, i, left ? 0xfffcf8 : 0xe6d9cd, left ? 1 : 0.52, 1, 0)
        strip(2.87, 3.4, z, i, right ? 0xfffcf8 : 0xe6d9cd, 1, right ? 1 : 0.68, 0)
        const yaw = Math.atan(center(z) - center(i))
        for (const side of [-1, 1]) {
          if (side < 0 ? left : right) continue
          const x = (center(z) + center(i)) / 2
          const sea = side > 0 && center === coast
          masonry.box(
            x + 3.46 * side,
            0.02,
            i + 0.5,
            0.3,
            0.23,
            0.997 / Math.cos(yaw),
            sea ? 0xffffff : 0xe3dbce,
            yaw,
          )
          detail.box(x + 2.88 * side, 0.001, i + 0.5, 0.054, 0.003, 1.003 / Math.cos(yaw), 0x6d6053, yaw)
        }
      }
    }
  }
  path(coast, -130, 130)
  path(() => avenue, -120, 120)
  for (const z of lanes) path(z, avenue, -1, true)

  // Sloping rock shore under the sea wall
  for (let z = -145; z < 145; z += 2) {
    const point = (u, h, v) => [coast(v) + u, h, v]
    const bands = [
      [-95, -0.018],
      [3.58, -0.018],
      [4.85, -0.12],
      [7, -1.45],
      [12, -5.6],
    ]
    for (let i = 1; i < bands.length; i++) {
      const [a, y] = bands[i - 1],
        [b, h] = bands[i]
      const mat = i >= 3 ? walls : grass
      const scale = i >= 3 ? 4 : 6
      mat.quad(
        point(a, y, z + 2),
        point(b, h, z + 2),
        point(b, h, z),
        point(a, y, z),
        i >= 3 ? 0x937461 : 0xc2ec99,
        [a / scale, (z + 2) / scale, b / scale, (z + 2) / scale, b / scale, z / scale, a / scale, z / scale],
      )
    }
  }
  const rocks = Array.from({ length: 8 }, () => {
    const rock = new T.DodecahedronGeometry(1, 0)
    const p = rock.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const w = 1 + 0.22 * Math.sin(8 * x + 5 * y - z) + 0.18 * Math.cos(9 * z - 2 * x)
      p.setXYZ(i, x * w, Math.max(-0.85, Math.min(0.76, y * w)), z * w)
    }
    return rock
  })
  for (let i = 0; i < 740; i++) {
    const z = rand(-128, 128)
    const x = rand(6.6, 13.8) + coast(z) * 0.25
    const r = rand(0.4, 1.54)
    boulders.add(
      pick(rocks),
      x,
      Math.max(-4, -0.78 * (x - 4.8)) + rand(-0.7, 0.1),
      z,
      pick([0xffdfc1, 0xffd4ba, 0xfffcf1, 0xeedcd3]),
      rand(0, 7),
      rand(-0.4, 0.4),
      rand(-0.55, 0.55),
      r,
      rand(0.6, 1.25) * r,
      r * 1.28,
    )
  }

  // Granite posts with black horizontal rails along the water
  for (let z = -111; z <= 111; z += 3) {
    const x = coast(z) + 3.42
    const yaw = curveYaw(z)
    const tx = coast(z + 3) + 3.42
    for (const [w, y, h] of [
      [0.42, 0.19, 0.18],
      [0.31, 0.61, 0.8],
      [0.37, 1, 0.09],
      [0.43, 1.07, 0.08],
      [0.34, 1.135, 0.055],
    ]) {
      masonry.box(x, y, z, w, h, w, 0xfffdf5, yaw)
    }
    for (const y of [0.44, 0.88])
      fixtures.bar(new V(x, y, z), new V(tx, y, z + 3), y > 0.5 ? 0.072 : 0.045, bronze)
    shade(x, z, 0.64, 0.58)
  }

  // The garden walls are topped with slender wrought-iron pickets.
  function fence(x0, z0, x1, z1, high = false) {
    const count = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 3.45)
    const dx = (x1 - x0) / count,
      dz = (z1 - z0) / count
    const len = Math.hypot(dx, dz),
      yaw = Math.atan2(dx, dz)
    const h = high ? 1.03 : 0.7
    for (let i = 0; i <= count; i++) {
      const x = x0 + i * dx,
        z = z0 + i * dz
      masonry.box(x, 0.77, z, 0.43, 1.55, 0.43, 0xf4eee1, yaw)
      masonry.box(x, 1.55, z, 0.55, 0.105, 0.55, 0xffffff, yaw)
      masonry.box(x, 1.64, z, 0.445, 0.11, 0.445, 0xfbf3e7, yaw)
      if (i === count) break
      const mx = x + dx / 2,
        mz = z + dz / 2
      fixtures.box(mx, h / 2 - 0.04, mz, 0.29, h + 0.03, len, stone, yaw)
      for (const side of [-1, 1]) {
        const a = x + Math.cos(yaw) * 0.15 * side,
          b = z - Math.sin(yaw) * 0.15 * side
        walls.quad(
          [a, -0.06, b],
          [a, h, b],
          [a + dx, h, b + dz],
          [a + dx, -0.06, b + dz],
          0xefe9e2,
          [0, 0, 0, h / 3, len / 3, h / 3, len / 3, 0],
          [0.48, 1, 1, 0.48],
        )
      }
      masonry.box(mx, h, mz, 0.38, 0.115, len, 0xfff8ea, yaw)
      for (const y of [h + 0.14, 1.37, 1.49]) fixtures.box(mx, y, mz, 0.055, 0.046, len, bronze, yaw)
      for (let j = 1; j < 15; j++) {
        const xx = x + (dx * j) / 15,
          zz = z + (dz * j) / 15
        detail.box(xx, (h + 1.6) / 2, zz, 0.029, 1.6 - h, 0.029, bronze, yaw)
        if (j % 2) detail.add(block, xx, 1.58, zz, bronze, yaw, 0.785, 0, 0.048, 0.083, 0.083)
      }
    }
  }
  for (const [a, b] of [
    [-114, -84],
    [-76, -29],
    [-21, 41],
    [49, 76],
    [84, 114],
  ]) {
    const N = Math.ceil((b - a) / 9)
    for (let i = 0; i < N; i++) {
      const z = a + ((b - a) * i) / N,
        w = a + ((b - a) * (i + 1)) / N
      fence(coast(z) - 5, z, coast(w) - 5, w, a === -76)
    }
    fence(avenue + 5.25, a, avenue + 5.25, b)
    for (const z of [a, b]) fence(avenue + 5.25, z, coast(z) - 5, z)
  }
  fence(avenue - 5.3, -107, avenue - 5.3, 103)

  // Turned cast iron lamp standard and a fluted, tapered lantern.
  const profile = [
    [0, 0.25],
    [0.1, 0.25],
    [0.12, 0.2],
    [0.16, 0.19],
    [0.24, 0.143],
    [0.66, 0.125],
    [0.74, 0.146],
    [0.78, 0.139],
    [0.84, 0.085],
    [2.98, 0.058],
    [3.02, 0.105],
    [3.08, 0.105],
    [3.15, 0.077],
    [3.28, 0.182],
    [3.31, 0.21],
    [3.35, 0.204],
  ]
  const revolve = (pts) =>
    new T.LatheGeometry(
      pts.map(([h, r]) => new T.Vector2(r, h)),
      12,
    )
  const post = revolve(profile)
  const lid = revolve([
    [4, 0.316],
    [4.05, 0.34],
    [4.086, 0.303],
    [4.22, 0.13],
    [4.27, 0.089],
    [4.31, 0.09],
    [4.43, 0],
  ])
  const bulb = new T.CylinderGeometry(0.283, 0.177, 0.66, 6)
  function lamp(x, z) {
    fixtures.add(post, x, 0, z, bronze)
    fixtures.add(lid, x, 0, z, bronze)
    glass.add(bulb, x, 3.676, z, 0xffffff)
    for (let a = 0; a < 6; a++) {
      const dx = Math.sin((a * Math.PI) / 3),
        dz = Math.cos((a * Math.PI) / 3)
      fixtures.bar(
        new V(x + dx * 0.185, 3.32, z + dz * 0.185),
        new V(x + dx * 0.305, 4.03, z + dz * 0.305),
        0.03,
        bronze,
      )
    }
    detail.add(ball, x, 4.34, z, trim, 0, 0, 0, 0.053, 0.08, 0.053)
    shade(x, z, 0.65, 0.65)
    const sprite = new T.Sprite(glow)
    sprite.position.set(x, 3.69, z)
    sprite.scale.setScalar(2.35)
    scene.add(sprite)
    lamps.push(sprite)
    obstacle(x, z, 0.43, 0.43)
  }
  for (const z of [-85, -65, -46, -26, -6, 13, 36, 55, 74, 92]) lamp(coast(z) + 2.96, z)
  for (const z of [-71, -46, -14, 6, 29, 53, 70, 89]) lamp(coast(z) - 3.08, z)
  for (let z = -90; z <= 93; z += 13) if (!nearLane(z, 4)) lamp(avenue + 3.18, z)
  for (const z of lanes) for (const x of [-29, -13]) lamp(x, z - 2.95)

  function roadSign(x, z, angle, name, pinyin) {
    const map = painting(768, 256, (c) => {
      c.beginPath()
      c.roundRect(1, 1, 766, 254, 21)
      c.clip()
      c.fillStyle = '#fffcf4'
      c.fillRect(0, 0, 768, 256)
      c.fillStyle = '#1257aa'
      c.fillRect(0, 0, 768, 174)
      c.font = '600 118px sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = 'white'
      Array.from(name).forEach((letter, i) => c.fillText(letter, 151 + i * 155, 91))
      c.fillStyle = '#101e2b'
      c.font = '54px sans-serif'
      c.fillText(pinyin + '  Rd', 384, 219, 565)
      for (const s of [-1, 1]) {
        c.beginPath()
        c.moveTo(384 + s * 355, 215)
        c.lineTo(384 + s * 313, 190)
        c.lineTo(384 + s * 313, 240)
        c.fill()
      }
    })
    const sign = new T.Mesh(
      new T.PlaneGeometry(1.17, 0.39),
      new T.MeshLambertMaterial({
        map,
        alphaTest: 0.5,
        emissiveMap: map,
        emissive: 0x747474,
      }),
    )
    const pole = new T.CylinderGeometry(0.044, 0.064, 2.1, 10)
    fixtures.add(pole, x, 1.05, z, 0xa29f95)
    fixtures.box(x, 2.3, z, 1.14, 0.36, 0.052, 0x848582, angle)
    for (const s of [1, -1]) {
      const face = sign.clone()
      face.position.set(x + s * Math.sin(angle) * 0.033, 2.3, z + s * Math.cos(angle) * 0.033)
      face.rotation.y = angle + (s === 1 ? 0 : Math.PI)
      scene.add(face)
    }
    obstacle(x, z, 0.22, 0.22)
  }
  roadSign(coast(19.15) - 3.38, 19.15, 0.88, '山海关路', 'SHANHAIGUAN')
  roadSign(avenue + 3.06, -4.7, -0.43, '居庸关路', 'JUYONGGUAN')

  function bench(x, z, yaw) {
    const B = (u, y, v, w, h, d, color, tilt = 0) => {
      fixtures.add(
        block,
        x + Math.cos(yaw) * u + Math.sin(yaw) * v,
        y,
        z + Math.cos(yaw) * v - Math.sin(yaw) * u,
        color,
        yaw,
        0,
        tilt,
        w,
        h,
        d,
      )
    }
    for (const t of [-0.875, 0.875]) {
      for (const s of [-1, 1]) {
        B(s * 0.215, 0.227, t, 0.074, 0.46, 0.068, black, -s * 0.17)
        B(s * 0.25, 0.042, t, 0.118, 0.053, 0.105, black)
        B(s * 0.189, 0.57, t, 0.052, 0.28, 0.046, black)
        shade(x + s * 0.18, z + t, 0.28, 0.37)
      }
      B(0, 0.69, t, 0.56, 0.052, 0.062, black)
      B(0, 0.403, t, 0.58, 0.076, 0.068, black)
      B(0.305, 0.669, t, 0.064, 0.66, 0.054, black, -0.17)
    }
    for (let i = 0; i < 5; i++) {
      const timber = pick([0x994b26, 0x964222, 0xaa572b, 0xb65a27])
      B(i * 0.114 - 0.217, 0.46, 0, 0.103, 0.057, 2.28, timber)
      if (i < 4) B(0.244 + 0.019 * i, 0.598 + i * 0.107, 0, 0.055, 0.092, 2.28, timber, -0.17)
    }
    shade(x, z, 0.92, 1.84)
    obstacle(x, z, 0.75, 2.38)
  }
  for (const z of [-54, -19, 1, 18.3, 42, 60, 82]) bench(coast(z) + 2.72, z, curveYaw(z))
  for (const z of [-54, -6, 31, 65]) bench(avenue - 2.74, z, Math.PI)
  for (const batch of [fixtures, detail, walls, masonry, ground, grass, boulders, glass, ao])
    batch.build(scene)
  return (amount, cam) => {
    light.color.setRGB(1, 0.95 - amount * 0.27, 0.72 - amount * 0.47)
    glow.opacity = 0.22 + amount * 0.65
    for (const lamp of lamps) lamp.visible = cam.position.distanceToSquared(lamp.position) < 3000
  }
}
