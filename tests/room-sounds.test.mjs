import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { CLOCK_ROOM, EARSHOT, FIREPLACE_ROOM, ROOM_SOUNDS, TICKING, TICK_LOOP, firstTick, nearness, soundsAt, tickOffset } from '../lib/room-sounds.mjs'
import { HOUSE_CLOCK } from '../lib/house-clock.mjs'
import { HOUSE_FIRE } from '../lib/house-fire-frames.mjs'
import { HOUSE_MAP_WALK_ROWS } from '../lib/house-map-walk.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const floorIn = ({ left, top, right, bottom }) => {
  let count = 0
  for (let y = Math.ceil(top); y < Math.floor(bottom); y += 1) {
    for (let x = left; x < right; x += 1) if (HOUSE_MAP_WALK_ROWS[y][x] === '.') count += 1
  }
  return count
}
// the sound heard in full at a place
const nameAt = (x, y) => soundsAt({ x, y }).find(({ level }) => level === 1)?.room.name ?? null

test('the clock room holds the big clock, the fireplace room its fire, and both floor a match walks on', () => {
  // the middle of the dial, and the floor just before the fire, in cells
  assert.equal(nameAt((HOUSE_CLOCK.x + HOUSE_CLOCK.centre.x) / 6, (HOUSE_CLOCK.y + HOUSE_CLOCK.centre.y) / 6), 'clock room')
  assert.equal(nameAt((HOUSE_FIRE.x + HOUSE_FIRE.width / 2) / 6, (HOUSE_FIRE.y + HOUSE_FIRE.height) / 6 + 1), 'fireplace room')
  assert.ok(floorIn(CLOCK_ROOM) > 60, `${floorIn(CLOCK_ROOM)} cells of floor`)
  assert.ok(floorIn(FIREPLACE_ROOM) > 60, `${floorIn(FIREPLACE_ROOM)} cells of floor`)
})

test('near a room its sound is heard too, the louder the nearer, and far off not at all', () => {
  // going away to the left of the clock room, along its corridor
  const levels = [145, 143, 138, 132, 126, 120, 100].map((x) => nearness({ x, y: 50 }, CLOCK_ROOM))
  assert.equal(levels[0], 1)
  assert.ok(levels[1] > 0.85 && levels[1] < 1, `${levels}`)
  levels.slice(1).forEach((level, i) => assert.ok(level <= levels[i], `${levels}`))
  assert.equal(nearness({ x: CLOCK_ROOM.left - EARSHOT, y: 50 }, CLOCK_ROOM), 0)
  // beside the room, and not yet in it
  assert.deepEqual(soundsAt({ x: 138, y: 49 }).map(({ room }) => room.name), ['clock room'])
  assert.deepEqual(soundsAt({ x: 92, y: 80 }).map(({ room }) => room.name), ['fireplace room'])
  assert.equal(nameAt(92, 80), null)
  // the front corridor and the far side of the house are silent
  for (const [x, y] of [[100, 120], [20, 20], [190, 140]]) assert.deepEqual(soundsAt({ x, y }), [], `${x}:${y}`)
  // no place hears both
  for (let y = 0; y < 150; y += 2) for (let x = 0; x < 200; x += 2) assert.ok(soundsAt({ x, y }).length < 2, `${x}:${y}`)
})

test('the ticks fall at the start of each second, with the second hand', () => {
  const onset = 0.04
  for (const milliseconds of [0, 250, 999]) {
    // from the offset, played period times as fast, the recording reaches a tick when the present second ends
    const atNextSecond = tickOffset(onset, milliseconds) + (1 - milliseconds / 1000) * TICKING.period
    const beats = (atNextSecond - onset) / TICKING.period
    assert.ok(Math.abs(beats - Math.round(beats)) < 1e-6, `${milliseconds}: ${beats}`)
  }
  assert.ok(Math.abs(TICK_LOOP / TICKING.period - 8) < 1e-9)
  assert.equal(firstTick(Float32Array.from([0, 0.001, -0.5, 0.2]), 2), 1)
})

test('the fire plays round its whole recording, beginning somewhere inside the loop', () => {
  const fire = ROOM_SOUNDS.find(({ name }) => name === 'fireplace room')
  const recording = { duration: 43 }
  const [from, to] = fire.loop(recording)
  assert.ok(from > 0 && to < 43 && to - from > 42)
  for (const now of [0, 1234567, 9999999999]) {
    const at = fire.startAt(recording, now)
    assert.ok(at >= from && at < to, `${now}: ${at}`)
  }
})

test('the supplied sounds are in the site', () => {
  for (const { src } of ROOM_SOUNDS) {
    const file = fileURLToPath(new URL(`../public/${src}`, import.meta.url))
    assert.ok(existsSync(file) && statSync(file).size > 100000, src)
  }
})

test('the page plays them by where the followed match is, softly in and out, at the stage volume', () => {
  const sound = read('../components/site/RoomSounds.mjs')
  assert.match(read('../components/site/SecondaryLanding.mjs'), /createElement\(RoomSounds\)/)
  assert.match(read('../components/site/FollowingCharacterWorld.mjs'), /dataset\.followX = /)
  assert.match(read('../components/site/FollowingCharacterWorld.mjs'), /delete cameraWorld\.dataset\.followX/)
  assert.match(sound, /followX === undefined \? \[\] : soundsAt/)
  assert.match(sound, /\) stop\(name\)/)
  assert.match(sound, /setTargetAtTime\(loudness\(sound\)/)
  assert.match(sound, /source\.loop = true/)
  assert.match(sound, /getVolume\(\) \* room\.level \* level/)
  assert.match(sound, /linearRampToValueAtTime\(loudness\(mine\)/)
  assert.match(sound, /linearRampToValueAtTime\(0, now \+ FADE_OUT\)/)
  assert.match(sound, /subscribeVolume/)
})
