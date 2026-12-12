// North is inland. Dimensions throughout the scene are in metres.
export const avenue = -41
export const lanes = [-80, -25, 45, 80]
export const coast = (z) => 1.65 * (Math.cos((z - 14) / 13) - 0.66)
export const nearLane = (z, width) => lanes.some((v) => Math.abs(z - v) < width)
export const spots = [
  { title: '濱海步道', id: 'shore', x: 0, z: 25, yaw: 0.045, pitch: 0.065 },
  { title: '花石樓', id: 'huashi', x: -0.5, z: -28, yaw: 0.63, pitch: 0.18 },
  { title: '公主樓', id: 'princess', x: -39, z: 22, yaw: 0.8, pitch: 0.185 },
  { title: '銀杏大道', id: 'avenue', x: avenue, z: -12, yaw: Math.PI, pitch: 0.11 },
]

const obstacles = []
export function obstacle(x, z, w, d) {
  obstacles.push({ x, z, rx: w / 2 + 0.24, rz: d / 2 + 0.24 })
}
export function canWalk(x, z) {
  if (Math.abs(z) > 85) return false
  const side = x - coast(z)
  const onPath =
    (side > -3.1 && side < 3.04) ||
    Math.abs(x - avenue) < 3.15 ||
    (x >= avenue && side < 0 && nearLane(z, 2.88))
  return onPath && !obstacles.some((b) => Math.abs(x - b.x) < b.rx && Math.abs(z - b.z) < b.rz)
}
