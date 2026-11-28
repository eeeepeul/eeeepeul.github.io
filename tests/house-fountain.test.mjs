import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

import { HouseInteriorTilemap } from '../components/site/HouseInteriorTilemap.mjs'
import { HOUSE_FOUNTAIN } from '../lib/house-fountain-frames.mjs'
import { isWater } from '../scripts/house-fountain.mjs'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
const strip = await sharp(Buffer.from(HOUSE_FOUNTAIN.src.split(',')[1], 'base64')).raw().toBuffer({ resolveWithObject: true })
const sheet = await sharp(fileURLToPath(new URL('../public/media/house-map-room.png', import.meta.url))).raw().toBuffer({ resolveWithObject: true })
const pose = (frame, x, y) => Array.from(strip.data.subarray((y * strip.info.width + frame * HOUSE_FOUNTAIN.width + x) * 4, (y * strip.info.width + frame * HOUSE_FOUNTAIN.width + x) * 4 + 4))

test('the fountain has four poses side by side, each different, over water only (but for the spray above the spout)', () => {
  const { width, height, frames, x: left, y: top } = HOUSE_FOUNTAIN
  assert.deepEqual([strip.info.width, strip.info.height, frames], [width * 4, height, 4])
  const seen = new Set()
  for (let frame = 0; frame < frames; frame += 1) {
    const drawn = []
    let offWater = 0
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const [r, g, b, a] = pose(frame, x, y)
        if (!a) continue
        drawn.push(`${x},${y},${r},${g},${b}`)
        const i = ((top + y) * sheet.info.width + left + x) * sheet.info.channels
        if (!isWater([sheet.data[i], sheet.data[i + 1], sheet.data[i + 2]])) offWater += 1
      }
    }
    assert.ok(drawn.length > 60, `pose ${frame} changes ${drawn.length} pixels`)
    // only the drops of the spray leave the water: three at most
    assert.ok(offWater <= 3, `pose ${frame} paints ${offWater} pixels off the water`)
    seen.add(drawn.join(';'))
  }
  assert.equal(seen.size, frames)
})

test('the room shows the poses in turn in jumps, and holds still for those who ask for less motion', () => {
  const html = renderToStaticMarkup(createElement(HouseInteriorTilemap))
  assert.match(html, /class="house-fountain"[^>]*background-size:400% 100%/)
  assert.match(css, /\.house-fountain\s*\{[^}]*animation:\s*house-fountain-flow 0\.64s steps\(4, jump-none\) infinite/)
  assert.match(css, /prefers-reduced-motion: reduce[^{]*\{\s*\.house-mushroom-head,\s*\.house-fountain\s*\{\s*animation: none !important/)
})
