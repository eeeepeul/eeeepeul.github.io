import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

import { HouseInteriorTilemap } from '../components/site/HouseInteriorTilemap.mjs'
import { HOUSE_FLOWERS } from '../lib/house-flower-frames.mjs'
import { FLOWER_BEDS, flowerFrames, leanAt } from '../scripts/house-flowers.mjs'
import { buildHousePicture } from '../scripts/house-picture.mjs'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
const strip = await sharp(Buffer.from(HOUSE_FLOWERS.src.split(',')[1], 'base64')).raw().toBuffer({ resolveWithObject: true })
const source = await sharp(fileURLToPath(new URL('../scripts/house-plan-picture.png', import.meta.url))).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
// the picture before its grain, and the flowers' poses over it
const { shown } = buildHousePicture(source.data, source.info.width, source.info.height)
const flowers = flowerFrames(shown, source.info.width)
const { x: left, y: top, width, height, frames } = flowers
const pose = (frame, x, y) => Array.from(flowers.rgba.subarray((y * width * frames + frame * width + x) * 4, (y * width * frames + frame * width + x) * 4 + 4))
const still = (x, y) => Array.from(shown.subarray(((top + y) * source.info.width + left + x) * 4, ((top + y) * source.info.width + left + x) * 4 + 3))

test('the flowers have four poses side by side, each different, and every bed moves in each', () => {
  assert.equal(frames, 4)
  const seen = new Set()
  for (let frame = 0; frame < frames; frame += 1) {
    const drawn = []
    const perBed = FLOWER_BEDS.map(() => 0)
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const [r, g, b, a] = pose(frame, x, y)
        if (!a) continue
        drawn.push(`${x},${y},${r},${g},${b}`)
        const [px, py] = [x + left, y + top]
        FLOWER_BEDS.forEach((bed, index) => {
          const xs = bed.map(([bx]) => bx)
          const ys = bed.map(([, by]) => by)
          if (px >= Math.min(...xs) && px < Math.max(...xs) && py >= Math.min(...ys) && py < Math.max(...ys)) perBed[index] += 1
        })
      }
    }
    perBed.forEach((count, index) => assert.ok(count > 300, `pose ${frame}, bed ${index}: ${count} pixels`))
    seen.add(drawn.join(';'))
  }
  assert.equal(seen.size, frames)
})

test('a flower leans by one picture pixel at most: each pixel of a pose is the picture beside it', () => {
  for (let frame = 0; frame < frames; frame += 1) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const [r, g, b, a] = pose(frame, x, y)
        if (!a) continue
        const beside = [still(x - 1, y), still(x + 1, y)].map((rgb) => rgb.join())
        assert.ok(beside.includes([r, g, b].join()), `pose ${frame} at ${x}:${y}`)
      }
    }
  }
  // out to one side, back, out to the other
  assert.deepEqual([0, 1, 2, 3].map((frame) => leanAt(0, 0, frame)), [0, 1, 0, -1])
})

test('the fountain, the two potted plants and the feet of the flowers keep still', () => {
  // the fountain's spout and basin, the pots, and the stems along the foot of the lower beds
  const places = [[299, 215], [299, 240], [225, 190], [374, 290], [250, 301], [340, 301]]
  for (const [px, py] of places) {
    for (let frame = 0; frame < frames; frame += 1) assert.equal(pose(frame, px - left, py - top)[3], 0, `${px}:${py}`)
  }
})

test('the page has those poses in the grain, twice as fine, in their place on the sheet', () => {
  assert.deepEqual([HOUSE_FLOWERS.x, HOUSE_FLOWERS.y, HOUSE_FLOWERS.width, HOUSE_FLOWERS.height], [left + 88, top + 50, width, height])
  assert.deepEqual([strip.info.width, strip.info.height], [width * frames * 2, height * 2])
})

test('the room shows the poses in turn in jumps, and holds the flowers still for those who ask for less motion', () => {
  const html = renderToStaticMarkup(createElement(HouseInteriorTilemap))
  assert.match(html, /class="house-flowers"[^>]*background-size:400% 100%/)
  assert.match(css, /\.house-flowers\s*\{[^}]*animation:\s*house-fountain-flow 1\.6s steps\(4, jump-none\) infinite/)
  assert.match(css, /prefers-reduced-motion: reduce[^{]*\{\s*\.house-flowers\s*\{\s*display: none/)
})
