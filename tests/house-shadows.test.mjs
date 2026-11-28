import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { inPalette } from '../scripts/house-palette.mjs'
import { KEEP, PLACES, SHADE, tidyShadows } from '../scripts/house-shadows.mjs'

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const load = (path) => sharp(file(path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { data, info } = await load('../scripts/house-plan-picture.png')
const tidied = tidyShadows(data, info.width, info.height)
const at = (buffer, x, y) => Array.from(buffer.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 3))

test('only the places where shadows lie are touched, and the screen room desks and chairs in them are left alone', () => {
  const placed = (x, y) => PLACES.some(([, left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom)
  for (let y = 0; y < info.height; y += 1) {
    for (let x = 0; x < info.width; x += 1) {
      if (!placed(x, y)) assert.deepEqual(at(tidied, x, y), at(data, x, y), `${x}:${y} changed`)
    }
  }
  assert.equal(KEEP.length, 6)
  // a pixel in the middle of each desk and chair
  ;[[48, 90], [155, 90], [82, 98], [118, 98]].forEach(([x, y]) => assert.deepEqual(at(tidied, x, y), at(data, x, y)))
})

test('on the corridor floor no shadow is darker than the one depth, and the near black blobs are gone', () => {
  const floor = [43, 45, 41]
  const deepest = floor.map((value) => Math.round(value * (1 - SHADE)))
  PLACES.filter(([name]) => name === 'corridorBlob').forEach(([, left, top, right, bottom]) => {
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const before = at(data, x, y)
        const share = before[1] / floor[1]
        // pixels that were bare floor or a dark shadow of its colour
        if (share < 0.08 || share >= 0.94 || before.some((v, c) => Math.abs(v - floor[c] * share) > 7)) continue
        at(tidied, x, y).forEach((value, c) => assert.ok(value >= deepest[c] - 1, `${x}:${y} is ${value}`))
      }
    }
  })
})

test('the picture the page shows is the tidied one, in the palette', async () => {
  const shown = await load('../public/media/house-map-room.png')
  // the shadow beside the left cushion by the front door (picture 443, 715; the picture lies 88, 50 into the sheet)
  const i = ((715 + 50) * shown.info.width + 443 + 88) * shown.info.channels
  const painted = tidyShadows(data, info.width, info.height, inPalette)
  assert.deepEqual(Array.from(shown.data.subarray(i, i + 3)), at(painted, 443, 715))
  assert.notDeepEqual(at(painted, 443, 715), at(painted, 443, 680))
})
