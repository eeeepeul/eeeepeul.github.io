import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

import { HouseInteriorTilemap } from '../components/site/HouseInteriorTilemap.mjs'
import { HOUSE_FOUNTAIN } from '../lib/house-fountain-frames.mjs'
import { fountainFrames, isWater } from '../scripts/house-fountain.mjs'
import { buildHousePicture } from '../scripts/house-picture.mjs'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
const strip = await sharp(Buffer.from(HOUSE_FOUNTAIN.src.split(',')[1], 'base64')).raw().toBuffer({ resolveWithObject: true })
const source = await sharp(fileURLToPath(new URL('../scripts/house-plan-picture.png', import.meta.url))).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
// the picture before its grain, and the water's poses over it
const { shown } = buildHousePicture(source.data, source.info.width, source.info.height)
const water = fountainFrames(shown, source.info.width)
const pose = (frame, x, y) => Array.from(water.rgba.subarray((y * water.width * water.frames + frame * water.width + x) * 4, (y * water.width * water.frames + frame * water.width + x) * 4 + 4))

test('the fountain has four poses side by side, each different, over water only (but for the spray above the spout)', () => {
  const { width, height, frames, x: left, y: top } = water
  const seen = new Set()
  for (let frame = 0; frame < frames; frame += 1) {
    const drawn = []
    let offWater = 0
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const [r, g, b, a] = pose(frame, x, y)
        if (!a) continue
        drawn.push(`${x},${y},${r},${g},${b}`)
        const i = ((top + y) * source.info.width + left + x) * 4
        if (!isWater([shown[i], shown[i + 1], shown[i + 2]])) offWater += 1
      }
    }
    assert.ok(drawn.length > 60, `pose ${frame} changes ${drawn.length} pixels`)
    // only the drops of the spray leave the water: three at most
    assert.ok(offWater <= 3, `pose ${frame} paints ${offWater} pixels off the water`)
    seen.add(drawn.join(';'))
  }
  assert.equal(seen.size, frames)
})

test('the page has those poses in the grain, twice as fine, in their place on the sheet', () => {
  assert.deepEqual([HOUSE_FOUNTAIN.x, HOUSE_FOUNTAIN.y, HOUSE_FOUNTAIN.width, HOUSE_FOUNTAIN.height], [water.x + 88, water.y + 50, water.width, water.height])
  assert.deepEqual([strip.info.width, strip.info.height], [water.width * water.frames * 2, water.height * 2])
  for (let frame = 0; frame < water.frames; frame += 1) {
    let drawn = 0
    for (let y = 0; y < strip.info.height; y += 1) {
      for (let x = 0; x < water.width * 2; x += 1) if (strip.data[(y * strip.info.width + frame * water.width * 2 + x) * 4 + 3]) drawn += 1
    }
    assert.ok(drawn > 200, `pose ${frame} changes ${drawn} fine pixels`)
  }
})

test('the room shows the poses in turn in jumps, and holds still for those who ask for less motion', () => {
  const html = renderToStaticMarkup(createElement(HouseInteriorTilemap))
  assert.match(html, /class="house-fountain"[^>]*background-size:400% 100%/)
  assert.match(css, /\.house-fountain\s*\{[^}]*animation:\s*house-fountain-flow 0\.64s steps\(4, jump-none\) infinite/)
  assert.match(css, /prefers-reduced-motion: reduce[^{]*\{\s*\.house-mushroom-head,\s*\.house-fountain\s*\{\s*animation: none !important/)
})
