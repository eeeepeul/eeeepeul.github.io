import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { CLOCK_ROOM, FIREPLACE_ROOM, ROOM_SOUNDS, TICKING, TICK_LOOP, firstTick, roomSoundAt, tickOffset } from '../lib/room-sounds.mjs'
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
const nameAt = (x, y) => roomSoundAt({ x, y })?.name ?? null

test('the clock room holds the big clock, the fireplace room its fire, and both floor a match walks on', () => {
  // the middle of the dial, and the floor just before the fire, in cells
  assert.equal(nameAt((HOUSE_CLOCK.x + HOUSE_CLOCK.centre.x) / 6, (HOUSE_CLOCK.y + HOUSE_CLOCK.centre.y) / 6), 'clock room')
  assert.equal(nameAt((HOUSE_FIRE.x + HOUSE_FIRE.width / 2) / 6, (HOUSE_FIRE.y + HOUSE_FIRE.height) / 6 + 1), 'fireplace room')
  assert.ok(floorIn(CLOCK_ROOM) > 60, `${floorIn(CLOCK_ROOM)} cells of floor`)
  assert.ok(floorIn(FIREPLACE_ROOM) > 60, `${floorIn(FIREPLACE_ROOM)} cells of floor`)
})

test('the rooms beside them and the corridors are silent', () => {
  // the bedroom, the round rug room, the corridors, the garden over the fireplace room and the music room under it
  for (const [x, y] of [[160, 30], [160, 66], [138, 49], [100, 120], [92, 80], [60, 40], [60, 105]]) assert.equal(nameAt(x, y), null, `${x}:${y}`)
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
  assert.match(sound, /followX === undefined \? null : roomSoundAt/)
  assert.match(sound, /playing\.room !== room\) stop\(\)/)
  assert.match(sound, /source\.loop = true/)
  assert.match(sound, /linearRampToValueAtTime\(getVolume\(\) \* room\.level/)
  assert.match(sound, /linearRampToValueAtTime\(0, now \+ FADE_OUT\)/)
  assert.match(sound, /subscribeVolume/)
})
