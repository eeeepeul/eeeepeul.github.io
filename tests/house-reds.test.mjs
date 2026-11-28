import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { PALETTE } from '../scripts/house-palette.mjs'
import { BEDROOM_BOX, BRIGHT_RUST, RED_RUNS, ROOMS_BOX, RUG, THINGS, isRedFloor } from '../scripts/house-reds.mjs'

const file = fileURLToPath(new URL('../public/media/house-map-room.png', import.meta.url))
const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
// a pixel of the picture (it lies 88, 50 into the sheet), as a hex colour
const hex = (x, y) => {
  const i = ((y + 50) * info.width + x + 88) * info.channels
  return `#${[0, 1, 2].map((c) => data[i + c].toString(16).padStart(2, '0')).join('')}`
}
const count = (left, top, right, bottom) => {
  const found = new Map()
  for (let y = top; y < bottom; y += 1) for (let x = left; x < right; x += 1) found.set(hex(x, y), (found.get(hex(x, y)) ?? 0) + 1)
  return found
}

test('the round rug is one even colour, not speckled', () => {
  // a patch of the rug clear of the cushion and slippers
  const patch = count(897, 367, 904, 376)
  assert.deepEqual([...patch.keys()], [RUG.middle])
})

test('the coffee table and the butterfly chair are painted in their own runs, with none of the floor in them', () => {
  const table = count(916, 452, 922, 466)
  assert.ok([...table.keys()].every((colour) => RED_RUNS.wood.includes(colour)), [...table.keys()].join(' '))
  const chair = count(954, 486, 962, 490)
  assert.ok([...chair.keys()].every((colour) => RED_RUNS.leather.includes(colour)), [...chair.keys()].join(' '))
})

test('the red floor is told from the red and brown things on it', () => {
  assert.ok(isRedFloor([112, 36, 28]))
  assert.ok(!isRedFloor([128, 72, 38])) // wood
  assert.ok(THINGS.every(([run, left, top, right, bottom]) => run in RED_RUNS && right > left && bottom > top))
})

test('they are painted only in colours of the map palette, so they sit with the rest', () => {
  ;[...Object.values(RED_RUNS).flat(), RUG.middle, RUG.edge].forEach((colour) => assert.ok(PALETTE.includes(colour), colour))
})

test('no dots of bright rust are left in the two rooms', () => {
  const [left, top, right, bottom] = ROOMS_BOX
  assert.equal(count(left, top, right, bottom).get(BRIGHT_RUST), undefined)
})

test('the bedroom: the woven rug is one even khaki, and the desk a clean brown', () => {
  assert.deepEqual([...count(856, 140, 862, 150).keys()], [RUG.middle])
  const desk = count(853, 76, 860, 82)
  assert.ok([...desk.keys()].every((colour) => RED_RUNS.wood.includes(colour)), [...desk.keys()].join(' '))
  const [left, top, right, bottom] = BEDROOM_BOX
  assert.equal(count(left, top, right, bottom).get(BRIGHT_RUST), undefined)
})
