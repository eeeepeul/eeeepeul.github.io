// How a match walks among the others: freely, passing and crossing them as it comes, but never going along with one as if
// the two were a pair: if two stay close going the same way, the one behind stops a moment and then goes somewhere else.
// Each also starts when it likes and stands a while where it gets to, so the matches do not all set out together. (Their
// words are kept from lying over one another on the page, lib/word-layout.mjs.)

import { advanceWanderState } from './house-interior-navigation.mjs'

// how close is close, in cells of the floor: to the sides, and up and down
export const CLOSE = Object.freeze({ x: 6, y: 4 })
export const TOGETHER_FOR = 0.8 // seconds close and going the same way before the one behind drops out
export const PAUSE = Object.freeze({ least: 1.2, more: 2 }) // seconds it then stands
export const START_WAIT = 4 // seconds: a match sets out some time within these
export const REST = 3 // seconds: and stands up to so long where it gets to

// how near two places are: under 1, close
export const nearTo = (a, b) => Math.hypot((a.x - b.x) / CLOSE.x, (a.y - b.y) / CLOSE.y)

const onCell = ({ x, y }) => Number.isInteger(x) && Number.isInteger(y)

// the way a match is going, as a step of length 1; null while it stands
const headingOf = (from, to) => {
  const far = Math.hypot(to.x - from.x, to.y - from.y)
  return far > 1e-6 ? { x: (to.x - from.x) / far, y: (to.y - from.y) / far } : null
}

// is `other` a companion of one at `place` going `heading`: close, going much the same way, and not behind it?
export const isCompanion = (place, heading, other) =>
  Boolean(heading && other.heading) &&
  nearTo(place, other) < 1 &&
  heading.x * other.heading.x + heading.y * other.heading.y > 0.5 &&
  (other.x - place.x) * heading.x + (other.y - place.y) * heading.y > -0.5

// the match's state a moment (`seconds`) on; `others` are the states of the other matches
export function walkAmongOthers(state, navigation, seconds, speed, others, random = Math.random) {
  if (state.rest > 0) return { ...state, rest: state.rest - seconds, heading: null }
  // stopped between two cells, it first goes on to one of them, so it never cuts across a corner of the floor
  if (!state.path?.length && !onCell(state)) {
    const end = [
      { x: Math.floor(state.x), y: Math.floor(state.y) },
      { x: Math.ceil(state.x), y: Math.ceil(state.y) },
    ].find(({ x, y }) => navigation.isWalkable(x, y))
    if (end) state = { ...state, path: [end], target: end }
  }
  const next = advanceWanderState(state, navigation, seconds, random, speed)
  const heading = headingOf(state, next)
  const together = others.some((other) => isCompanion(next, heading, other)) ? (state.together ?? 0) + seconds : 0
  // too long side by side: it stands, and afterwards chooses somewhere else to go
  if (together > TOGETHER_FOR) {
    return { ...next, path: [], target: null, rest: PAUSE.least + random() * PAUSE.more, together: 0, heading: null }
  }
  // arrived: it stands a while before it goes on
  const arrived = !next.path.length && state.path?.length
  return { ...next, rest: arrived ? random() * REST : 0, together, heading }
}

// the place nearest `wanted` where no other stands close
export function freePlaceNear(wanted, navigation, others) {
  const free = navigation.walkableCells.filter((cell) => others.every((other) => nearTo(cell, other) >= 1))
  if (!free.length) return navigation.resolveWalkableCell(wanted)
  const far = (cell) => Math.hypot(cell.x - wanted.x, cell.y - wanted.y)
  return free.reduce((a, b) => (far(b) < far(a) ? b : a))
}
