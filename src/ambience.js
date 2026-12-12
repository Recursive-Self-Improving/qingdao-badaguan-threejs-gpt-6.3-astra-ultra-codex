let sound
let inland = 0
const random = (low, high) => low + (high - low) * Math.random()

export function updateAmbience(x) {
  const distance = Math.min(1, Math.max(0, -x / 40))
  if (Math.abs(distance - inland) < 0.002) return
  inland = distance
  sound?.mix()
}

// Short, uneven upward and descending whistles. Each bird keeps its own
// pitch, phrasing and direction for the duration of a call.
function birdsong(context, output) {
  const rate = 24000
  const buffer = context.createBuffer(2, 1.6 * rate, rate)
  const left = buffer.getChannelData(0)
  const right = buffer.getChannelData(1)
  const side = random(0.15, 0.85)
  const root = random(1760, 2450)
  const count = Math.floor(random(2, 5))
  let start = 0
  for (let j = 0; j < count; j++) {
    const length = Math.floor(rate * random(0.08, 0.17))
    const rise = random(0.19, 0.45)
    const fall = random(0.19, 0.55)
    const pitch = root * random(0.91, 1.1)
    const level = random(0.009, 0.018)
    let phase = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      const vibrato = 0.012 * Math.sin((i / rate) * 218)
      const freq = pitch * (1 + rise * Math.sin(t * 2.3) - fall * t ** 3 + vibrato)
      phase += (Math.PI * 2 * freq) / rate
      const envelope = Math.sin(Math.PI * t) * (1 - 0.5 * t)
      const sample = level * envelope * (Math.sin(phase) + 0.07 * Math.sin(2 * phase))
      const k = start + i
      left[k] += sample * Math.sqrt(1 - side)
      right[k] += sample * Math.sqrt(side)
      left[k + 1012] += sample * 0.089
      right[k + 1251] += sample * 0.069
    }
    start += length + Math.floor(random(0.035, 0.153) * rate)
  }
  const bird = context.createBufferSource()
  bird.buffer = buffer
  bird.connect(output)
  bird.onended = () => bird.disconnect()
  bird.start()
}

function createSoundscape(context) {
  const master = context.createGain()
  const surf = context.createGain()
  const trees = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  surf.connect(master)
  trees.connect(master)

  // Independent stereo noise, shared by four overlapping bands. Slow
  // modulation at unrelated periods keeps the wind and breakers out of step.
  const noise = context.createBuffer(2, 24000 * 9, 24000)
  for (let channel = 0; channel < 2; channel++) {
    const data = noise.getChannelData(channel)
    for (let i = 0; i < data.length; i++) data[i] = random(-1, 1)
  }

  function band(output, low, high, level, period, depth) {
    const source = context.createBufferSource()
    source.buffer = noise
    source.loop = true
    source.playbackRate.value = random(0.89, 1.09)
    const floor = context.createBiquadFilter()
    floor.type = 'highpass'
    floor.frequency.value = low
    floor.Q.value = -3
    const ceiling = context.createBiquadFilter()
    ceiling.type = 'lowpass'
    ceiling.frequency.value = high
    ceiling.Q.value = -3
    const volume = context.createGain()
    volume.gain.value = level
    source.connect(floor).connect(ceiling).connect(volume).connect(output)
    for (const [multiple, weight] of [
      [1, 0.7],
      [2.41, 0.3],
    ]) {
      const swell = context.createOscillator()
      const amount = context.createGain()
      swell.frequency.value = multiple / period
      amount.gain.value = level * depth * weight
      swell.connect(amount).connect(volume.gain)
      swell.start()
    }
    source.start(0, random(0, noise.duration))
  }

  band(surf, 63, 580, 0.115, 6.7, 0.54)
  band(surf, 360, 4700, 0.036, 6.34, 0.84)
  band(trees, 110, 430, 0.081, 10.1, 0.52)
  band(trees, 1500, 6200, 0.012, 4.2, 0.75)

  let timer
  let active = false
  function sing() {
    birdsong(context, trees)
    timer = setTimeout(sing, random(6500, 14800))
  }

  function mix() {
    if (!active) return
    surf.gain.setTargetAtTime(1 - 0.88 * inland, context.currentTime, 0.35)
    trees.gain.setTargetAtTime(0.36 + 0.64 * inland, context.currentTime, 0.35)
  }

  async function toggle(enabled) {
    clearTimeout(timer)
    active = enabled
    if (enabled) {
      await context.resume()
      if (!active) return
      if (context.state !== 'running') throw new Error('Audio playback unavailable')
      mix()
      master.gain.setTargetAtTime(1, context.currentTime, 0.35)
      clearTimeout(timer)
      timer = setTimeout(sing, random(1700, 4200))
    } else {
      master.gain.setTargetAtTime(0, context.currentTime, 0.036)
      await new Promise((resolve) => setTimeout(resolve, 225))
      if (!active) await context.suspend()
    }
  }
  return { mix, toggle }
}

export async function setAmbience(enabled) {
  if (!sound && enabled) {
    const Audio = window.AudioContext || window.webkitAudioContext
    const context = new Audio({ latencyHint: 'playback' })
    try {
      sound = createSoundscape(context)
    } catch (error) {
      await context.close()
      throw error
    }
  }
  await sound?.toggle(enabled)
}
