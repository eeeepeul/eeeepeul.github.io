'use client'

import { useEffect } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { roomSoundAt } from '../../lib/room-sounds.mjs'
import { getVolume, subscribeVolume } from '../../lib/stage-audio.mjs'

// The sounds of the rooms (the clock room's ticking, the fireplace room's fire): a room's sound is heard while the match
// the camera follows is in it, coming up softly as it goes in and dying away as it leaves. Its loudness follows the volume
// bars of the stage. Browsers keep sound locked until the visitor touches the page; following a match begins with a
// press, so by then it is open.
const READ_MS = 150
const FADE_IN = 0.5 // seconds
const FADE_OUT = 0.8

export function RoomSounds() {
  useEffect(() => {
    let context = null
    const recordings = new Map() // each decoded sound, once it has been wanted
    let playing = null // { room, source, gain }
    let gone = false

    const open = () => {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) return null
      if (!context) context = new AudioContext()
      if (context.state === 'suspended') context.resume().catch(() => {})
      return context
    }
    // a sound is fetched the first time it is wanted, so it does not weigh on the first screen
    const fetchRecording = (src) => {
      if (!recordings.has(src)) {
        recordings.set(
          src,
          fetch(assetPath(src))
            .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`${response.status}`))))
            .then((bytes) => context.decodeAudioData(bytes))
            .catch(() => {
              recordings.delete(src) // try again the next time
              return null
            })
        )
      }
      return recordings.get(src)
    }

    const start = (room) => {
      if (!open()) return
      const mine = { room, source: null, gain: null }
      playing = mine
      fetchRecording(room.src).then((recording) => {
        // (the match may have left, or the page, while the sound was on its way)
        if (gone || playing !== mine) return
        if (!recording) {
          playing = null
          return
        }
        const source = context.createBufferSource()
        const gain = context.createGain()
        source.buffer = recording
        source.loop = true
        ;[source.loopStart, source.loopEnd] = room.loop(recording)
        source.playbackRate.value = room.rate
        gain.gain.setValueAtTime(0, context.currentTime)
        gain.gain.linearRampToValueAtTime(getVolume() * room.level, context.currentTime + FADE_IN)
        source.connect(gain)
        gain.connect(context.destination)
        source.start(0, room.startAt(recording, Date.now()))
        mine.source = source
        mine.gain = gain
      })
    }
    const stop = () => {
      const was = playing
      playing = null
      if (!was?.source) return
      const now = context.currentTime
      was.gain.gain.cancelScheduledValues(now)
      was.gain.gain.setValueAtTime(was.gain.gain.value, now)
      was.gain.gain.linearRampToValueAtTime(0, now + FADE_OUT)
      was.source.stop(now + FADE_OUT)
    }

    const read = () => {
      const world = document.querySelector('.house-interior-camera-world')
      if (!world) return
      // where the followed match stands, left on the world by the camera (FollowingCharacterWorld)
      const { followX, followY } = world.dataset
      const room = followX === undefined ? null : roomSoundAt({ x: Number(followX), y: Number(followY) })
      if (playing && playing.room !== room) stop()
      if (room && !playing) start(room)
      world.dataset.roomSound = playing ? playing.room.name : 'silent'
    }
    const timer = window.setInterval(read, READ_MS)

    const stopVolume = subscribeVolume((value) => {
      if (playing?.gain) playing.gain.gain.setTargetAtTime(value * playing.room.level, context.currentTime, 0.05)
    })
    // a touch of the page opens the sound, if the browser had kept it shut
    const events = ['pointerdown', 'keydown', 'touchstart']
    events.forEach((name) => window.addEventListener(name, open, true))

    return () => {
      gone = true
      window.clearInterval(timer)
      events.forEach((name) => window.removeEventListener(name, open, true))
      stopVolume()
      playing = null
      if (context) context.close().catch(() => {})
    }
  }, [])

  return null
}
