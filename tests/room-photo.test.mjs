import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { photoFileName, photoStamp, spritePlace, wrapWords } from '../lib/room-photo.mjs'
import { StagePhoto } from '../components/site/StagePhoto.mjs'
import { StageToolBar } from '../components/site/StageToolBar.mjs'

test('a shot carries its day and time, and is saved under them', () => {
  const when = new Date(2026, 10, 29, 9, 5, 7)
  assert.equal(photoStamp(when), '2026.11.29  09:05')
  assert.equal(photoFileName(when), 'mibalhwa-house-20261129-090507.png')
})

test('long words are broken at their spaces into two lines at most', () => {
  const measure = (text) => text.length
  assert.deepEqual(wrapWords('오늘 집에 왔다', 20, measure), ['오늘 집에 왔다'])
  assert.deepEqual(wrapWords('one two three', 8, measure), ['one two', 'three'])
  const cut = wrapWords('one two three four five six', 8, measure)
  assert.equal(cut.length, 2)
  assert.ok(cut[1].endsWith('…') && cut[1].length <= 8)
  assert.deepEqual(wrapWords('abcdefghij', 4, measure), ['abcd', 'efg…'])
})

test('a sheet of poses is placed as the style says', () => {
  assert.deepEqual(spritePlace('400% 100%', '0% 0px', { width: 10, height: 20 }), [0, 0, 40, 20])
  assert.deepEqual(spritePlace('400% 100%', '100% 0px', { width: 10, height: 20 }), [-30, 0, 40, 20])
  assert.deepEqual(spritePlace('60px 20px', '-12px 0px', { width: 10, height: 20 }), [-12, 0, 60, 20])
})

test('the first key of the tool bar is the camera, and the window waits for it', () => {
  const bar = renderToStaticMarkup(createElement(StageToolBar, {}))
  assert.match(bar, /stage-tools__tool--one" aria-label="인증샷 찍기"[^>]*aria-pressed="false"/)
  assert.doesNotMatch(bar, /시점 초기화/)
  assert.equal(renderToStaticMarkup(createElement(StagePhoto)), '')
})
