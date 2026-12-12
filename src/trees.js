import * as THREE from 'three'

const V = THREE.Vector3
const tau = Math.PI * 2
const up = new V(0, 1, 0)
const clock = { value: 0 }
const palettes = {
  plane: [0xca5519, 0xff9821, 0xffbd25, 0xf9770d, 0xffb122, 0xffdb49],
  ginkgo: [0xd48e0e, 0xffc510, 0xffdc27, 0xffea49, 0xffdc34, 0xfff690],
  red: [0x9d2519, 0xe8410d, 0xff5210, 0xfd7318, 0xcd2814, 0xff9a22],
  green: [0x555d22, 0x97a531, 0xa2af39, 0x778825, 0x939b24, 0xccbd39],
  pine: [0x243f30, 0x466433, 0x496b43, 0x70863f, 0x597138, 0x869841],
}
const cache = new Map()
let barkMaterial, leafMaterial

export function updateTreeWind(time) {
  clock.value = time
}

function randomSequence(seed) {
  return (min = 0, max = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return min + ((max - min) * seed) / 4294967296
  }
}

function canvas(width, height) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  return c.getContext('2d')
}

// Pale exfoliating patches, fissures and fine-grained speckles. Bark is
// tinted along each limb, from the dark root flare to sun-bleached twigs.
function makeBark() {
  const rand = randomSequence(5521)
  const ctx = canvas(512, 1024)
  ctx.fillStyle = '#d1c6b3'
  ctx.fillRect(0, 0, 512, 1024)
  for (let i = 0; i < 4200; i++) {
    const x = rand(0, 512),
      y = rand(0, 1024)
    const w = i < 350 ? rand(7, 45) : rand(0.4, 5)
    const h = w * rand(1.05, i < 350 ? 2 : 12)
    ctx.fillStyle = ['#686555', '#fdfdec', '#a8a78d', '#56463e'][i % 4]
    ctx.globalAlpha = rand(0.08, 0.48)
    ctx.beginPath()
    const n = i < 350 ? 24 : 9
    for (let j = 0; j < n; j++) {
      const t = (j / n) * tau
      const r = rand(0.55, 1.2)
      ctx.lineTo(x + r * w * Math.cos(t) + Math.sin(2 * t) * 0.22 * w, y + h * r * Math.sin(t))
    }
    ctx.fill()
  }
  const pixels = ctx.getImageData(0, 0, 512, 1024)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const n = rand(-18, 18)
    for (let k = 0; k < 3; k++) pixels.data[i + k] += n
  }
  ctx.putImageData(pixels, 0, 0)
  const tex = new THREE.CanvasTexture(ctx.canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return new THREE.MeshLambertMaterial({ map: tex, vertexColors: true })
}

const sycamore = [
  [0, 0],
  [-0.36, 0.12],
  [-0.26, -0.05],
  [-0.59, -0.09],
  [-0.43, -0.23],
  [-0.73, -0.53],
  [-0.46, -0.48],
  [-0.47, -0.66],
  [-0.21, -0.47],
  [-0.32, -0.85],
  [-0.14, -0.76],
  [0, -1.16],
  [0.13, -0.81],
  [0.29, -0.88],
  [0.2, -0.47],
  [0.43, -0.62],
  [0.44, -0.48],
  [0.7, -0.52],
  [0.47, -0.21],
  [0.57, -0.17],
  [0.34, -0.01],
  [0.42, 0.13],
]
const fan = [
  [0, 0],
  [-0.66, -0.66],
  [-0.59, -0.79],
  [-0.51, -0.81],
  [-0.51, -0.91],
  [-0.29, -1],
  [-0.26, -0.92],
  [-0.18, -1.05],
  [-0.04, -1.06],
  [0, -0.77],
  [0.08, -1.08],
  [0.25, -1.08],
  [0.31, -0.96],
  [0.37, -1.01],
  [0.55, -0.89],
  [0.55, -0.8],
  [0.62, -0.81],
  [0.7, -0.68],
]

// Draw a complete branching spray, with overlapping clusters of folded leaves.
// The base of its stem is at (0.5, 0) in each atlas tile.
function paintSpray(ctx, rand, tile) {
  const pine = tile === 3
  const leaf = tile === 2 ? fan : sycamore
  const line = (x, y, a, b, weight, color) => {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(a, b)
    ctx.lineWidth = weight
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function tuft(x, y, angle, value) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    if (pine) {
      for (let j = 0; j < 20; j++) {
        const a = rand(-1.15, 1.15)
        const n = value * rand(0.6, 1.15)
        const l = rand(15, 42)
        line(0, 0, Math.sin(a) * l, -Math.cos(a) * l, rand(1.6, 4), `rgb(${n},${n},${n})`)
      }
    } else {
      const size = rand(18, tile === 2 ? 31 : 37)
      ctx.scale(rand(0.4, 1.08) * size, size)
      ctx.fillStyle = `rgb(${value},${value * rand(0.84, 1)},${value * 0.93})`
      ctx.beginPath()
      for (const [a, b] of leaf) ctx.lineTo(a, b)
      ctx.fill()
      ctx.beginPath()
      for (let j = Math.floor(leaf.length / 2); j >= 0; j--) ctx.lineTo(...leaf[j])
      ctx.fillStyle = 'rgba(80,40,30,0.17)'
      ctx.fill()
      line(0, 0, 0, -0.91, 0.03, 'rgba(255,255,225,.46)')
    }
    ctx.restore()
  }

  let x = 256,
    y = 510
  for (let i = 0; i < 9; i++) {
    const y1 = 510 - (i + 1) * 46
    const x1 = x + rand(-19, 19)
    line(x, y, x1, y1, 6 - i * 0.55, '#633b2c')
    const sign = i % 2 ? -1 : 1
    const dx = (256 + sign * rand(149, 203) * (1 - Math.max(i - 4, 0) * 0.17) - x1) / 4
    const dy = -rand(8, 23)
    let a = x1,
      b = y1
    for (let j = 1; j <= 4; j++) {
      const c = a + dx,
        d = Math.max(75, b + dy + rand(-11, 11))
      line(a, b, c, d, 4.5 - j * 0.8, '#674431')
      const base = rand(176, 262)
      for (let k = 0; k < 7; k++) {
        const angle = rand(-1.9, 1.9) + sign * 0.66
        const reach = rand(6, 30)
        const u = c + Math.sin(angle) * reach
        const v = d - Math.cos(angle) * reach
        line(c, d, u, v, 1.7, '#835d43')
        tuft(u, v, angle + rand(-0.65, 0.65), base * rand(0.84, 1.17))
      }
      a = c
      b = d
    }
    x = x1
    y = y1
  }
}

function makeLeaves() {
  const ctx = canvas(1024, 1024)
  const rand = randomSequence(733)
  for (let tile = 0; tile < 4; tile++) {
    ctx.save()
    ctx.translate(512 * (tile % 2), 512 * (tile >> 1))
    ctx.beginPath()
    ctx.rect(2, 2, 508, 508)
    ctx.clip()
    paintSpray(ctx, rand, tile)
    ctx.restore()
  }
  // Light padding beneath transparent texels prevents dark halos on mipmaps.
  const data = ctx.getImageData(0, 0, 1024, 1024).data
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) data[i] = data[i + 1] = data[i + 2] = 211
  }
  const tex = new THREE.DataTexture(new Uint8Array(data.buffer), 1024, 1024)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    side: THREE.DoubleSide,
    vertexColors: true,
    alphaTest: 0.39,
  })
  // Both sides transmit the light received on the crown. Each vertex normal
  // models the shape of the crown rather than that of the individual card.
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.treeTime = clock
    shader.vertexShader =
      'uniform float treeTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       vec3 p = (modelMatrix * vec4(position,1.0)).xyz;
       float wave = sin(treeTime*1.6 + p.x + p.z*.7);
       float flutter = sin(treeTime*2.7 + p.y*3.1 + p.z)*.35;
       float flex = 1.0 - fract(uv.y*2.0);
       transformed.xz += vec2(wave+flutter, flutter-wave*.46)*(.045*flex);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize(vNormal);',
      )
      .replace(
        '#include <lights_lambert_pars_fragment>',
        THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
          'dotNL * directLight.color',
          '(.24 + .76 * dotNL) * directLight.color',
        ),
      )
  }
  return mat
}

class Surface {
  points = []
  normals = []
  colors = []
  uv = []
  index = []

  vertex(point, normal, color, u, v) {
    this.points.push(point.x, point.y, point.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.colors.push(color.r, color.g, color.b)
    this.uv.push(u, v)
  }

  mesh(material) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.points, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    const mesh = new THREE.Mesh(g, material)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

const radial = (azimuth, radius, height) =>
  new V(Math.cos(azimuth) * radius, height, Math.sin(azimuth) * radius)

function grow(kind, variant) {
  const rand = randomSequence(571 + variant * 45121 + kind.charCodeAt(0) * 999 + kind.length)
  const pine = kind === 'pine',
    ginkgo = kind === 'ginkgo'
  const wood = new Surface(),
    leaves = new Surface()
  const distant = []
  const palette = palettes[kind].map((c) => new THREE.Color(c))
  const barkColor = new THREE.Color(pine ? 0x63473a : ginkgo ? 0x706154 : 0x987e68)

  // Parallel transport the section axes so adjacent rings never twist apart.
  function limb(path, radii, sides) {
    let v = rand()
    let axis = new V(0, 0, 1)
    const root = wood.points.length / 3
    const striation = Array.from({ length: sides }, () => rand(0.88, 1.12))
    path.forEach((point, i) => {
      const prev = path[Math.max(0, i - 1)]
      const tangent = path[Math.min(i + 1, path.length - 1)].clone().sub(prev).normalize()
      const a = new V().crossVectors(tangent, axis).normalize()
      axis = new V().crossVectors(a, tangent).normalize()
      v += point.distanceTo(prev) * 0.26
      const shade = Math.min(1, 0.32 + point.y * 0.28) * (0.44 + 0.55 * Math.min(1, radii[i] * 5))
      for (let j = 0; j <= sides; j++) {
        const t = (tau * j) / sides
        const normal = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(axis, Math.sin(t))
        const s = striation[j % sides]
        const pos = point.clone().addScaledVector(normal, s * radii[i])
        if (j < sides && i > 0) {
          const curr = wood.points.length / 3,
            last = curr - sides - 1
          wood.index.push(last, curr, curr + 1, last, curr + 1, last + 1)
          // Thin twigs disappear into the canopy at street-block distance.
          if (radii[0] > 0.07 && j % 2 === 0) {
            const step = Math.min(2, sides - j)
            distant.push(last, curr, curr + step, last, curr + step, last + step)
          }
        }
        wood.vertex(pos, normal, barkColor.clone().multiplyScalar(shade * s), j / sides, v)
      }
    })
    // Close both ends. The angle between parent and fork can expose the
    // inside of either tube when viewed from directly beneath the canopy.
    const tip = wood.points.length / 3 - sides - 1
    for (let j = 1; j < sides - 1; j++) {
      wood.index.push(root, root + j, root + j + 1, tip, tip + j + 1, tip + j)
    }
  }

  function branch(base, extent, radius, tip, sides, segments, bend) {
    const path = [],
      radii = []
    const side = new V(extent.z, 0, -extent.x).normalize()
    const twist = rand(-0.17, 0.17) * extent.length()
    for (let i = 0; i <= segments; i++) {
      const t = i / segments,
        arc = Math.sin(t * Math.PI)
      path.push(
        base
          .clone()
          .addScaledVector(extent, t)
          .addScaledVector(side, arc * (twist + rand(-0.085, 0.085)))
          .addScaledVector(up, arc * (bend + rand(-0.085, 0.085))),
      )
      radii.push((radius * (1 - t) + tip * t) * (i === 0 ? 1.25 : rand(0.92, 1.07)))
    }
    limb(path, radii, sides)
    return path
  }

  function spray(base, direction, size, tint) {
    const tile = pine ? 3 : ginkgo ? 2 : Math.floor(rand(0, 2))
    const side = new V().crossVectors(direction, up).normalize()
    side.applyAxisAngle(direction, pine ? rand(-0.54, 0.54) : rand(0, Math.PI))
    const spread = size * rand(0.44, 0.6)
    const u = tile % 2,
      v = tile >> 1
    const i = leaves.points.length / 3
    for (let k = 0; k < 4; k++) {
      const h = k >> 1,
        offset = k % 2 ? 1 : -1
      const point = base
        .clone()
        .addScaledVector(direction, size * h)
        .addScaledVector(side, spread * offset)
      const normal = new V(point.x, point.y - 6, point.z)
        .normalize()
        .addScaledVector(direction, h * 0.65)
        .addScaledVector(side, offset * 0.42)
        .addScaledVector(up, 0.6)
        .normalize()
      const color = tint.clone().multiplyScalar(h ? 1.55 : 0.47)
      // Inset the atlas by two texels, keeping the stem fixed in the wind.
      leaves.vertex(point, normal, color, (u + 0.004 + 0.992 * (k % 2)) / 2, (v + 0.996 - 0.992 * h) / 2)
    }
    leaves.index.push(i, i + 1, i + 3, i, i + 3, i + 2)
  }

  function cluster(base, azimuth, elevation, count) {
    const dominant = palette[Math.floor(rand(0, 5))]
    const scale = rand(0.85, 1.08)
    const phase = rand(0, tau)
    for (let i = 0; i < count; i++) {
      const angle = phase + (tau * (i + rand(-0.28, 0.28))) / count
      const dir = radial(azimuth, 0.54, elevation).add(radial(angle, rand(0.42, 1.15), rand(-0.75, 0.93)))
      if (pine) dir.y = dir.y * 0.32 + 0.14
      if (ginkgo) dir.y += 0.48
      const size = scale * rand(1.35, 2.45) * (pine ? 0.63 : 1)
      const color = dominant.clone().lerp(palette[Math.floor(rand(0, 6))], rand(0.15, 0.95))
      const light = THREE.MathUtils.clamp((base.y - 4) * 0.14, 0.2, 1)
      color.multiplyScalar((0.85 + light * 0.78) * rand(0.84, 1.28))
      spray(base, dir.normalize(), size, color)
    }
  }

  const lean = radial(rand(0, tau), rand(0.12, 0.47), 0)
  if (pine) lean.set(rand(0.55, 1.1), 0, rand(-0.31, 0.31))
  const trunk = [-0.15, 0.12, 0.52, 1.14, 1.9, 2.7, 3.2, 3.65, 4.08, 4.56].map((y, i) =>
    lean
      .clone()
      .multiplyScalar(y / 3.3)
      .add(radial(rand(0, tau), i < 3 ? 0.012 : rand(0.025, pine ? 0.27 : 0.093), y)),
  )
  const girth = ginkgo ? 0.78 : pine ? 0.86 : 1
  limb(
    trunk,
    [0.64, 0.48, 0.385, 0.35, 0.338, 0.362, 0.297, 0.254, 0.19, 0.112].map((r) => r * girth),
    13,
  )
  for (let i = 0; i < 7; i++) {
    const angle = (i * tau) / 7 + rand(-0.3, 0.3)
    const root = [trunk[2].clone().add(radial(angle, 0.18, 0))]
    for (const [r, h] of [
      [0.39, 0.15],
      [0.57, 0.04],
      [rand(0.78, 1.2), -0.05],
    ])
      root.push(radial(angle + rand(-0.09, 0.09), r * girth, h))
    limb(root, [0.158, 0.157, 0.08, 0.02], 6)
  }

  const start = rand(0, tau)
  for (let b = 0; b < 5; b++) {
    const leader = b === 4
    const az = start + b * 2.4 + rand(-0.26, 0.26)
    const reach = leader ? 0.45 : rand(1.85, 2.32) * (ginkgo ? 0.64 : 1)
    const height = leader ? 3.66 : rand(1.82, 2.93)
    const extent = radial(az, reach, height * (ginkgo ? 1.26 : 1))
    if (pine) {
      extent.x += 0.86
      extent.y = 1.48 + b * 0.54
    }
    const main = branch(
      trunk[b + 5],
      extent,
      (leader ? 0.112 : 0.181) * girth,
      0.067,
      7,
      7,
      pine ? -0.57 : rand(-0.56, 0.28),
    )
    for (let j = 0; j < 4; j++) {
      const a = leader ? start + (tau * j) / 4 : az + [1.32, -1.08, 0.67, -0.32][j] + rand(-0.41, 0.41)
      const y = pine ? rand(0.31, 0.67) : rand(0.72, 1.6)
      const radius = rand(0.74, 1.44) * (ginkgo ? 0.73 : 1)
      const fork = branch(main[4 + j], radial(a, radius, y), 0.074, 0.028, 5, 5, rand(-0.34, 0.18))
      for (let k = 0; k < 3; k++) {
        const angle = a + [-1.17, 1.12, 0.05][k] + rand(-0.58, 0.58)
        const rise = pine ? rand(0.18, 0.48) : rand(0.06, 1.12)
        const twig = branch(fork[k + 3], radial(angle, rand(0.44, 0.95), rise), 0.035, 0.009, 3, 3, -0.1)
        cluster(twig[3], angle, pine ? 0.24 : 0.34, 5)
      }
    }
  }
  const tree = new THREE.Group()
  tree.name = kind
  const trunkMesh = wood.mesh(barkMaterial)
  const far = new THREE.BufferGeometry()
  far.attributes = trunkMesh.geometry.attributes
  far.setIndex(distant)
  const lod = new THREE.LOD()
  lod.addLevel(trunkMesh, 0)
  lod.addLevel(new THREE.Mesh(far, barkMaterial), 29, 0.08)
  tree.add(lod, leaves.mesh(leafMaterial))
  return tree
}

export function createTree(kind, variant = 0) {
  barkMaterial ??= makeBark()
  leafMaterial ??= makeLeaves()
  const key = kind + variant
  if (!cache.has(key)) cache.set(key, grow(kind, variant))
  return cache.get(key).clone()
}
