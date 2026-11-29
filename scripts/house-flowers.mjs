// The flowers of the garden's beds, swaying (used by generate-house-map.mjs): four pictures laid over the beds one after
// another, as in stop motion. Clump by clump the flowers lean a picture pixel to one side, come back, lean to the other,
// each clump a beat after the one beside it, so a breeze seems to cross the beds. Each picture holds only the pixels that
// differ from the picture of the house.

// the garden's part of the picture, [left, top, right, bottom], and how many poses the flowers have
export const FLOWER_BOX = [212, 158, 388, 308]
export const FLOWER_FRAMES = 4

// the four beds: the corners of each, clear of the walls round it, the fountain and the two potted plants
export const FLOWER_BEDS = [
  // orange, upper left
  [[240, 177], [262, 176], [292, 176], [292, 211], [281, 213], [269, 218], [261, 232], [215, 232], [213, 201], [240, 201]],
  // blue, upper right
  [[308, 187], [312, 173], [385, 173], [385, 228], [364, 228], [363, 233], [335, 232], [326, 219], [309, 213]],
  // blue, lower left
  [[215, 248], [232, 248], [232, 259], [237, 259], [237, 248], [263, 248], [272, 261], [281, 268], [291, 271], [291, 303], [215, 303]],
  // orange, lower right
  [[307, 278], [312, 269], [326, 263], [337, 256], [349, 248], [386, 248], [386, 262], [361, 262], [360, 303], [307, 303]],
]

const STEMS = 4 // the rows at the foot of a bed, which keep still
const CLUMP = 7 // how wide and high a clump is that moves as one
const LEAN = [0, 1, 0, -1] // a clump's place in each beat

// the colours round and between the flowers: [colour, within]
const WALLS = [
  [[238, 239, 188], 16], [[177, 179, 114], 10], [[120, 120, 83], 6], [[113, 113, 76], 6], [[46, 67, 59], 6],
  [[82, 104, 74], 6], [[43, 45, 41], 6],
]
export const isSoil = ([r, g, b]) => r < 125 && r - g >= 18 && g - b >= 18
export const isWall = (colour) => WALLS.some(([from, within]) => from.every((value, c) => Math.abs(value - colour[c]) <= within))

const inShape = (x, y, shape) => {
  let hit = false
  for (let a = 0, b = shape.length - 1; a < shape.length; b = a, a += 1) {
    const [ax, ay] = shape[a]
    const [bx, by] = shape[b]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

// how far a clump leans in a pose, in pixels to the right
export const leanAt = (x, y, frame) => {
  const row = Math.floor(y / CLUMP)
  const column = Math.floor((x + (row % 2) * 3) / CLUMP)
  return LEAN[(column + row + frame) % FLOWER_FRAMES]
}

// `rgba`: the picture of the house as it is shown, 4 a pixel. Gives back the poses side by side, one picture.
export function flowerFrames(rgba, width) {
  const [left, top, right, bottom] = FLOWER_BOX
  const w = right - left
  const h = bottom - top
  const strip = Buffer.alloc(w * FLOWER_FRAMES * h * 4)
  const colourAt = (x, y) => Array.from(rgba.subarray((y * width + x) * 4, (y * width + x) * 4 + 3))
  const isPlant = (x, y) => !isSoil(colourAt(x, y)) && !isWall(colourAt(x, y))
  for (const bed of FLOWER_BEDS) {
    const inBed = (x, y) => inShape(x + 0.5, y + 0.5, bed)
    const foot = Math.max(...bed.map(([, y]) => y))
    for (let y = top; y < Math.min(bottom, foot - STEMS); y += 1) {
      for (let x = left; x < right; x += 1) {
        if (!inBed(x, y)) continue
        for (let frame = 0; frame < FLOWER_FRAMES; frame += 1) {
          const from = x - leanAt(x, y, frame)
          // a flower comes here from beside, or leaves and what lay beside it shows
          if (from === x || !inBed(from, y) || !(isPlant(x, y) || isPlant(from, y))) continue
          const colour = colourAt(from, y)
          if (colour.every((value, c) => value === colourAt(x, y)[c])) continue
          strip.set([...colour, 255], ((y - top) * w * FLOWER_FRAMES + frame * w + x - left) * 4)
        }
      }
    }
  }
  return { x: left, y: top, width: w, height: h, frames: FLOWER_FRAMES, rgba: strip }
}
