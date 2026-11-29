// The picture of the house as it is to be shown, before its grain (used by generate-house-map.mjs and the tests):
// `picture` is the supplied one, 4 a pixel. Gives back the picture (`shown`), the heads of its mushrooms, and which floor
// each pixel is.
// - first the big clock's painted hands are taken off its dial (house-clock.mjs),
// - it is painted: its floors even, one shadow for everything, its things in the reference's hues (house-paint.mjs);
//   the mushrooms and the flower garden keep the colours they came in (house-keep.mjs),
// - the mushrooms' heads are taken off, to be laid back over it one by one (house-mushrooms.mjs),
// - and the light of its lamps is laid on it (house-lights.mjs).
import { clearClockHands } from './house-clock.mjs'
import { grade, paintHouse } from './house-paint.mjs'
import { keepOwnColours } from './house-keep.mjs'
import { cutMushroomHeads } from './house-mushrooms.mjs'
import { lightUp } from './house-lights.mjs'

export function buildHousePicture(picture, width, height) {
  const { painted: recoloured, flat, floor, shade } = paintHouse(clearClockHands(picture, width), width, height)
  const painted = keepOwnColours(recoloured, flat, width, height, floor)
  const { background, heads } = cutMushroomHeads(flat, width, painted, grade, { floor, shade })
  return { shown: lightUp(background, width, height), heads, floor }
}
