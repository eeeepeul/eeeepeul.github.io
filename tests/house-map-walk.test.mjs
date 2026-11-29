import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import { HOUSE_MAP_WALK, HOUSE_MAP_WALK_ROWS } from '../lib/house-map-walk.mjs'
import { advanceWanderState, createInteriorNavigation, createWanderState } from '../lib/house-interior-navigation.mjs'
import { DOORS, PATHS, ROOMS, offLine } from '../scripts/house-floor.mjs'

// places are given in the picture's own pixels; it lies 88, 50 into the sheet, whose cells are 6 pixels
const cellOf = (x, y) => [Math.floor((x + 88) / 6), Math.floor((y + 50) / 6)]
const walkable = (x, y) => HOUSE_MAP_WALK_ROWS[y]?.[x] === '.'
const walkableNear = (x, y, reach = 2) => {
  const [cx, cy] = cellOf(x, y)
  for (let dy = -reach; dy <= reach; dy += 1) for (let dx = -reach; dx <= reach; dx += 1) if (walkable(cx + dx, cy + dy)) return true
  return false
}

test('the floor of the house picture is 200 x 150 cells, 4:3 as the picture', () => {
  assert.equal(HOUSE_MAP_WALK.width, 200)
  assert.equal(HOUSE_MAP_WALK.height, 150)
  assert.ok(HOUSE_MAP_WALK_ROWS.every((row) => row.length === 200))
})

test('every place a match may go can be reached from every other (one floor, through the doors)', () => {
  const navigation = createInteriorNavigation(HOUSE_MAP_WALK)
  const [first] = navigation.walkableCells
  const seen = new Set([`${first.x}:${first.y}`])
  const queue = [first]
  while (queue.length) {
    const { x, y } = queue.pop()
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${x + dx}:${y + dy}`
      if (!seen.has(key) && navigation.isWalkable(x + dx, y + dy)) {
        seen.add(key)
        queue.push({ x: x + dx, y: y + dy })
      }
    }
  }
  assert.equal(seen.size, navigation.walkableCells.length)
  assert.ok(seen.size > 4000)
})

test('the matches go into the rooms that have a door, and along the corridors all over the house', () => {
  const places = {
    'round table room': [235, 123], 'store room': [360, 125], garden: [299, 190], 'garden path': [235, 242],
    'drawing room': [490, 285], 'fireplace room': [345, 440], 'music room': [250, 650], 'indoor garden': [500, 400],
    'lawn right of the bathroom': [794, 450], bathroom: [724, 490], kitchen: [520, 580], 'sitting corner': [590, 585],
    bedroom: [900, 150], 'clock room': [790, 240], 'round rug room': [880, 390], 'red sitting room': [860, 465],
    pool: [783, 640], 'shoe room': [900, 570], 'red bench room': [750, 740], 'stairs room': [920, 735],
    'front corridor': [300, 700], 'upper left corridor': [195, 250], 'beside the stairs': [750, 320],
    'left stairs': [590, 360], 'right stairs': [668, 360],
  }
  Object.entries(places).forEach(([name, [x, y]]) => assert.ok(walkableNear(x, y), `no floor in the ${name}`))
})

test('the screen room, which has no door, is never entered, nor are walls, furniture, water or the dark outside', () => {
  const never = {
    'screen room': [100, 150], 'dark outside': [100, 400], 'above the V': [640, 100], 'left wall of the house': [177, 500],
    'wall of the music room': [203, 580], 'pool water': [880, 655], fountain: [299, 238], 'orange flowers': [250, 200],
    'coffee table': [930, 460], 'round table': [235, 80], 'red bench': [800, 718], 'front cushion': [424, 718],
    piano: [288, 615], bathtub: [746, 440], 'kitchen island': [472, 575], 'white sofa': [628, 543], 'tree bed': [612, 460],
    'shoe shelves': [930, 525], 'fireplace room sofa': [393, 440], bed: [970, 100],
  }
  Object.entries(never).forEach(([name, [x, y]]) => {
    const [cx, cy] = cellOf(x, y)
    assert.equal(walkable(cx, cy), false, `${name} (${x}, ${y}) is floor`)
  })
})

test('no floor lies on a wall of the picture, except in its doors and the narrow ways', async () => {
  const file = fileURLToPath(new URL('../scripts/house-plan-picture.png', import.meta.url))
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const led = (x, y) => [...DOORS, ...PATHS].some((line) => offLine(x, y, line) <= 6)
  const inRoom = (x, y) => ROOMS.some(({ floor }) => {
    const box = Array.isArray(floor[0]) ? [Math.min(...floor.map((p) => p[0])), Math.min(...floor.map((p) => p[1])), Math.max(...floor.map((p) => p[0])), Math.max(...floor.map((p) => p[1]))] : floor
    return x >= box[0] && x < box[2] && y >= box[1] && y < box[3]
  })
  const wrong = []
  HOUSE_MAP_WALK_ROWS.forEach((row, cy) => {
    for (let cx = 0; cx < row.length; cx += 1) {
      if (row[cx] !== '.') continue
      // the middle of the cell, in the picture
      const x = cx * 6 + 3 - 88
      const y = cy * 6 + 3 - 50
      const i = (y * info.width + x) * 4
      const wall = Math.abs(data[i] - 238) <= 6 && Math.abs(data[i + 1] - 239) <= 6 && Math.abs(data[i + 2] - 188) <= 8
      if (wall && !led(x, y) && !inRoom(x, y)) wrong.push(`${x},${y}`)
    }
  })
  assert.deepEqual(wrong, [])
})

test('the matches start on the floor, spread over the house, and walk only on floor, far across it', () => {
  const navigation = createInteriorNavigation(HOUSE_MAP_WALK)
  assert.equal(navigation.roam, 4)
  assert.equal(HOUSE_MAP_WALK.spawnCells.length, 24)
  HOUSE_MAP_WALK.spawnCells.forEach(({ x, y }) => assert.ok(walkable(x, y), `${x}:${y}`))
  // the first six (the room's own matches) are far from one another
  const six = HOUSE_MAP_WALK.spawnCells.slice(0, 6)
  const gaps = six.flatMap((a, i) => six.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)))
  assert.ok(Math.min(...gaps) > 35, `the starting places are ${Math.min(...gaps).toFixed(0)} cells apart`)
  let seed = 11
  const random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280
  let state = createWanderState(HOUSE_MAP_WALK.spawnCells[0], random)
  const visited = { left: 200, right: 0, top: 150, bottom: 0 }
  for (let step = 0; step < 60000; step += 1) {
    state = advanceWanderState(state, navigation, 0.05, random, HOUSE_MAP_WALK.walkSpeed)
    // a match is always on, or between, two floor cells next to each other
    const cells = [[Math.floor(state.x), Math.floor(state.y)], [Math.ceil(state.x), Math.ceil(state.y)]]
    cells.forEach(([x, y]) => assert.ok(walkable(x, y), `stepped on ${x}:${y}`))
    visited.left = Math.min(visited.left, state.x)
    visited.right = Math.max(visited.right, state.x)
    visited.top = Math.min(visited.top, state.y)
    visited.bottom = Math.max(visited.bottom, state.y)
  }
  assert.ok(visited.right - visited.left > 100 && visited.bottom - visited.top > 70, JSON.stringify(visited))
})

test('a match walks unhurried, and stands on its feet', () => {
  // under half as fast as the 5.7 cells a second it ran at before
  assert.equal(HOUSE_MAP_WALK.walkSpeed, 2.4)
  const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')
  assert.match(css, /\.character-world \.wandering-character-entity,[^{]*\{\s*transform: translate3d\(-50%, -99\.4%, 0\) !important/)
})

test('the matches climb the stairs under the V: both flights are floor, and now and then a match is sent up one', () => {
  const navigation = createInteriorNavigation(HOUSE_MAP_WALK)
  const { share, cells } = navigation.visits
  assert.ok(share > 0 && share < 0.2)
  const left = cells.filter(({ x }) => x < 123)
  assert.ok(left.length > 5 && cells.length - left.length > 5, 'both flights have steps to go to')
  // a draw under the share sends the match to a step
  const state = advanceWanderState(createWanderState(HOUSE_MAP_WALK.spawnCells[0]), navigation, 0, () => 0.01, HOUSE_MAP_WALK.walkSpeed)
  assert.ok(cells.some(({ x, y }) => x === state.target.x && y === state.target.y))
})

test('a match walks off the side of either flight of stairs onto the floor beside it', () => {
  const navigation = createInteriorNavigation(HOUSE_MAP_WALK)
  const at = (x, y) => {
    const [cx, cy] = cellOf(x, y)
    return { x: cx, y: cy }
  }
  // from partway up the stairs to the floor beside them: a short way, not round by the lawn below
  ;[[at(589, 342), at(555, 327)], [at(671, 340), at(703, 318)]].forEach(([from, to]) => {
    const path = navigation.findPath(from, to)
    assert.ok(path.length > 0 && path.length < 16, `${from.x}:${from.y} to ${to.x}:${to.y} takes ${path.length} cells`)
  })
})
