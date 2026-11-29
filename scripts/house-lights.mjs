// The light of the house's lamps (used by generate-house-map.mjs): round each lamp the picture is lit softly, warm, most
// at the lamp and fading to nothing, on whatever lies there. Each pixel keeps its own place and shape; only its colour
// brightens.
import { OUTSIDE } from './house-paint.mjs'

// the warmth of a light: how much of a colour's own brightness it adds, [red, green, blue], and what it adds besides
const WARM = { share: [1, 0.74, 0.34], add: [34, 23, 7] }
const FIRE = { share: [1.1, 0.6, 0.2], add: [38, 15, 0] }
const ROSE = { share: [0.85, 0.64, 0.46], add: [30, 21, 12] }

// at: the lamp, in the picture's pixels; reach: how far its light goes (a little less up and down, as it lies on the
// floor); strength: 0 to 1; within: the room it stays in, [left, top, right, bottom], so none comes through a wall
export const LIGHTS = [
  // the two lamps either side of the front steps
  { name: 'front steps left', at: [465.5, 719], reach: 66, strength: 0.95, light: WARM, within: [390, 646, 610, 760] },
  { name: 'front steps right', at: [535.5, 719], reach: 66, strength: 0.95, light: WARM, within: [390, 646, 610, 760] },
  // the fireplace room: its two table lamps and the fire
  { name: 'armchair lamp', at: [214, 418], reach: 50, strength: 0.75, light: WARM, within: [198, 376, 437, 492] },
  { name: 'sofa lamp', at: [408, 452], reach: 50, strength: 0.7, light: WARM, within: [198, 376, 437, 492] },
  { name: 'fire', at: [316, 388], reach: 56, strength: 0.75, light: FIRE, within: [250, 336, 384, 448] },
  // the pool's two wall lamps
  { name: 'pool left', at: [828, 601], reach: 44, strength: 0.75, light: ROSE, within: [768, 585, 992, 648] },
  { name: 'pool right', at: [932.5, 601], reach: 44, strength: 0.75, light: ROSE, within: [768, 585, 992, 648] },
  // the bathroom's hanging lamp, the bedroom's desk lamp and the little lamp of the round rug room
  { name: 'bathroom', at: [686.5, 418], reach: 54, strength: 0.65, light: ROSE, within: [660, 388, 785, 508] },
  { name: 'desk', at: [868, 70], reach: 36, strength: 0.85, light: WARM, within: [834, 42, 912, 112] },
  { name: 'tea table', at: [852, 318], reach: 44, strength: 0.75, light: WARM, within: [838, 290, 965, 366] },
]
const FLAT = 0.82 // a light's reach up and down, as a share of its reach to the sides
const SOFT = 12 // pixels over which a light fades out at the edge of its room, so no straight edge shows

// how strongly a lamp lights a pixel, 0 to its strength
export function lightAt({ at: [cx, cy], reach, strength, within: [left, top, right, bottom] }, x, y) {
  if (x < left || x >= right || y < top || y >= bottom) return 0
  const far = ((x + 0.5 - cx) ** 2 + ((y + 0.5 - cy) / FLAT) ** 2) / reach ** 2
  if (far >= 1) return 0
  const edge = Math.min(1, (x - left + 0.5) / SOFT, (right - x - 0.5) / SOFT, (y - top + 0.5) / SOFT, (bottom - y - 0.5) / SOFT)
  return strength * (1 - far) ** 2 * edge * edge * (3 - 2 * edge)
}

// `rgba`: the picture of the house as painted, 4 a pixel. Gives back the picture with its lamps' light on it.
export function lightUp(rgba, width, height) {
  const out = Buffer.from(rgba)
  const dark = [1, 3, 5].map((from) => parseInt(OUTSIDE.shown.slice(from, from + 2), 16))
  for (const lamp of LIGHTS) {
    const [left, top, right, bottom] = lamp.within
    for (let y = Math.max(0, top); y < Math.min(height, bottom); y += 1) {
      for (let x = Math.max(0, left); x < Math.min(width, right); x += 1) {
        const strong = lightAt(lamp, x, y)
        const i = (y * width + x) * 4
        // the dark outside the house stays dark
        if (!strong || dark.every((value, c) => rgba[i + c] === value)) continue
        for (let c = 0; c < 3; c += 1) {
          const own = out[i + c]
          // what is bright already takes less, so nothing burns out to white
          const more = strong * (own * lamp.light.share[c] + lamp.light.add[c]) * (1 - own / 290)
          out[i + c] = Math.min(255, Math.round(own + more))
        }
      }
    }
  }
  return out
}
