// Evens out the shadows of the furnished picture of the house (used by generate-house-map.mjs on the picture it shows).
// As supplied, the things in it stand on shadows of very different strengths and shapes: flat hard slabs under the
// cushions and benches, near-black blobs under the mushrooms, blotchy patches under the chairs. Here each shadow is taken
// off its floor and laid again in one way: the same depth everywhere (the floor's own colour, SHADE darker at most), with
// small blotches gone, fading outwards in a few flat steps, so it stays pixel art. Only the places listed in PLACES are
// touched, and in them only pixels that are floor or shadow: the things themselves and their outlines are left alone.

export const SHADE = 0.42 // how much darker than its floor the middle of every shadow is
export const STEPS = 5 // flat steps from the middle of a shadow out to the bare floor
const SIGMA = 1.7 // how far a shadow fades (picture pixels)

// A floor a shadow lies on: its colour; how dark a pixel of its own colour may be to count as shadow (a share of the
// floor's brightness: darker than that it is an outline of the thing); `grain` for a floor with a texture of its own.
const FLOORS = {
  corridor: { colour: [43, 45, 41], dark: 0.4, light: 0.94, near: 7 },
  green: { colour: [58, 72, 59], dark: 0.4, light: 0.93, near: 4 },
  brown: { colour: [105, 74, 41], dark: 0.4, light: 0.92, near: 10 },
  grass: { colour: null, dark: 0.3, light: 0.74, near: 0.16, grain: true },
  olive: { colour: null, dark: 0.45, light: 0.88, near: 0.1, grain: true },
  maroon: { colour: null, dark: 0.35, light: 0.8, near: 0.2, grain: true },
  cream: { colour: null, dark: 0.45, light: 0.88, near: 0.12, grain: true },
  // under the mushrooms and plant pots, whose shadows are nearly black: there is no dark outline to spare on the floor
  corridorBlob: { colour: [43, 45, 41], dark: 0.08, light: 0.94, near: 7 },
  greenBlob: { colour: [58, 72, 59], dark: 0.08, light: 0.93, near: 7 },
  oliveBlob: { colour: null, dark: 0.1, light: 0.88, near: 0.14, grain: true },
  maroonBlob: { colour: null, dark: 0.1, light: 0.8, near: 0.3, grain: true },
}

// Things of nearly the floor's own colour, which are not to be taken for shadow: the screen room's two desks and chairs.
export const KEEP = [
  [[35, 69], [59, 69], [64, 105], [52, 114], [44, 115], [35, 106]],
  [[139, 69], [168, 70], [167, 106], [157, 115], [150, 114], [139, 105]],
  [[71, 87], [95, 87], [95, 108], [71, 108]],
  [[106, 87], [130, 87], [130, 108], [106, 108]],
  [[80, 108], [86, 108], [86, 114], [80, 114]],
  [[116, 108], [122, 108], [122, 114], [116, 114]],
]

const inside = (x, y, polygon) => {
  let hit = false
  for (let a = 0, b = polygon.length - 1; a < polygon.length; b = a, a += 1) {
    const [ax, ay] = polygon[a]
    const [bx, by] = polygon[b]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

// Where shadows lie, in the picture's own pixels (1024 x 800): [floor, left, top, right, bottom].
export const PLACES = [
  // the screen room: the two chairs, the feet of the two desks, the mushrooms
  ['green', 66, 98, 102, 124],
  ['green', 106, 98, 142, 124],
  ['green', 30, 104, 62, 142],
  ['green', 142, 104, 176, 142],
  ['greenBlob', 28, 146, 82, 186],
  // the small room with the round table: the plant, the little stand, beside the chairs
  ['brown', 188, 72, 222, 100],
  ['brown', 258, 76, 285, 102],
  ['brown', 183, 100, 200, 126],
  ['brown', 270, 100, 285, 126],
  // the drawing room: sofa, table, chair, mushroom, plant
  ['green', 414, 186, 462, 262],
  ['green', 448, 190, 490, 280],
  ['greenBlob', 414, 278, 446, 303],
  ['greenBlob', 505, 270, 552, 302],
  // the bedroom: desk and chair, the basket, the foot of the bed, the mushroom
  ['corridor', 845, 82, 950, 122],
  ['corridor', 940, 128, 995, 156],
  ['corridorBlob', 958, 166, 994, 196],
  // the figure by the upper left stair, the mushrooms by the right stair and in the corridors
  ['corridorBlob', 414, 116, 446, 142],
  ['corridorBlob', 686, 324, 726, 354],
  ['corridorBlob', 690, 604, 722, 642],
  ['corridorBlob', 202, 716, 240, 752],
  ['corridorBlob', 688, 726, 718, 752],
  // the front door: the two cushions and the two lamps
  ['corridor', 400, 692, 456, 734],
  ['corridor', 452, 700, 478, 732],
  ['corridor', 522, 700, 548, 732],
  ['corridor', 554, 692, 610, 734],
  // the red bench and the plant in its pot
  ['corridor', 730, 702, 862, 744],
  ['corridorBlob', 850, 694, 882, 722],
  // the clock room (grass), the sitting rooms
  ['grass', 776, 223, 962, 312],
  ['olive', 840, 322, 958, 401],
  ['oliveBlob', 958, 366, 992, 401],
  ['maroonBlob', 842, 474, 876, 502],
  ['maroon', 884, 486, 992, 503],
  ['cream', 884, 432, 966, 484],
]

const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

// the commonest bright enough colour of a place with a grain: its floor
function floorOf(data, width, [left, top, right, bottom]) {
  const bins = new Map()
  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const i = (y * width + x) * 4
      const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)
      if (!bins.has(key)) bins.set(key, [])
      bins.get(key).push(i)
    }
  }
  const top3 = [...bins.values()].sort((a, b) => b.length - a.length).slice(0, 3).flat()
  return [0, 1, 2].map((channel) => median(top3.map((i) => data[i + channel])))
}

const morph = (mask, w, h, grow) => {
  const out = new Uint8Array(mask.length)
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      let value = grow ? 0 : 1
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = Math.min(w - 1, Math.max(0, x + dx))
        const ny = Math.min(h - 1, Math.max(0, y + dy))
        if (grow) value |= mask[ny * w + nx]
        else value &= mask[ny * w + nx]
      }
      out[y * w + x] = value
    }
  }
  return out
}

// parts of fewer than `least` pixels are blotches, not shadows
const dropSmall = (mask, w, h, least) => {
  const done = new Uint8Array(mask.length)
  const out = new Uint8Array(mask.length)
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || done[start]) continue
    const part = [start]
    done[start] = 1
    for (let head = 0; head < part.length; head += 1) {
      const x = part[head] % w
      const y = (part[head] - x) / w
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const nx = x + dx
        const ny = y + dy
        const n = ny * w + nx
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && mask[n] && !done[n]) {
          done[n] = 1
          part.push(n)
        }
      }
    }
    if (part.length >= least) part.forEach((i) => (out[i] = 1))
  }
  return out
}

const blur = (mask, w, h, sigma) => {
  const radius = Math.ceil(sigma * 2.5)
  const kernel = []
  for (let k = -radius; k <= radius; k += 1) kernel.push(Math.exp(-(k * k) / (2 * sigma * sigma)))
  const total = kernel.reduce((a, b) => a + b, 0)
  const pass = (source, horizontal) => {
    const out = new Float32Array(source.length)
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        let sum = 0
        for (let k = -radius; k <= radius; k += 1) {
          const nx = horizontal ? Math.min(w - 1, Math.max(0, x + k)) : x
          const ny = horizontal ? y : Math.min(h - 1, Math.max(0, y + k))
          sum += source[ny * w + nx] * kernel[k + radius]
        }
        out[y * w + x] = sum / total
      }
    }
    return out
  }
  return pass(pass(Float32Array.from(mask), true), false)
}

// `rgba`: the picture's pixels, 4 a pixel. Gives back new pixels; the ones passed in are not changed. `paint` gives the
// colour a floor or a thing at (x, y) is shown in (the palette); the shadows are laid over the painted floor, so they keep
// their steps.
export function tidyShadows(rgba, width, height, paint = (colour) => colour) {
  const out = Buffer.from(rgba)
  for (let i = 0; i < out.length; i += 4) {
    const painted = paint([rgba[i], rgba[i + 1], rgba[i + 2]], (i / 4) % width, Math.floor(i / 4 / width))
    out[i] = painted[0]
    out[i + 1] = painted[1]
    out[i + 2] = painted[2]
  }
  // every place is read from the picture as it came, so places that overlap do not shade each other twice
  const shadeAt = new Float32Array(width * height)
  const baseAt = new Map()
  for (const [name, left, top, right, bottom] of PLACES) {
    const floor = FLOORS[name]
    const colour = floor.colour ?? floorOf(rgba, width, [left, top, right, bottom])
    const light = lumOf(...colour)
    const w = right - left
    const h = bottom - top
    const shadow = new Uint8Array(w * h)
    const bare = new Uint8Array(w * h)
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = ((top + y) * width + left + x) * 4
        const p = [rgba[i], rgba[i + 1], rgba[i + 2]]
        const share = lumOf(...p) / light
        // how far the pixel's colour is from the floor's own colour at that brightness
        const off = floor.grain
          ? Math.hypot(...p.map((v, c) => v / Math.max(1, lumOf(...p)) - colour[c] / light))
          : Math.max(...p.map((v, c) => Math.abs(v - colour[c] * share)))
        const same = off <= floor.near
        if (same && share >= floor.dark && share < floor.light) shadow[y * w + x] = 1
        else if (same && share >= floor.light && share <= (floor.grain ? 1.45 : 1.08)) bare[y * w + x] = 1
      }
    }
    // thin lines (outlines) go, small blotches go, and what is left is closed into whole shapes
    const solid = dropSmall(morph(morph(shadow, w, h, false), w, h, true), w, h, floor.grain ? 14 : 7)
    const whole = morph(morph(solid, w, h, true), w, h, false)
    const soft = blur(morph(whole, w, h, true), w, h, SIGMA)
    // the bare floor of the place, to lay in where a shadow (or a blotch) was
    const bareList = []
    for (let k = 0; k < w * h; k += 1) if (bare[k]) bareList.push(k)
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const k = y * w + x
        if (!shadow[k] && !bare[k]) continue // a thing, or its outline: left as it is
        const at = (top + y) * width + left + x
        if (KEEP.some((polygon) => inside(left + x + 0.5, top + y + 0.5, polygon))) continue
        let base = colour
        if (floor.grain) {
          if (bare[k]) base = [rgba[at * 4], rgba[at * 4 + 1], rgba[at * 4 + 2]]
          else if (bareList.length) {
            // the nearest bare floor pixel's grain, taken from a little way round
            let best = null
            for (let r = 2; r <= 24 && best === null; r += 1) {
              for (let t = 0; t < 8 && best === null; t += 1) {
                const angle = ((t * 3 + x * 5 + y * 7) % 8) * (Math.PI / 4)
                const nx = Math.round(x + Math.cos(angle) * r)
                const ny = Math.round(y + Math.sin(angle) * r)
                if (nx >= 0 && ny >= 0 && nx < w && ny < h && bare[ny * w + nx]) best = ((top + ny) * width + left + nx) * 4
              }
            }
            if (best !== null) base = [rgba[best], rgba[best + 1], rgba[best + 2]]
          }
        }
        const step = Math.round(Math.min(1, soft[k] * 1.3) * (STEPS - 1)) / (STEPS - 1)
        if (!baseAt.has(at) || step > shadeAt[at]) {
          baseAt.set(at, base)
          shadeAt[at] = step
        }
      }
    }
  }
  for (const [at, base] of baseAt) {
    const keep = 1 - SHADE * shadeAt[at]
    const painted = paint(base, at % width, Math.floor(at / width))
    for (let c = 0; c < 3; c += 1) out[at * 4 + c] = Math.round(painted[c] * keep)
  }
  return out
}
