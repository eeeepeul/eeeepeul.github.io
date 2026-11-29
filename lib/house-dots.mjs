// The house of box 6 drawn in the manner of the home page's plot of points (supplied picture): on black, over a ground of
// grid lines, the walls and the roof a dense mass of dark grey squares with a few pale flecks, the edges and window frames
// thick ragged clumps of bright squares of several sizes, and loose squares scattered round. The squares are made from the
// points of the supplied particle model (media/red-particle-house.glb), by the name of its parts and where they lie.

// the kinds of square: colour, side (pixels at a box HOUSE_DOT_HEIGHT high), the side of the little cube of the model
// that keeps one point, and how far a square's lightness may stray from the colour
export const HOUSE_DOT_HEIGHT = 170
export const HOUSE_DOTS = {
  wall: { colour: '#3d3d39', size: 2.2, cell: 0.13, stray: 0.22 },
  roof: { colour: '#33332f', size: 2.2, cell: 0.13, stray: 0.25 },
  speck: { colour: '#85857c', size: 1.6, cell: 0.58, stray: 0.35 },
  edge: { colour: '#d9d9cd', size: 2, cell: 0.15, stray: 0.2 },
  clump: { colour: '#efefe3', size: 3.6, cell: 0.36, stray: 0.12 },
  spark: { colour: '#e2e2d7', size: 1.8, cell: 0.95, stray: 0.35 },
  dust: { colour: '#6c6c65', size: 1.2, cell: 0, stray: 0.5 },
}
export const HOUSE_DUST = 360
export const HOUSE_RAGGED = 0.12 // how far the squares of an edge stray from it
export const HOUSE_FLECKS = 0.02 // the share of a surface's squares that are pale

// where the roof's own edges are, in the model's coordinates (x across, y along): the eaves, the ridge and the two ends
export function onRoofRim(x, y) {
  return Math.abs(x) > 2.72 || Math.abs(x) < 0.3 || Math.abs(y) > 1.82
}

// the kind of a point of a part of the model, at x, y in the model
export function houseDotKind(name, x = 0, y = 0) {
  if (/floating/i.test(name)) return 'spark'
  // (the pale particles lie all over the roof: those on its edges draw the edges, the rest are flecks)
  if (/roof.*ivory/i.test(name)) return onRoofRim(x, y) ? 'edge' : 'speck'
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

// the points each moved a little way at random, so that a line of them turns ragged
export function raggedPoints(points, reach, random = steadyRandom(5)) {
  return points.map((value) => value + (random() - 0.5) * 2 * reach)
}

// loose squares near the house: each a little way off one of its points, most of them close
export function dustPoints(points, count, reach, random = steadyRandom(7)) {
  const total = points.length / 3
  if (!total) return []
  return Array.from({ length: count }, () => {
    const from = Math.floor(random() * total) * 3
    return [0, 1, 2].map((axis) => points[from + axis] + (random() - 0.5) * 2 * reach * random())
  }).flat()
}

// the lines of the ground: how far they reach each way from the middle, the gap between the fine ones, every how many is a
// bright one, and how wide a bright one is (in the model's units)
export const HOUSE_GROUND = { reach: 18, gap: 1.1, bright: 4, width: 0.09, fine: '#34342f', line: '#a4a49b' }

// where the ground's lines stand across one direction: [place, is it a bright one]
export function groundLines({ reach, gap, bright } = HOUSE_GROUND) {
  const half = Math.floor(reach / gap)
  return Array.from({ length: half * 2 + 1 }, (_, index) => {
    const step = index - half
    // (the bright ones stand off the middle, so none runs straight under the house's centre)
    return [step * gap, (((step - 2) % bright) + bright) % bright === 0]
  })
}
