import test from 'node:test'
import assert from 'node:assert/strict'
import { HOUSE_DOTS, dustPoints, houseDotKind, thinPoints } from '../lib/house-dots.mjs'

test('each part of the house model has its kind of dot', () => {
  assert.equal(houseDotKind('Front_red_particles'), 'wall')
  assert.equal(houseDotKind('Roof_left_charcoal_particles'), 'roof')
  assert.equal(houseDotKind('Roof_right_ivory_particles'), 'ridge')
  assert.equal(houseDotKind('Front_ivory_particles'), 'edge')
  assert.equal(houseDotKind('Floating_roof_particles'), 'spark')
  assert.ok(['wall', 'roof', 'ridge', 'edge', 'spark', 'dust'].every((kind) => HOUSE_DOTS[kind]))
})

test('thinning keeps one point, the mean, of each little cube', () => {
  assert.deepEqual(thinPoints([0.1, 0.1, 0.1, 0.3, 0.3, 0.3, 1.5, 0, 0], 1), [0.2, 0.2, 0.2, 1.5, 0, 0])
})

test('the dust lies near the house and is the same every time', () => {
  const house = [0, 0, 0, 1, 1, 1]
  const dust = dustPoints(house, 50, 0.5)
  assert.equal(dust.length, 150)
  assert.deepEqual(dustPoints(house, 50, 0.5), dust)
  assert.ok(dust.every((value) => value >= -0.5 && value <= 1.5))
  assert.deepEqual(dustPoints([], 10, 1), [])
})
