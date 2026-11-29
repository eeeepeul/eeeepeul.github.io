// Takes the painted hands off the big clock on the floor of the clock room (used by generate-house-map.mjs): the page
// draws hands of its own there, telling the time (components/site/HouseClock.mjs).
import { offLine } from './house-floor.mjs'

// the painted hands, as lines from the middle of the dial to their tips, in the picture's own pixels
export const PAINTED_HANDS = [
  [[867.5, 265.4], [861, 262.5], [855, 258.7], [850.5, 255.8]],
  [[867.5, 265.4], [873, 264.2], [881, 262], [889, 259.9], [894.5, 258.4]],
]
const HUB = { at: [867.5, 265.4], reach: 3.4 }
const NEAR = 2 // pixels either side of a hand

const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
const onHands = (x, y) => PAINTED_HANDS.some((line) => offLine(x, y, line) <= NEAR) || Math.hypot(x - HUB.at[0], y - HUB.at[1]) <= HUB.reach

// `rgba`: the picture as supplied, 4 a pixel. Gives back the picture with the dial bare where the hands were: each of
// their pixels takes the colour of the bare dial nearest round it.
export function clearClockHands(rgba, width) {
  const out = Buffer.from(rgba)
  const colourAt = (x, y) => Array.from(rgba.subarray((y * width + x) * 4, (y * width + x) * 4 + 3))
  for (let y = 245; y < 285; y += 1) {
    for (let x = 842; x < 903; x += 1) {
      if (!onHands(x + 0.5, y + 0.5)) continue
      for (let reach = 2; reach <= 7; reach += 1) {
        const dial = []
        for (let dy = -reach; dy <= reach; dy += 1) {
          for (let dx = -reach; dx <= reach; dx += 1) {
            const colour = colourAt(x + dx, y + dy)
            // bare dial: light, and off the hands
            if (!onHands(x + dx + 0.5, y + dy + 0.5) && lumOf(...colour) > 200) dial.push(colour)
          }
        }
        if (dial.length < 5) continue
        dial.sort((a, b) => lumOf(...a) - lumOf(...b))
        out.set(dial[Math.floor(dial.length / 2)], (y * width + x) * 4)
        break
      }
    }
  }
  return out
}
