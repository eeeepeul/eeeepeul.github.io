import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { shownShare } from '../lib/mini-map.mjs'
import { StageMiniMap } from '../components/site/StageMiniMap.mjs'

const map = { left: -400, top: -300, width: 1600, height: 1200 }

test('the frame is the part of the whole map that the room’s window shows', () => {
  assert.deepEqual(shownShare({ left: 0, top: 0, width: 800, height: 600 }, map), { left: 0.25, top: 0.25, width: 0.5, height: 0.5 })
})

test('the frame stays on the map when the window reaches past its edge, and there is none without one', () => {
  assert.deepEqual(shownShare({ left: -600, top: -300, width: 600, height: 600 }, map), { left: 0, top: 0, width: 0.25, height: 0.5 })
  assert.equal(shownShare({ left: 2000, top: 0, width: 800, height: 600 }, map), null)
  assert.equal(shownShare({ left: 0, top: 0, width: 0, height: 0 }, map), null)
  assert.equal(shownShare(null, map), null)
})

test('box 6 holds the whole house picture with a frame over it', () => {
  const html = renderToStaticMarkup(createElement(StageMiniMap))
  assert.match(html, /class="stage-minimap" role="img"/)
  assert.match(html, /<img src="\/media\/house-map-room\.png"/)
  assert.match(html, /<i class="stage-minimap__view" hidden="">/)
})
