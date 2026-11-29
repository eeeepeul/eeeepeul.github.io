import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { scatterCell } from '../lib/match-scatter.mjs'
import { createInteriorNavigation } from '../lib/house-interior-navigation.mjs'
import { HOUSE_MAP_WALK } from '../lib/house-map-walk.mjs'

const navigation = createInteriorNavigation(HOUSE_MAP_WALK)

test('twelve matches start all over the house, no two near each other', () => {
  for (let run = 1; run <= 20; run += 1) {
    let seed = run * 97
    const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
    const places = []
    while (places.length < 12) places.push(scatterCell(navigation.walkableCells, places, random))
    places.forEach(({ x, y }) => assert.ok(navigation.isWalkable(x, y), `${x}:${y}`))
    const gaps = places.flatMap((a, i) => places.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)))
    // a match is some 6 cells wide: none starts within three widths of another
    assert.ok(Math.min(...gaps) > 18, `run ${run}: ${Math.min(...gaps).toFixed(0)} cells`)
    const [xs, ys] = [places.map(({ x }) => x), places.map(({ y }) => y)]
    // (the floor is 132 cells across and 110 down)
    assert.ok(Math.max(...xs) - Math.min(...xs) > 95 && Math.max(...ys) - Math.min(...ys) > 75, `run ${run}`)
  }
})

test('the first one may stand anywhere, and the places differ from one visit to the next', () => {
  const cells = [{ x: 1, y: 1 }, { x: 50, y: 1 }, { x: 90, y: 1 }]
  assert.deepEqual(scatterCell(cells, [], () => 0), cells[0])
  assert.deepEqual(scatterCell(cells, [], () => 0.999999), cells[2])
  assert.deepEqual(scatterCell(cells, [{ x: 2, y: 1 }]), cells[2])
})

test('the page places a new match that way, and the visitor’s own at the start', () => {
  const world = readFileSync(new URL('../components/site/FollowingCharacterWorld.mjs', import.meta.url), 'utf8')
  assert.match(world, /characterId === activeCharacterRef\.current\) \{\s*const wanted = navigation\.resolveWalkableCell\(map\.startCell/)
  assert.match(world, /createWanderState\(scatterCell\(navigation\.walkableCells, taken\)/)
  assert.doesNotMatch(world, /spawnCells|DEFAULT_CHARACTER_CELLS/)
})
