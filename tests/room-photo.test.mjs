import test from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PHOTO_FRAME, PHOTO_TITLE_ART, photoDay, photoDayPlaces, photoFileName, spritePlace } from '../lib/room-photo.mjs'
import { movedLook, moveRoomLook, pinchStep, releaseRoomLook, takeRoomLook, wheelZoom } from '../lib/room-look.mjs'
import { StagePhoto } from '../components/site/StagePhoto.mjs'
import { StageToolBar } from '../components/site/StageToolBar.mjs'

test('a shot carries its day, and is saved under its day and time', () => {
  const when = new Date(2026, 10, 29, 9, 5, 7)
  assert.equal(photoDay(when), '2026.11.29')
  assert.equal(photoDay(new Date(2027, 0, 3)), '2027.01.03')
  assert.equal(photoFileName(when), 'mibalhwa-house-20261129-090507.png')
})

test('the layout is the supplied one: upright, with the day centred under the name', () => {
  assert.deepEqual(PHOTO_FRAME, { width: 1125, height: 2000, border: 11 })
  assert.equal(PHOTO_TITLE_ART.left + PHOTO_TITLE_ART.width / 2, 563)
  // the supplied day runs from 476 to 648
  const places = photoDayPlaces('2026.11.29')
  assert.equal(places.length, 10)
  assert.ok(Math.abs(places[0][1] - 473.5) < 1.5, String(places[0][1]))
  assert.ok(Math.abs(places[9][1] - 626.7) < 1.5, String(places[9][1]))
  for (const day of ['2027.01.03', '2028.12.31']) assert.ok(photoDayPlaces(day).every(([, left]) => left > 450 && left < 660))
})

test('while a shot is aimed, the view is moved over the house and stays within it', () => {
  const map = { width: 100, height: 50 }
  const shown = { width: 4000, height: 2000 }
  const view = { width: 1000, height: 800 }
  assert.deepEqual(movedLook({ x: 50, y: 25 }, { dx: 400, dy: -200 }, shown, view, map), { x: 60, y: 20 })
  assert.deepEqual(movedLook({ x: 50, y: 25 }, { dx: -99999, dy: 99999 }, shown, view, map), { x: 12.5, y: 40 })
})

test('moves add up until the camera takes them, and letting go is told once', () => {
  takeRoomLook()
  moveRoomLook(10, 5)
  moveRoomLook(-4, 5)
  assert.deepEqual(takeRoomLook(), { dx: 6, dy: 10, released: false })
  moveRoomLook(3, 3)
  releaseRoomLook()
  assert.deepEqual(takeRoomLook(), { dx: 0, dy: 0, released: true })
  assert.deepEqual(takeRoomLook(), { dx: 0, dy: 0, released: false })
})

test('the wheel brings the view nearer turned away, further turned back, a step at most', () => {
  assert.ok(wheelZoom({ deltaY: -100, deltaMode: 0 }) > 1)
  assert.ok(wheelZoom({ deltaY: 100, deltaMode: 0 }) < 1)
  assert.equal(wheelZoom({ deltaY: 0, deltaMode: 0 }), 1)
  assert.ok(wheelZoom({ deltaY: -9000, deltaMode: 0 }) <= 1.26)
  // a track pad's pinch counts small, and still tells
  assert.ok(wheelZoom({ deltaY: -5, deltaMode: 0, ctrlKey: true }) > wheelZoom({ deltaY: -5, deltaMode: 0 }))
})

test('two fingers spread apart zoom in, and carried together move the view', () => {
  const before = [{ x: 100, y: 100 }, { x: 200, y: 100 }]
  assert.deepEqual(pinchStep(before, [{ x: 50, y: 100 }, { x: 250, y: 100 }]), { factor: 2, dx: 0, dy: 0 })
  assert.deepEqual(pinchStep(before, [{ x: 110, y: 130 }, { x: 210, y: 130 }]), { factor: 1, dx: -10, dy: -30 })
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

test('a match is not put in without its words: the box says they must be written', async () => {
  const { readFileSync } = await import('node:fs')
  const { REQUIRED_NOTICE } = await import('../lib/match-thoughts.mjs')
  assert.equal(REQUIRED_NOTICE, '‘한 줄 생각’은 반드시 작성해 주세요!')
  const source = readFileSync(new URL('../components/site/CustomSidebarContent.mjs', import.meta.url), 'utf8')
  assert.match(source, /if \(askThoughtRef\.current && !askThoughtRef\.current\(\)\) return\s+onInput\?\.\(selectedOptions\)/)
})

test('the words are saved only by the finishing key, and a match goes in only with saved words', async () => {
  const { readFileSync } = await import('node:fs')
  const source = readFileSync(new URL('../components/site/CustomSidebarContent.mjs', import.meta.url), 'utf8')
  const box = source.slice(source.indexOf('function ThoughtBox'), source.indexOf('const HEAD = MATCH_FRAME.head'))
  assert.doesNotMatch(box, /onBlur/)
  assert.match(box, /if \(written === readMyThought\(\)\) return true/)
})

test('the moved view outlives a change of the matches in the house', async () => {
  const { readFileSync } = await import('node:fs')
  const source = readFileSync(new URL('../components/site/FollowingCharacterWorld.mjs', import.meta.url), 'utf8')
  assert.match(source, /const lookRef = useRef\(null\)[\s\S]*useEffect\(\(\) => \{\s+const characterWorld/)
  assert.doesNotMatch(source, /let look = null/)
})

test('pressing the finishing key is seen: it says the words are saved', async () => {
  const { readFileSync } = await import('node:fs')
  const source = readFileSync(new URL('../components/site/CustomSidebarContent.mjs', import.meta.url), 'utf8')
  assert.match(source, /setDone\(taken && Boolean/)
  assert.match(source, /done \? '저장됨' : '완료'/)
})
