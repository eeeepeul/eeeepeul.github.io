'use client'

import { useEffect } from 'react'
import { assetPath } from '../../lib/asset-path.mjs'
import { soundsAt } from '../../lib/room-sounds.mjs'
import { getVolume, subscribeVolume } from '../../lib/stage-audio.mjs'

// The sounds of the rooms (the clock room's ticking, the fireplace room's fire): a room's sound is heard while the match
// the camera follows is in it, at its fullest, and near it, the louder the nearer. It comes up softly as the match comes
// into earshot and dies away as it goes. Its loudness follows the volume bars of the stage. Browsers keep sound locked
// until the visitor touches the page; following a match begins with a press, so by then it is open.
const READ_MS = 150
const FADE_IN = 0.5 // seconds
const FADE_OUT = 0.8
const FOLLOW = 0.25 // seconds in which the loudness catches up with the match's steps

export function RoomSounds() {
  useEffect(() => {
    let context = null
    const recordings = new Map() // each decoded sound, once it has been wanted
    const playing = new Map() // by room: { room, level, source, gain }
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
    const loudness = ({ room, level }) => getVolume() * room.level * level

    const start = (room, level) => {
      if (!open()) return
      const mine = { room, level, source: null, gain: null }
      playing.set(room.name, mine)
      fetchRecording(room.src).then((recording) => {
        // (the match may have gone, or the page, while the sound was on its way)
        if (gone || playing.get(room.name) !== mine) return
        if (!recording) {
          playing.delete(room.name)
          return
        }
        const source = context.createBufferSource()
        const gain = context.createGain()
        source.buffer = recording
        source.loop = true
        ;[source.loopStart, source.loopEnd] = room.loop(recording)
        source.playbackRate.value = room.rate
        gain.gain.setValueAtTime(0, context.currentTime)
        gain.gain.linearRampToValueAtTime(loudness(mine), context.currentTime + FADE_IN)
        source.connect(gain)
        gain.connect(context.destination)
        source.start(0, room.startAt(recording, Date.now()))
        mine.source = source
        mine.gain = gain
      })
    }
    const stop = (name) => {
      const was = playing.get(name)
      playing.delete(name)
      if (!was?.source) return
      const now = context.currentTime
      was.gain.gain.cancelScheduledValues(now)
      was.gain.gain.setValueAtTime(was.gain.gain.value, now)
      was.gain.gain.linearRampToValueAtTime(0, now + FADE_OUT)
      was.source.stop(now + FADE_OUT)
    }
    const turn = (sound) => {
      if (sound.gain) sound.gain.gain.setTargetAtTime(loudness(sound), context.currentTime, FOLLOW / 3)
    }

    const read = () => {
      const world = document.querySelector('.house-interior-camera-world')
      if (!world) return
      // where the followed match stands, left on the world by the camera (FollowingCharacterWorld)
      const { followX, followY } = world.dataset
      const heard = followX === undefined ? [] : soundsAt({ x: Number(followX), y: Number(followY) })
      for (const name of [...playing.keys()]) if (!heard.some(({ room }) => room.name === name)) stop(name)
      for (const { room, level } of heard) {
        const sound = playing.get(room.name)
        if (!sound) start(room, level)
        else if (Math.abs(sound.level - level) > 0.005) {
          sound.level = level
          turn(sound)
        }
      }
      world.dataset.roomSound = [...playing.values()].map((sound) => `${sound.room.name} ${sound.level.toFixed(2)}`).join(', ') || 'silent'
    }
    const timer = window.setInterval(read, READ_MS)

    const stopVolume = subscribeVolume(() => playing.forEach(turn))
    // a touch of the page opens the sound, if the browser had kept it shut
    const events = ['pointerdown', 'keydown', 'touchstart']
    events.forEach((name) => window.addEventListener(name, open, true))

    return () => {
      gone = true
      window.clearInterval(timer)
      events.forEach((name) => window.removeEventListener(name, open, true))
      stopVolume()
      playing.clear()
      if (context) context.close().catch(() => {})
    }
  }, [])

  return null
}
