import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'

import { FollowingCharacterWorld } from '../components/site/FollowingCharacterWorld.mjs'
import { MatchFigure } from '../components/site/MatchFigure.mjs'
import { CustomSidebarContent, PixelSidebarPreview } from '../components/site/CustomSidebarContent.mjs'
import { MATCH_FRAME } from '../lib/match-figure-frame.mjs'
import { FLAME_COLOR_TONES, MATCH_COLOR_TONES, SHOE_TONES } from '../lib/character-customization.mjs'
import { CHOICES, FACE_CHOICES, FLAME_CHOICES, choiceOf, faceCloseSrc, faceSrc, flameCloseSrc, flameSrc, headSrc, shoeCloseSrc, shoeSrc, SHADOW_SRC, STICK_SRC } from '../lib/match-parts.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const css = read('../app/globals.css')
const file = (src) => fileURLToPath(new URL(`../public${src}`, import.meta.url))
const upTo = (count) => Array.from({ length: count }, (_, i) => i)
const four = upTo(CHOICES)
const faceChoices = upTo(FACE_CHOICES)
const flameShapes = upTo(FLAME_CHOICES)
const wholeParts = [
  STICK_SRC,
  SHADOW_SRC,
  ...four.flatMap((i) => [headSrc(i), shoeSrc(i)]),
  ...faceChoices.flatMap((i) => [faceSrc(i), faceSrc(i, true)]),
  ...flameShapes.flatMap((i) => four.flatMap((c) => [flameSrc(i, c), flameSrc(i, c, true)])),
]

test('every part is there, each the size of one match, so they lie on one another', async () => {
  assert.deepEqual([CHOICES, FACE_CHOICES, FLAME_CHOICES], [4, 5, 5])
  for (const src of wholeParts) {
    assert.ok(existsSync(file(src)), src)
    const { width, height, pageHeight } = await sharp(file(src), { animated: true }).metadata()
    assert.deepEqual([width, pageHeight ?? height], [MATCH_FRAME.width, MATCH_FRAME.height], src)
  }
  for (const src of [...faceChoices.map((i) => faceCloseSrc(i)), ...flameShapes.map((i) => flameCloseSrc(i)), ...four.map((i) => shoeCloseSrc(i))]) {
    assert.ok(existsSync(file(src)), src)
  }
  assert.match(css, new RegExp(`\\.match-figure\\s*\\{[^}]*aspect-ratio:\\s*${MATCH_FRAME.width} / ${MATCH_FRAME.height}`))
})

test('the faces and the flames move, round and round', async () => {
  for (const i of faceChoices) {
    for (const src of [faceSrc(i), flameSrc(i, 0)]) {
      const { pages, loop, delay } = await sharp(file(src), { animated: true }).metadata()
      assert.ok(pages > 1 && loop === 0 && delay.every((time) => time >= 100), `${src}: ${pages}`)
    }
  }
})

// the pictures of a moving file, each with how long it is shown, those that look the same run together
async function shots(path, painted) {
  const { delay = [0] } = await sharp(path, { animated: true }).metadata()
  const { data, info } = await sharp(path, { animated: true }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const height = info.height / delay.length
  return delay.reduce((list, time, i) => {
    const frame = data.subarray(i * height * info.width * 4, (i + 1) * height * info.width * 4)
    // where it is drawn, and (for a face, whose colours are its own) in what colour
    let key = ''
    let count = 0
    for (let k = 0; k < frame.length; k += 4) {
      if (frame[k + 3] < 128) continue
      count += 1
      if (!painted) key += `${frame[k]},`
    }
    const last = list.at(-1)
    if (last && last.count === count && last.key === key) last.time += time
    else list.push({ count, key, time })
    return list
  }, [])
}

test('on the map they move as the supplied GIFs do: the same pictures for the same times', async () => {
  const source = (name) => fileURLToPath(new URL(`../assets/match-parts/${name}`, import.meta.url))
  // which drawing each choice is (scripts/generate-match-parts.mjs)
  const faces = ['IMG_3140.GIF', 'IMG_3138.GIF', 'IMG_3137.GIF', 'IMG_3142.GIF', 'face-brows.gif']
  const flames = ['IMG_3141.GIF', 'IMG_3134.GIF', 'IMG_3135.GIF', 'IMG_3139.GIF', 'flame-scribble.gif']
  for (const [list, srcOf, painted] of [[faces, (i) => faceSrc(i), false], [flames, (i) => flameSrc(i, 0), true]]) {
    for (const [i, name] of list.entries()) {
      const [supplied, shown] = await Promise.all([shots(source(name), painted), shots(file(srcOf(i)), painted)])
      assert.deepEqual(shown.map(({ count, time }) => [count, time]), supplied.map(({ count, time }) => [count, time]), name)
    }
  }
})

test('the match moves on the map and in the sidebar’s preview alike; its choices keep still', () => {
  const customization = { expression: 1, 'flame-shape': 2 }
  const map = renderToStaticMarkup(createElement(FollowingCharacterWorld, { characterIds: ['a'], characterCustomizations: { a: customization } }))
  const preview = renderToStaticMarkup(createElement(PixelSidebarPreview, { expressionIndex: 1, flameShapeIndex: 2 }))
  for (const html of [map, preview]) {
    assert.match(html, /<img class="match-figure__part match-figure__part--face" src="\/media\/match\/face-1\.webp"/)
    assert.match(html, /<img class="match-figure__part match-figure__part--flame" src="\/media\/match\/flame-2-0\.webp"/)
  }
  const sidebar = renderToStaticMarkup(createElement(CustomSidebarContent))
  assert.doesNotMatch(sidebar.slice(sidebar.indexOf('class="pixel-sidebar-custom-list"')), /\.webp/)
})

test('a flame comes in each of the four colours', async () => {
  const wanted = ['375c4b', '5c300d', 'f7e97a', '9b939c']
  for (const shape of flameShapes) {
    for (const [colour, hex] of wanted.entries()) {
      const { data } = await sharp(file(flameSrc(shape, colour, true))).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      const seen = new Set()
      for (let i = 0; i < data.length; i += 4) if (data[i + 3]) seen.add(data.subarray(i, i + 3).toString('hex'))
      assert.deepEqual([...seen], [hex])
    }
  }
})

test('the shoes stand at the foot of the match, where it stands on the floor', async () => {
  for (const i of four) {
    const { data, info } = await sharp(file(shoeSrc(i))).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    let foot = 0
    for (let k = 3; k < data.length; k += 4) if (data[k] > 127) foot = Math.max(foot, Math.floor((k - 3) / 4 / info.width) + 1)
    assert.ok(Math.abs(foot / info.height - MATCH_FRAME.feet) < 0.01, `${i}: ${foot}`)
  }
})

test('a number stored when there were more to choose from shows one of today’s', () => {
  assert.deepEqual([0, 3, 4, 5].map((value) => choiceOf(value)), [0, 3, 0, 1])
  assert.deepEqual([0, 4, 5].map((value) => choiceOf(value, FACE_CHOICES)), [0, 4, 0])
  assert.deepEqual([0, 4].map((value) => choiceOf(value, FLAME_CHOICES)), [0, 4])
  assert.deepEqual([undefined, null, -1, 1.5].map((value) => choiceOf(value)), [null, null, null, null])
})

test('a match is laid together back to front, and a part not chosen is left out', () => {
  const names = (customization) =>
    [...renderToStaticMarkup(createElement(MatchFigure, { customization })).matchAll(/match-figure__part--(\w+)" src="\/media\/match\/([^"]+)"/g)].map(([, name, src]) => `${name}:${src}`)
  assert.deepEqual(names({ 'match-color': 2, expression: 4, 'flame-color': 1, 'flame-shape': 4, shoes: 3 }), [
    'flame:flame-4-1.webp', 'stick:stick.png', 'head:head-2.png', 'face:face-4.webp', 'shoe:shoe-3.png',
  ])
  assert.deepEqual(names({}), ['stick:stick.png', 'head:head-0.png'])
  const html = renderToStaticMarkup(createElement(MatchFigure, { customization: { expression: 1, 'flame-shape': 0 } }))
  assert.match(html, /<source srcSet="\/media\/match\/face-1\.png" media="\(prefers-reduced-motion: reduce\)"\/>/i)
  assert.match(html, /<source srcSet="\/media\/match\/flame-0-0\.png"/i)
})

test('the match that walks in the room wears the visitor’s choices, with its shadow', () => {
  assert.match(read('../components/site/HouseInteriorWorld.mjs'), /FollowingCharacterWorld,\s*\{[^}]*characterCustomizations/s)
  const html = renderToStaticMarkup(
    createElement(FollowingCharacterWorld, {
      activeCharacterId: 'character-7',
      characterIds: ['character-7'],
      characterCustomizations: { 'character-7': { 'match-color': 2, expression: 3, 'flame-color': 1, 'flame-shape': 2, shoes: 1 } },
    })
  )
  assert.match(html, /class="wandering-character-entity has-flame has-shoe"/)
  assert.match(html, /class="match-figure" data-character-id="character-7" data-character-role="player"/)
  for (const part of ['flame-2-1.webp', 'head-2.png', 'face-3.webp', 'shoe-1.png', 'shadow.png']) assert.match(html, new RegExp(part.replace('.', '\\.')))
  assert.match(css, /\.second-stage \.wandering-character-entity\s*\{\s*width:\s*53px/)
})

test('every colour of a match is one of the supplied palette’s, heads and flames never the same', async () => {
  const palette = ['#EEEFBC', '#B2B373', '#B4B698', '#375C4B', '#023A40', '#5C300D', '#F7E97A', '#9B939C', '#91979C', '#FBFBE9']
  const all = [...MATCH_COLOR_TONES, ...FLAME_COLOR_TONES, ...SHOE_TONES]
  assert.ok(all.every((tone) => palette.includes(tone)))
  // all ten are used
  assert.equal(new Set(all).size, palette.length)
  assert.ok(MATCH_COLOR_TONES.every((tone) => !FLAME_COLOR_TONES.includes(tone)))
  // and the drawings are painted in them
  for (const [srcOf, tones] of [[headSrc, MATCH_COLOR_TONES], [shoeSrc, SHOE_TONES]]) {
    for (const [i, tone] of tones.entries()) {
      const { data } = await sharp(file(srcOf(i))).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      for (let k = 0; k < data.length; k += 4) {
        if (data[k + 3] === 255) assert.equal(`#${data.subarray(k, k + 3).toString('hex').toUpperCase()}`, tone, srcOf(i))
      }
    }
  }
})
