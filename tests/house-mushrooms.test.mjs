import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

import { HouseInteriorTilemap } from '../components/site/HouseInteriorTilemap.mjs'
import { HOUSE_MUSHROOM_HEADS, HOUSE_SHEET } from '../lib/house-mushroom-heads.mjs'
import { MUSHROOM_HEADS } from '../scripts/house-mushrooms.mjs'
import { MUSHROOMS } from '../scripts/house-keep.mjs'
import { buildHousePicture } from '../scripts/house-picture.mjs'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')

test('every mushroom of the picture has its head as a picture of its own, inside the sheet', async () => {
  assert.equal(HOUSE_MUSHROOM_HEADS.length, MUSHROOM_HEADS.length)
  for (const head of HOUSE_MUSHROOM_HEADS) {
    assert.ok(head.x >= 0 && head.y >= 0 && head.x + head.width <= HOUSE_SHEET.width && head.y + head.height <= HOUSE_SHEET.height, head.name)
    const { data, info } = await sharp(Buffer.from(head.src.split(',')[1], 'base64')).raw().toBuffer({ resolveWithObject: true })
    // (drawn in the grain, twice as fine as the sheet)
    assert.deepEqual([info.width, info.height, info.channels], [head.width * 2, head.height * 2, 4], head.name)
    const solid = data.filter((value, index) => index % 4 === 3 && value === 255).length
    assert.ok(solid > 32 && solid < info.width * info.height, `${head.name} has ${solid} pixels`)
  }
})

test('the heads are taken off the picture the page shows', async () => {
  const file = fileURLToPath(new URL('../scripts/house-plan-picture.png', import.meta.url))
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  // the picture before its grain, and the heads cut from it
  const { shown, heads } = buildHousePicture(data, info.width, info.height)
  for (const head of heads) {
    let same = 0
    let solid = 0
    for (let y = 0; y < head.height; y += 1) {
      for (let x = 0; x < head.width; x += 1) {
        const k = (y * head.width + x) * 4
        if (head.rgba[k + 3] !== 255) continue
        const i = ((head.y + y) * info.width + head.x + x) * 4
        solid += 1
        if ([0, 1, 2].every((c) => Math.abs(head.rgba[k + c] - shown[i + c]) < 3)) same += 1
      }
    }
    assert.ok(same / solid < 0.35, `${head.name} is still in the picture (${same} of ${solid})`)
  }
})

test('the room lays the heads over the picture, nodding in held poses and not in step', () => {
  const html = renderToStaticMarkup(createElement(HouseInteriorTilemap))
  assert.equal((html.match(/class="house-mushroom-head"/g) || []).length, HOUSE_MUSHROOM_HEADS.length)
  assert.ok(new Set(html.match(/animation-delay:-[\d.]+s/g)).size > 4)
  assert.match(css, /\.house-mushroom-head\s*\{[^}]*animation:\s*house-mushroom-nod 1\.6s steps\(1, end\) infinite/)
  assert.match(css, /@keyframes house-mushroom-nod\s*\{[\s\S]*?25%\s*\{\s*transform: translateX\(calc\(var\(--nod\) \* -1\)\)/)
  assert.match(css, /prefers-reduced-motion: reduce[^{]*\{\s*\.house-mushroom-head,[^{]*\{\s*animation: none !important/)
})

test('where a head was taken off, the floor is laid in: no black hole', async () => {
  const file = fileURLToPath(new URL('../public/media/house-map-room.png', import.meta.url))
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  assert.deepEqual([info.width, info.height], [HOUSE_SHEET.width * 2, HOUSE_SHEET.height * 2])
  for (const head of HOUSE_MUSHROOM_HEADS) {
    for (let y = 0; y < head.height * 2; y += 1) {
      for (let x = 0; x < head.width * 2; x += 1) {
        const i = ((head.y * 2 + y) * info.width + head.x * 2 + x) * info.channels
        assert.ok(data[i] + data[i + 1] + data[i + 2] > 10, `${head.name} has a black pixel at ${x}:${y}`)
      }
    }
  }
})

test('no mushroom keeps still: each one in the picture has a moving head', () => {
  assert.equal(MUSHROOM_HEADS.length, MUSHROOMS.length)
  for (const [left, top, right, bottom] of MUSHROOMS) {
    assert.ok(
      MUSHROOM_HEADS.some(([, l, t, r, b]) => l < right && r > left && t < bottom && b > top),
      `the mushroom at ${left}:${top} has no head`
    )
  }
  const names = HOUSE_MUSHROOM_HEADS.map(({ name }) => name)
  for (const name of ['kitchen-small', 'sofa-large', 'sofa-middle', 'sofa-small', 'garden-cluster', 'bathroom']) assert.ok(names.includes(name), name)
})
