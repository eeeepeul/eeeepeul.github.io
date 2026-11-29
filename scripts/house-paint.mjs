// Paints the supplied picture of the house (used by generate-house-map.mjs), cleanly:
// - the things keep every pixel of their own light and shade, and only their hues are drawn towards the colours of the
//   supplied reference (a mid-1990s city-building game) — smoothly, so nothing breaks into patches;
// - each floor and rug is one even colour of that reference (grass and tiles keep a little of their grain);
// - the shadows drawn in the picture are taken off the floors, and every thing casts one again, all the same: up and to
//   the right, the floor's own colour under SHADE of black.
import { ROOMS, offLine } from './house-floor.mjs'

export const SHADE = 0.3 // black over the floor's colour, in every shadow
export const CAST = { x: 1, y: -0.62 } // the way every shadow falls: for each pixel to the right, this much up
const REACH = 9 // how far a shadow reaches, in pixels to the right
const SMALL_REACH = 6 // under small things
const FOOT = 0.4 // a shadow starts at a thing's foot: only the part of its box below this share of its height casts it

// ---- the reference's colours: runs from dark to light ----
export const RUNS = {
  grey: ['#031402', '#142313', '#2b2d2b', '#4b533c', '#737a73', '#8c937b', '#bbcbac', '#ebfcdc'],
  green: ['#031402', '#142313', '#2c443b', '#43543b', '#53654b', '#63745a', '#9cab7c', '#cbdbbc'],
  khaki: ['#231401', '#434324', '#737444', '#9b9c64', '#b3b37b', '#dce4a3', '#f3f3bb', '#fdfeed'],
  rust: ['#231401', '#3b2414', '#543314', '#6a3423', '#8c2c14', '#9b6a44', '#b3b37b', '#f3f3bb'],
  teal: ['#031423', '#043c4b', '#143b4a', '#345353', '#547473', '#93b4a2', '#cbdbbc', '#ebfcdc'],
}
const OWN = 0.45 // how much of its own hue a thing keeps

// the walls, in their own even colours: [colour in the picture, within, shown]
const WALLS = [
  [[238, 239, 188], 15, '#dce4a3'],
  [[177, 179, 114], 12, '#9b9c64'],
]

// Things of nearly their floor's own colour, of which only pixels exactly of the bare floor are taken for floor: the dark
// desks, chairs and instruments on dark floors, and the cream sofa and cushion.
export const KEEP = [
  [[35, 69], [59, 69], [64, 105], [52, 114], [44, 115], [35, 106]],
  [[139, 69], [168, 70], [167, 106], [157, 115], [150, 114], [139, 105]],
  [[71, 87], [95, 87], [95, 119], [71, 119]],
  [[106, 87], [130, 87], [130, 119], [106, 119]],
  [964, 439, 987, 477],
  [897, 423, 915, 437],
  // the shelves along the bedroom's slanted wall
  [[803, 116], [828, 100], [840, 102], [841, 114], [817, 141], [804, 131]],
  [[771, 175], [797, 129], [811, 131], [811, 141], [790, 187], [771, 187]],
  // the music room: speakers and desk, drums, microphone, guitar, amplifier, keyboard
  [236, 529, 276, 568], [291, 522, 347, 567], [273, 555, 303, 594], [212, 567, 233, 623], [226, 572, 250, 607],
  [335, 561, 358, 612],
]

const oval = (cx, cy, rx, ry) => Array.from({ length: 48 }, (_, i) => [cx + rx * Math.cos((i * Math.PI) / 24), cy + ry * Math.sin((i * Math.PI) / 24)])

// ---- the rugs that things stand on ----
// Drawn anew, so that no patch is left on them: all of `area` that is not one of the things `on` it is rug, in bands from
// its edge inwards ([how wide, colour]; the last colour fills the middle). `from` is its colour in the picture.
export const RUGS = [
  {
    name: 'bedroom',
    from: [149, 97, 47],
    area: [[797, 131], [864, 131], [864, 189], [797, 189]],
    bands: [[2, '#b3b37b'], [1, '#737444'], [0, '#9b9c64']],
    on: [
      // the shelf, the armchair, the little table with its cup
      [[797, 131], [821, 131], [812, 141], [800, 150], [799, 168], [797, 171]],
      [[800, 150], [811, 140], [815, 139], [820, 139], [823, 143], [828, 152], [829, 155], [835, 161], [839, 165], [839, 174], [837, 176], [823, 186], [820, 187], [817, 186], [804, 177], [800, 172], [798, 164], [798, 153]],
      [[840, 148], [846, 148], [846, 151], [850, 152], [853, 155], [853, 161], [850, 163], [850, 171], [846, 171], [846, 166], [841, 166], [840, 164], [835, 162], [834, 157], [835, 153], [838, 151]],
    ],
  },
  {
    name: 'music room',
    from: [222, 196, 156],
    area: [[251, 603], [256, 599], [319, 599], [324, 603], [324, 643], [319, 647], [256, 647], [251, 643]],
    bands: [[1.5, '#cbdbbc'], [1.5, '#b3b37b'], [1, '#9b9c64'], [0, '#b3b37b']],
    on: [
      // the keyboard on its legs, and the stool
      [[267, 611], [268, 609], [308, 609], [309, 611], [309, 623], [304, 623], [304, 637], [301, 637], [301, 623], [275, 623], [275, 637], [272, 637], [272, 623], [267, 622]],
      [[279, 628], [297, 628], [297, 645], [294, 645], [294, 638], [283, 638], [283, 645], [280, 645], [280, 638], [279, 637]],
    ],
  },
  {
    name: 'bath mat',
    from: [233, 197, 150],
    area: [[705, 481], [743, 481], [746, 484], [746, 500], [743, 503], [705, 503], [702, 500], [702, 484]],
    bands: [[1.5, '#737444'], [1.5, '#cbdbbc'], [0, '#b3b37b']],
    on: [],
  },
  {
    name: 'round rug',
    from: [192, 123, 111],
    area: oval(922.8, 369.8, 35.8, 23.8),
    bands: [[2, '#737444'], [0, '#9b9c64']],
    on: [
      // the round cushion and the slippers
      oval(928.6, 363.8, 12.4, 9.4),
      [[906, 372], [910, 369], [914, 369], [916, 371], [921, 371], [924, 374], [923, 379], [919, 381], [913, 379], [906, 377]],
    ],
  },
]

// the dark outside of the house, darker and greener than the corridors, so the house stands out of it
export const OUTSIDE = { from: [37, 39, 38], shown: '#172019' }

// ---- the floors and the other rugs, rugs first ----
// [area, colour in the picture, shown, grain, near, shaded]: an area is [left, top, right, bottom] or the corners of a shape;
// grain is how much of the picture's own grain the floor keeps (0: one even colour); near is how far from the floor's own
// hue a pixel may be and still be floor (11 for a flat floor, a share of its brightness for a grained one).
export const FLOORS = [
  // rugs
  [[884, 432, 975, 486], [223, 200, 162], '#dce4a3', 0],
  [[270, 405, 362, 473], [239, 186, 131], '#b3b37b', 0],
  [[573, 563, 684, 603], [203, 179, 135], '#b3b37b', 0],
  [[884, 546, 962, 588], [159, 130, 101], '#9b9c64', 0],
  [[[191, 104], [195, 92], [207, 85], [222, 81], [236, 80], [252, 82], [266, 87], [276, 95], [279, 105], [275, 115], [262, 122], [246, 126], [228, 126], [210, 123], [197, 115]], [57, 73, 59], '#2c443b', 0, 20],
  // the bathroom: its tiled floor and wall keep their tiles
  [[664, 434, 782, 507], [234, 173, 166], '#9b9c64', 0.35, 0.07],
  // (the bathroom's wall takes no shadow)
  [[664, 394, 782, 434], [132, 183, 156], '#93b4a2', 0.35, 0.09, false],
  // rooms
  [[182, 58, 286, 141], [105, 74, 41], '#737444', 0],
  [[288, 62, 416, 142], [61, 61, 61], '#4b533c', 0],
  [[199, 392, 434, 488], [95, 58, 28], '#737444', 0],
  [[202, 526, 358, 658], [58, 72, 60], '#43543b', 0],
  [[394, 505, 689, 630], [104, 72, 40], '#737444', 0],
  [[859, 504, 885, 588], [147, 86, 29], '#737444', 0],
  [[776, 220, 962, 312], [84, 96, 49], '#53654b', 0.3],
  [[[463, 362], [804, 362], [804, 533], [690, 533], [690, 512], [662, 512], [662, 504], [565, 504], [565, 535], [540, 535], [540, 504], [463, 504]], [74, 104, 37], '#53654b', 0.25],
  [[[841, 320], [962, 320], [962, 222], [990, 222], [990, 399], [841, 399]], [120, 119, 83], '#53654b', 0],
  [[841, 408, 991, 503], [112, 38, 29], '#345353', 0],
  [[28, 60, 179, 189], [58, 72, 60], '#43543b', 0],
  [[[415, 180], [490, 180], [572, 285], [556, 303], [492, 303], [492, 314], [472, 314], [472, 303], [415, 303]], [58, 72, 60], '#43543b', 0],
  // the corridors and the bare rooms
  [[0, 0, 1024, 800], [43, 45, 42], '#2b2d2b', 0],
]

// ---- the things that cast shadows: [left, top, right, bottom] ----
const OLDER = [
  [34, 66, 62, 114], [140, 66, 170, 114], [72, 87, 95, 118], [107, 87, 130, 118], [35, 153, 52, 171], [52, 151, 66, 165],
  [60, 164, 70, 176], [420, 120, 436, 140], [690, 328, 708, 351], [710, 336, 719, 351], [695, 609, 716, 636],
  [208, 721, 232, 747], [694, 731, 713, 751], [405, 697, 440, 735], [560, 697, 599, 735], [457, 707, 476, 736],
  [526, 707, 545, 736], [737, 707, 839, 741], [854, 680, 878, 715], [851, 66, 921, 101], [874, 88, 899, 111],
  [923, 72, 939, 95], [948, 60, 992, 148], [966, 168, 988, 192], [800, 148, 840, 186], [835, 150, 853, 171],
]
// the newer and furnished rooms' things are the ones the matches walk round (the pool is water, not a thing on its floor;
// the indoor garden's stairs and bathroom are part of the house)
const NOT_THINGS = [[569, 355, 689, 379], [659, 391, 785, 511]]
export const OBJECTS = [
  ...OLDER,
  ...ROOMS.filter(({ name }) => name !== 'pool')
    .flatMap(({ furniture }) => furniture)
    .filter((box) => !NOT_THINGS.some((not) => not.every((value, i) => value === box[i]))),
]

// Floors whose hue changes altogether (red to teal, pink and wood to khaki): the soft pixels at a thing's edge, part
// floor, take the new hue with them, so no ring of the old colour is left round the things.
// [the floor's colour in the picture, how many pixels from the floor, how near its hue]
export const FRINGED = [
  [[112, 38, 29], 2, 22],
  [[234, 173, 166], 2, 22],
  [[95, 58, 28], 1, 14],
  [[105, 74, 41], 1, 14],
  [[104, 72, 40], 1, 14],
]
// Round some mushrooms the picture's soft edge is the floor's colour, and wider: [box, the floor's colour, is it floor?]
const MUSHROOM_RIMS = [
  [[754, 482, 777, 505], [234, 173, 166], (r, g) => r > g + 8],
  [[842, 480, 862, 501], [112, 38, 29], (r, g) => r > 40 && r > g * 1.6],
  [[961, 371, 992, 398], [120, 119, 83], (r, g, b) => g - b > 12 && Math.abs(r - g) < 14 && g > 70 && g < 150],
]

const rgbOf = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
const linear = (value) => {
  const v = value / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
const gamma = (value) => {
  const v = Math.min(1, Math.max(0, value))
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
}
// Oklab: lightness, green-red and blue-yellow
export const lab = ([red, green, blue]) => {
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
const unlab = ([light, a, b]) => {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gamma(-0.0041960863 * l - 0.7034186144 * m + 1.707614701 * s),
  ]
}

const STOPS = Object.fromEntries(Object.entries(RUNS).map(([name, run]) => [name, run.map((hex) => lab(rgbOf(hex))).sort((p, q) => p[0] - q[0])]))
// the hue of a run at a lightness: between its two colours either side of it
const hueOf = (run, light) => {
  const stops = STOPS[run]
  let i = 0
  while (i < stops.length - 2 && stops[i + 1][0] < light) i += 1
  const [low, high] = [stops[i], stops[i + 1]]
  const t = Math.min(1, Math.max(0, (light - low[0]) / (high[0] - low[0] || 1)))
  return [low[1] + (high[1] - low[1]) * t, low[2] + (high[2] - low[2]) * t]
}
const step = (from, to, value) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
const turn = (a, b) => Math.abs(((a - b + 540) % 360) - 180)

// How much each run takes part in a colour, by its hue, strength and lightness. It changes smoothly, so no edge of colour
// appears where there was none.
export function runWeights(colour) {
  const [light, a, b] = lab(colour)
  const strength = Math.hypot(a, b)
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
  const grey = 1 - step(0.015, 0.05, strength)
  const near = (centre) => Math.exp(-((turn(hue, centre) / 34) ** 2)) + 1e-6
  const warm = near(48)
  const green = near(128)
  const teal = near(230)
  const sum = warm + green + teal
  const pale = step(0.56, 0.8, light)
  return {
    grey,
    rust: ((1 - grey) * warm * (1 - pale)) / sum,
    khaki: ((1 - grey) * warm * pale) / sum,
    green: ((1 - grey) * green) / sum,
    teal: ((1 - grey) * teal) / sum,
  }
}

const graded = new Map()
const wallOf = (colour) => WALLS.find(([from, within]) => from.every((value, c) => Math.abs(value - colour[c]) <= within))
const isWall = (colour) => Boolean(wallOf(colour))

// A thing's pixel: its own lightness, its hue drawn towards the reference's.
export function grade(colour) {
  const key = (colour[0] << 16) | (colour[1] << 8) | colour[2]
  if (graded.has(key)) return graded.get(key)
  const wall = wallOf(colour)
  let out = wall ? rgbOf(wall[2]) : null
  if (!out) {
    const own = lab(colour)
    const weights = runWeights(colour)
    let a = 0
    let b = 0
    for (const [run, weight] of Object.entries(weights)) {
      const [ra, rb] = hueOf(run, own[0])
      a += ra * weight
      b += rb * weight
    }
    out = unlab([own[0], a + (own[1] - a) * OWN, b + (own[2] - b) * OWN])
  }
  graded.set(key, out)
  return out
}

const inShape = (x, y, shape) => {
  if (!Array.isArray(shape[0])) return x >= shape[0] && x < shape[2] && y >= shape[1] && y < shape[3]
  let hit = false
  for (let a = 0, b = shape.length - 1; a < shape.length; b = a, a += 1) {
    const [ax, ay] = shape[a]
    const [bx, by] = shape[b]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}
const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b

// Which pixels are floor (or rug), and which of the floors: the floor's own colour, bare or in a drawn shadow, reached
// from the bare floor outside the things' boxes (a thing's dark outline keeps it out of the floor).
export function floorsOf(rgba, width, height) {
  const which = new Int16Array(width * height).fill(-1)
  const inThing = new Uint8Array(width * height)
  OBJECTS.forEach(([left, top, right, bottom]) => {
    for (let y = Math.max(0, top); y < Math.min(height, bottom); y += 1) {
      for (let x = Math.max(0, left); x < Math.min(width, right); x += 1) inThing[y * width + x] = 1
    }
  })
  // the rugs drawn anew come first: nothing of theirs is taken for floor, whatever its colour
  const onRug = rugsOf(width, height)
  FLOORS.forEach(([area, colour, , grain, near = grain ? 0.2 : 11], index) => {
    const light = lumOf(...colour)
    const xs = Array.isArray(area[0]) ? area.map((p) => p[0]) : [area[0], area[2]]
    const ys = Array.isArray(area[0]) ? area.map((p) => p[1]) : [area[1], area[3]]
    const like = new Map()
    const seeds = []
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 1) {
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) {
        const at = y * width + x
        if (which[at] >= 0 || onRug[at] || !inShape(x + 0.5, y + 0.5, area)) continue
        const p = [rgba[at * 4], rgba[at * 4 + 1], rgba[at * 4 + 2]]
        const share = lumOf(...p) / light
        const off = grain
          ? Math.hypot(...p.map((v, c) => v / Math.max(1, lumOf(...p)) - colour[c] / light))
          : Math.max(...p.map((v, c) => Math.abs(v - colour[c] * share)))
        if (share < 0.42 || share > (grain ? 1.2 : near > 11 ? 1.3 : 1.14) || off > near) continue
        // among the things that are nearly the floor's colour only the bare floor itself counts
        const bare = share > 0.93 && share < 1.07 && off <= (grain ? 0.06 : 5)
        if (!bare && KEEP.some((shape) => inShape(x + 0.5, y + 0.5, shape))) continue
        like.set(at, share)
        if (share > 0.9 && !inThing[at]) seeds.push(at)
      }
    }
    const queue = seeds
    queue.forEach((at) => (which[at] = index))
    for (let head = 0; head < queue.length; head += 1) {
      const at = queue[head]
      for (const next of [at - 1, at + 1, at - width, at + width]) {
        if (which[next] < 0 && like.has(next)) {
          which[next] = index
          queue.push(next)
        }
      }
    }
  })
  closeSpecks(which, width, height)
  for (const [[left, top, right, bottom], from, isRim] of MUSHROOM_RIMS) {
    const index = floorIndex(from)
    for (let y = top; y < Math.min(height, bottom); y += 1) {
      for (let x = left; x < Math.min(width, right); x += 1) {
        const i = (y * width + x) * 4
        if (which[y * width + x] < 0 && isRim(rgba[i], rgba[i + 1], rgba[i + 2]) && inShape(x + 0.5, y + 0.5, FLOORS[index][0])) which[y * width + x] = index
      }
    }
  }
  onRug.forEach((rug, at) => {
    if (rug > 0) which[at] = FLOORS.length + rug - 1
  })
  return which
}

// For every pixel: 0 off the rugs drawn anew, the rug's number (from 1) on its bare cloth, -1 on a thing on it.
function rugsOf(width, height) {
  const on = new Int8Array(width * height)
  RUGS.forEach(({ area, on: things }, index) => {
    const xs = area.map((p) => p[0])
    const ys = area.map((p) => p[1])
    for (let y = Math.floor(Math.min(...ys)); y < Math.min(height, Math.ceil(Math.max(...ys))); y += 1) {
      for (let x = Math.floor(Math.min(...xs)); x < Math.min(width, Math.ceil(Math.max(...xs))); x += 1) {
        if (!inShape(x + 0.5, y + 0.5, area)) continue
        on[y * width + x] = things.some((thing) => inShape(x + 0.5, y + 0.5, thing)) ? -1 : index + 1
      }
    }
  })
  return on
}

const floorIndex = (from) => FLOORS.findIndex(([, colour]) => colour.every((value, c) => value === from[c]))

// Single dots left inside one floor (not more than SPECK pixels, with that floor all round them) are floor too.
const SPECK = 5
function closeSpecks(which, width, height) {
  const seen = new Uint8Array(width * height)
  for (let start = 0; start < width * height; start += 1) {
    if (which[start] >= 0 || seen[start]) continue
    const part = [start]
    const round = new Set()
    seen[start] = 1
    for (let head = 0; head < part.length; head += 1) {
      const at = part[head]
      for (const next of [at - 1, at + 1, at - width, at + width]) {
        if (next < 0 || next >= width * height) round.add(-1)
        else if (which[next] >= 0) round.add(which[next])
        else if (!seen[next]) {
          seen[next] = 1
          part.push(next)
        }
      }
    }
    if (part.length <= SPECK && round.size === 1 && !round.has(-1)) part.forEach((at) => (which[at] = [...round][0]))
  }
}

// the colour of a rug at a pixel, by how far from its edge the pixel lies
export function rugColour({ area, bands }, x, y) {
  const off = offLine(x + 0.5, y + 0.5, [...area, area[0]])
  let far = 0
  for (const [wide, hex] of bands) {
    far += wide
    if (!wide || off < far) return hex
  }
  return bands.at(-1)[1]
}

// The floor pixels a thing's shadow falls on.
export function shadowsOf(rgba, width, height, which) {
  const shade = new Uint8Array(width * height)
  for (const [left, top, right, bottom] of OBJECTS) {
    const reach = Math.min(right - left, bottom - top) < 20 ? SMALL_REACH : REACH
    for (let y = Math.floor(top + (bottom - top) * FOOT); y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const at = y * width + x
        // the thing itself: in its box, not floor, and not a wall
        if (which[at] >= 0) continue
        const p = [rgba[at * 4], rgba[at * 4 + 1], rgba[at * 4 + 2]]
        if (isWall(p)) continue
        for (let t = 1; t <= reach; t += 1) {
          const sx = x + Math.round(t * CAST.x)
          const sy = y + Math.round(t * CAST.y)
          if (sx >= width || sy < 0) break
          const to = (sy * width + sx) * 4
          // a shadow does not pass through a wall
          if (isWall([rgba[to], rgba[to + 1], rgba[to + 2]])) break
          if (which[sy * width + sx] >= 0) shade[sy * width + sx] = 1
        }
      }
    }
  }
  return shade
}

// The soft edge pixels beside a floor of FRINGED: for each, that floor's number; -1 elsewhere.
export function fringesOf(rgba, width, height, which) {
  const fringe = new Int16Array(width * height).fill(-1)
  FRINGED.forEach(([colour, wide, near]) => {
    const index = floorIndex(colour)
    const light = lumOf(...colour)
    for (let at = 0; at < width * height; at += 1) {
      if (which[at] !== index) continue
      for (let dy = -wide; dy <= wide; dy += 1) {
        for (let dx = -wide; dx <= wide; dx += 1) {
          const next = at + dy * width + dx
          if (next < 0 || next >= width * height || which[next] >= 0 || fringe[next] >= 0) continue
          const p = [rgba[next * 4], rgba[next * 4 + 1], rgba[next * 4 + 2]]
          const share = lumOf(...p) / light
          if (share > 0.25 && share < 1.2 && Math.max(...p.map((v, c) => Math.abs(v - colour[c] * share))) <= near) fringe[next] = index
        }
      }
    }
  })
  return fringe
}

// `rgba`: the picture as supplied, 4 a pixel. Gives back the picture painted, the picture as supplied with its floors
// bare (their drawn shadows off), which the mushrooms are found in, and which floor or rug each pixel is (-1: none).
export function paintHouse(rgba, width, height) {
  const which = floorsOf(rgba, width, height)
  const shade = shadowsOf(rgba, width, height, which)
  const fringe = fringesOf(rgba, width, height, which)
  const painted = Buffer.from(rgba)
  const flat = Buffer.from(rgba)
  for (let at = 0; at < width * height; at += 1) {
    const i = at * 4
    const own = [rgba[i], rgba[i + 1], rgba[i + 2]]
    let shown
    const outside = OUTSIDE.from.every((value, c) => Math.abs(value - own[c]) <= 2)
    const rug = RUGS[which[at] - FLOORS.length]
    if (rug) {
      shown = rgbOf(rugColour(rug, at % width, Math.floor(at / width)))
      if (shade[at]) shown = shown.map((value) => Math.round(value * (1 - SHADE)))
      flat.set(rug.from, i)
    } else if (outside) shown = rgbOf(OUTSIDE.shown)
    else if (fringe[at] >= 0) {
      const [, colour, hex] = FLOORS[fringe[at]]
      const [from, to] = [lab(colour), lab(rgbOf(hex))]
      const share = lab(own)[0] / from[0]
      shown = unlab([to[0] * share, to[1] * Math.min(1, share), to[2] * Math.min(1, share)])
    } else if (which[at] < 0) shown = grade(own)
    else {
      const [, colour, hex, grain] = FLOORS[which[at]]
      const bare = lumOf(...own) / lumOf(...colour) > 0.9
      const [light, a, b] = lab(rgbOf(hex))
      shown = grain && bare ? unlab([light + (lab(own)[0] - lab(colour)[0]) * grain, a, b]) : rgbOf(hex)
      if (shade[at] && FLOORS[which[at]][5] !== false) shown = shown.map((value) => Math.round(value * (1 - SHADE)))
      if (!(grain && bare)) flat.set(colour, i)
    }
    painted.set(shown, i)
  }
  return { painted, flat, floor: which.map((index, at) => (index < 0 ? fringe[at] : index)), shade }
}
