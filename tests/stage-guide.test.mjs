import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GUIDE_NOTES } from '../components/site/StageGuide.mjs'

test('the guide has the twelve supplied notes, in Korean and English, inside the stage', () => {
  assert.deepEqual(
    GUIDE_NOTES.map((note) => note.name),
    ['Planetary Map', 'Map Swipe', 'About', 'Music Player', 'Equalizer', 'Monitoring System', 'Globe', 'History', '3D Model', 'Visitor Tracking', 'Click Log', 'Entrance']
  )
  for (const { box: [left, top, width, height], lines } of GUIDE_NOTES) {
    assert.ok(lines.some((line) => /[가-힣]/.test(line)) && lines.some((line) => /^[A-Za-z]/.test(line)))
    // a frame is as high as its lines ask: 44 round them and 20 for each
    assert.equal(height, 44 + 20 * lines.length)
    assert.ok(left >= 0 && top >= 0 && left + width <= 2000 && top + height <= 1126)
  }
})

test('no two notes cover each other', () => {
  const boxes = GUIDE_NOTES.map((note) => note.box)
  boxes.forEach(([l, t, w, h], index) => {
    for (const [l2, t2, w2, h2] of boxes.slice(index + 1)) assert.ok(l + w <= l2 || l2 + w2 <= l || t + h <= t2 || t2 + h2 <= t)
  })
})

test('the second pages have their own seven notes, in the same make, one over each part', async () => {
  const { SECOND_GUIDE_NOTES } = await import('../components/site/StageGuide.mjs')
  assert.deepEqual(
    SECOND_GUIDE_NOTES.map((note) => note.name),
    ['Snapshot', 'History', 'Custom', 'Mini Map', 'Zoom Control', 'Character', 'Reflection']
  )
  for (const { box: [left, top, width, height], lines } of SECOND_GUIDE_NOTES) {
    assert.ok(lines.some((line) => /[가-힣]/.test(line)) && lines.some((line) => /^[A-Za-z]/.test(line)))
    // as high as its lines ask, to the pixel or two of the supplied picture
    assert.ok(Math.abs(height - (44 + 20 * lines.length)) <= 2)
    assert.ok(left >= 0 && top >= 0 && left + width <= 2000 && top + height <= 1125)
  }
  const boxes = SECOND_GUIDE_NOTES.map((note) => note.box)
  boxes.forEach(([l, t, w, h], index) => {
    for (const [l2, t2, w2, h2] of boxes.slice(index + 1)) assert.ok(l + w <= l2 || l2 + w2 <= l || t + h <= t2 || t2 + h2 <= t)
  })
})

test('the letters are 2 smaller than supplied, and each frame is narrowed to suit, holding its tab’s side', async () => {
  const { fittedBox } = await import('../components/site/StageGuide.mjs')
  assert.match(readFileSync(new URL('../app/map-skin.css', import.meta.url), 'utf8'), /\.guide__note \{[^}]*font-size: calc\(14\.9 \* var\(--u\)\)/)
  // a tab on the left: the left side stays
  assert.deepEqual(fittedBox([44, 489, 312, 262]), [44, 489, 277, 262])
  // a tab on the right: the right side stays
  const [left, , width] = fittedBox([1128, 1030, 398, 84], 'right-bottom')
  assert.equal(left + width, 1128 + 398)
  assert.ok(width < 398)
})

