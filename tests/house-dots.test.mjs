import test from 'node:test'
import assert from 'node:assert/strict'
import { HOUSE_DOTS, HOUSE_GROUND, dustPoints, groundLines, houseDotKind, raggedPoints, thinPoints } from '../lib/house-dots.mjs'

test('each part of the house model has its kind of square', () => {
  assert.equal(houseDotKind('Front_red_particles'), 'wall')
  assert.equal(houseDotKind('Roof_left_charcoal_particles'), 'roof')
  assert.equal(houseDotKind('Front_ivory_particles'), 'edge')
  assert.equal(houseDotKind('Floating_roof_particles'), 'spark')
  // pale particles of the roof: an edge on its rim, a fleck in its middle
  assert.equal(houseDotKind('Roof_right_ivory_particles', 3, 0), 'edge')
  assert.equal(houseDotKind('Roof_right_ivory_particles', 0.1, 0), 'edge')
  assert.equal(houseDotKind('Roof_right_ivory_particles', 1.5, 2), 'edge')
  assert.equal(houseDotKind('Roof_right_ivory_particles', 1.5, 0), 'speck')
  assert.ok(['wall', 'roof', 'speck', 'edge', 'clump', 'spark', 'dust'].every((kind) => HOUSE_DOTS[kind]))
})

test('thinning keeps one point, the mean, of each little cube', () => {
  assert.deepEqual(thinPoints([0.1, 0.1, 0.1, 0.3, 0.3, 0.3, 1.5, 0, 0], 1), [0.2, 0.2, 0.2, 1.5, 0, 0])
})

test('the ragged and the loose squares lie near the house and are the same every time', () => {
  const house = [0, 0, 0, 1, 1, 1]
  const ragged = raggedPoints(house, 0.1)
  assert.deepEqual(raggedPoints(house, 0.1), ragged)
  assert.ok(ragged.every((value, index) => Math.abs(value - house[index]) <= 0.1))
  const dust = dustPoints(house, 50, 0.5)
  assert.equal(dust.length, 150)
  assert.deepEqual(dustPoints(house, 50, 0.5), dust)
  assert.ok(dust.every((value) => value >= -0.5 && value <= 1.5))
  assert.deepEqual(dustPoints([], 10, 1), [])
})

test('the ground has fine lines with a bright one every few', () => {
  const lines = groundLines()
  assert.ok(lines.every(([place]) => Math.abs(place) <= HOUSE_GROUND.reach))
  const bright = lines.map(([, isBright], index) => (isBright ? index : null)).filter((index) => index !== null)
  assert.ok(bright.length > 2)
  assert.ok(bright.every((at, index) => index === 0 || at - bright[index - 1] === HOUSE_GROUND.bright))
  assert.ok(lines.every(([place, isBright]) => !isBright || place !== 0))
})
