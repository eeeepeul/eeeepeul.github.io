import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { GARDEN, MUSHROOMS } from '../scripts/house-keep.mjs'
import { buildHousePicture } from '../scripts/house-picture.mjs'

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const source = await sharp(file('../scripts/house-plan-picture.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
// the picture as it is shown, before its grain
const { shown, heads } = buildHousePicture(source.data, source.info.width, source.info.height)
const supplied = (x, y) => Array.from(source.data.subarray((y * source.info.width + x) * 4, (y * source.info.width + x) * 4 + 3))
const shownAt = (x, y) => Array.from(shown.subarray((y * source.info.width + x) * 4, (y * source.info.width + x) * 4 + 3))

test('the flowers of the garden keep the colours they came in', () => {
  // an orange flower bed, a blue one and the soil between them
  const spots = [[240, 200], [350, 200], [250, 275], [345, 275], [300, 295]]
  spots.forEach(([x, y]) => assert.deepEqual(shownAt(x, y), supplied(x, y), `${x}:${y}`))
  assert.ok(spots.every(([x, y]) => x >= GARDEN[0] && x < GARDEN[2] && y >= GARDEN[1] && y < GARDEN[3]))
})

test('every mushroom keeps the colours it came in, its head too', async () => {
  assert.equal(MUSHROOMS.length, 24)
  for (const head of heads) {
    const own = head.rgba
    let same = 0
    let solid = 0
    for (let y = 0; y < head.height; y += 1) {
      for (let x = 0; x < head.width; x += 1) {
        const k = (y * head.width + x) * 4
        if (own[k + 3] !== 255) continue
        solid += 1
        const from = supplied(head.x + x, head.y + y)
        if (from.every((value, c) => Math.abs(own[k + c] - value) <= 1)) same += 1
      }
    }
    assert.ok(same / solid > 0.7, `${head.name}: ${same} of ${solid} pixels in their own colour`)
  }
})
