// Takes the heads of the mushrooms off the picture of the house (used by generate-house-map.mjs), so the page can lay each
// one back as a small picture of its own and nod it from side to side, as in stop motion. The stems, the shadows and
// everything else stay in the picture; where a head was, the floor is laid in.

// [name, left, top, right, bottom] of each head, in the picture's own pixels (1024 x 800); `bottom` is where the stem begins.
// A sixth value names the floor's colour where the pixels round the box do not show it (walls close by).
// A seventh value is the head's own outline: for the ones whose heads lie over a wall, a planter's rim, grass or tiles
// (the small green one by the kitchen, the three pink ones by the sofa, the cluster in the indoor garden and the one in
// the bathroom). Where such a head was, what lies beside it in the same row is carried on.
export const MUSHROOM_HEADS = [
  ['screen-room-large', 34, 152, 52, 164],
  ['screen-room-middle', 52, 150, 66, 160],
  ['screen-room-small', 60, 164, 69, 171],
  // a little cluster by the upper left stair, its heads one above another: they move together
  ['upper-stair', 419, 119, 435, 131, [43, 45, 41]],
  ['drawing-room', 417, 279, 439, 294],
  ['right-stair-large', 689, 327, 708, 340],
  ['right-stair-small', 709, 335, 719, 344],
  ['bedroom', 966, 167, 988, 179],
  ['clock-room', 776, 290, 796, 303],
  ['sitting-room-small', 963, 382, 973, 390],
  ['sitting-room-large', 973, 374, 990, 386],
  ['red-room', 842, 480, 862, 494],
  ['pool-corridor', 694, 608, 716, 623],
  ['bench-room', 693, 731, 714, 742],
  ['front-corridor', 208, 720, 232, 733],
  ['music-small', 208, 640, 220, 649],
  ['music-large', 219, 631, 238, 646],
  ['fireplace-room', 230, 462, 251, 475],
  ['kitchen-small', 520, 503, 534, 514, undefined, [[520.0, 508.1], [522.7, 506.0], [524.9, 503.1], [529.9, 503.0], [530.7, 506.0], [533.4, 507.8], [533.8, 510.3], [532.4, 512.1], [529.1, 513.5], [524.9, 513.5], [522.7, 512.1], [520.6, 511.4]]],
  ['sofa-large', 650, 506, 667, 519, undefined, [[650.8, 510.1], [653.3, 508.4], [655.4, 506.7], [662.0, 506.7], [665.3, 507.9], [666.5, 509.8], [666.3, 513.1], [664.1, 515.3], [662.7, 516.7], [662.0, 518.1], [656.7, 518.1], [654.9, 516.4], [652.0, 515.3], [650.8, 513.4]]],
  ['sofa-middle', 669, 504, 682, 515, undefined, [[669.9, 506.4], [672.6, 504.9], [677.7, 504.9], [680.3, 507.6], [681.4, 510.9], [680.3, 513.6], [677.7, 514.6], [673.9, 514.6], [670.6, 512.1], [669.9, 509.4]]],
  ['sofa-small', 676, 518, 685, 525, undefined, [[676.9, 519.3], [680.6, 518.9], [683.1, 520.0], [684.3, 522.1], [684.1, 524.1], [681.1, 524.3], [678.1, 523.6], [677.7, 521.7], [676.9, 520.3]]],
  ['garden-cluster', 634, 476, 659, 497, undefined, [[640.7, 476.9], [650.0, 476.9], [654.1, 480.0], [654.3, 482.9], [652.5, 484.3], [653.2, 486.1], [658.0, 488.7], [658.2, 491.4], [655.7, 493.9], [657.5, 495.7], [653.6, 496.8], [643.6, 496.8], [638.2, 495.4], [637.5, 491.4], [634.6, 490.4], [635.0, 488.6], [637.9, 486.4], [638.7, 485.7], [640.7, 482.9], [640.4, 480.0]]],
  ['bathroom', 754, 483, 776, 495, undefined, [[754.7, 489.4], [756.6, 486.6], [760.4, 483.9], [772.1, 483.7], [774.0, 486.0], [775.3, 488.5], [774.0, 491.6], [770.0, 493.7], [767.9, 494.3], [761.1, 494.1], [756.6, 491.6], [755.0, 490.6]]],
]

const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b
const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]

// The floor round a head: the commonest colour of the ring of pixels two outside its box, and how far its own grain
// strays from it.
function floorRound(data, width, [left, top, right, bottom]) {
  const ring = []
  for (let y = top - 2; y < bottom; y += 1) {
    for (let x = left - 3; x < right + 3; x += 1) {
      if (x >= left && x < right && y >= top) continue
      const i = (y * width + x) * 4
      ring.push(Object.assign([data[i], data[i + 1], data[i + 2]], { index: i }))
    }
  }
  const bins = new Map()
  ring.forEach((p) => {
    const key = p.map((v) => v >> 4).join(',')
    if (!bins.has(key)) bins.set(key, [])
    bins.get(key).push(p)
  })
  const common = [...bins.values()].sort((a, b) => b.length - a.length)[0]
  const colour = [0, 1, 2].map((c) => median(common.map((p) => p[c])))
  return { colour, ring }
}

// Is a pixel floor (or the floor in shadow): of the floor's own colour, a little darker or lighter at most?
const isFloor = (p, colour, near) => {
  const share = lumOf(...p) / lumOf(...colour)
  if (share < 0.5 || share > 1.18) return false
  return Math.max(...p.map((v, c) => Math.abs(v - colour[c] * share))) <= near && Math.abs(share - 1) <= 0.5
}

// What stands in a box of the picture on its floor: 1 for each of its pixels, 0 for the floor (and the floor in shadow).
// `floorColour` names the floor where the pixels round the box do not show it.
export function standingIn(rgba, width, box, floorColour) {
  const [left, top, right, bottom] = box
  const round = floorRound(rgba, width, box)
  const colour = floorColour ?? round.colour
  const ring = floorColour ? [floorColour] : round.ring
  // a floor with a grain of its own strays further from its colour than a flat one
  const strays = ring.map((p) => {
    const share = lumOf(...p) / lumOf(...colour)
    return share > 0.7 && share < 1.3 ? Math.max(...p.map((v, c) => Math.abs(v - colour[c] * share))) : 0
  })
  const near = Math.max(8, Math.min(18, [...strays].sort((a, b) => a - b)[Math.floor(strays.length * 0.85)] + 4))
  const w = right - left
  const h = bottom - top
  const body = new Uint8Array(w * h)
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = ((top + y) * width + left + x) * 4
      body[y * w + x] = isFloor([rgba[i], rgba[i + 1], rgba[i + 2]], colour, near) ? 0 : 1
    }
  }
  // only whole pieces are the head: single pixels of the floor's grain are not
  const seen = new Uint8Array(w * h)
  const parts = []
  for (let start = 0; start < w * h; start += 1) {
    if (!body[start] || seen[start]) continue
    const part = [start]
    seen[start] = 1
    for (let at = 0; at < part.length; at += 1) {
      const x = part[at] % w
      const y = (part[at] - x) / w
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx
        const ny = y + dy
        const n = ny * w + nx
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && body[n] && !seen[n]) {
          seen[n] = 1
          part.push(n)
        }
      }
    }
    parts.push(part)
  }
  const largest = Math.max(0, ...parts.map((part) => part.length))
  const head = new Uint8Array(w * h)
  parts.filter((part) => part.length >= Math.max(6, largest * 0.2)).forEach((part) => part.forEach((i) => (head[i] = 1)))
  // holes in it (pixels of the head that happen to be of the floor's colour) belong to it: whatever floor cannot be
  // reached from the box's edge
  const open = new Uint8Array(w * h)
  const queue = []
  for (let i = 0; i < w * h; i += 1) {
    const x = i % w
    const y = (i - x) / w
    if (!head[i] && (x === 0 || y === 0 || x === w - 1 || y === h - 1)) {
      open[i] = 1
      queue.push(i)
    }
  }
  for (let at = 0; at < queue.length; at += 1) {
    const x = queue[at] % w
    const y = (queue[at] - x) / w
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx
      const ny = y + dy
      const n = ny * w + nx
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !head[n] && !open[n]) {
        open[n] = 1
        queue.push(n)
      }
    }
  }
  return { mask: Uint8Array.from(open, (outside) => (outside ? 0 : 1)), colour, near, ring }
}

const inShape = (x, y, shape) => {
  let hit = false
  for (let a = 0, b = shape.length - 1; a < shape.length; b = a, a += 1) {
    const [ax, ay] = shape[a]
    const [bx, by] = shape[b]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit
  }
  return hit
}

// A head cut by its outline: what is in it and not bare floor. Under it and a pixel round it, each pixel takes what lies
// to the left of the outline in its own row (walls, rims and tiles run on along it; to the right of some stands a wall).
function cutShaped({ name, box: [left, top, right, bottom], shape }, { width, painted, background, floor }) {
  const w = right - left
  const h = bottom - top
  const pixels = Buffer.alloc(w * h * 4)
  const within = (x, y) => x >= left && x < right && y >= top && y < bottom && inShape(x + 0.5, y + 0.5, shape)
  const covered = (x, y) => [-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => inShape(x + dx + 0.5, y + dy + 0.5, shape)))
  const light = (i) => lumOf(painted[i], painted[i + 1], painted[i + 2])
  for (let y = top - 1; y < bottom + 1; y += 1) {
    for (let x = left - 1; x < right + 1; x += 1) {
      const isFloorHere = floor?.[y * width + x] >= 0
      // what is painted floor beside the head stays as it is, shadow and all
      if (!covered(x, y) || (isFloorHere && !within(x, y))) continue
      let from = x
      while (covered(from, y)) from -= 1
      const i = (y * width + x) * 4
      const j = (y * width + from) * 4
      // of the outline, all but the bare floor is the head (the dark of its own edge is not floor, whatever it is taken for)
      if (within(x, y) && (!isFloorHere || light(i) < light(j) - 22)) pixels.set([painted[i], painted[i + 1], painted[i + 2], 255], ((y - top) * w + x - left) * 4)
      background.set([painted[j], painted[j + 1], painted[j + 2]], i)
    }
  }
  return { name, x: left, y: top, width: w, height: h, rgba: pixels }
}

// `rgba`: the picture's pixels, 4 a pixel. Gives back the picture without the heads, and the heads. The heads are found in
// `rgba`; their pixels (and the floor laid in) are taken from `painted`, the same picture in the colours it is shown in,
// and `paint` gives that colour for a floor named outright. `floor` and `shade` (from house-paint.mjs) say which pixels of
// `painted` are already floor, and which are in shadow.
export function cutMushroomHeads(rgba, width, painted = rgba, paint = (colour) => colour, { floor, shade } = {}) {
  const background = Buffer.from(painted)
  const heads = MUSHROOM_HEADS.map(([name, left, top, right, bottom, floorColour, shape]) => {
    if (shape) return cutShaped({ name, box: [left, top, right, bottom], shape }, { width, painted, background, floor })
    const { mask, colour, near, ring } = standingIn(rgba, width, [left, top, right, bottom], floorColour)
    const w = right - left
    const h = bottom - top
    const pixels = Buffer.alloc(w * h * 4)
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const k = y * w + x
        // the floor is laid under the head and one pixel round it, where the picture's soft edge of the head lies
        let beside = false
        for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) if (mask[(y + dy) * w + x + dx] && x + dx >= 0 && x + dx < w) beside = true
        const at = (top + y) * width + left + x
        // what is painted floor beside the head stays as it is, shadow and all
        if (!mask[k] && (!beside || floor?.[at] >= 0)) continue
        const i = at * 4
        if (mask[k]) pixels.set([painted[i], painted[i + 1], painted[i + 2], 255], k * 4)
        // the floor in its place: a floor pixel of the ring round the box (its grain), picked without a pattern
        // (lit floor only: pixels of lit and shaded floor mixed would show as dots)
        const floorPixels = ring.filter((p) => isFloor(p, colour, near) && Math.abs(lumOf(...p) / lumOf(...colour) - 1) < 0.12 && !(floor && !(floor[p.index / 4] >= 0)) && !shade?.[p.index / 4])
        const pick = floorPixels.length ? floorPixels[(x * 31 + y * 17) % floorPixels.length] : colour
        const laid = pick.index === undefined ? paint(pick, left + x, top + y) : [painted[pick.index], painted[pick.index + 1], painted[pick.index + 2]]
        background.set(laid, i)
      }
    }
    return { name, x: left, y: top, width: w, height: h, rgba: pixels }
  })
  return { background, heads }
}
