import test from 'node:test'
import assert from 'node:assert/strict'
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
