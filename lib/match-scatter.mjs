// Where a match first stands: somewhere of its own, well away from the others, so the house is lived in all over from the
// start instead of the matches setting out side by side.

const TRIES = 80

// Of so many places drawn from `cells` ({ x, y }), the one farthest from every place `taken`.
export function scatterCell(cells, taken, random = Math.random, tries = TRIES) {
  const draw = () => cells[Math.min(cells.length - 1, Math.floor(random() * cells.length))]
  let best = draw()
  let bestFar = -1
  for (let n = 0; n < tries && taken.length; n += 1) {
    const cell = draw()
    const far = Math.min(...taken.map(({ x, y }) => Math.hypot(x - cell.x, y - cell.y)))
    if (far > bestFar) {
      best = cell
      bestFar = far
    }
  }
  return best
}
