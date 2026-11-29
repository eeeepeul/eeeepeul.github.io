import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { FollowingCharacterWorld } from '../components/site/FollowingCharacterWorld.mjs'
import { CAST } from '../scripts/house-paint.mjs'
import { STEP_MS, STEP_POSES, beatAt, poseAt } from '../lib/match-steps.mjs'
import { HOUSE_MAP_WALK } from '../lib/house-map-walk.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const css = read('../app/globals.css')

test('a match holds each step for a moment, and no two step together', () => {
  assert.equal(beatAt(0), beatAt(STEP_MS - 1))
  assert.equal(beatAt(STEP_MS), beatAt(0) + 1)
  // somewhere within a step, one match has stepped and the next has not
  assert.ok(Array.from({ length: STEP_MS }, (_, t) => beatAt(t, 0) !== beatAt(t, 1)).some(Boolean))
  // little steps: well under half a cell each
  assert.ok((HOUSE_MAP_WALK.walkSpeed * STEP_MS) / 1000 < 0.4)
})

test('walking, it waddles through four poses; stopped, it stands straight', () => {
  assert.deepEqual(Array.from({ length: 6 }, (_, beat) => poseAt(beat, true)), ['0', '1', '2', '3', '0', '1'])
  assert.equal(poseAt(2, false), 'still')
  assert.equal(STEP_POSES, 4)
})

test('the page moves a match only on its steps, and the sheet draws the waddle about its feet', () => {
  const world = read('../components/site/FollowingCharacterWorld.mjs')
  assert.match(world, /if \(last\?\.beat === beat && last\.node === character\) return/)
  assert.match(world, /character\.dataset\.step = poseAt\(beat, moving\)/)
  assert.match(css, /\.character-world \[data-step\]\s*\{\s*transform-origin: 0 0;/)
  assert.match(css, /\.character-world \[data-step='0'\]\s*\{\s*rotate: -2\.5deg;/)
  assert.match(css, /\.character-world \[data-step='2'\]\s*\{\s*rotate: 2\.5deg;/)
  assert.match(css, /\.character-world \[data-step='3'\]\s*\{\s*translate: 0 -2%;/)
  assert.match(css, /prefers-reduced-motion: reduce[^{]*\{\s*\.character-world \[data-step\]\s*\{\s*rotate: none !important/)
  // nothing slides between the steps
  assert.doesNotMatch(css, /\.wandering-character(-entity)?\s*\{[^}]*transition:[^;]*(left|top|all)/)
})

test('a match casts the house’s shadow: its own shape, 30% black, up and to the right from its feet', () => {
  const html = renderToStaticMarkup(
    createElement(FollowingCharacterWorld, {
      characterIds: ['one'],
      characterCustomizations: { one: { 'match-color': 0, expression: 0, 'flame-color': 0, 'flame-shape': 0, shoes: 1 } },
      cameraWorldRef: { current: null },
      viewportRef: { current: null },
    })
  )
  assert.match(html, /class="wandering-character-shadow"[^>]*><i class="wandering-character-shadow-body"[^>]*match\/shadow\.png[^>]*><\/i><i class="wandering-character-shadow-body"[^>]*match\/shoe-1\.png/)
  assert.match(css, /\.second-stage \.wandering-character-shadow\s*\{[^}]*opacity:\s*0\.3;[^}]*transform:\s*matrix\(1, 0, -0\.6, 0\.372, 0, 0\)/)
  // for each step to the right, 0.62 up, as the shadows of the things in the house fall
  assert.ok(Math.abs(0.372 / 0.6 - Math.abs(CAST.y / CAST.x)) < 1e-9)
})
