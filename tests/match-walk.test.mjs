import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { createInteriorNavigation, createWanderState } from '../lib/house-interior-navigation.mjs'
import { HOUSE_MAP_WALK } from '../lib/house-map-walk.mjs'
import { scatterCell } from '../lib/match-scatter.mjs'
import { START_WAIT, freePlaceNear, isCompanion, nearTo, walkAmongOthers } from '../lib/match-walk.mjs'
import { liftWords } from '../lib/word-layout.mjs'

const navigation = createInteriorNavigation(HOUSE_MAP_WALK)
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const seeded = (start) => {
  let seed = start
  return () => (seed = (seed * 9301 + 49297) % 233280) / 233280
}

test('twelve matches cross one another freely, but none goes along with another for long', () => {
  let crossings = 0
  for (const run of [1, 2, 3]) {
    const random = seeded(run * 131)
    const matches = []
    for (let i = 0; i < 12; i += 1) {
      matches.push({ ...createWanderState(scatterCell(navigation.walkableCells, matches, random), random), rest: random() * START_WAIT })
    }
    const walked = matches.map(() => 0)
    const together = new Map()
    let longest = 0
    for (let frame = 0; frame < 5 * 60 * 20; frame += 1) {
      matches.forEach((before, i) => {
        const next = walkAmongOthers(before, navigation, 0.05, HOUSE_MAP_WALK.walkSpeed, matches.filter((_, k) => k !== i), random)
        walked[i] += Math.hypot(next.x - before.x, next.y - before.y)
        matches[i] = next
        for (const [x, y] of [[Math.floor(next.x), Math.floor(next.y)], [Math.ceil(next.x), Math.ceil(next.y)]]) {
          assert.ok(navigation.isWalkable(x, y), `run ${run}: stepped on ${x}:${y}`)
        }
      })
      for (let a = 0; a < 12; a += 1) {
        for (let b = a + 1; b < 12; b += 1) {
          if (nearTo(matches[a], matches[b]) < 0.4) crossings += 1
          const key = `${a}:${b}`
          const along = isCompanion(matches[a], matches[a].heading, matches[b]) || isCompanion(matches[b], matches[b].heading, matches[a])
          together.set(key, along ? (together.get(key) ?? 0) + 0.05 : 0)
          longest = Math.max(longest, together.get(key))
        }
      }
    }
    assert.ok(longest < 2, `run ${run}: two went along together for ${longest.toFixed(1)} seconds`)
    walked.forEach((far) => assert.ok(far > 5 * 60 * HOUSE_MAP_WALK.walkSpeed * 0.6, `run ${run}: ${far.toFixed(0)} cells`))
  }
  // they do pass right by one another
  assert.ok(crossings > 100, `${crossings}`)
})

test('two walking side by side part: one stops and goes its own way', () => {
  const random = seeded(5)
  const start = { x: 90, y: 120 }
  let one = { ...createWanderState(start, random), path: Array.from({ length: 30 }, (_, i) => ({ x: 91 + i, y: 120 })) }
  let two = { ...one, path: [...one.path] }
  for (let frame = 0; frame < 120; frame += 1) {
    one = walkAmongOthers(one, navigation, 0.05, 2.4, [two], random)
    two = walkAmongOthers(two, navigation, 0.05, 2.4, [one], random)
  }
  assert.ok(Math.hypot(one.x - two.x, one.y - two.y) > 2, `${one.x},${one.y} and ${two.x},${two.y}`)
})

test('they do not set out together, and the visitor’s own is put where no other stands close', () => {
  const random = seeded(7)
  const still = walkAmongOthers({ ...createWanderState({ x: 100, y: 120 }, random), rest: 1 }, navigation, 0.05, 2.4, [], random)
  assert.deepEqual([still.x, still.y, still.heading], [100, 120, null])
  assert.ok(Math.abs(still.rest - 0.95) < 1e-9)
  const wanted = HOUSE_MAP_WALK.startCell
  const place = freePlaceNear(wanted, navigation, [{ ...wanted }])
  assert.ok(nearTo(place, wanted) >= 1)
  const world = read('../components/site/FollowingCharacterWorld.mjs')
  assert.match(world, /walkAmongOthers\(/)
  assert.match(world, /rest: Math\.random\(\) \* START_WAIT/)
  assert.match(world, /motionStatesRef\.current\.delete\(id\)/)
})

test('words that would lie over others are raised clear of them', () => {
  const box = (id, left, top, lift = 0) => ({ id, left, top, width: 100, height: 20, lift })
  assert.deepEqual([...liftWords([box('a', 0, 100), box('b', 200, 100)]).values()], [0, 0])
  // one right on another goes just above it, and a third above both
  const three = liftWords([box('a', 0, 100), box('b', 10, 105), box('c', 20, 95)])
  const tops = { a: 100 - three.get('a'), b: 105 - three.get('b'), c: 95 - three.get('c') }
  assert.equal(three.get('a'), 0)
  const sorted = Object.values(tops).sort((p, q) => p - q)
  assert.ok(sorted[1] - sorted[0] >= 20 && sorted[2] - sorted[1] >= 20, JSON.stringify(tops))
  // the one raised before stays the one to give way
  const again = liftWords([box('a', 0, 100, 25), box('b', 0, 100)])
  assert.equal(again.get('b'), 0)
  assert.ok(again.get('a') > 0)
  // and comes down once there is room
  assert.equal(liftWords([box('a', 300, 100, 25), box('b', 0, 100)]).get('a'), 0)
})

test('any number of words end up clear of one another', () => {
  const random = seeded(11)
  for (let run = 0; run < 200; run += 1) {
    const boxes = Array.from({ length: 12 }, (_, i) => ({ id: i, left: random() * 200, top: random() * 60, width: 40 + random() * 180, height: 16 + random() * 40, lift: 0 }))
    const lifts = liftWords(boxes)
    const placed = boxes.map((one) => ({ ...one, top: one.top - lifts.get(one.id) }))
    placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => {
      assert.ok(a.left >= b.left + b.width || b.left >= a.left + a.width || a.top >= b.top + b.height || b.top >= a.top + a.height, `run ${run}`)
    }))
  }
  assert.match(read('../components/site/FollowingCharacterWorld.mjs'), /if \(stepped\) keepWordsApart\(characterNodesRef\.current\)/)
})
