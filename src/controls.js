import { imageUrl } from './assets.js'
import { MathUtils, Vector2 } from 'three'
import { canWalk, spots } from './layout.js'
import { setAmbience } from './ambience.js'

const icons = {
  mouse: '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
  sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 1v2.5m0 17V23M1 12h2.5m17 0H23M4.25 4.25 6 6m12 12 1.75 1.75m-15.5 0L6 18M18 6l1.75-1.75"/>',
  sunset:
    '<path d="M2 17h20M6 20.5h12M6 17a6 6 0 0 1 12 0M12 2v6m-2.5-2.5L12 8l2.5-2.5M2 11l1.8.8M22 11l-1.8.8M4.5 6 6 7.5M19.5 6 18 7.5"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3ZM16 10l5 5m0-5-5 5"/>',
  sound: '<path d="M2 9h4l5-4v14l-5-4H2Zm13 0q3 3 0 6m3-9q6 6 0 12"/>',
  fullscreen: '<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  restore: '<path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5"/>',
  help: '<circle cx="12" cy="12" r="9.3"/><path d="M9.6 9a2.55 2.55 0 1 1 3.9 2.14Q12 12 12 13.45M12 16.9h.01"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  pin: '<path fill="currentColor" fill-rule="evenodd" d="M12 23C10 20 3.7 14.6 3.7 9a8.3 8.3 0 0 1 16.6 0C20.3 14.6 14 20 12 23Zm0-17.5a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8"/>',
}
const svg = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>'
const byId = (id) => document.getElementById(id)
const clamp = MathUtils.clamp
const moveKeys = [
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Minus',
  'Equal',
]

export function controls(camera, world) {
  const pos = camera.position
  const keys = new Set(),
    pending = new Set()
  const velocity = new Vector2(),
    stick = new Vector2(),
    origin = new Vector2()
  const dialog = document.querySelector('dialog'),
    ui = byId('interface'),
    joystick = byId('joystick')
  const fade = byId('fade'),
    nav = document.querySelector('nav')
  const input = { dusk: 0 }
  let yaw = 0,
    pitch = 0,
    zoom = 1,
    index = 0,
    rightClick = false,
    travelTimer = 0
  let joyId,
    dragId,
    dragX,
    dragY,
    step = 0
  const points = new Map()

  function fieldOfView() {
    const base = innerWidth < innerHeight ? 74 : 55
    camera.fov = (2 * Math.atan(Math.tan((base * Math.PI) / 360) / zoom) * 180) / Math.PI
    camera.updateProjectionMatrix()
  }
  function magnify(ratio) {
    zoom = clamp(zoom * ratio, 0.73, 2.4)
    fieldOfView()
  }
  function cancel() {
    keys.clear()
    pending.clear()
    points.clear()
    velocity.set(0, 0)
    stick.set(0, 0)
    joystick.hidden = true
    joyId = dragId = undefined
    rightClick = false
  }
  function spawn(id) {
    const spot = spots[id]
    cancel()
    index = id
    pos.set(spot.x, 2.18, spot.z)
    pitch = spot.pitch
    yaw = spot.yaw + (innerWidth < innerHeight && id === 0 ? 0.21 : 0)
    zoom = 1
    fieldOfView()
    Array.from(nav.children).forEach((el, i) => {
      if (i === id) el.setAttribute('aria-current', 'location')
      else el.removeAttribute('aria-current')
    })
  }
  function go(id) {
    clearTimeout(travelTimer)
    fade.classList.add('change')
    travelTimer = setTimeout(() => {
      spawn(id)
      requestAnimationFrame(() => fade.classList.remove('change'))
    }, 185)
  }
  document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = svg(el.dataset.icon)))
  for (let i = 1; i < 48; i++) {
    const length = i % 12 === 0 ? 8 : i % 3 === 0 ? 5 : 2.5
    byId('ticks').insertAdjacentHTML(
      'beforeend',
      '<path transform="rotate(' +
        i * 7.5 +
        ')" d="M0 -39v' +
        length +
        '" stroke="#fff" stroke-width="' +
        (i % 3 === 0 ? 1.2 : 0.68) +
        '"/>',
    )
  }
  spots.forEach(({ title, id }, i) => {
    const card = document.createElement('button')
    card.innerHTML = '<span>' + svg('pin') + title + '</span>'
    card.style.backgroundImage = 'url(' + imageUrl(id) + ')'
    card.onclick = () => go(i)
    nav.appendChild(card)
  })
  spawn(0)
  byId('compass').onclick = () => go(index)
  byId('guide').onclick = () => {
    cancel()
    dialog.showModal()
  }
  byId('close').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    const rect = dialog.getBoundingClientRect()
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      dialog.close()
  }
  for (const [i, name] of ['day', 'dusk'].entries()) {
    byId(name).onclick = () => {
      input.dusk = i
      byId('day').setAttribute('aria-pressed', String(!i))
      byId('dusk').setAttribute('aria-pressed', String(!!i))
    }
  }
  const sound = byId('sound')
  sound.onclick = async () => {
    const active = sound.getAttribute('aria-pressed') === 'false'
    sound.disabled = true
    try {
      await setAmbience(active)
      sound.innerHTML = svg(active ? 'sound' : 'mute')
      sound.setAttribute('aria-label', active ? '關閉環境音' : '開啟環境音')
      sound.setAttribute('aria-pressed', String(active))
    } catch {
      sound.setAttribute('aria-label', '環境音無法播放，重試')
    } finally {
      sound.disabled = false
    }
  }
  const full = byId('full')
  if (!document.fullscreenEnabled) full.hidden = true
  full.onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }
  document.addEventListener('fullscreenchange', () => {
    full.innerHTML = svg(document.fullscreenElement ? 'restore' : 'fullscreen')
    full.setAttribute('aria-label', document.fullscreenElement ? '退出全螢幕' : '全螢幕')
  })
  window.addEventListener('keydown', (e) => {
    if (dialog.open || e.altKey || e.ctrlKey || e.metaKey) return
    if (moveKeys.includes(e.code)) {
      keys.add(e.code)
      pending.add(e.code)
      e.preventDefault()
    }
    if (!e.repeat) {
      if (e.code === 'KeyR') go(index)
      if (e.code === 'KeyH') ui.classList.toggle('hidden')
      if (e.code === 'Escape') ui.classList.remove('hidden')
      if (/^Digit[1-4]$/.test(e.code)) go(Number(e.code.at(-1)) - 1)
    }
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', cancel)
  window.addEventListener('resize', fieldOfView)
  world.addEventListener(
    'wheel',
    (e) => {
      magnify(Math.exp(clamp(-e.deltaY * 0.001, -0.15, 0.15)))
      e.preventDefault()
    },
    { passive: false },
  )
  world.oncontextmenu = (e) => e.preventDefault()
  world.onpointerdown = (e) => {
    const { pointerId: id, clientX: x, clientY: y } = e
    world.setPointerCapture(id)
    points.set(id, new Vector2(x, y))
    if (e.pointerType === 'touch' && x < innerWidth * 0.42 && joyId === undefined && dragId === undefined) {
      joyId = id
      origin.set(x, y)
      joystick.hidden = false
      joystick.style.left = x + 'px'
      joystick.style.top = y + 'px'
      joystick.firstElementChild.style.transform = ''
    } else if (dragId === undefined) {
      dragId = id
      dragX = x
      dragY = y
      rightClick = e.button === 2
    }
  }
  const distance = () => {
    const [a, b] = points.values()
    return Math.max(12, a.distanceTo(b))
  }
  world.onpointermove = (e) => {
    const { pointerId: id, clientX: x, clientY: y } = e
    if (!points.has(id)) return
    const pinch = points.size === 2 && joyId === undefined
    const before = pinch ? distance() : 0
    points.get(id).set(x, y)
    if (pinch) magnify(distance() / before)
    if (id === joyId) {
      stick.set(x, y).sub(origin).divideScalar(39).clampLength(0, 1)
      joystick.firstElementChild.style.transform = 'translate(' + stick.x * 39 + 'px,' + stick.y * 39 + 'px)'
    }
    if (id === dragId) {
      if (!pinch) {
        const k = (e.pointerType === 'touch' ? 0.0048 : 0.0034) / zoom
        yaw -= (x - dragX) * k
        pitch -= (y - dragY) * k
      }
      dragX = x
      dragY = y
    }
  }
  world.onlostpointercapture =
    world.onpointercancel =
    world.onpointerup =
      (e) => {
        const id = e.pointerId
        points.delete(id)
        if (id === joyId) {
          stick.set(0, 0)
          joystick.hidden = true
          joyId = undefined
        }
        if (id === dragId) {
          dragId = undefined
          rightClick = false
        }
      }
  // Preserve short taps that start and end between two rendered frames.
  const pressed = (code) => keys.has(code) || pending.has(code)
  const axis = (a, b) => Number(pressed(a)) - Number(pressed(b))
  const motion = new Vector2()
  input.update = (dt) => {
    yaw += (axis('ArrowLeft', 'ArrowRight') * dt * 1.35) / zoom
    pitch = clamp(pitch + (axis('ArrowUp', 'ArrowDown') * dt) / zoom, -1.23, 1.35)
    if (pressed('Equal') || pressed('Minus')) magnify(Math.exp(axis('Equal', 'Minus') * dt))
    const speed = pressed('ShiftLeft') || pressed('ShiftRight') ? 8.2 : 3.85
    motion
      .set(axis('KeyD', 'KeyA') + stick.x, axis('KeyS', 'KeyW') + stick.y - Number(rightClick))
      .clampLength(0, 1)
      .rotateAround({ x: 0, y: 0 }, -yaw)
      .multiplyScalar(speed)
    pending.clear()
    velocity.lerp(motion, 1 - Math.exp(-dt * 13))
    if (velocity.lengthSq() < 0.001) velocity.set(0, 0)
    const dist = velocity.length() * dt,
      steps = Math.ceil(dist / 0.12)
    for (let i = 0; i < steps; i++) {
      const x = pos.x + (velocity.x * dt) / steps,
        z = pos.z + (velocity.y * dt) / steps
      if (canWalk(x, pos.z)) pos.x = x
      if (canWalk(pos.x, z)) pos.z = z
    }
    step += dist * 2.9
    pos.y = 2.18 + Math.sin(step) * Math.min(0.032, velocity.length() * 0.008)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    byId('dial').setAttribute('transform', 'rotate(' + (-90 + (yaw * 180) / Math.PI) + ')')
  }
  return input
}
