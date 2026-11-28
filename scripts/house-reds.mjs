// The things in the bedroom and the two sitting rooms on the right that were pink, red, orange or wooden, painted clean (used by
// generate-house-map.mjs after the palette). Their many shades fell between colours of the palette and came out mottled,
// so each of these things is given a short run of its own, dark to light, with the speckle smoothed away. The colours are
// the palette's own, so they sit with the rest of the map; their dark outlines are left as they are.

export const RED_RUNS = {
  cloth: ['#737444', '#9b9c64', '#b3b37b'], // the square cushion, chair seat and flowers: khaki
  wood: ['#3b2414', '#543314', '#6a3423'], // the tables, the record cabinet and the wooden frames: brown
  leather: ['#543314', '#6a3423', '#9b6a44'], // the orange cushion and the butterfly chair: tan
}
// the round rug is one flat khaki, with a darker edge
export const RUG = { centre: [923, 370.5], radius: [35.5, 24.5], middle: '#9b9c64', edge: '#737444' }
// what lies on the rug and is not part of it: the round cushion and the slippers
const ON_RUG = [
  { centre: [928.5, 363.5], radius: [13, 10.5] },
  { centre: [915, 374], radius: [10, 6.5] },
]

// the three rooms, and the dots of bright rust in them that are calmed
export const ROOMS_BOX = [840, 318, 992, 506]
export const BEDROOM_BOX = [768, 54, 992, 196]

// the bedroom's woven rug: one flat khaki with a darker edge, as the round rug; `under` are the things standing on it
export const BED_RUG = { box: [797, 131, 865, 190], under: [[837, 146, 850, 158]] } // the cup on the little table
// things of the bedroom whose outlines are not boxes: [run, corners]
export const SHAPES = [
  ['leather', [[800, 147], [815, 139], [824, 141], [832, 155], [839, 164], [839, 175], [821, 187], [808, 180], [799, 166]]], // the armchair
  ['wood', [[835, 156], [838, 153], [848, 153], [852, 156], [851, 161], [849, 163], [849, 171], [846, 171], [845, 165], [841, 165], [840, 170], [838, 170], [838, 163], [835, 160]]], // the little table beside it
  ['wood', [[803, 116], [828, 100], [840, 102], [841, 114], [817, 141], [804, 131]]], // the upper shelves
  ['wood', [[771, 175], [797, 129], [811, 131], [811, 141], [790, 187], [771, 187]]], // the lower shelves
]
export const BRIGHT_RUST = '#8c2c14'
export const CALM_RUST = '#6a3423'

// [run, left, top, right, bottom, solid] in the picture's pixels; `solid`: the box lies wholly on the thing, so its
// pixels as dark and red as the floor are its own too
export const THINGS = [
  ['cloth', 856, 341, 880, 358],
  ['cloth', 948, 323, 961, 332],
  ['cloth', 842, 318, 851, 326],
  ['cloth', 960, 411, 976, 422],
  // the bedroom: the desk and its pot, the chair, the basket, the bed's frame and cushion, the pot on the floor
  ['wood', 850, 62, 922, 101],
  ['leather', 907, 65, 919, 77],
  ['wood', 872, 87, 900, 111],
  ['wood', 922, 71, 940, 95],
  ['wood', 947, 55, 992, 70],
  ['wood', 947, 137, 992, 148],
  ['leather', 960, 68, 982, 83],
  ['leather', 772, 169, 785, 181],
  ['wood', 849, 410, 888, 434],
  ['wood', 960, 422, 976, 440],
  ['wood', 911, 448, 949, 474],
  ['wood', 913, 449, 948, 469, true],
  ['wood', 851, 423, 885, 430, true],
  ['wood', 876, 463, 898, 478],
  ['wood', 895, 437, 958, 444],
  ['wood', 965, 468, 986, 477],
  ['leather', 939, 417, 953, 430],
  ['leather', 944, 478, 973, 502],
]

const linear = (value) => {
  const v = value / 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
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
const rgbOf = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

// the red floor of the lower sitting room (painted as that floor, not as a thing standing on it)
export const isRedFloor = ([r, g]) => r > 55 && g < 52 && r - g > 38

// a pink, red, orange or wooden pixel that is not a dark outline
const isWarm = (colour) => {
  const [light, a, b] = lab(colour)
  const hue = (Math.atan2(b, a) * 180) / Math.PI
  return light > 0.3 && light < 0.84 && Math.hypot(a, b) > 0.045 && hue > -25 && hue < 66
}

const within = (x, y, { centre, radius }) => Math.hypot((x - centre[0]) / radius[0], (y - centre[1]) / radius[1])

// The tone of a run a pixel takes: by the middle lightness of its own neighbours, so single darker or lighter specks go.
const toneOf = (run, colourAt, mine, x, y) => {
  const around = []
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) if (mine(x + dx, y + dy)) around.push(lab(colourAt(x + dx, y + dy))[0])
  }
  const light = around.sort((p, q) => p - q)[Math.floor(around.length / 2)]
  const [low, high] = run === 'cloth' ? [0.57, 0.74] : run === 'leather' ? [0.48, 0.64] : [0.4, 0.55]
  return RED_RUNS[run][light < low ? 0 : light > high ? 2 : 1]
}

const insideShape = (x, y, corners) => {
  let hit = false
  for (let a = 0, b = corners.length - 1; a < corners.length; b = a, a += 1) {
    const [ax, ay] = corners[a]
    const [bx, by] = corners[b]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

// the woven rug's own tan, as against the cream cup and its olive saucer
const isRugTan = (colour) => {
  const [light, a, b] = lab(colour)
  const hue = (Math.atan2(b, a) * 180) / Math.PI
  return light > 0.45 && light < 0.76 && Math.hypot(a, b) > 0.06 && hue > 35 && hue < 72
}

// the rug's own pink, as against the brown slippers and the yellow cushion on it
const isRugPink = (colour) => {
  const [light, a, b] = lab(colour)
  const hue = (Math.atan2(b, a) * 180) / Math.PI
  return light > 0.5 && light < 0.76 && Math.hypot(a, b) > 0.06 && hue > 5 && hue < 38
}

// `painted` with those things repainted; which pixels they are is read from `rgba`, the picture before the palette.
export function cleanReds(painted, rgba, width) {
  const out = Buffer.from(painted)
  const colourAt = (x, y) => [rgba[(y * width + x) * 4], rgba[(y * width + x) * 4 + 1], rgba[(y * width + x) * 4 + 2]]
  const put = (x, y, hex) => rgbOf(hex).forEach((value, c) => (out[(y * width + x) * 4 + c] = value))
  for (const [run, left, top, right, bottom, solid] of THINGS) {
    const mine = (x, y) => x >= left && x < right && y >= top && y < bottom && isWarm(colourAt(x, y)) && (solid || !isRedFloor(colourAt(x, y)))
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        if (!mine(x, y)) continue
        put(x, y, toneOf(run, colourAt, mine, x, y))
      }
    }
  }
  // the bedroom's woven rug, but for what stands on it: its weave is smoothed away; darker is its edge and the shadows
  const standsOn = (x, y) =>
    SHAPES.some(([, corners]) => insideShape(x + 0.5, y + 0.5, corners)) ||
    BED_RUG.under.some(([left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom && !isRugTan(colourAt(x, y)))
  const [rugLeft, rugTop, rugRight, rugBottom] = BED_RUG.box
  for (let y = rugTop; y < rugBottom; y += 1) {
    for (let x = rugLeft; x < rugRight; x += 1) {
      if (standsOn(x, y) || lab(colourAt(x, y))[0] < 0.3) continue
      const around = []
      for (let dy = -2; dy <= 2; dy += 1) for (let dx = -2; dx <= 2; dx += 1) around.push(lab(colourAt(x + dx, y + dy))[0])
      const light = around.sort((p, q) => p - q)[12]
      const edge = x < rugLeft + 2 || x >= rugRight - 2 || y < rugTop + 2 || y >= rugBottom - 2
      if (light < 0.34) continue // the floor past its edge
      put(x, y, edge || light < 0.47 ? RUG.edge : RUG.middle)
    }
  }
  for (const [run, corners] of SHAPES) {
    const xs = corners.map(([x]) => x)
    const ys = corners.map(([, y]) => y)
    const mine = (x, y) => insideShape(x + 0.5, y + 0.5, corners) && isWarm(colourAt(x, y))
    for (let y = Math.min(...ys); y < Math.max(...ys); y += 1) {
      for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) if (mine(x, y)) put(x, y, toneOf(run, colourAt, mine, x, y))
    }
  }
  const [cx, cy] = RUG.centre
  const [rx, ry] = RUG.radius
  for (let y = Math.floor(cy - ry); y <= cy + ry; y += 1) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x += 1) {
      const far = within(x, y, RUG)
      if (far > 1) continue
      // on the round cushion and the slippers only the rug showing between them is painted
      if (ON_RUG.some((thing) => within(x, y, thing) <= 1)) {
        const colour = colourAt(x, y)
        if (isRugPink(colour)) put(x, y, RUG.middle)
        // their reddish rims, which the palette turned a bright rust, are the rug's darker edge colour
        else if (isWarm(colour) && lab(colour)[0] < 0.6) put(x, y, RUG.edge)
        continue
      }
      // inside its edge every pixel is rug, whatever its shade; at the very edge only the warm ones (the rest is floor)
      const warm = isWarm(colourAt(x, y))
      if (far > 0.9 && !warm) continue
      put(x, y, far > 0.88 ? RUG.edge : RUG.middle)
    }
  }
  // what is left of the bright rust in the two rooms is single dots and thin lines: they take the calmer colour beside
  // them (on the rug its edge's, elsewhere brown)
  const [br, bg, bb] = rgbOf(BRIGHT_RUST)
  for (const [left, top, right, bottom] of [ROOMS_BOX, BEDROOM_BOX]) {
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const i = (y * width + x) * 4
        if (out[i] === br && out[i + 1] === bg && out[i + 2] === bb) put(x, y, within(x, y, RUG) <= 1 ? RUG.edge : CALM_RUST)
      }
    }
  }
  return out
}
