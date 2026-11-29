import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

import { RENDER_BUDGET_SCRIPT } from '../lib/render-budget.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

// a window of the given size and sharpness, with a frame clock the test turns by hand
function windowOf(innerWidth, ratio) {
  const frames = []
  class Window {}
  Object.defineProperty(Window.prototype, 'devicePixelRatio', { configurable: true, get: () => ratio })
  const window = Object.assign(new Window(), {
    innerWidth,
    requestAnimationFrame: (callback) => frames.push(callback),
    cancelAnimationFrame: () => {},
  })
  window.top = window
  window.Window = Window
  window.setTimeout = setTimeout
  window.Map = Map
  window.Math = Math
  window.Object = Object
  window.window = window
  vm.runInNewContext(RENDER_BUDGET_SCRIPT, window)
  const tick = (time) => frames.splice(0).forEach((callback) => callback(time))
  return { window, tick }
}

test('the same script runs on the pages and in the panels’ own pages', () => {
  assert.equal(read('../public/render-budget.js'), `${RENDER_BUDGET_SCRIPT}\n`)
  assert.match(read('../app/layout.tsx'), /dangerouslySetInnerHTML=\{\{ __html: RENDER_BUDGET_SCRIPT \}\}/)
  for (const page of ['point-relief', 'flow-chart', 'epeul-scanned-houses']) {
    assert.match(read(`../public/panels/${page}.html`).slice(0, 400), /<script src="\.\.\/render-budget\.js"><\/script>/, page)
  }
})

test('up to a laptop’s pixels across the sharpness is the screen’s; past them it keeps to them', () => {
  assert.equal(windowOf(1440, 2).window.devicePixelRatio, 2)
  assert.equal(windowOf(1920, 1).window.devicePixelRatio, 1)
  assert.equal(windowOf(2560, 1).window.devicePixelRatio, 1)
  assert.equal(windowOf(2560, 2).window.devicePixelRatio, 1.125)
  assert.equal(windowOf(3840, 1.5).window.devicePixelRatio, 0.75)
  assert.equal(windowOf(5120, 1).window.devicePixelRatio, 0.75)
})

test('animation frames come at about 60 a second at most, and every one on a 60 Hz screen', () => {
  const count = (hz) => {
    const { window, tick } = windowOf(1440, 2)
    let runs = 0
    const loop = () => {
      runs += 1
      window.requestAnimationFrame(loop)
    }
    window.requestAnimationFrame(loop)
    for (let frame = 1; frame <= hz; frame += 1) tick((frame * 1000) / hz)
    return runs
  }
  assert.equal(count(60), 60)
  assert.equal(count(120), 60)
  assert.ok(count(144) <= 72 && count(144) >= 60)
  assert.ok(count(240) <= 80)
  // a frame asked for and taken back is not run
  const { window, tick } = windowOf(1440, 2)
  let ran = false
  window.cancelAnimationFrame(window.requestAnimationFrame(() => (ran = true)))
  tick(16)
  assert.equal(ran, false)
})
