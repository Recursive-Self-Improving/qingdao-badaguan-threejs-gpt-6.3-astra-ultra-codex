import * as THREE from 'three'

const seaLevel = -3.6

// A seamless height field and its derivatives. Mipmapping makes distant waves
// merge into a soft reflection instead of flickering along the horizon.
function waveTexture(random) {
  const size = 256
  const heights = new Float32Array(size * size)
  const data = new Uint8Array(4 * size * size)
  const smooth = (t) => t * t * (3 - 2 * t)
  const lerp = THREE.MathUtils.lerp
  for (let cells = 8; cells <= 128; cells *= 2) {
    const grid = Float32Array.from({ length: cells * cells }, random)
    const at = (x, y) => grid[(x % cells) + (y % cells) * cells]
    for (let y = 0; y < size; y++) {
      const fy = (y * cells) / size
      const j = Math.floor(fy)
      for (let x = 0; x < size; x++) {
        const fx = (x * cells) / size
        const i = Math.floor(fx)
        const a = lerp(at(i, j), at(i + 1, j), smooth(fx - i))
        const b = lerp(at(i, j + 1), at(i + 1, j + 1), smooth(fx - i))
        heights[x + y * size] += ((lerp(a, b, smooth(fy - j)) - 0.5) * 5) / cells
      }
    }
  }
  const sample = (x, y) => heights[((x + size) % size) + ((y + size) % size) * size]
  const encode = (v) => Math.min(255, Math.max(0, 128 + v * 255))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const offset = (x + y * size) * 4
      data[offset] = encode(5 * (sample(x + 1, y) - sample(x - 1, y)))
      data[offset + 1] = encode(5 * (sample(x, y + 1) - sample(x, y - 1)))
      data[offset + 2] = encode(sample(x, y))
      data[offset + 3] = 255
    }
  }
  const map = new THREE.DataTexture(data, size, size)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const waterVertex = /* glsl */ `
  uniform float t;
  varying vec3 world;
  void main() {
    world = (modelMatrix * vec4(position, 1.)).xyz;
    vec2 p = world.xz;
    float swell = sin(p.x * .78 + p.y * .21 + t * 1.57) * .068
      + sin(p.x * 1.28 - p.y * .42 + t * 2.15) * .042;
    world.y += swell * (1. - smoothstep(25., 115., length(cameraPosition.xz - p)));
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }
`

const waterFragment = /* glsl */ `
  varying vec3 world;
  uniform sampler2D waves;
  uniform float t;
  uniform float dusk;
  uniform vec3 sun;
  uniform vec3 boats[4];

  void main() {
    vec2 p = world.xz;
    vec3 view = normalize(cameraPosition - world);
    float d = length(cameraPosition - world);

    // Crossed swells, surface chop and fine ripples travel at different speeds.
    vec3 a = texture2D(waves, mat2(.018,.012,-.007,.014) * p + t * vec2(.021, .004), -.75).rgb - .5;
    vec3 b = texture2D(waves, p * vec2(.060, .038) + t * vec2(.035, -.012) + .022 * a.xy, -.75).rgb - .5;
    vec3 c = texture2D(waves, p * vec2(.17, .11) + t * vec2(.048, .022) + .035 * b.xy, -.75).rgb - .5;
    vec2 slope = a.xy * .51 + b.xy * .54 + c.xy * .46;
    slope.x += .048 * cos(p.x * .78 + p.y * .21 + t * 1.57);
    vec3 n = normalize(vec3(slope.x, 1., slope.y));
    float shore = 1. - smoothstep(121., 145., abs(p.y));
    float shallow = shore * (1. - smoothstep(11., 39., p.x + 7. * a.z));
    float farSea = smoothstep(20., 260., d);
    float fresnel = pow(1. - clamp(dot(view, n), 0., 1.), 4.);
    vec3 sea = mix(vec3(.021, .217, .367), vec3(.022, .495, .505), shallow);
    sea = mix(sea, vec3(.103, .278, .429), farSea);
    sea *= max(.1, 1. + a.z * .51 + b.z * .38 - slope.x * 1.15);
    vec3 sky = vec3(.46, .78, .87);
    sea = mix(sea, sea * vec3(.56, .42, .61) + vec3(.055,.016,.045), dusk);
    sky = mix(sky, vec3(.98, .5, .35), dusk);
    sea = mix(sea, sky, fresnel * (.30 - farSea * .14));

    // The projected length of the sail in the reflection grows as the
    // observer approaches water level. Break its silhouette on wavelets.
    if (p.x > 8. && p.x < 100.) {
      vec2 dir = normalize(-view.xz);
      for (int i = 0; i < 4; i++) {
        vec2 delta = boats[i].xy - p;
        float h = boats[i].z;
        float lateral = abs(dot(delta, vec2(dir.y, -dir.x)) + 5. * slope.y);
        float depth = dot(delta, dir);
        float height = depth * view.y + 5. * slope.x;
        float footprint = (lateral * 1.4 + abs(depth) * .46) / h;
        sea *= .60 + .40 * smoothstep(.08, .5, footprint);
        float width = .30 * (h - height);
        float mask = smoothstep(-.4, .4, width - lateral) * step(.1, height);
        sea += vec3(.43, .37, .31) * mask * max(0., .80 + 2. * b.z - height/h);
      }
    }

    // Sun path and the brightest points on individual wave crests.
    vec3 halfway = normalize(view + normalize(vec3(sun.x, sun.y * mix(.68, 1., dusk), sun.z)));
    float gleam = max(0., dot(halfway, n));
    float glint = pow(gleam, 440.) * 2.6 + pow(gleam, 45.) * .16;
    float facing = max(0., dot(normalize(sun.xz), normalize(-view.xz)));
    glint += pow(facing, 11.) * (.055 + .45 * dusk) * (1. + b.z + a.z);
    vec3 sunlight = mix(vec3(1., .94, .72), vec3(1., .50, .19), dusk);
    sea += glint * sunlight * (1. - farSea * .85);

    // The broken edge of the wash around the granite boulders.
    float coast = p.x - 11.6 + sin(p.y * .43) * .60 + sin(p.y * .15) * .83;
    float front = coast + 3. * a.z + .85 * sin(p.x * 1.44 + t * 1.92 + a.z);
    float surf = shore * (1. - smoothstep(.15, 3.8, front));
    float foam = smoothstep(.05, .43, .52 * surf + .66 * b.z + c.z - .20);
    sea = mix(sea, mix(vec3(.81, .94, .93), vec3(.64, .50, .48), dusk),
      surf * (.22 + .74 * foam));

    gl_FragColor = vec4(sea, 1.);
    #include <colorspace_fragment>
  }
`

function water(uniforms, random) {
  // Put most of the vertices where the surface actually moves.
  const geometry = new THREE.PlaneGeometry(2, 2, 120, 172)
  geometry.rotateX(-Math.PI / 2)
  const pos = geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i)
    const v = pos.getZ(i)
    pos.setXYZ(i, 20 + 70 * u + 680 * u ** 5, seaLevel, 155 * v + 595 * v ** 9)
  }
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      waves: { value: waveTexture(random) },
    },
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
  })
  return new THREE.Mesh(geometry, material)
}

// Keep all small parts of each boat or distant shoreline in one draw.
function surface() {
  const vertices = []
  const colors = []
  const color = new THREE.Color()
  function triangle(a, b, c, tint) {
    vertices.push(...a, ...b, ...c)
    color.set(tint)
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
  }
  function quad(a, b, c, d, tint) {
    triangle(a, b, c, tint)
    triangle(a, c, d, tint)
  }
  function mesh(material) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    return new THREE.Mesh(geometry, material)
  }
  return { triangle, quad, mesh }
}

function sailboat(material, trim) {
  const { triangle, quad, mesh } = surface()
  // Cross sections from transom to bow. Each chine sits just below the water.
  const stations = [
    [-3.1, 0.69, 0.65],
    [-1, 1.08, 0.54],
    [0.75, 1, 0.56],
    [2, 0.6, 0.66],
    [3.3, 0, 0.84],
  ]
  for (const side of [-1, 1]) {
    const corner = ([x, w, h], level) => [
      x * (0.88 + level * 0.12),
      -0.25 + (h + 0.25) * level,
      side * w * (0.62 + level * 0.38),
    ]
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1]
      const b = stations[i]
      for (const [low, high, color] of [
        [0, 0.45, 0x203851],
        [0.45, 0.55, trim],
        [0.55, 0.91, 0xe9e5d7],
        [0.91, 1, 0xb57b50],
      ])
        quad(corner(a, low), corner(a, high), corner(b, high), corner(b, low), color)
      quad(corner(a, 1), corner(b, 1), [b[0], b[2], 0], [a[0], a[2], 0], 0xb69471)
    }
    const p = (x, y) => [x, y, side * 0.56]
    quad(p(-1.65, 0.43), p(-1.47, 1), p(0.65, 1), p(1.37, 0.46), 0xfffcf6)
    quad(p(-1.4, 1), p(0.65, 1), [0.65, 1, 0], [-1.4, 1, 0], 0xe1ddd4)
    for (let x = -1.32; x < 0.33; x += 0.5) {
      quad(
        [x, 0.72, side * 0.57],
        [x, 0.91, side * 0.57],
        [x + 0.4, 0.91, side * 0.57],
        [x + 0.4, 0.72, side * 0.57],
        0x48677f,
      )
    }
    quad(p(0.18, 0.4), p(0.25, 0.4), [0.25, 8.5, 0], [0.18, 8.5, 0], 0x9a8f81)
  }
  quad([-3.1, 0.65, 0.69], [-3.1, 0.65, -0.69], [-2.73, -0.25, -0.42], [-2.73, -0.25, 0.42], 0x5c6771)
  quad([0.17, 0.5, 0], [0.26, 0.5, 0], [0.26, 8.83, 0], [0.17, 8.83, 0], 0x525054)
  quad([-2.81, 1.34, 0.04], [0.3, 1.34, 0.04], [0.3, 1.42, 0.04], [-2.81, 1.42, 0.04], 0x786357)
  triangle([0.21, 8.73, 0], [0.21, 8.37, 0], [-0.72, 8.61, -0.08], 0xd95335)

  // Billowed mainsail and jib, with stitched panels and coloured telltales.
  for (const main of [true, false]) {
    function sail(u, v) {
      const footX = main ? 0.15 - 2.98 * u : 0.61 + 2.6 * u
      const footY = main ? 1.43 : 1.24 - 0.34 * u
      return [
        THREE.MathUtils.lerp(footX, main ? 0.11 : 0.32, v),
        THREE.MathUtils.lerp(footY, main ? 8.44 : 7.67, v),
        (main ? -0.39 : 0.36) * Math.sin(Math.PI * u) * (1 - v * v),
      ]
    }
    for (let i = 0; i < 8; i++) {
      const u = i / 8
      const shade = new THREE.Color(main ? 0xfff9e9 : 0xeaf0f0)
      shade.multiplyScalar(0.95 + (main ? 0.26 : -0.18) * Math.cos(Math.PI * u))
      for (let j = 0; j < 11; j++) {
        const v = j / 11
        const stripe = main && j === 8
        const seam = v + (stripe ? 0.036 : 0.005)
        quad(sail(u, v), sail(u + 0.125, v), sail(u + 0.125, seam), sail(u, seam), stripe ? trim : 0xcac1ae)
        quad(sail(u, seam), sail(u + 0.125, seam), sail(u + 0.125, v + 1 / 11), sail(u, v + 1 / 11), shade)
      }
    }
  }
  return mesh(material)
}

function headlands(random, dusk) {
  const { quad, mesh } = surface()
  function ridge(start, end, radius, peak, color, profile) {
    let prev
    const base = new THREE.Color(color)
    const shade = new THREE.Color()
    const phase = random() * 6
    const steps = Math.ceil((end - start) * 275)
    for (let i = 0; i <= steps; i++) {
      const f = i / steps
      const angle = THREE.MathUtils.lerp(start, end, f)
      const idx = f * (profile.length - 1)
      const j = Math.min(profile.length - 2, Math.floor(idx))
      const weight = (1 - Math.cos((idx - j) * Math.PI)) * 0.5
      const roughness = Math.sin(i * 0.22 + phase) * 0.044 + Math.sin(i * 0.73) * 0.015 + random() * 0.026
      const height = peak * (THREE.MathUtils.lerp(profile[j], profile[j + 1], weight) + roughness)
      const x = Math.sin(angle),
        z = -Math.cos(angle)
      const point = (r, h) => [x * r, h + seaLevel, z * r]
      const row = [point(radius - 14, -1), point(radius - 9, height * 0.38), point(radius, height)]
      if (prev) {
        shade.copy(base).multiplyScalar(0.92 + random() * 0.06)
        quad(prev[0], row[0], row[1], prev[1], shade)
        shade.copy(base).multiplyScalar(1 + 0.03 * Math.cos(i * 0.17) + random() * 0.025)
        quad(prev[1], row[1], row[2], prev[2], shade)
      }
      prev = row
    }
  }

  ridge(
    -0.73,
    0.8,
    555,
    58,
    0xb6cbd3,
    [0.33, 0.75, 0.66, 0.97, 0.45, 0.67, 0.85, 0.58, 0.73, 0.68, 0.44, 0.49, 0.21, 0.29, 0.12, -0.1],
  )
  ridge(
    -0.68,
    0.56,
    415,
    36,
    0x93afbd,
    [0.4, 0.74, 0.97, 0.65, 0.81, 0.62, 0.44, 0.52, 0.39, 0.18, 0.22, -0.13],
  )
  ridge(-0.61, 0.3, 278, 15, 0x6a8e97, [0.42, 0.78, 0.62, 0.97, 0.74, 0.52, 0.38, 0.43, 0.12, 0.17, -0.1])
  ridge(
    0.91,
    1.43,
    510,
    18,
    0xa7bcc8,
    [-0.04, 0.23, 0.26, 0.62, 0.81, 0.99, 0.73, 0.56, 0.47, 0.16, 0.12, -0.17],
  )
  ridge(
    1.78,
    2.52,
    524,
    24,
    0xb5c6cf,
    [-0.12, 0.25, 0.16, 0.35, 0.64, 0.87, 0.79, 0.95, 0.32, 0.5, 0.18, -0.08],
  )
  ridge(
    2.23,
    3.8,
    449,
    45,
    0x97b1bc,
    [-0.1, 0.32, 0.31, 0.52, 0.43, 0.79, 0.66, 0.86, 0.54, 0.67, 0.43, 0.85, 0.65, 0.64],
  )
  ridge(
    2.62,
    3.91,
    280,
    19,
    0x729198,
    [-0.04, 0.13, 0.5, 0.72, 0.86, 0.68, 0.78, 0.62, 0.85, 0.4, 0.45, 0.2, 0.13],
  )

  // Distant glimpses of the city beyond both ends of the bay.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 80; i++) {
      const x = random() * 116 - 35
      const z = sign * (294 + random() * 54)
      const h = 6 + random() ** 3 * (sign === -1 ? 21 : 37)
      const w = 1.4 + random() * 3.8
      const face = random() > 0.5 ? 0xd9d3c7 : 0xb0bec3
      // Faint rows of glass break up the larger sun-facing walls.
      const glass = new THREE.Color(face).lerp(new THREE.Color(0x7796a6), 0.28)
      const floors = Math.floor(h / 2)
      for (let j = 0; j < floors; j++) {
        const top = h - j * 2
        const base = j === floors - 1 ? -5 : top - 2
        const sill = top - 0.8
        quad([x, top, z], [x + w, top, z], [x + w, sill, z], [x, sill, z], face)
        quad([x, sill, z], [x + w, sill, z], [x + w, base, z], [x, base, z], glass)
      }
      if (i % 3 === 0) {
        const a = x + 0.21 * w,
          b = x + 0.86 * w
        quad([a, h, z], [b, h, z], [b, h + 1, z], [a, h + 1, z], glass)
      }
      quad(
        [x + w, -5, z],
        [x + w, h, z],
        [x + w + 0.6, h, z + sign * w],
        [x + w + 0.6, -5, z + sign * w],
        0x99a8af,
      )
    }
  }
  return mesh(
    new THREE.ShaderMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      uniforms: { dusk },
      vertexShader: /* glsl */ `
      varying vec3 tint;
      void main() {
        tint = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
      fragmentShader: /* glsl */ `
      varying vec3 tint;
      uniform float dusk;
      void main() {
        vec3 sunset = tint * vec3(1.13, .57, .54) + vec3(.07,.01,.025);
        gl_FragColor = vec4(mix(tint, sunset, dusk), 1.);
        #include <colorspace_fragment>
      }
    `,
    }),
  )
}

export function createOcean(scene) {
  let seed = 37533
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const boatMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
  const boats = [
    [34, -37, 0.98, 0.12, 0xc8482e],
    [75, -58, 0.79, 0.52, 0x416680],
    [63, 28, 1.12, -0.97, 0xe89c49],
    [42, 99, 0.92, 2.51, 0xb03733],
    [68, -143, 0.88, 0.17, 0x275674],
    [125, 69, 0.81, 2.53, 0x416680],
  ].map(([x, z, scale, angle, trim]) => {
    const boat = sailboat(boatMaterial, trim)
    boat.scale.setScalar(scale)
    boat.position.set(x, seaLevel, z)
    boat.rotation.y = angle
    scene.add(boat)
    return boat
  })
  const uniforms = {
    sun: { value: new THREE.Vector3(0.75, 0.65, -0.45).normalize() },
    t: { value: 0 },
    dusk: { value: 0 },
    boats: {
      value: boats.slice(0, 4).map((b) => new THREE.Vector3(b.position.x, b.position.z, b.scale.x * 8)),
    },
  }
  const sea = water(uniforms, random)
  sea.layers.set(1)
  boats.forEach((b) => b.layers.set(1))
  scene.add(sea, headlands(random, uniforms.dusk))
  return function update(time, sunDirection, dusk) {
    uniforms.t.value = time
    uniforms.sun.value.copy(sunDirection).normalize()
    uniforms.dusk.value = dusk
    boatMaterial.color.setRGB(1, 1 - 0.34 * dusk, 1 - 0.53 * dusk)
    boats.forEach((boat, i) => {
      const phase = time * 1.48 + i * 1.76
      boat.position.y = seaLevel + 0.05 * Math.sin(phase)
      boat.rotation.x = 0.024 * Math.sin(phase * 0.73)
      boat.rotation.z = 0.019 * Math.cos(phase)
    })
  }
}
