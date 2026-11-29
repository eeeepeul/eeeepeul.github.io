// The fire in the fireplace, burning (used by generate-house-map.mjs): six pictures laid over the firebox one after
// another, as in stop motion. In each the flames are drawn anew behind the grate's frame: tongues that rise, lean and
// fall back, white-yellow at their root, through orange to red at their tips, with a spark or two leaping off.

// the fire's part of the picture, [left, top, right, bottom], and how many poses the fire has
export const FIRE_BOX = [307, 374, 325, 388]
export const FIRE_FRAMES = 6

// the two panes of the firebox the fire shows through, [left, top, right, bottom]; the frame between and round them and
// the bar at the foot of the middle post stay as they are
export const PANES = [[307, 374, 316, 388], [317, 374, 325, 388]]
const BAR = [315, 383, 316, 388]

// the tongues of flame: where each stands [x], how wide it is, and in each pose how high it reaches (a share of the
// pane's height) and how far its tip leans, in pixels
export const TONGUES = [
  { at: 309, wide: 2.6, high: [0.46, 0.62, 0.52, 0.4, 0.58, 0.5], lean: [0, -1, 0, 1, 0, -1] },
  { at: 312.5, wide: 3.4, high: [0.82, 0.66, 0.9, 0.74, 0.62, 0.86], lean: [1, 0, -1, 0, 1, 0] },
  { at: 315, wide: 2.2, high: [0.42, 0.5, 0.38, 0.56, 0.46, 0.36], lean: [0, 1, 0, -1, 0, 1] },
  { at: 319.5, wide: 3.4, high: [0.7, 0.92, 0.72, 0.86, 0.96, 0.68], lean: [-1, 0, 1, 0, -1, 1] },
  { at: 322.8, wide: 2.4, high: [0.56, 0.42, 0.62, 0.46, 0.5, 0.64], lean: [0, -1, -1, 0, 1, 0] },
]
// the sparks above the flames, one set a pose
const SPARKS = [
  [[313, 376]],
  [[310, 377], [321, 374]],
  [[320, 375]],
  [[314, 374]],
  [[309, 376], [323, 377]],
  [[318, 376]],
]

const CORE = [255, 244, 178]
const YELLOW = [255, 214, 104]
const AMBER = [255, 166, 66]
const ORANGE = [247, 116, 42]
const RED = [190, 62, 22]
const SPARK = [255, 190, 90]
// the dark of the firebox, from its top to its foot
const DARK = [[62, 32, 12], [84, 38, 14], [122, 50, 18]]

const within = (x, y, [left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom
export const inPane = (x, y) => PANES.some((pane) => within(x, y, pane)) && !within(x, y, BAR)

// how hot the fire is at a pixel in a pose: 0 or less where there is no flame, towards 1 at the root of a tongue
export function heatAt(x, y, frame) {
  const [, top, , bottom] = FIRE_BOX
  const up = (bottom - y - 0.5) / (bottom - top) // 0 at the foot, 1 at the top
  // a bed of fire lies along the foot, higher here and lower there in each pose
  let heat = 0.9 - up / (0.2 + 0.07 * ((x + frame * 2) % 3))
  for (const { at, wide, high, lean } of TONGUES) {
    const reach = high[frame]
    if (up >= reach) continue
    // the tongue narrows as it rises, and its tip leans
    const share = up / reach
    const middle = at + lean[frame] * share * share * 1.6
    const half = (wide * (1 - share)) / 1 + 0.35
    const off = Math.abs(x + 0.5 - middle) / half
    if (off < 1) heat = Math.max(heat, (1 - share * 0.92) * (1 - off * off * 0.55))
  }
  return heat
}

const colourOf = (heat, y) => {
  if (heat > 0.74) return CORE
  if (heat > 0.56) return YELLOW
  if (heat > 0.4) return AMBER
  if (heat > 0.22) return ORANGE
  if (heat > 0.04) return RED
  const [, top, , bottom] = FIRE_BOX
  return DARK[Math.min(DARK.length - 1, Math.floor(((y - top) / (bottom - top)) * DARK.length))]
}

// Gives back the poses side by side, one picture, in the picture's pixels (clear round the panes).
export function fireFrames() {
  const [left, top, right, bottom] = FIRE_BOX
  const w = right - left
  const h = bottom - top
  const strip = Buffer.alloc(w * FIRE_FRAMES * h * 4)
  for (let frame = 0; frame < FIRE_FRAMES; frame += 1) {
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        if (!inPane(x, y)) continue
        const spark = SPARKS[frame].some(([sx, sy]) => sx === x && sy === y)
        const colour = spark ? SPARK : colourOf(heatAt(x, y, frame), y)
        strip.set([...colour, 255], ((y - top) * w * FIRE_FRAMES + frame * w + x - left) * 4)
      }
    }
  }
  return { x: left, y: top, width: w, height: h, frames: FIRE_FRAMES, rgba: strip }
}
