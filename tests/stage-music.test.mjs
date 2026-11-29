import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { carryMusic, dropMusic, isMusicPlaying, nextTrack, takeMusic, watchMusic } from '../lib/stage-music.mjs'
import { setVolume } from '../lib/stage-audio.mjs'
import { TRACKS } from '../lib/tracks.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const fakeAudio = () => {
  const heard = new Map()
  const audio = {
    src: '', currentTime: 12, volume: 1, paused: false, plays: 0,
    play: () => ((audio.paused = false), (audio.plays += 1), Promise.resolve()),
    pause: () => (audio.paused = true),
    addEventListener: (name, listener) => heard.set(name, listener),
    removeEventListener: (name, listener) => heard.get(name) === listener && heard.delete(name),
    end: () => heard.get('ended')?.(),
    listeners: () => heard.size,
  }
  return audio
}

test('a carried song stays where it was, follows the volume, and is followed by the next', () => {
  const audio = fakeAudio()
  carryMusic({ audio, context: null, analyser: null, track: 3, loop: false })
  assert.equal(audio.currentTime, 12)
  assert.equal(audio.paused, false)
  setVolume(0.4)
  assert.equal(audio.volume, 0.4)
  audio.end()
  // after the last song the record comes round to the first
  assert.equal(audio.src, `/${TRACKS[0].src}`)
  assert.equal(audio.currentTime, 0)
  assert.equal(audio.plays, 1)
  const handle = takeMusic()
  assert.equal(handle.track, 0)
  assert.equal(audio.listeners(), 0)
  setVolume(0.9)
  assert.equal(audio.volume, 0.4)
  assert.equal(takeMusic(), null)
})

test('a song set to loop begins again, and a dropped one stops', () => {
  const audio = fakeAudio()
  carryMusic({ audio, track: 1, loop: true })
  audio.end()
  assert.equal(audio.src, '')
  assert.equal(audio.currentTime, 0)
  dropMusic()
  assert.equal(audio.paused, true)
  assert.equal(nextTrack(0), 1)
})

test('the page is changed without loading anew only while a song plays', () => {
  assert.equal(isMusicPlaying(), false)
  let playing = true
  const stop = watchMusic(() => playing)
  assert.equal(isMusicPlaying(), true)
  playing = false
  assert.equal(isMusicPlaying(), false)
  stop()
  const bridge = read('../components/site/NavigationBridge.tsx')
  assert.match(bridge, /!isMusicPlaying\(\)\) return/)
  assert.match(bridge, /router\.push\('\/second\/'\)/)
  assert.match(read('../app/layout.tsx'), /<NavigationBridge \/>/)
})

test('the home player hands a playing song over and takes it back, and the room’s window takes it over', () => {
  const player = read('../components/site/StagePlayer.mjs')
  const window = read('../components/site/StageCdPlayer.mjs')
  for (const source of [player, window]) {
    assert.match(source, /const kept = takeMusic\(\)/)
    assert.match(source, /carryMusic\(\{/)
  }
  assert.match(player, /if \(!audio\.paused && track >= 0\)/)
  assert.match(window, /leavingRef\.current && !audio\.paused/)
})
