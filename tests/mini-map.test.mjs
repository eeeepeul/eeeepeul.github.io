import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MINI_MAP_ROOM, MINI_MAP_WIDTH, miniMapLayout, shownShare } from '../lib/mini-map.mjs'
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

const box = { width: 176, height: 206 }

test('the map is drawn close, with the frame in the middle of the box', () => {
  const share = { left: 0.45, top: 0.45, width: 0.1, height: 0.1 }
  const { left, top, width, height } = miniMapLayout(share, box)
  assert.equal(width, MINI_MAP_WIDTH)
  assert.ok(Math.abs(left + 0.5 * width - box.width / 2) < 1e-9)
  assert.ok(Math.abs(top + 0.5 * height - box.height / 2) < 1e-9)
})

test('at the map’s edge the picture stops, so nothing past it shows', () => {
  const corner = miniMapLayout({ left: 0.9, top: 0, width: 0.1, height: 0.1 }, box)
  assert.equal(corner.left, box.width - corner.width)
  assert.equal(corner.top, 0)
})

test('a wide view draws the map smaller, so the whole frame stays in the box', () => {
  const share = { left: 0.2, top: 0.2, width: 0.6, height: 0.5 }
  const { width } = miniMapLayout(share, box)
  assert.ok(width < MINI_MAP_WIDTH)
  assert.ok(share.width * width <= box.width * MINI_MAP_ROOM + 1e-9)
  // never smaller than the whole house across the box
  assert.equal(miniMapLayout({ left: 0, top: 0, width: 1, height: 1 }, box).width, box.width)
})

test('box 6 holds the house picture with a frame over it', () => {
  const html = renderToStaticMarkup(createElement(StageMiniMap))
  assert.match(html, /class="stage-minimap" role="img"/)
  assert.match(html, /<img src="\/media\/house-map-room\.png"/)
  assert.match(html, /<i class="stage-minimap__view" hidden="">/)
})
