import * as T from 'three'
import { V, Batch, rand, texture } from './geometry.js'

function gulls(scene) {
  const flock = []
  const body = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const hull = new T.SphereGeometry(1, 10, 6)
  for (let i = 0; i < 13; i++) {
    const gull = new T.Group()
    gull.layers.set(1)
    const b = new Batch(body, false, false)
    b.add(hull, 0, 0, 0, 0xfaf5e9, 0, 0, 0, 0.24, 0.082, 0.084)
    b.add(hull, 0.14, 0.05, 0, 0xffffff, 0, 0, 0, 0.104, 0.09, 0.078)
    b.add(hull, 0.247, 0.043, 0, 0xffb345, 0, 0, 0, 0.081, 0.02, 0.025)
    b.quad([-0.14, 0.03, -0.04], [-0.34, 0.04, -0.11], [-0.34, 0.04, 0.11], [-0.14, 0.03, 0.04], 0xeddfcd)
    b.build(gull)
    const wings = []
    for (const s of [-1, 1]) {
      const w = new T.Group()
      const a = [0.114, 0.044, 0],
        c = [-0.107, 0.035, 0],
        d = [0.185, 0.185, s * 0.37],
        e = [-0.026, 0.15, s * 0.38]
      b.quad(a, c, e, d, 0xf4eee1)
      b.quad(d, e, [-0.117, 0.067, s * 0.65], [0.018, 0.1, s * 0.63], 0xc7c4c0)
      b.quad(
        [0.018, 0.1, s * 0.63],
        [-0.117, 0.067, s * 0.65],
        [-0.235, -0.01, s * 0.825],
        [-0.186, 0.005, s * 0.788],
        0x383e47,
      )
      b.build(w)
      wings.push(w)
      gull.add(w)
    }
    const a = rand(0, 6.28),
      h = rand(7, 15),
      speed = rand(0.062, 0.12)
    flock.push({ gull, wings, a, h, speed })
    gull.traverse((m) => m.layers.set(1))
    scene.add(gull)
  }
  return (time, dusk) => {
    body.color.setRGB(1, 1 - dusk * 0.39, 1 - dusk * 0.52)
    flock.forEach(({ gull, wings, a, h, speed }, i) => {
      const t = a + speed * time
      const x = 18 + 13 * Math.cos(t) + 17 * Math.sin(i * 4)
      const z = 24 * Math.sin(t) + (i < 7 ? -8 : i < 10 ? 40 : -56)
      gull.position.set(x, h + Math.cos(t * 2), z)
      gull.rotation.y = Math.atan2(-24 * Math.cos(t), -13 * Math.sin(t))
      gull.rotation.x = -0.19 + 0.23 * Math.sin(t * 3)
      const flap = 0.43 * Math.sin(time * 8 + i * 12) * Math.max(0, Math.sin(time * 1.07 + i))
      wings[0].rotation.x = flap
      wings[1].rotation.x = -flap
    })
  }
}

export function createSky(scene) {
  const skyTexture = texture('sky')
  skyTexture.wrapT = T.ClampToEdgeWrapping
  skyTexture.colorSpace = T.NoColorSpace
  const uniforms = {
    skyMap: { value: skyTexture },
    sun: { value: new V() },
    dusk: { value: 0 },
    time: { value: 0 },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(790, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec3 dir;
      uniform sampler2D skyMap;
      uniform vec3 sun;
      uniform float dusk;
      uniform float time;
      void main(){
        vec3 n=normalize(dir);
        float h=max(0.,n.y);
        float u=atan(n.x,-n.z)*.15915494+.173+time*.00024;
        float v=asin(h)*.63661977;
        vec3 photo=texture2D(skyMap,vec2(u,v)).rgb;
        float cloud=smoothstep(.02,.5,photo.r-.17+.19*h);
        float g=max(0.,dot(n,sun));
        vec3 blue=mix(vec3(.47,.81,.97),vec3(.067,.465,.81),smoothstep(.0,.85,h));
        vec3 day=mix(blue,photo*vec3(1.,.96,.89)+vec3(.1,.11,.14),.88*cloud);
        day+=vec3(.26,.17,.08)*pow(g,18.);
        vec3 pink=mix(vec3(1.,.58,.4),vec3(.30,.34,.58),smoothstep(.0,.65,h));
        pink=mix(pink,photo*vec3(1.,.48,.37)+vec3(.16,.18,.28),.75*cloud);
        pink+=vec3(.42,.33,.15)*pow(g,15.);
        vec3 horizon=mix(vec3(1.,.94,.83),vec3(1.,.7,.54),dusk);
        vec3 color=mix(horizon,mix(day,pink,dusk),smoothstep(-.04,.21,h));
        color+=vec3(1.,.78,.44)*(.33*pow(g,250.)+.56*pow(g,1500.));
        color=mix(color,vec3(1.,1.,.91),smoothstep(.99972,.99981,g));
        gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
        #include <colorspace_fragment>
      }
    `,
    }),
  )
  sky.renderOrder = 10
  scene.add(sky)
  const birds = gulls(scene)
  return (cam, t, dusk, dir) => {
    uniforms.time.value = t
    uniforms.sun.value.copy(dir)
    uniforms.dusk.value = dusk
    sky.position.copy(cam.position)
    birds(t, dusk)
  }
}
