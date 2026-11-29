// The grain the house is drawn in: as in the supplied reference, a fine stipple of tall narrow marks. Every pixel of the
// picture is drawn as two across and two down, but not as a square: its fine columns slip up and down by themselves, so
// edges are broken into narrow upright strokes. The marks laid over it are one fine pixel wide and two or three high,
// each column starting on a row of its own, a step lighter or darker here and there. What grows (grass, leaves, flowers)
// is the most grained and ragged, as blades are; floors and rugs are stippled; things are touched more lightly; walls,
// corridors and the dark outside lie nearly flat. The colours stay what they are on the whole.

export const GRAIN_SCALE = 2
export const MATERIAL = Object.freeze({ flat: 0, grass: 1, floor: 2, rug: 3, thing: 4, leaf: 5 })

// for each material: how far a mark strays (strength), how high it is (tall), what share of the marks go darker and what
// share lighter, how often a single bright or dark speck falls, and what share of the edges slip up or down (ragged)
export const LOOKS = Object.freeze([
  { strength: 0.055, tall: 2, share: 0.045, speck: 0.002, ragged: 0.05 },
  { strength: 0.13, tall: 3, share: 0.28, speck: 0.012, ragged: 0.34 },
  { strength: 0.08, tall: 3, share: 0.22, speck: 0.006, ragged: 0.18 },
  { strength: 0.06, tall: 2, share: 0.17, speck: 0.003, ragged: 0.13 },
  { strength: 0.055, tall: 3, share: 0.11, speck: 0.001, ragged: 0.12 },
  { strength: 0.12, tall: 3, share: 0.24, speck: 0.012, ragged: 0.34 },
])

// a number from 0 to 1 that is always the same for the same place
export const chance = (x, y, seed = 0) => {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed + 1, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// how many steps lighter or darker the fine pixel at u, v is
export function toneAt(u, v, material) {
  const { tall, share, speck } = LOOKS[material]
  const mark = Math.floor((v + Math.floor(chance(u, 0, 3) * tall)) / tall)
  const n = chance(u, mark, 4)
  const step = n < share ? -1 : n > 1 - share ? 1 : 0
  const s = chance(u, v, 5)
  return step + (s < speck ? -1.6 : s > 1 - speck ? 1.5 : 0)
}

// a colour so many steps lighter or darker (the lighter marks a touch yellower, the darker bluer, as in the reference)
export function toned([red, green, blue], step, material) {
  if (!step) return [red, green, blue]
  const more = step * LOOKS[material].strength
  return [red * (1 + more * 1.06) + more * 34, green * (1 + more) + more * 34, blue * (1 + more * 0.82) + more * 28].map((value) =>
    Math.max(0, Math.min(255, Math.round(value)))
  )
}

// which pixel of the picture the fine pixel at u, v shows: its own, or one slipped a fine pixel up or down (where blades
// or leaves are, now and then aside too), as often as what lies there or what it slips to is ragged
export function sourceAt(u, v, width, height, materialAt) {
  const within = (value, limit) => Math.min(limit - 1, Math.max(0, Math.floor(value / GRAIN_SCALE)))
  const own = [within(u, width), within(v, height)]
  const n = chance(u, Math.floor(v / 4), 1)
  const aside = chance(Math.floor(u / 3), v, 2)
  const slipped = [aside < 0.09 ? within(u - 1, width) : own[0], within(n < 0.5 ? v - 1 : v + 1, height)]
  const here = materialAt(...own)
  const there = materialAt(...slipped)
  // the edge of a thing against a floor slips only as little as the thing's own, so it keeps its shape
  const held = [here, there].includes(MATERIAL.thing) && ![here, there].includes(MATERIAL.leaf)
  const ragged = held ? LOOKS[MATERIAL.thing].ragged : Math.max(LOOKS[here].ragged, LOOKS[there].ragged)
  if (Math.min(n, 1 - n) < ragged) return slipped
  // sideways only where things grow
  const grows = [here, there].some((material) => material === MATERIAL.grass || material === MATERIAL.leaf)
  return grows && aside < 0.09 ? [slipped[0], own[1]] : own
}
