import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { GRAIN_SCALE, LOOKS, MATERIAL, sourceAt, toneAt, toned } from '../lib/house-grain.mjs'
import { buildHousePicture } from '../scripts/house-picture.mjs'

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const source = await sharp(file('../scripts/house-plan-picture.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { shown } = buildHousePicture(source.data, source.info.width, source.info.height)
const fine = await sharp(file('../public/media/house-map-room.png')).removeAlpha().raw().toBuffer({ resolveWithObject: true })

// the mean colour, and how far the lightness strays from its mean, over a box [left, top, right, bottom] of the picture
const measure = (data, channels, width, [left, top, right, bottom], offsetX = 0, offsetY = 0, k = 1) => {
  const sum = [0, 0, 0]
  const lights = []
  for (let y = (top + offsetY) * k; y < (bottom + offsetY) * k; y += 1) {
    for (let x = (left + offsetX) * k; x < (right + offsetX) * k; x += 1) {
      const i = (y * width + x) * channels
      for (let c = 0; c < 3; c += 1) sum[c] += data[i + c]
      lights.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2])
    }
  }
  const mean = lights.reduce((a, b) => a + b, 0) / lights.length
  return { colour: sum.map((value) => value / lights.length), stray: Math.sqrt(lights.reduce((a, b) => a + (b - mean) ** 2, 0) / lights.length) }
}
const before = (box) => measure(shown, 4, source.info.width, box)
const after = (box) => measure(fine.data, 3, fine.info.width, box, 88, 50, GRAIN_SCALE)

// bare parts of the picture
const LAWN = [480, 370, 510, 390]
const CORRIDOR = [240, 690, 380, 730]
const KITCHEN = [530, 575, 555, 600]

test('the picture of the house is twice as fine as the sheet', () => {
  assert.equal(GRAIN_SCALE, 2)
  assert.deepEqual([fine.info.width, fine.info.height], [2400, 1800])
})

test('the tone stays what it was: only the grain is new', () => {
  for (const box of [LAWN, CORRIDOR, KITCHEN, [230, 190, 290, 215], [300, 400, 360, 470], [60, 100, 200, 180]]) {
    const [a, b] = [before(box).colour, after(box).colour]
    a.forEach((value, c) => assert.ok(Math.abs(value - b[c]) < 5, `${box}: ${a.map(Math.round)} -> ${b.map(Math.round)}`))
  }
})

test('the lawn is grained most, a room’s floor less, and a corridor lies nearly flat', () => {
  const [lawn, kitchen, corridor] = [LAWN, KITCHEN, CORRIDOR].map((box) => after(box).stray)
  assert.ok(lawn > kitchen && kitchen > corridor * 2, `${lawn} ${kitchen} ${corridor}`)
  assert.ok(corridor < 4, `${corridor}`)
  assert.ok(LOOKS[MATERIAL.grass].strength > LOOKS[MATERIAL.floor].strength && LOOKS[MATERIAL.floor].strength > LOOKS[MATERIAL.flat].strength)
})

test('the marks are upright strokes, and the same every time', () => {
  // a mark of the grass is one fine pixel wide and three high: most fine pixels are as the one under them, few as the one beside
  let under = 0
  let beside = 0
  for (let v = 0; v < 90; v += 1) {
    for (let u = 0; u < 90; u += 1) {
      const here = toneAt(u, v, MATERIAL.grass)
      if (here === toneAt(u, v + 1, MATERIAL.grass)) under += 1
      if (here === toneAt(u + 1, v, MATERIAL.grass)) beside += 1
      assert.equal(here, toneAt(u, v, MATERIAL.grass))
    }
  }
  assert.ok(under > beside * 1.4, `${under} ${beside}`)
  assert.deepEqual(toned([100, 120, 80], 0, MATERIAL.grass), [100, 120, 80])
})

test('edges slip a fine pixel at most, more where things grow than on a wall', () => {
  const slipped = (material) => {
    let count = 0
    for (let v = 0; v < 200; v += 1) {
      for (let u = 0; u < 200; u += 1) {
        const [x, y] = sourceAt(u, v, 100, 100, () => material)
        const [dx, dy] = [x - Math.floor(u / 2), y - Math.floor(v / 2)]
        assert.ok(Math.abs(dx) <= 1 && Math.abs(dy) <= 1)
        if (dx || dy) count += 1
      }
    }
    return count
  }
  assert.ok(slipped(MATERIAL.grass) > slipped(MATERIAL.thing) && slipped(MATERIAL.thing) > slipped(MATERIAL.flat))
})
