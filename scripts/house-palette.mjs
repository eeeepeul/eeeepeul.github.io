// Paints the picture of the house in the colours of the supplied reference (a mid-1990s city-building game; used by
// generate-house-map.mjs on the picture it shows). Not the nearest colour to each one: every floor and wall is given a
// colour of the reference outright, and every thing is repainted with one of five short runs of its colours, dark to
// light, so that all that is green is the same green, all that is wooden or red the same rust, and so on.

// The reference's colours, by run, from dark to light.
export const RUNS = {
  // roads, metal, stone
  grey: ['#031402', '#142313', '#2b2d2b', '#4b533c', '#737a73', '#8c937b', '#bbcbac', '#ebfcdc'],
  // the ground and what grows on it
  green: ['#031402', '#142313', '#2c443b', '#43543b', '#53654b', '#63745a', '#9cab7c', '#cbdbbc'],
  // sand, paper, wood in the light, and the lamps
  khaki: ['#231401', '#434324', '#737444', '#9b9c64', '#b3b37b', '#dce4a3', '#f3f3bb', '#fdfeed'],
  // the roofs: wood, brick, and whatever was red, orange or pink
  rust: ['#231401', '#3b2414', '#543314', '#6a3423', '#8c2c14', '#9b6a44', '#b3b37b', '#f3f3bb'],
  // water and the blue roofs: whatever was blue, teal or violet
  teal: ['#031423', '#043c4b', '#143b4a', '#345353', '#547473', '#93b4a2', '#cbdbbc', '#ebfcdc'],
}
export const LAMP = '#f4fc94'

export const PALETTE = [...new Set([...Object.values(RUNS).flat(), LAMP])]

// Flat colours of the supplied picture that are given a colour outright (within 3 of it, or the third value).
export const NAMED = [
  [[38, 39, 39], '#142313'], // the dark outside
  [[43, 45, 41], '#2b2d2b'], // the corridors and bare rooms: the road
  [[58, 72, 59], '#43543b'], // the green rooms: dark ground
  [[105, 74, 41], '#737444', 13], // the brown rooms: sand
  [[120, 93, 58], '#737444', 5], // the lighter rim along their edges
  [[238, 239, 188], '#dce4a3'], // the walls
  [[177, 179, 114], '#9b9c64'], // the walls' faces
  [[120, 120, 83], '#737444'], // their shade
]

import { isRedFloor } from './house-reds.mjs'

// Floors of single rooms, [left, top, right, bottom] in the picture's pixels: what is near `floor` there is painted with
// the first colour, its darker and lighter grain with the others.
export const ROOMS = [
  // the clock room's grass
  { box: [776, 223, 962, 312], floor: [82, 96, 50], near: 0.085, to: ['#43543b', '#53654b', '#63745a'] },
  // the sitting room with the pink rug
  { box: [840, 318, 992, 401], floor: [120, 120, 83], near: 0.05, to: ['#43543b', '#53654b', '#63745a'] },
  // the sitting room with the red floor: only what is truly that floor (its furniture is red and brown too)
  { box: [840, 410, 992, 503], floor: [112, 36, 28], near: 0.085, to: ['#2c443b', '#345353', '#345353'], only: isRedFloor },
]

const rgbOf = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
const linear = (value) => {
  const v = value / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}

// Oklab: lightness, and green-red and blue-yellow
const lab = ([red, green, blue]) => {
  const [r, g, b] = [linear(red), linear(green), linear(blue)]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

// Which run a colour belongs to: by its hue, how strong it is and how light.
export function runOf(colour) {
  const [light, a, b] = lab(colour)
  const strength = Math.hypot(a, b)
  // nearly colourless, or dark and only a little warm (stair edges, outlines): grey
  if (strength < 0.025 || (strength < 0.05 && light < 0.6 && a > -0.01)) return 'grey'
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  if (hue >= 160 && hue < 320) return 'teal'
  if (hue >= 115 && hue < 160) return 'green'
  // warm colours: the pale ones are sand and paper, the deep or strong ones rust
  if (hue >= 62 && hue < 115) {
    if (light > 0.62) return 'khaki'
    return hue >= 88 ? 'green' : 'rust'
  }
  return light > 0.82 ? 'khaki' : 'rust'
}

const RUN_LIGHT = Object.fromEntries(Object.entries(RUNS).map(([name, run]) => [name, run.map((hex) => lab(rgbOf(hex))[0])]))
const found = new Map()

const repaint = (colour) => {
  const key = (colour[0] << 16) | (colour[1] << 8) | colour[2]
  if (found.has(key)) return found.get(key)
  const named = NAMED.find(([from, , within = 3]) => from.every((value, c) => Math.abs(value - colour[c]) <= within))
  let out = named ? rgbOf(named[1]) : null
  if (!out) {
    const [light, a, b] = lab(colour)
    // the lamps' light stays a light
    if (light > 0.86 && b > 0.09) out = rgbOf(LAMP)
    else {
      const run = runOf(colour)
      const lights = RUN_LIGHT[run]
      let at = 0
      for (let i = 1; i < lights.length; i += 1) if (Math.abs(lights[i] - light) < Math.abs(lights[at] - light)) at = i
      // a strong red or orange is the red of the reference's roofs, not a tan of the same lightness
      const roof = run === 'rust' && Math.hypot(a, b) > 0.13 && light > 0.45 && light < 0.75
      out = rgbOf(roof ? '#8c2c14' : RUNS[run][at])
    }
  }
  found.set(key, out)
  return out
}

// The colour of a pixel that is the floor of a room with a floor of its own, or null. `wider` takes in more of the
// floor's grain.
export function roomFloorAt(colour, x, y, wider = 1) {
  for (const { box, floor, near, to, only } of ROOMS) {
    if (x < box[0] || x >= box[2] || y < box[1] || y >= box[3]) continue
    if (only) {
      if (!only(colour)) continue
      const light = lab(colour)[0] - lab(floor)[0]
      return rgbOf(to[light < -0.045 ? 0 : 1])
    }
    const own = lab(colour)
    const base = lab(floor)
    const reach = near * wider
    if (Math.hypot(own[1] - base[1], own[2] - base[2]) > reach / 2 || Math.abs(own[0] - base[0]) > reach) continue
    const shift = own[0] - base[0]
    return rgbOf(to[shift < -0.025 ? 0 : shift > 0.04 ? 2 : 1])
  }
  return null
}

// The colour a pixel of the supplied picture is shown in. Where it lies (x, y) matters for the rooms with a floor of
// their own.
export function inPalette(colour, x = -1, y = -1) {
  return roomFloorAt(colour, x, y) ?? repaint(colour)
}
