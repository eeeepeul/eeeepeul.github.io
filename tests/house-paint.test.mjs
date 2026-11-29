import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { CAST, FLOORS, OUTSIDE, RUGS, SHADE, floorsOf, paintHouse, rugColour, shadowsOf } from '../scripts/house-paint.mjs'

const file = (path) => fileURLToPath(new URL(path, import.meta.url))
const { data, info } = await sharp(file('../scripts/house-plan-picture.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
const { width, height } = info
const { painted, floor, shade } = paintHouse(data, width, height)
const at = (x, y) => y * width + x
const colourAt = (x, y) => Array.from(painted.subarray(at(x, y) * 4, at(x, y) * 4 + 3))
const rgbOf = (hex) => [1, 3, 5].map((from) => parseInt(hex.slice(from, from + 2), 16))
const darker = (rgb) => rgb.map((value) => Math.round(value * (1 - SHADE)))
// flat floors and rugs: one colour lit, and that colour under the shadow's black
const flatColours = (index) => {
  const rug = RUGS[index - FLOORS.length]
  const lit = rug ? rug.bands.map(([, hex]) => rgbOf(hex)) : [rgbOf(FLOORS[index][2])]
  return [...lit, ...lit.map(darker)].map((rgb) => rgb.join())
}

test('every shadow is the floor under 30% of black, and nothing else', () => {
  assert.equal(SHADE, 0.3)
  let shaded = 0
  const which = floorsOf(data, width, height)
  for (let p = 0; p < width * height; p += 1) {
    const index = which[p]
    // (the dark outside the house is not a floor a shadow falls on, and the grained floors are tested by eye)
    const outside = OUTSIDE.from.every((value, c) => Math.abs(data[p * 4 + c] - value) <= 2)
    if (index < 0 || outside || FLOORS[index]?.[3]) continue
    const rug = RUGS[index - FLOORS.length]
    const base = rgbOf(rug ? rugColour(rug, p % width, Math.floor(p / width)) : FLOORS[index][2])
    const want = shade[p] && FLOORS[index]?.[5] !== false ? darker(base) : base
    assert.deepEqual(Array.from(painted.subarray(p * 4, p * 4 + 3)), want, `${p % width}:${Math.floor(p / width)}`)
    if (shade[p]) shaded += 1
  }
  assert.ok(shaded > 3000, `${shaded} shaded pixels`)
})

test('shadows fall up and to the right of a thing', () => {
  assert.ok(CAST.x > 0 && CAST.y < 0)
  // the keyboard on the music room's rug, and the round cushion on the round rug
  const rug = (name) => RUGS.find((entry) => entry.name === name)
  assert.deepEqual(colourAt(312, 620), darker(rgbOf(rug('music room').bands.at(-1)[1])))
  assert.deepEqual(colourAt(262, 626), rgbOf(rug('music room').bands.at(-1)[1]))
  assert.deepEqual(colourAt(943, 358), darker(rgbOf(rug('round rug').bands.at(-1)[1])))
  assert.deepEqual(colourAt(905, 358), rgbOf(rug('round rug').bands.at(-1)[1]))
})

test('a shadow does not pass through a wall', () => {
  // the corridor right of the store room's wall, above the mushrooms there, level with the things against its inside
  for (let y = 100; y < 117; y += 1) for (let x = 417; x < 427; x += 1) {
    if (floor[at(x, y)] >= 0) assert.equal(shade[at(x, y)], 0, `${x}:${y}`)
  }
})

test('open floors are one even colour', () => {
  // [left, top, right, bottom] of bare floor in the screen room, the corridor, the kitchen and the music room
  for (const [left, top, right, bottom] of [[90, 140, 160, 180], [240, 690, 380, 730], [530, 570, 556, 600], [244, 650, 252, 654]]) {
    const colours = new Set()
    for (let y = top; y < bottom; y += 1) for (let x = left; x < right; x += 1) colours.add(colourAt(x, y).join())
    assert.equal(colours.size, 1, `${left}:${top} has ${[...colours].join(' / ')}`)
  }
})

test('the rugs drawn anew hold only their own colours and their shadows', () => {
  RUGS.forEach((rug, index) => {
    const allowed = flatColours(FLOORS.length + index)
    let cloth = 0
    for (let p = 0; p < width * height; p += 1) {
      if (floor[p] !== FLOORS.length + index) continue
      cloth += 1
      assert.ok(allowed.includes(Array.from(painted.subarray(p * 4, p * 4 + 3)).join()), `${rug.name} ${p % width}:${Math.floor(p / width)}`)
    }
    assert.ok(cloth > 300, `${rug.name}: ${cloth} pixels of cloth`)
  })
})

test('the things keep their detail', () => {
  // the keyboard's keys, a screen and the armchair are not painted over as floor
  for (const [x, y] of [[285, 616], [55, 58], [818, 165], [929, 364]]) assert.ok(floor[at(x, y)] < 0, `${x}:${y}`)
  const keys = new Set()
  for (let x = 271; x < 306; x += 1) keys.add(colourAt(x, 615).join())
  assert.ok(keys.size > 8)
})

test('the shadows are cast only onto floor', () => {
  const which = floorsOf(data, width, height)
  shadowsOf(data, width, height, which).forEach((value, p) => {
    if (value) assert.ok(which[p] >= 0)
  })
})
