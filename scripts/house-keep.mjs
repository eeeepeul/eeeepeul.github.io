// The things of the picture of the house that keep the colours they were supplied in (used by generate-house-map.mjs after
// it is painted): the mushrooms, and the planting of the flower garden (flowers, soil, fountain and the two potted plants).
import { MUSHROOM_HEADS, standingIn } from './house-mushrooms.mjs'

// Each mushroom whole, stem and head: [left, top, right, bottom] in the picture's pixels, and the floor's colour where the
// pixels round it do not show it.
export const MUSHROOMS = [
  [34, 152, 52, 171],
  [52, 150, 66, 165],
  [60, 164, 70, 176],
  [419, 119, 435, 140, [43, 45, 41]],
  [417, 279, 439, 303],
  [689, 327, 708, 351],
  [709, 335, 719, 351],
  [966, 167, 988, 192],
  [776, 290, 796, 310],
  [963, 382, 973, 396],
  [973, 374, 990, 396],
  [842, 480, 862, 501],
  [694, 608, 716, 636],
  [693, 731, 714, 751],
  [208, 720, 232, 747],
  [208, 640, 221, 657],
  [219, 631, 239, 658],
  [229, 461, 252, 484],
  [635, 476, 660, 502],
  [518, 502, 535, 523],
  [650, 504, 668, 529],
  [667, 503, 684, 521],
  [675, 517, 686, 527],
  [754, 482, 777, 505],
]

// The garden inside its walls; the walls, their windows and the doorway in it are painted as everywhere else.
export const GARDEN = [212, 158, 388, 308]
const GARDEN_WALLS = [
  [238, 239, 188], [177, 179, 114], [120, 120, 83], [113, 113, 76], [46, 67, 59], [82, 104, 74], [43, 45, 41],
]

// 1 for every pixel of the picture that keeps its own colour. `rgba` is the picture with its shadows evened out.
export function ownColourMask(rgba, width, height) {
  const keep = new Uint8Array(width * height)
  // (the heads cut by an outline of their own stand within the boxes above, and their boxes take in walls)
  const standing = [...MUSHROOMS, ...MUSHROOM_HEADS.filter((head) => !head[6]).map(([, left, top, right, bottom, floor]) => [left, top, right, bottom, floor])]
  for (const [left, top, right, bottom, floor] of standing) {
    const { mask } = standingIn(rgba, width, [left, top, right, bottom], floor)
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) if (mask[(y - top) * (right - left) + x - left]) keep[y * width + x] = 1
    }
  }
  const [left, top, right, bottom] = GARDEN
  for (let y = top; y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const i = (y * width + x) * 4
      const wall = GARDEN_WALLS.some((colour) => colour.every((value, c) => Math.abs(rgba[i + c] - value) <= 4))
      if (!wall) keep[y * width + x] = 1
    }
  }
  return keep
}

// `painted` with the kept things back in the colours of `rgba`. `floor` (from house-paint.mjs) says which pixels are bare
// floor (0 and up): those stay painted, so no ring of the floor's old colour is left round a thing.
export function keepOwnColours(painted, rgba, width, height, floor) {
  const out = Buffer.from(painted)
  ownColourMask(rgba, width, height).forEach((kept, at) => {
    if (kept && !(floor?.[at] >= 0)) for (let c = 0; c < 3; c += 1) out[at * 4 + c] = rgba[at * 4 + c]
  })
  return out
}
