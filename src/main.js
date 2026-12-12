import { display } from './display.js'
import * as T from 'three'
import { createOcean } from './ocean.js'
import { createStreet } from './street.js'
import { gardens } from './gardens.js'
import { updateTreeWind } from './trees.js'
import { setVillaDusk } from './villas.js'
import { createSky } from './sky.js'
import { controls } from './controls.js'
import { updateAmbience } from './ambience.js'

const world = document.getElementById('world')
const loading = document.getElementById('loading')

function init() {
  const gl = world.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  if (!gl) {
    loading.textContent = '無法啟動 3D 景觀，請在支援 WebGL 2 的瀏覽器開啟硬體加速。'
    return
  }
  const renderer = new T.WebGLRenderer({ canvas: world, context: gl, antialias: true })
  renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(55, innerWidth / innerHeight, 0.055, 900)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  const resize = () => {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  scene.fog = new T.FogExp2(0xffefd5, 0.011)
  const ambient = new T.HemisphereLight(0xc4dfff, 0xfcd5bf, 1.53)
  const sun = new T.DirectionalLight(0xffe0b0, 3.85)
  sun.castShadow = true
  const resolution = Math.min(innerWidth < 660 ? 2048 : 3072, renderer.capabilities.maxTextureSize)
  sun.shadow.mapSize.set(resolution, resolution)
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 180 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.021
  sun.shadow.bias = -0.00014
  scene.add(sun, sun.target, ambient)
  sun.layers.enable(1)
  ambient.layers.enable(1)

  const sky = createSky(scene)
  const ocean = createOcean(scene)
  const street = createStreet(scene)
  const green = gardens(scene)
  const render = display(renderer, scene, camera)
  camera.layers.enable(1)
  const controller = controls(camera, world)
  const direction = new T.Vector3()
  const dayDirection = new T.Vector3(0.86, 0.74, 0.43).normalize()
  const eveningDirection = new T.Vector3(0.46, 0.13, -0.88).normalize()
  const sunsetPalette = [0x9ca9e8, 0xf19b88, 0xff9859, 0xffb393].map((c) => new T.Color(c))
  let previousDusk = -1
  const light = (amount) => {
    direction.lerpVectors(dayDirection, eveningDirection, amount).normalize()
    const changed = amount !== previousDusk
    if (changed || camera.position.distanceTo(sun.target.position) > 14) {
      sun.target.position.copy(camera.position)
      sun.position.copy(direction).multiplyScalar(86).add(sun.target.position)
      renderer.shadowMap.needsUpdate = true
      previousDusk = amount
    }
    if (!changed) return
    ambient.color.setHex(0xc4dfff).lerp(sunsetPalette[0], amount)
    ambient.groundColor.setHex(0xfcd5bf).lerp(sunsetPalette[1], amount)
    ambient.intensity = 1.53 - 0.37 * amount
    sun.color.setHex(0xffe0b0).lerp(sunsetPalette[2], amount)
    sun.intensity = 3.85 - 1.6 * amount
    scene.fog.color.setHex(0xffefd5).lerp(sunsetPalette[3], amount)
    setVillaDusk(amount)
  }
  let last = 0,
    time = 0,
    dusk = 0,
    slow = false
  function loop(now) {
    const delta = last ? (now - last) / 1000 : 0
    const dt = Math.min(0.17, delta)
    last = now
    time += dt
    controller.update(dt)
    dusk = slow ? controller.dusk : dusk + T.MathUtils.clamp(controller.dusk - dusk, -dt, dt)
    light(dusk)
    green(time, camera)
    updateTreeWind(time)
    street(dusk, camera)
    sky(camera, time, dusk, direction)
    ocean(time, direction, dusk)
    updateAmbience(camera.position.x)
    slow = render(delta, dusk)
    requestAnimationFrame(loop)
  }
  T.DefaultLoadingManager.onLoad = () => {
    requestAnimationFrame((now) => {
      loop(now)
      loading.style.opacity = 0
      setTimeout(() => loading.remove(), 600)
    })
  }
}
init()
