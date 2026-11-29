// The big clock on the floor of the clock room: it tells the time in Korea. Its dial lies flat and is seen at a slant, so
// it is an oval, wider than it is high. All places are in pixels of the sheet the picture of the house lies in
// (1200 x 900); the hands are drawn on that same grid, so they are pixel art like the rest.

// the part of the sheet the hands are drawn in, and in it the middle of the dial and how far the dial reaches
export const HOUSE_CLOCK = Object.freeze({
  x: 920,
  y: 294,
  width: 72,
  height: 44,
  centre: Object.freeze({ x: 35.5, y: 21.5 }),
  radius: Object.freeze({ x: 28, y: 13.5 }),
})

import { GRAIN_SCALE, MATERIAL, toneAt, toned } from './house-grain.mjs'

const HAND = '#231401'
const SECOND = '#8c2c14'
const HUB = '#9b6a44'
const SHADOW = 'rgba(0, 0, 0, 0.3)' // as every shadow in the house, up and to the right

const seoul = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Seoul',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hourCycle: 'h23',
})

// the time it is in Korea at a moment
export function seoulTime(moment) {
  const parts = Object.fromEntries(seoul.formatToParts(moment).map(({ type, value }) => [type, value]))
  return { hours: Number(parts.hour) % 24, minutes: Number(parts.minute), seconds: Number(parts.second) }
}

// how far round each hand is, in turns of the dial (0 is twelve o'clock)
export const handTurns = ({ hours, minutes, seconds }) => ({
  hour: ((hours % 12) + minutes / 60) / 12,
  minute: (minutes + seconds / 60) / 60,
  second: seconds / 60,
})

// the pixels of a straight line from one pixel to another
function line([x0, y0], [x1, y1]) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
  return Array.from({ length: steps + 1 }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps)])
}

// the pixels of a hand: so far round, so long (a share of the dial), one or two pixels thick
function hand(turn, length, thick) {
  const { centre, radius } = HOUSE_CLOCK
  const angle = turn * Math.PI * 2
  const from = [Math.floor(centre.x), Math.floor(centre.y)]
  const to = [Math.round(centre.x - 0.5 + Math.sin(angle) * radius.x * length), Math.round(centre.y - 0.5 - Math.cos(angle) * radius.y * length)]
  const pixels = line(from, to)
  if (thick < 2) return pixels
  // the second row lies beside the first, across the way the hand points
  const upright = Math.abs(to[1] - from[1]) > Math.abs(to[0] - from[0])
  return [...pixels, ...pixels.map(([x, y]) => (upright ? [x + 1, y] : [x, y + 1]))]
}

// every pixel to draw at a moment, in the order to draw them: [x, y, colour] in the clock's part of the sheet
export function clockPixels(moment) {
  const turns = handTurns(seoulTime(moment))
  const hands = [
    [hand(turns.hour, 0.56, 2), HAND],
    [hand(turns.minute, 0.86, 1), HAND],
    [hand(turns.second, 0.92, 1), SECOND],
  ]
  const { centre } = HOUSE_CLOCK
  const hub = []
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -2; dx <= 2; dx += 1) if (Math.abs(dx) < 2 || dy === 0) hub.push([Math.floor(centre.x) + dx, Math.floor(centre.y) + dy])
  }
  const covered = new Set([...hands.flatMap(([pixels]) => pixels), ...hub].map(([x, y]) => `${x}:${y}`))
  const shadows = new Map()
  hands.forEach(([pixels]) =>
    pixels.forEach(([x, y]) => {
      const key = `${x + 2}:${y - 1}`
      if (!covered.has(key)) shadows.set(key, [x + 2, y - 1, SHADOW])
    })
  )
  return [
    ...shadows.values(),
    ...hands.flatMap(([pixels, colour]) => pixels.map(([x, y]) => [x, y, colour])),
    ...hub.map(([x, y]) => [x, y, HUB]),
  ]
}

// the same pixels drawn in the house's grain, as everything in it is: each as GRAIN_SCALE across and down, its mark of
// the grain that of its place in the sheet
export function grainedClockPixels(moment) {
  return clockPixels(moment).flatMap(([x, y, colour]) =>
    Array.from({ length: GRAIN_SCALE ** 2 }, (_, i) => {
      const u = x * GRAIN_SCALE + (i % GRAIN_SCALE)
      const v = y * GRAIN_SCALE + Math.floor(i / GRAIN_SCALE)
      if (!colour.startsWith('#')) return [u, v, colour]
      const own = [1, 3, 5].map((from) => parseInt(colour.slice(from, from + 2), 16))
      const shown = toned(own, toneAt(HOUSE_CLOCK.x * GRAIN_SCALE + u, HOUSE_CLOCK.y * GRAIN_SCALE + v, MATERIAL.thing), MATERIAL.thing)
      return [u, v, `rgb(${shown.join(', ')})`]
    })
  )
}
