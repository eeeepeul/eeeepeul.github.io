import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { NAMED, PALETTE, inPalette, runOf } from '../scripts/house-palette.mjs'

const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
const swatches = new Set(PALETTE.map((hex) => rgb(hex).join(',')))

test('every colour becomes one of the palette, and the large floors and walls the ones named for them', () => {
  assert.ok(PALETTE.length <= 40, `${PALETTE.length} colours`)
  assert.ok(NAMED.every(([, hex]) => PALETTE.includes(hex)))
  for (let r = 0; r < 256; r += 51) {
    for (let g = 0; g < 256; g += 51) {
      for (let b = 0; b < 256; b += 51) assert.ok(swatches.has(inPalette([r, g, b]).join(',')))
    }
  }
  assert.deepEqual(inPalette([43, 45, 41]), rgb('#2b2d2b'))
  assert.deepEqual(inPalette([238, 239, 188]), rgb('#dce4a3'))
  // things are repainted by the run of their hue: red and wood in rust, leaves in green, blue in teal, stone in grey
  assert.equal(runOf([214, 58, 24]), 'rust')
  assert.equal(runOf([122, 70, 36]), 'rust')
  assert.equal(runOf([80, 130, 50]), 'green')
  assert.equal(runOf([40, 80, 130]), 'teal')
  assert.equal(runOf([128, 128, 126]), 'grey')
  assert.equal(runOf([236, 214, 170]), 'khaki')
  const [red, green, blue] = inPalette([214, 58, 24])
  assert.ok(red > green * 1.5 && red > blue * 2)
})

test('a room with a floor of its own is painted by where the pixel lies', () => {
  // the red sitting room's floor becomes the dull teal there, and stays rust anywhere else
  assert.deepEqual(inPalette([112, 36, 28], 900, 450), rgb('#345353'))
  assert.equal(runOf([112, 36, 28]), 'rust')
  assert.notDeepEqual(inPalette([112, 36, 28], 100, 100), rgb('#345353'))
})

test('the picture the page shows is in the palette (but for the shadows, the mushrooms and the garden)', async () => {
  const file = fileURLToPath(new URL('../public/media/house-map-room.png', import.meta.url))
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  let inside = 0
  const pixels = info.width * info.height
  for (let i = 0; i < data.length; i += info.channels) if (swatches.has(`${data[i]},${data[i + 1]},${data[i + 2]}`)) inside += 1
  assert.ok(inside / pixels > 0.93, `${((100 * inside) / pixels).toFixed(1)}% of the pixels are of the palette`)
})
