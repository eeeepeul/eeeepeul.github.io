import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { LIGHTS, lightAt, lightUp } from '../scripts/house-lights.mjs'
import { MUSHROOM_HEADS } from '../scripts/house-mushrooms.mjs'

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const { data, info } = await sharp(file('../scripts/house-plan-picture.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { width, height } = info
const lit = lightUp(data, width, height)
const lum = (buffer, x, y) => {
  const i = (y * width + x) * 4
  return 0.299 * buffer[i] + 0.587 * buffer[i + 1] + 0.114 * buffer[i + 2]
}
const strongest = (x, y) => Math.max(...LIGHTS.map((lamp) => lightAt(lamp, x, y)))

test('a lamp lights what lies round it, and nothing is made darker', () => {
  assert.equal(LIGHTS.length, 10)
  // the floor beside the left lamp of the front steps, and the rug by the fireplace room's armchair lamp
  for (const [x, y] of [[480, 706], [228, 424]]) assert.ok(lum(lit, x, y) > lum(data, x, y) + 12, `${x}:${y}`)
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c += 1) assert.ok(lit[i + c] >= data[i + c])
    assert.equal(lit[i + 3], data[i + 3])
  }
})

test('the light fades softly to nothing: no edge, neither in the open nor at the edge of a room', () => {
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const here = strongest(x, y)
      assert.ok(Math.abs(here - strongest(x + 1, y)) < 0.1 && Math.abs(here - strongest(x, y + 1)) < 0.1, `${x}:${y}`)
    }
  }
  // far from every lamp the picture is as it was
  for (const [x, y] of [[120, 150], [600, 580], [300, 740], [880, 450]]) assert.equal(lum(lit, x, y), lum(data, x, y))
})

test('no light falls on a moving mushroom head, which is a picture of its own', () => {
  for (const [name, left, top, right, bottom] of MUSHROOM_HEADS) {
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) assert.equal(strongest(x, y), 0, `${name} ${x}:${y}`)
    }
  }
})
