// Where a match may walk in the house (used by generate-house-map.mjs): the corridors and the rooms of the picture, not
// the walls, the furniture or the dark outside, so that a room is reached only through its door. All places are in the
// picture's own pixels (1024 x 800).

// The bare floor of the corridors and of the rooms with nothing in them: every pixel of exactly this colour is floor. The
// walls part those rooms from the corridors; the openings in the walls (their doors) are of this colour too.
export const BARE_FLOOR = [43, 45, 42]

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
  {
    name: 'store room',
    floor: [[292, 96], [386, 96], [413, 122], [413, 141], [292, 141]],
    furniture: [[290, 50, 329, 140], [326, 54, 386, 109], [382, 52, 399, 141], [397, 84, 416, 141]],
  },
  {
    name: 'fireplace room',
    floor: [201, 398, 425, 486],
    furniture: [
      [212, 383, 272, 446], [226, 429, 244, 446], [205, 406, 228, 486], [228, 461, 252, 485], [276, 340, 362, 403],
      [297, 409, 333, 453], [299, 455, 331, 487], [366, 401, 421, 471], [384, 458, 421, 487],
    ],
  },
  {
    name: 'music room',
    floor: [204, 528, 357, 656],
    furniture: [
      [207, 510, 233, 561], [236, 530, 275, 567], [291, 522, 346, 567], [209, 568, 247, 619], [274, 558, 301, 593],
      [336, 562, 357, 611], [264, 605, 313, 647], [331, 624, 356, 656], [206, 630, 240, 657],
    ],
  },
  // (the bathroom stands inside the garden's outline, so it comes first)
  {
    name: 'bathroom',
    floor: [664, 434, 782, 506],
    furniture: [
      [720, 421, 773, 453], [696, 420, 713, 447], [667, 430, 685, 450], [665, 446, 687, 470], [665, 465, 690, 506],
      [760, 453, 776, 486], [754, 481, 778, 506],
    ],
  },
  {
    name: 'indoor garden',
    floor: [
      [463, 364], [803, 364], [803, 531], [690, 531], [690, 512], [662, 512], [662, 503], [565, 503], [565, 534],
      [540, 534], [540, 503], [463, 503],
    ],
    furniture: [
      // the bathroom in it, the stairs, the tree and its bed, the seats, the pots and the mushrooms
      [659, 391, 785, 511], [569, 355, 689, 379], [558, 372, 666, 439], [579, 434, 646, 487], [466, 362, 492, 389],
      [474, 428, 532, 496], [502, 415, 526, 435], [505, 474, 527, 495], [572, 477, 594, 521], [635, 477, 660, 502],
      [518, 502, 535, 523], [649, 503, 687, 529],
    ],
  },
  {
    name: 'kitchen',
    floor: [[396, 515], [540, 515], [540, 534], [565, 534], [565, 515], [687, 515], [687, 628], [396, 628]],
    furniture: [
      [394, 505, 429, 628], [451, 533, 493, 617], [491, 540, 511, 604], [570, 524, 686, 563], [573, 505, 593, 523],
      [606, 569, 648, 594], [560, 610, 687, 628], [662, 595, 687, 622], [649, 503, 687, 529], [518, 502, 535, 523],
    ],
  },
  {
    name: 'shoe room',
    floor: [860, 508, 990, 586],
    furniture: [[862, 505, 881, 523], [882, 505, 990, 548], [961, 505, 990, 586]],
  },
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
    furniture: [[972, 198, 992, 234], [842, 315, 868, 343], [857, 341, 880, 358], [927, 312, 964, 342], [915, 354, 943, 374], [905, 367, 925, 381], [961, 371, 989, 398]],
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

// The two flights of stairs under the V, walked up from the lawn below them to under its walls (the steps only, not the
// rails along the V).
export const STAIRS = [
  [[574, 300], [622, 354], [621, 384], [574, 384]],
  [[686, 300], [686, 384], [647, 384], [647, 354]],
]

// Narrow ways with no room to spare, as lines to walk along, [x, y] after [x, y]: the garden's paths between its flower
// beds, the strip of corridor above the garden, the foot of the round table room and the side of the pool.
export const PATHS = [
  [[282, 150], [332, 150]],
  [[190, 123], [280, 123]],
  // the indoor garden's way round the tree: in front of its bed, up between it and the bathroom, and over the bathroom
  // to the lawn on the right and the bathroom's door
  [[540, 488], [560, 495], [638, 495], [652, 478], [652, 400], [668, 381], [790, 378], [794, 400], [794, 521], [724, 521]],
  // round the fireplace room's rug, from the door side to the armchair
  [[354, 406], [300, 405], [282, 414], [282, 448], [262, 454], [255, 478]],
  // between the music room's instruments, from the lower door
  [[348, 632], [330, 630], [322, 600], [300, 595], [262, 596], [254, 606], [252, 640], [264, 651], [318, 652]],
  [[300, 595], [312, 575], [330, 570], [348, 548]],
  // across the clock room, from its door to the bedroom's
  [[790, 243], [806, 255], [838, 252], [854, 244], [868, 249], [884, 246], [897, 232], [897, 214]],
  [[807, 706], [807, 682], [784, 682], [784, 617], [925, 617]],
  // from the lawn left of the tree to the foot of the left stairs
  [[540, 386], [560, 382], [590, 378]],
  // off the side of each flight of stairs, partway up, onto the dark floor beside it (and back)
  [[590, 358], [587, 338], [578, 328], [560, 327], [552, 327]],
  [[668, 358], [672, 334], [682, 320], [696, 318], [706, 318]],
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
  // the store room, past the end of its shelves
  [[318, 152], [323, 143], [336, 132]],
  // the small bare way up to the garden
  [[299, 146], [299, 182]],
  [[300, 295], [300, 320]],
  // the drawing room
  [[482, 290], [482, 322]],
  // the fireplace room: in at the right, over the head of the sofa
  [[442, 420], [423, 419], [420, 404], [390, 400], [352, 406]],
  // the music room's two doors
  [[346, 548], [372, 548]],
  [[346, 632], [372, 632]],
  // the indoor garden, from the corridor on its left
  [[442, 429], [474, 417]],
  // from the garden down into the kitchen, and into the bathroom
  [[552, 495], [552, 540]],
  [[724, 495], [724, 524]],
  // the clock room, from the corridor on its left, and on into the bedroom
  [[756, 243], [790, 243]],
  [[897, 184], [897, 236]],
  // the two sitting rooms on the right
  [[826, 381], [852, 381]],
  [[826, 469], [852, 469]],
  // the shoe room
  [[842, 560], [872, 560]],
]

export const inShape = (x, y, shape) => {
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
    if (STAIRS.some((flight) => inShape(px + 0.5, py + 0.5, flight))) return true
    const i = (py * width + px) * 4
    for (const room of ROOMS) {
      if (!inShape(px + 0.5, py + 0.5, room.floor)) continue
      return !room.furniture.some((thing) => inShape(px + 0.5, py + 0.5, thing))
    }
    return BARE_FLOOR.every((value, c) => Math.abs(rgba[i + c] - value) <= 4)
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
