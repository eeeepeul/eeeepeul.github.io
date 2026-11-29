import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

import { HouseInteriorTilemap } from '../components/site/HouseInteriorTilemap.mjs'
import { HOUSE_CLOCK, clockPixels, grainedClockPixels, handTurns, seoulTime } from '../lib/house-clock.mjs'
import { PAINTED_HANDS, clearClockHands } from '../scripts/house-clock.mjs'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const { data, info } = await sharp(file('../scripts/house-plan-picture.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })

test('the clock tells the time in Korea, nine hours ahead of UTC, wherever the page is read', () => {
  assert.deepEqual(seoulTime(new Date('2026-11-29T01:10:35Z')), { hours: 10, minutes: 10, seconds: 35 })
  // past midnight in Korea it is a new day: twelve is 0, not 24
  assert.deepEqual(seoulTime(new Date('2026-11-29T15:00:05Z')), { hours: 0, minutes: 0, seconds: 5 })
  // no summer time
  assert.equal(seoulTime(new Date('2026-07-01T00:00:00Z')).hours, 9)
})

test('the hands go round the dial: the hour hand creeping between the hours', () => {
  assert.deepEqual(handTurns({ hours: 15, minutes: 0, seconds: 0 }), { hour: 0.25, minute: 0, second: 0 })
  assert.deepEqual(handTurns({ hours: 6, minutes: 30, seconds: 30 }), { hour: 6.5 / 12, minute: 30.5 / 60, second: 0.5 })
})

test('at three the minute hand points up and the hour hand to the right, all on the dial', () => {
  const pixels = clockPixels(new Date('2026-11-29T06:00:30Z'))
  const { centre, radius, width, height } = HOUSE_CLOCK
  const hands = pixels.filter(([, , colour]) => colour === '#231401')
  assert.ok(hands.some(([x, y]) => Math.abs(x - centre.x) < 2 && y <= centre.y - radius.y * 0.8), 'minute hand up')
  assert.ok(hands.some(([x, y]) => x >= centre.x + radius.x * 0.5 && Math.abs(y - centre.y) < 2), 'hour hand right')
  // the second hand points down at half a minute
  assert.ok(pixels.some(([x, y, colour]) => colour === '#8c2c14' && y >= centre.y + radius.y * 0.8 && Math.abs(x - centre.x) < 2))
  for (const [x, y] of pixels) {
    assert.ok(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < width && y >= 0 && y < height, `${x}:${y}`)
    assert.ok(((x + 0.5 - centre.x - 1) / (radius.x + 3)) ** 2 + ((y + 0.5 - centre.y) / (radius.y + 2)) ** 2 <= 1, `${x}:${y} off the dial`)
  }
})

test('the hands are drawn in the house’s grain, four fine pixels for each of theirs', () => {
  const moment = new Date('2026-11-29T06:00:30Z')
  const fine = grainedClockPixels(moment)
  assert.equal(fine.length, clockPixels(moment).length * 4)
  assert.ok(fine.every(([x, y]) => x >= 0 && x < HOUSE_CLOCK.width * 2 && y >= 0 && y < HOUSE_CLOCK.height * 2))
})

test('the painted hands are taken off the dial, and nothing else', () => {
  const bare = clearClockHands(data, info.width)
  const lum = (buffer, x, y) => {
    const i = (y * info.width + x) * 4
    return 0.299 * buffer[i] + 0.587 * buffer[i + 1] + 0.114 * buffer[i + 2]
  }
  // dark pixels inside the ring of marks, where only the hands were
  const dark = (buffer) => {
    let count = 0
    for (let y = 253; y < 278; y += 1) {
      for (let x = 842; x < 896; x += 1) {
        if (((x + 0.5 - 868) / 24) ** 2 + ((y + 0.5 - 265) / 11) ** 2 <= 1 && lum(buffer, x, y) < 180) count += 1
      }
    }
    return count
  }
  assert.ok(dark(data) > 60, `${dark(data)} pixels of the painted hands`)
  assert.equal(dark(bare), 0)
  assert.ok(PAINTED_HANDS.every((line) => line[0].join() === '867.5,265.4'))
  // the twelve o'clock mark and the three o'clock mark stay, and nothing outside the dial changes
  for (const [x, y] of [[868, 250], [899, 266], [820, 240], [300, 200]]) assert.equal(lum(bare, x, y), lum(data, x, y))
})

test('the room holds the clock, drawn on the grid of the picture', () => {
  const html = renderToStaticMarkup(createElement(HouseInteriorTilemap))
  assert.match(html, /<canvas class="house-clock" width="144" height="88"/)
  assert.match(css, /\.house-clock\s*\{[^}]*image-rendering:\s*pixelated/)
})
