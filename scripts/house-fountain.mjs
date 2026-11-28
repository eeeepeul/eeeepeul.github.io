// The water of the garden's fountain, moving (used by generate-house-map.mjs): four pictures laid over the fountain one
// after another, as in stop motion. Each holds only the pixels that differ from the picture of the house, so the stone and
// the garden stay as they are. The water runs down its streams, rings spread where it falls and drops leap off.

// the fountain's part of the picture, [left, top, right, bottom], and how many poses the water has
export const FOUNTAIN_BOX = [268, 196, 330, 252]
export const FOUNTAIN_FRAMES = 4

// the streams, from where the water leaves to where it lands (picture pixels)
export const STREAMS = [
  [[297, 203], [292, 205], [291, 209], [292, 214]],
  [[301, 203], [305, 205], [306, 209], [305, 214]],
  [[290, 215], [286, 217], [284, 222], [283, 229], [284, 237]],
  [[308, 215], [311, 218], [312, 224], [313, 230], [313, 237]],
]
// where the two long streams land in the basin
export const SPLASHES = [[283, 238], [314, 238]]
// the spray over the spout: the drops of each pose
const SPRAY = [
  [[299, 199]],
  [[298, 198], [301, 200]],
  [[297, 200], [300, 197]],
  [[299, 198], [296, 201], [302, 201]],
]
// drops leaping off a splash, one set a pose (from the splash's middle)
const DROPS = [
  [[-3, -1], [2, -2]],
  [[-4, -3], [3, -3], [1, -1]],
  [[-5, -2], [4, -2]],
  [[-2, -3], [5, 0]],
]

const WHITE = [236, 248, 248]
const LIGHT = [196, 222, 221]
const MIDDLE = [110, 178, 172]
const RING = [128, 188, 182]

// the water's own colours: pale blue to deep teal (the stone is grey, the rim yellow, the ground brown)
export const isWater = ([r, g, b]) => g - r > 14 && b - r > 10 && g > 90

// how far a point is along a stream, and how far from it
const along = (x, y, stream) => {
  let best = { off: Infinity, at: 0 }
  let run = 0
  for (let i = 0; i + 1 < stream.length; i += 1) {
    const [ax, ay] = stream[i]
    const [bx, by] = stream[i + 1]
    const length = Math.hypot(bx - ax, by - ay)
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (length * length)))
    const off = Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t)
    if (off < best.off) best = { off, at: run + t * length }
    run += length
  }
  return best
}

// `rgba`: the picture of the house as it is shown, 4 a pixel. Gives back the poses side by side, one picture.
export function fountainFrames(rgba, width) {
  const [left, top, right, bottom] = FOUNTAIN_BOX
  const w = right - left
  const h = bottom - top
  const strip = Buffer.alloc(w * FOUNTAIN_FRAMES * h * 4)
  for (let frame = 0; frame < FOUNTAIN_FRAMES; frame += 1) {
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const i = (y * width + x) * 4
        const own = [rgba[i], rgba[i + 1], rgba[i + 2]]
        let colour = null
        if (isWater(own)) {
          // down a stream: bands of light two pixels long, a step further down in each pose
          const near = STREAMS.map((stream) => along(x + 0.5, y + 0.5, stream)).sort((a, b) => a.off - b.off)[0]
          if (near.off <= 1.9) {
            const phase = (((Math.floor(near.at / 2) - frame) % FOUNTAIN_FRAMES) + FOUNTAIN_FRAMES) % FOUNTAIN_FRAMES
            colour = [WHITE, LIGHT, null, MIDDLE][phase]
          } else {
            // rings spreading over the basin from each splash
            for (const [sx, sy] of SPLASHES) {
              const reach = Math.hypot(x - sx, (y - sy) * 1.9)
              const ring = 3 + frame * 2
              if (Math.abs(reach - ring) < 0.75) colour = RING
            }
          }
          for (const [sx, sy] of SPLASHES) {
            if (DROPS[frame].some(([dx, dy]) => x === sx + dx && y === sy + dy)) colour = WHITE
          }
        }
        if (SPRAY[frame].some(([dx, dy]) => x === dx && y === dy)) colour = WHITE
        if (colour) strip.set([...colour, 255], ((y - top) * w * FOUNTAIN_FRAMES + frame * w + x - left) * 4)
      }
    }
  }
  return { x: left, y: top, width: w, height: h, frames: FOUNTAIN_FRAMES, rgba: strip }
}
