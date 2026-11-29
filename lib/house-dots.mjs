// The house of box 6 drawn as dots, as the home page's globe of dots is: on black, the walls and the roof a close grid of
// small grey dots, the edges and window frames scattered bright ones, and a thin dust of dim dots round the whole. The
// dots are thinned from the points of the supplied particle model (media/red-particle-house.glb), by the name of its parts.

// the kinds of dot: their colour, how large (pixels at a box HOUSE_DOT_HEIGHT high), the side of the little cube of the
// model that keeps one dot, and how far a dot's lightness may stray from the colour
export const HOUSE_DOT_HEIGHT = 170
export const HOUSE_DOTS = {
  wall: { colour: '#77776f', size: 1, cell: 0.2, stray: 0.3 },
  roof: { colour: '#5c5c55', size: 1, cell: 0.2, stray: 0.35 },
  ridge: { colour: '#c9c9bf', size: 1, cell: 0.42, stray: 0.4 },
  edge: { colour: '#dcdcd1', size: 1.2, cell: 0.14, stray: 0.35 },
  spark: { colour: '#f2f2e8', size: 1.3, cell: 0.75, stray: 0.2 },
  dust: { colour: '#77776f', size: 1, cell: 0, stray: 0.5 },
}
export const HOUSE_DUST = 520

export function houseDotKind(name) {
  if (/floating/i.test(name)) return 'spark'
  // (the pale particles lie all over the roof, and only at the edges and windows of the walls)
  if (/roof.*ivory/i.test(name)) return 'ridge'
  if (/ivory/i.test(name)) return 'edge'
  if (/charcoal|roof/i.test(name)) return 'roof'
  return 'wall'
}

// keeps one point (the mean) of each little cube of side `cell` that has any; points is [x, y, z, x, y, z, ...]
export function thinPoints(points, cell) {
  const cubes = new Map()
  for (let index = 0; index < points.length; index += 3) {
    const key = `${Math.floor(points[index] / cell)},${Math.floor(points[index + 1] / cell)},${Math.floor(points[index + 2] / cell)}`
    const cube = cubes.get(key)
    if (cube) {
      cube[0] += points[index]
      cube[1] += points[index + 1]
      cube[2] += points[index + 2]
      cube[3] += 1
    } else cubes.set(key, [points[index], points[index + 1], points[index + 2], 1])
  }
  return Array.from(cubes.values()).flatMap(([x, y, z, count]) => [x / count, y / count, z / count])
}

// numbers from 0 to 1 that come out the same every time
export function steadyRandom(seed = 1) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

// dim dots near the house: each a little way off one of its points, most of them close
export function dustPoints(points, count, reach, random = steadyRandom(7)) {
  const total = points.length / 3
  if (!total) return []
  return Array.from({ length: count }, () => {
    const from = Math.floor(random() * total) * 3
    return [0, 1, 2].map((axis) => points[from + axis] + (random() - 0.5) * 2 * reach * random())
  }).flat()
}
