import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

import { HouseInteriorTilemap } from '../components/site/HouseInteriorTilemap.mjs'
import { HOUSE_FIRE } from '../lib/house-fire-frames.mjs'
import { FIRE_BOX, FIRE_FRAMES, PANES, fireFrames, heatAt, inPane } from '../scripts/house-fire.mjs'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
const fire = fireFrames()
const pose = (frame, x, y) => Array.from(fire.rgba.subarray(((y - fire.y) * fire.width * fire.frames + frame * fire.width + x - fire.x) * 4, ((y - fire.y) * fire.width * fire.frames + frame * fire.width + x - fire.x) * 4 + 4))

test('the fire has six poses, each different, drawn only behind the panes of the firebox', () => {
  assert.equal(FIRE_FRAMES, 6)
  const seen = new Set()
  for (let frame = 0; frame < FIRE_FRAMES; frame += 1) {
    const drawn = []
    for (let y = FIRE_BOX[1]; y < FIRE_BOX[3]; y += 1) {
      for (let x = FIRE_BOX[0]; x < FIRE_BOX[2]; x += 1) {
        const [r, g, b, a] = pose(frame, x, y)
        assert.equal(a, inPane(x, y) ? 255 : 0, `pose ${frame} at ${x}:${y}`)
        drawn.push(`${r},${g},${b}`)
      }
    }
    seen.add(drawn.join(';'))
  }
  assert.equal(seen.size, FIRE_FRAMES)
  assert.equal(PANES.length, 2)
})

test('the flames are hottest at their root, and their tongues rise and fall from pose to pose', () => {
  const foot = FIRE_BOX[3] - 1
  const head = FIRE_BOX[1] + 1
  for (let frame = 0; frame < FIRE_FRAMES; frame += 1) {
    assert.ok(heatAt(312, foot, frame) > 0.74 && heatAt(320, foot, frame) > 0.74, `pose ${frame}`)
    assert.ok(heatAt(309, head, frame) <= 0.04, `pose ${frame} reaches the top at the side`)
  }
  // how high the fire stands in a column of each pane changes
  for (const x of [312, 319]) {
    const heights = Array.from({ length: FIRE_FRAMES }, (_, frame) => {
      let y = FIRE_BOX[1]
      while (y < foot && heatAt(x, y, frame) <= 0.04) y += 1
      return FIRE_BOX[3] - y
    })
    assert.ok(Math.max(...heights) - Math.min(...heights) >= 3, `${x}: ${heights}`)
  }
})

test('the page has the poses in the grain, in their place on the sheet', async () => {
  assert.deepEqual([HOUSE_FIRE.x, HOUSE_FIRE.y, HOUSE_FIRE.width, HOUSE_FIRE.height, HOUSE_FIRE.frames], [fire.x + 88, fire.y + 50, fire.width, fire.height, 6])
  const { info } = await sharp(Buffer.from(HOUSE_FIRE.src.split(',')[1], 'base64')).raw().toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height], [fire.width * 6 * 2, fire.height * 2])
})

test('the room shows the fire in jumps with a flickering light, and rests both for those who ask for less motion', () => {
  const html = renderToStaticMarkup(createElement(HouseInteriorTilemap))
  assert.match(html, /class="house-fire"[^>]*background-size:600% 100%/)
  assert.match(html, /class="house-fire-glow"/)
  assert.match(css, /\.house-fire\s*\{[^}]*animation:\s*house-fountain-flow 0\.66s steps\(6, jump-none\) infinite/)
  assert.match(css, /\.house-fire-glow\s*\{[^}]*mix-blend-mode:\s*screen[^}]*animation:\s*house-fire-flicker 0\.99s steps\(1, end\) infinite/)
  assert.match(css, /prefers-reduced-motion: reduce[^{]*\{\s*\.house-fire,\s*\.house-fire-glow\s*\{\s*display: none/)
})
