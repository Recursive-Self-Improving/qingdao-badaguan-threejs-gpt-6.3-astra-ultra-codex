// A statically enumerated asset URL lets Vite embed all textures for offline use.
export function imageUrl(id) {
  return new URL(`./images/${id}.jpg`, import.meta.url).href
}
