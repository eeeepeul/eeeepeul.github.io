// Where a match may walk in the house (used by generate-house-map.mjs): the corridors and the rooms of the picture, not
// the walls, the furniture or the dark outside, so that a room is reached only through its door. All places are in the
// picture's own pixels (1024 x 800).

// The bare floor of the corridors and of the rooms with nothing in them: every pixel of exactly this colour is floor. The
// walls part those rooms from the corridors; the openings in the walls (their doors) are of this colour too.
export const BARE_FLOOR = [43, 45, 41]

// The rooms with a floor of their own: their floor inside the walls, [left, top, right, bottom] or the corners of a shape,
// and in each the furniture standing on it, [left, top, right, bottom]. Rugs lie flat and are walked over.
export const ROOMS = [
  {
    name: 'round table',
    floor: [182, 66, 286, 129],
    furniture: [[212, 60, 262, 112], [196, 86, 222, 122], [248, 86, 276, 122], [182, 56, 209, 80], [264, 60, 286, 80]],
  },
  {
    name: 'drawing room',
    floor: [[415, 180], [490, 180], [572, 285], [556, 303], [415, 303]],
    furniture: [[417, 187, 449, 257], [453, 198, 483, 249], [453, 246, 486, 279], [417, 278, 442, 303], [512, 245, 548, 300]],
  },
  { name: 'sand room', floor: [201, 340, 425, 486], furniture: [] },
  { name: 'green room', floor: [204, 515, 357, 656], furniture: [] },
  {
    name: 'clock room',
    floor: [779, 222, 959, 311],
    furniture: [
      [822, 247, 912, 292], [811, 229, 832, 250], [861, 224, 877, 244], [907, 229, 927, 250], [789, 255, 808, 277],
      [931, 255, 949, 277], [809, 283, 829, 305], [861, 291, 877, 311], [907, 283, 927, 305], [778, 289, 799, 311],
    ],
  },
  {
    // with the passage up its right side
    name: 'round rug room',
    floor: [[841, 322], [970, 322], [970, 222], [989, 222], [989, 398], [841, 398]],
    furniture: [[842, 315, 868, 343], [857, 341, 880, 358], [927, 312, 964, 342], [915, 354, 943, 374], [905, 367, 925, 381], [961, 371, 989, 398]],
  },
  {
    name: 'red sitting room',
    floor: [841, 416, 990, 501],
    furniture: [
      [847, 412, 889, 435], [894, 415, 958, 443], [957, 412, 977, 441], [875, 445, 900, 479], [910, 448, 951, 475],
      [962, 438, 988, 479], [942, 477, 976, 501], [841, 475, 864, 502],
    ],
  },
  {
    name: 'pool',
    floor: [[769, 606], [990, 606], [990, 699], [886, 699], [886, 686], [769, 686]],
    furniture: [[798, 628, 968, 678], [933, 604, 974, 645], [818, 620, 852, 650]],
  },
]

// Narrow ways with no room to spare, as lines to walk along, [x, y] after [x, y]: the garden's paths between its flower
// beds, the strip of corridor above the garden, the foot of the round table room and the side of the pool.
export const PATHS = [
  [[282, 150], [332, 150]],
  [[190, 123], [280, 123]],
  [[807, 706], [807, 682], [784, 682], [784, 617], [925, 617]],
  // from the upper door to the fountain
  [[299, 148], [299, 196]],
  // from the lower door round the foot of the fountain to the two side paths
  [[300, 316], [300, 270], [280, 265], [265, 252], [250, 242], [220, 242]],
  [[300, 270], [320, 265], [336, 252], [350, 242], [378, 242]],
]

// The doors drawn as openings in a floor colour of their own, as lines through them from one side to the other.
export const DOORS = [
  // the round table room
  [[204, 118], [204, 146]],
  // the bare room above the garden, and the small bare room in the middle of the house
  [[316, 128], [316, 152]],
  [[731, 492], [731, 524]],
  // the garden, above and below
  [[299, 146], [299, 182]],
  [[300, 295], [300, 320]],
  // the drawing room
  [[482, 290], [482, 322]],
  // the sand room
  [[415, 420], [442, 420]],
  // the green room's two doors
  [[346, 548], [372, 548]],
  [[346, 632], [372, 632]],
  // between the bedroom and the clock room (neither has a door to the corridors, so a match is never in them)
  [[897, 184], [897, 236]],
  // the two sitting rooms on the right
  [[826, 381], [852, 381]],
  [[826, 469], [852, 469]],
]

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

// how far a point is from a line of points
export const offLine = (x, y, line) => {
  let off = Infinity
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [ax, ay] = line[i]
    const [bx, by] = line[i + 1]
    const length = Math.hypot(bx - ax, by - ay)
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (length * length)))
    off = Math.min(off, Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t))
  }
  return off
}

// The cells a match may walk on, as rows of true and false. `rgba`: the picture as supplied; the sheet it lies in, its
// place there and the size of a cell are given. A cell is floor when nearly all of it, and a little round it, is open
// floor (so a match keeps off the walls); the cells along the doors and the garden's paths are floor as well. Only the one
// largest connected floor is kept.
export function walkCells(rgba, width, height, { cells, cell, offsetX, offsetY }) {
  const open = (px, py) => {
    if (px < 0 || py < 0 || px >= width || py >= height) return false
    const i = (py * width + px) * 4
    for (const room of ROOMS) {
      if (!inShape(px + 0.5, py + 0.5, room.floor)) continue
      return !room.furniture.some((thing) => inShape(px + 0.5, py + 0.5, thing))
    }
    return BARE_FLOOR.every((value, c) => Math.abs(rgba[i + c] - value) <= 3)
  }
  const margin = 2
  const grid = []
  for (let cy = 0; cy < cells.height; cy += 1) {
    const row = []
    for (let cx = 0; cx < cells.width; cx += 1) {
      let share = 0
      let all = 0
      for (let y = -margin; y < cell + margin; y += 1) {
        for (let x = -margin; x < cell + margin; x += 1) {
          all += 1
          if (open(cx * cell + x - offsetX, cy * cell + y - offsetY)) share += 1
        }
      }
      const px = cx * cell + cell / 2 - offsetX
      const py = cy * cell + cell / 2 - offsetY
      const led = [...DOORS, ...PATHS].some((line) => offLine(px, py, line) <= 4.3)
      row.push(share / all >= 0.9 || led)
    }
    grid.push(row)
  }
  // the one largest connected floor
  const done = grid.map((row) => row.map(() => false))
  let top = []
  for (let y = 0; y < cells.height; y += 1) {
    for (let x = 0; x < cells.width; x += 1) {
      if (!grid[y][x] || done[y][x]) continue
      const part = [[x, y]]
      done[y][x] = true
      for (let at = 0; at < part.length; at += 1) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = part[at][0] + dx
          const ny = part[at][1] + dy
          if (grid[ny]?.[nx] && !done[ny][nx]) {
            done[ny][nx] = true
            part.push([nx, ny])
          }
        }
      }
      if (part.length > top.length) top = part
    }
  }
  const kept = grid.map((row) => row.map(() => false))
  top.forEach(([x, y]) => {
    kept[y][x] = true
  })
  return kept
}
